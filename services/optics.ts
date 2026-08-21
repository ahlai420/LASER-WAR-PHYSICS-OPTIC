import { Board, Piece, PieceType, Position, GRID_SIZE } from '../types';

/**
 * Continuous-angle geometric optics.
 *
 * The previous engine marched the beam through grid cells in one of eight
 * directions and deleted refracted light after a single tile. That was a
 * workaround for a representation problem, not physics: an 8-direction grid
 * cannot express a 25.81 degree ray.
 *
 * Here the pieces stay on the 8x8 grid but the beam is a real ray traced
 * against the actual line segments of each prism's three faces, obeying
 * Snell's law and the Fresnel equations, with total internal reflection
 * falling out of the maths rather than being hard-coded.
 */

export const N_AIR = 1.0;
export const N_GLASS = 1.5;

/** arcsin(1/1.5) = 41.81 degrees. The threshold the whole lesson turns on. */
export const CRITICAL_ANGLE_DEG = (Math.asin(N_AIR / N_GLASS) * 180) / Math.PI;

/** Below this fraction of the original power the beam is no longer drawn. */
export const INTENSITY_FLOOR = 0.15;

const MAX_EVENTS = 48;
const EPS = 1e-9;

export interface Vec { x: number; y: number }

const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
const scale = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;
const len = (a: Vec) => Math.hypot(a.x, a.y);
const norm = (a: Vec): Vec => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l }; };
const deg = (rad: number) => (rad * 180) / Math.PI;

export type FaceKind = 'leg' | 'hypotenuse';

export interface Surface {
  a: Vec;
  b: Vec;
  /** Unit normal pointing out of the glass. */
  n: Vec;
  kind: FaceKind;
  cell: Position;
}

/**
 * Small air gap around each prism.
 *
 * Without it, prisms in adjacent cells share an edge exactly, and a ray landing
 * on that shared edge hits two coincident surfaces at the same distance — a
 * degeneracy that produced NaN directions in dense layouts. It is also more
 * honest: separate pieces of glass on a bench have air between them, and that
 * air gap is exactly why a beamsplitter cube works.
 */
/** Rotate about the cell centre. Positive degrees read clockwise on screen. */
const rotateLocal = (p: Vec, rotationDeg: number): Vec => {
  const t = (rotationDeg * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const dx = p.x - 0.5;
  const dy = p.y - 0.5;
  return { x: 0.5 + dx * c - dy * s, y: 0.5 + dx * s + dy * c };
};

export const PRISM_GAP = 0.02;

/**
 * Prism outline in cell-local coordinates, y increasing downward to match
 * screen space. Right angle at the bottom-left, hypotenuse from top-left to
 * bottom-right — the same shape the existing artwork draws. Both legs stay
 * equal, so it remains a true 45-45-90 triangle.
 */
const LOCAL_VERTS: Vec[] = [
  { x: PRISM_GAP,     y: 1 - PRISM_GAP }, // A, right angle
  { x: PRISM_GAP,     y: PRISM_GAP },     // B
  { x: 1 - PRISM_GAP, y: 1 - PRISM_GAP }  // C
];

/** Barycentric point-in-triangle, used to detect a ray that starts in glass. */
const pointInTriangle = (p: Vec, a: Vec, b: Vec, c: Vec): boolean => {
  const d1 = (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y);
  const d2 = (p.x - c.x) * (b.y - c.y) - (b.x - c.x) * (p.y - c.y);
  const d3 = (p.x - a.x) * (c.y - a.y) - (c.x - a.x) * (p.y - a.y);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
};

/** True when `p` lies inside the glass of the prism in `cell`. */
export const pointInPrism = (cell: Position, rotationDeg: number, p: Vec): boolean => {
  const [a, b, c] = LOCAL_VERTS.map(v => {
    const r = rotateLocal(v, rotationDeg);
    return { x: cell.x + r.x, y: cell.y + r.y };
  });
  return pointInTriangle(p, a, b, c);
};

/** The three faces of one prism in world coordinates (1 unit per grid cell). */
export const prismSurfaces = (cell: Position, rotationDeg: number): Surface[] => {
  const world = LOCAL_VERTS.map(v => {
    const r = rotateLocal(v, rotationDeg);
    return { x: cell.x + r.x, y: cell.y + r.y };
  });
  const [A, B, C] = world;
  const centroid: Vec = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };

  const face = (p: Vec, q: Vec, kind: FaceKind): Surface => {
    const edge = sub(q, p);
    // Either perpendicular works; pick the one pointing away from the centroid.
    let n = norm({ x: edge.y, y: -edge.x });
    const mid: Vec = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    if (dot(n, sub(centroid, mid)) > 0) n = scale(n, -1);
    return { a: p, b: q, n, kind, cell };
  };

  return [
    face(A, B, 'leg'),
    face(A, C, 'leg'),
    face(B, C, 'hypotenuse')
  ];
};

/** Ray/segment intersection. Returns the ray parameter t, or null. */
const hitSegment = (o: Vec, d: Vec, s: Surface): number | null => {
  const e = sub(s.b, s.a);
  const denom = d.x * e.y - d.y * e.x;
  if (Math.abs(denom) < EPS) return null; // parallel
  const diff = sub(s.a, o);
  const t = (diff.x * e.y - diff.y * e.x) / denom;
  const u = (diff.x * d.y - diff.y * d.x) / denom;
  if (t <= 1e-7 || u < -1e-9 || u > 1 + 1e-9) return null;
  return t;
};

/** Ray against the unit square occupied by a grid cell. */
const hitCellBox = (o: Vec, d: Vec, cell: Position): number | null => {
  let tMin = -Infinity;
  let tMax = Infinity;
  const lo = [cell.x, cell.y];
  const hi = [cell.x + 1, cell.y + 1];
  const oa = [o.x, o.y];
  const da = [d.x, d.y];

  for (let i = 0; i < 2; i++) {
    if (Math.abs(da[i]) < EPS) {
      if (oa[i] < lo[i] || oa[i] > hi[i]) return null;
      continue;
    }
    let t1 = (lo[i] - oa[i]) / da[i];
    let t2 = (hi[i] - oa[i]) / da[i];
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }
  return tMin > 1e-7 ? tMin : (tMax > 1e-7 ? tMax : null);
};

/** Ray against the board rectangle, from inside. */
const hitBoardEdge = (o: Vec, d: Vec): number => {
  let best = Infinity;
  const check = (t: number) => { if (t > 1e-7 && t < best) best = t; };
  if (Math.abs(d.x) > EPS) { check((0 - o.x) / d.x); check((GRID_SIZE - o.x) / d.x); }
  if (Math.abs(d.y) > EPS) { check((0 - o.y) / d.y); check((GRID_SIZE - o.y) / d.y); }
  return best;
};

/**
 * Unpolarised Fresnel reflectance. Returns the fraction reflected, so the
 * transmitted fraction is 1 - R. At normal incidence between air and n=1.5
 * this is 0.04, i.e. the familiar 4% per surface.
 */
export const fresnelReflectance = (thetaIncidentRad: number, n1: number, n2: number): number => {
  const sinT = (n1 / n2) * Math.sin(thetaIncidentRad);
  if (Math.abs(sinT) >= 1) return 1; // total internal reflection
  const c1 = Math.cos(thetaIncidentRad);
  const c2 = Math.cos(Math.asin(sinT));
  const rs = ((n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2)) ** 2;
  const rp = ((n1 * c2 - n2 * c1) / (n1 * c2 + n2 * c1)) ** 2;
  return (rs + rp) / 2;
};

const reflect = (d: Vec, n: Vec): Vec => sub(d, scale(n, 2 * dot(d, n)));

/** Snell refraction. Null means total internal reflection. */
const refract = (d: Vec, n: Vec, eta: number): Vec | null => {
  const cosI = -dot(n, d);
  const k = 1 - eta * eta * (1 - cosI * cosI);
  if (k < 0) return null;
  return add(scale(d, eta), scale(n, eta * cosI - Math.sqrt(k)));
};

export type EventKind =
  | 'enter'      // refracted into glass
  | 'exit'       // refracted back out to air
  | 'tir'        // total internal reflection
  | 'absorb'     // struck an opaque piece
  | 'board-exit'
  | 'attenuated'
  | 'dispersed'; // classroom mode: light left the slanted face and is dropped

export interface RayEvent {
  kind: EventKind;
  at: Vec;
  /** Angle of incidence against the surface normal, degrees. */
  incidenceDeg: number;
  /** Critical angle applicable at this interface, or null going air -> glass. */
  criticalDeg: number | null;
  /** Fraction of power surviving after this event. */
  intensity: number;
  cell?: Position;
  face?: FaceKind;
}

export interface BeamSegment {
  from: Vec;
  to: Vec;
  intensity: number;
  inGlass: boolean;
  /** Classroom mode only: the short stub showing where the light leaked to. */
  dispersed?: boolean;
}

export interface TraceResult {
  segments: BeamSegment[];
  events: RayEvent[];
  hit: { cell: Position; piece: Piece } | null;
  tirCount: number;
  refractCount: number;
  intensity: number;
  direction: Vec;
  end: 'hit' | 'board-exit' | 'attenuated' | 'bounce-limit' | 'dispersed';
}

interface Opaque { cell: Position; piece: Piece }

/**
 * Trace one beam. Pure: reads the board, mutates nothing.
 *
 * `origin` and `direction` are in board units where one grid cell is 1.0, so
 * the centre of cell (x, y) is (x + 0.5, y + 0.5).
 */
export const traceBeam = (
  board: Board,
  origin: Vec,
  direction: Vec,
  options: {
    ignoreCell?: Position;
    /**
     * Classroom mode. Real refraction carries ~91% of the power off at an odd
     * angle and keeps going, which is physically right but makes the lesson
     * harder to read in a room full of students. With this on, light that
     * refracts at the slanted face is drawn leaking a short way and then
     * dropped, so "strike the hypotenuse and you lose the shot" is
     * unmistakable. Physics mode leaves the beam alone.
     */
    stopOnRefraction?: boolean;
  } = {}
): TraceResult => {
  const surfaces: Surface[] = [];
  const opaques: Opaque[] = [];

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const piece = board[y][x];
      if (options.ignoreCell && options.ignoreCell.x === x && options.ignoreCell.y === y) continue;
      if (piece.type === PieceType.PRISM) {
        surfaces.push(...prismSurfaces({ x, y }, piece.rotation));
      } else if (
        piece.type === PieceType.BLOCK ||
        piece.type === PieceType.KING ||
        piece.type === PieceType.SHOOTER
      ) {
        opaques.push({ cell: { x, y }, piece });
      }
    }
  }

  const segments: BeamSegment[] = [];
  const events: RayEvent[] = [];

  let o = { ...origin };
  let d = norm(direction);
  let intensity = 1;
  let tirCount = 0;
  let refractCount = 0;

  // A beam may originate inside glass. Starting with the wrong medium inverts
  // Snell's law for the first surface, so detect it up front.
  let inGlass = false;
  for (let y = 0; y < GRID_SIZE && !inGlass; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const piece = board[y][x];
      if (piece.type !== PieceType.PRISM) continue;
      if (options.ignoreCell && options.ignoreCell.x === x && options.ignoreCell.y === y) continue;
      if (pointInPrism({ x, y }, piece.rotation, o)) { inGlass = true; break; }
    }
  }

  const bail = (): TraceResult => ({
    segments, events, hit: null, tirCount, refractCount, intensity, direction: d, end: 'attenuated'
  });

  if (!Number.isFinite(d.x) || !Number.isFinite(d.y) || len(d) < 1e-9) return bail();

  for (let step = 0; step < MAX_EVENTS; step++) {
    // Nearest surface, nearest opaque piece, or the board edge.
    let bestT = Infinity;
    let bestSurface: Surface | null = null;
    for (const s of surfaces) {
      const t = hitSegment(o, d, s);
      if (t !== null && t < bestT) { bestT = t; bestSurface = s; }
    }

    let bestOpaque: Opaque | null = null;
    for (const p of opaques) {
      const t = hitCellBox(o, d, p.cell);
      if (t !== null && t < bestT) { bestT = t; bestSurface = null; bestOpaque = p; }
    }

    const tEdge = hitBoardEdge(o, d);

    // Nothing ahead at all means the ray has degenerated. Stop cleanly rather
    // than dereferencing a null surface.
    if (!Number.isFinite(tEdge) && !bestSurface && !bestOpaque) return bail();

    if (tEdge < bestT) {
      const to = add(o, scale(d, tEdge));
      segments.push({ from: o, to, intensity, inGlass });
      events.push({ kind: 'board-exit', at: to, incidenceDeg: 0, criticalDeg: null, intensity });
      return { segments, events, hit: null, tirCount, refractCount, intensity, direction: d, end: 'board-exit' };
    }

    const at = add(o, scale(d, bestT));
    segments.push({ from: o, to: at, intensity, inGlass });

    if (bestOpaque) {
      events.push({
        kind: 'absorb', at, incidenceDeg: 0, criticalDeg: null,
        intensity, cell: bestOpaque.cell
      });
      return {
        segments, events, hit: { cell: bestOpaque.cell, piece: bestOpaque.piece },
        tirCount, refractCount, intensity, direction: d, end: 'hit'
      };
    }

    if (!bestSurface) return bail();
    const s = bestSurface;
    // Orient the normal against the incoming ray.
    const facing = dot(d, s.n) < 0 ? s.n : scale(s.n, -1);
    const enteringGlass = dot(d, s.n) < 0;

    const n1 = inGlass ? N_GLASS : N_AIR;
    const n2 = inGlass ? N_AIR : N_GLASS;
    const cosI = Math.min(1, Math.max(-1, -dot(facing, d)));
    const thetaI = Math.acos(cosI);
    const criticalDeg = n1 > n2 ? CRITICAL_ANGLE_DEG : null;

    const transmitted = refract(d, facing, n1 / n2);

    if (transmitted === null) {
      // Total internal reflection: lossless, and the only lossless event here.
      d = reflect(d, facing);
      tirCount++;
      events.push({
        kind: 'tir', at, incidenceDeg: deg(thetaI), criticalDeg,
        intensity, cell: s.cell, face: s.kind
      });
    } else {
      const R = fresnelReflectance(thetaI, n1, n2);
      intensity *= 1 - R;
      d = norm(transmitted);
      inGlass = enteringGlass;
      refractCount++;
      events.push({
        kind: enteringGlass ? 'enter' : 'exit',
        at, incidenceDeg: deg(thetaI), criticalDeg,
        intensity, cell: s.cell, face: s.kind
      });

      if (options.stopOnRefraction && s.kind === 'hypotenuse') {
        const stub = add(at, scale(d, 1.0));
        segments.push({ from: at, to: stub, intensity, inGlass, dispersed: true });
        events.push({
          kind: 'dispersed', at: stub, incidenceDeg: deg(thetaI),
          criticalDeg, intensity, cell: s.cell, face: s.kind
        });
        return {
          segments, events, hit: null, tirCount, refractCount,
          intensity, direction: d, end: 'dispersed'
        };
      }
    }

    if (!Number.isFinite(d.x) || !Number.isFinite(d.y) || len(d) < 1e-9) return bail();

    o = add(at, scale(d, 1e-6)); // nudge clear of the surface we just left

    if (intensity < INTENSITY_FLOOR) {
      events.push({ kind: 'attenuated', at: o, incidenceDeg: 0, criticalDeg: null, intensity });
      return { segments, events, hit: null, tirCount, refractCount, intensity, direction: d, end: 'attenuated' };
    }
  }

  return { segments, events, hit: null, tirCount, refractCount, intensity, direction: d, end: 'bounce-limit' };
};

/** Centre of a grid cell in beam coordinates. */
export const cellCentre = (cell: Position): Vec => ({ x: cell.x + 0.5, y: cell.y + 0.5 });

/** Signed angle of a direction in degrees, 0 = +x, measured clockwise on screen. */
export const directionDeg = (d: Vec) => (Math.atan2(d.y, d.x) * 180) / Math.PI;

/**
 * Smallest angle between two directions, 0..180 degrees. Raw differences of
 * `directionDeg` wrap (LEFT is 180, UP is -90, and the difference is 90, not 270).
 */
export const angleBetween = (a: Vec, b: Vec): number => {
  const raw = Math.abs(directionDeg(a) - directionDeg(b)) % 360;
  return raw > 180 ? 360 - raw : raw;
};
