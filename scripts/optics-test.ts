import { PieceType, Owner, GRID_SIZE, Board, Piece } from '../types';
import { EMPTY_CELL } from '../services/gameLogic';
import {
  traceBeam, prismSurfaces, fresnelReflectance,
  CRITICAL_ANGLE_DEG, N_AIR, N_GLASS, directionDeg, angleBetween
} from '../services/optics';

let pass = 0, fail = 0;
const t = (name: string, cond: boolean, extra = '') => {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.log(`  FAIL ${name}  ${extra}`); }
};
const near = (a: number, b: number, tol = 0.05) => Math.abs(a - b) <= tol;

const blank = (): Board =>
  Array.from({ length: GRID_SIZE }, () => Array.from({ length: GRID_SIZE }, EMPTY_CELL));
const put = (b: Board, x: number, y: number, p: Partial<Piece> & { type: PieceType }) => {
  b[y][x] = { owner: Owner.NONE, rotation: 0, ...p };
};

const UP = { x: 0, y: -1 };

console.log('\n--- constants ---');
t(`critical angle is 41.81 deg for n=1.50 (${CRITICAL_ANGLE_DEG.toFixed(2)})`, near(CRITICAL_ANGLE_DEG, 41.81, 0.01));
t('Fresnel at normal incidence is 4%', near(fresnelReflectance(0, N_AIR, N_GLASS) * 100, 4.0, 0.05),
  `${(fresnelReflectance(0, N_AIR, N_GLASS) * 100).toFixed(2)}%`);
t('Fresnel at 45 deg into glass is 5.02%', near(fresnelReflectance(Math.PI / 4, N_AIR, N_GLASS) * 100, 5.02, 0.05));
t('past the critical angle reflectance is total',
  fresnelReflectance((45 * Math.PI) / 180, N_GLASS, N_AIR) === 1);

console.log('\n--- geometry ---');
{
  const faces = prismSurfaces({ x: 3, y: 3 }, 0);
  t('a prism has three faces', faces.length === 3);
  t('one face is the hypotenuse', faces.filter(f => f.kind === 'hypotenuse').length === 1);
  t('two faces are legs', faces.filter(f => f.kind === 'leg').length === 2);
  // The air gap shrinks the prism, so absolute lengths change. What must hold
  // is that it is still a true 45-45-90 triangle -- the angles are the physics.
  const hyp = faces.find(f => f.kind === 'hypotenuse')!;
  const legs = faces.filter(f => f.kind === 'leg');
  const lenOf = (f: typeof hyp) => Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y);
  const [l1, l2] = legs.map(lenOf);
  t('the two legs are equal', near(l1, l2, 1e-9), `${l1} vs ${l2}`);
  t('hypotenuse = leg * sqrt(2), so the angles are 45-45-90',
    near(lenOf(hyp), l1 * Math.SQRT2, 1e-9), `${lenOf(hyp)} vs ${l1 * Math.SQRT2}`);
  t('an air gap separates neighbouring prisms', lenOf(hyp) < Math.SQRT2);
  t('normals are unit length', faces.every(f => near(Math.hypot(f.n.x, f.n.y), 1, 1e-9)));
}

console.log('\n--- CASE 1: perpendicular into a leg -> TIR, exact 90 deg ---');
{
  const b = blank();
  put(b, 4, 4, { type: PieceType.PRISM, rotation: 0 });
  const r = traceBeam(b, { x: 4.5, y: 7.9 }, UP);

  const tir = r.events.find(e => e.kind === 'tir');
  t('total internal reflection occurs', !!tir);
  t('it happens at the hypotenuse', tir?.face === 'hypotenuse');
  t(`internal incidence is 45 deg (${tir?.incidenceDeg.toFixed(2)})`, near(tir?.incidenceDeg ?? 0, 45, 0.01));
  t('45 deg exceeds the 41.81 deg critical angle', (tir?.incidenceDeg ?? 0) > CRITICAL_ANGLE_DEG);
  t('exactly one TIR, no more', r.tirCount === 1, `got ${r.tirCount}`);

  t(`beam turns exactly 90 deg, UP -> LEFT (${directionDeg(r.direction).toFixed(2)} deg)`,
    near(r.direction.x, -1, 1e-6) && near(r.direction.y, 0, 1e-6),
    JSON.stringify(r.direction));

  // Two normal-incidence refractions at the legs, 4% each: 0.96^2 = 92.16%
  t(`surviving intensity is 92.2% (${(r.intensity * 100).toFixed(1)}%)`, near(r.intensity * 100, 92.16, 0.1));
  t('two refractions: in through one leg, out through the other', r.refractCount === 2, `got ${r.refractCount}`);
}

console.log('\n--- CASE 2: perpendicular into the hypotenuse -> double TIR, retroreflection ---');
{
  const b = blank();
  put(b, 4, 4, { type: PieceType.PRISM, rotation: 0 });
  // Hypotenuse normal at rotation 0 points up-right, so come in along down-left.
  const incoming = { x: -Math.SQRT1_2, y: Math.SQRT1_2 };
  // Enter off-centre. A ray through the hypotenuse midpoint lands exactly on
  // the right-angle apex, where the surface normal is undefined.
  const r = traceBeam(b, { x: 6.32, y: 2.08 }, incoming);

  t('two total internal reflections', r.tirCount === 2, `got ${r.tirCount}`);
  t('both TIRs are at the legs', r.events.filter(e => e.kind === 'tir').every(e => e.face === 'leg'));
  t('the beam comes straight back at the shooter',
    near(r.direction.x, -incoming.x, 1e-6) && near(r.direction.y, -incoming.y, 1e-6),
    JSON.stringify(r.direction));
  t(`retroreflected at 92.2% power (${(r.intensity * 100).toFixed(1)}%)`, near(r.intensity * 100, 92.16, 0.1));
}

console.log('\n--- CASE 3: 45 deg into the hypotenuse -> refracts twice, exits at 25.81 deg ---');
{
  const b = blank();
  // Rotation 180 turns the hypotenuse to face down, so a beam going UP meets
  // it at 45 degrees.
  put(b, 4, 4, { type: PieceType.PRISM, rotation: 180 });
  const r = traceBeam(b, { x: 4.5, y: 7.9 }, UP);

  const entry = r.events.find(e => e.kind === 'enter');
  const exit = r.events.find(e => e.kind === 'exit');

  t('the beam refracts into the glass', !!entry);
  t(`entry incidence is 45 deg (${entry?.incidenceDeg.toFixed(2)})`, near(entry?.incidenceDeg ?? 0, 45, 0.01));
  t('no total internal reflection at all', r.tirCount === 0, `got ${r.tirCount}`);
  t('the beam refracts a second time on the way out', !!exit);
  t(`internal incidence at the exit face is 16.87 deg (${exit?.incidenceDeg.toFixed(2)})`,
    near(exit?.incidenceDeg ?? 0, 16.87, 0.01));
  t('16.87 deg is below the critical angle, so light escapes',
    (exit?.incidenceDeg ?? 99) < CRITICAL_ANGLE_DEG);

  // Snell on the way out: sin(theta) = 1.5 * sin(16.87) -> 25.81 deg
  const outRel = angleBetween(r.direction, UP);
  t(`exit ray is deviated 25.81 deg off the original axis (${outRel.toFixed(2)})`, near(outRel, 25.81, 0.05));
  t('the exit direction is NOT axis-aligned, so it cannot be chained',
    Math.abs(r.direction.x) > 0.01 && Math.abs(r.direction.y) > 0.01, JSON.stringify(r.direction));

  t(`refraction keeps 91.1% of the power (${(r.intensity * 100).toFixed(1)}%)`, near(r.intensity * 100, 91.1, 0.2));
}

console.log('\n--- the lesson these three cases teach ---');
{
  const bTir = blank();
  put(bTir, 4, 4, { type: PieceType.PRISM, rotation: 0 });
  const tirRun = traceBeam(bTir, { x: 4.5, y: 7.9 }, UP);

  const bRef = blank();
  put(bRef, 4, 4, { type: PieceType.PRISM, rotation: 180 });
  const refRun = traceBeam(bRef, { x: 4.5, y: 7.9 }, UP);

  const gap = Math.abs(tirRun.intensity - refRun.intensity) * 100;
  t(`TIR and refraction differ by only ${gap.toFixed(1)}% in power, so "refraction is weak" is false`, gap < 2);
  t(`TIR gives an exact right angle (${angleBetween(tirRun.direction, UP).toFixed(4)} deg)`,
    near(angleBetween(tirRun.direction, UP), 90, 1e-6));
  t(`refraction gives an awkward angle you cannot aim (${angleBetween(refRun.direction, UP).toFixed(2)} deg)`,
    !near(angleBetween(refRun.direction, UP) % 90, 0, 1));
}

console.log('\n--- targets and robustness ---');
{
  const b = blank();
  put(b, 4, 0, { type: PieceType.KING, owner: Owner.AI });
  const r = traceBeam(b, { x: 4.5, y: 7.9 }, UP);
  t('a clear shot reaches the generator', r.hit?.piece.type === PieceType.KING);
  t('an unobstructed beam loses no power', near(r.intensity, 1, 1e-9));
}
{
  const b = blank();
  const r = traceBeam(b, { x: 4.5, y: 7.9 }, UP);
  t('an empty board lets the beam leave', r.end === 'board-exit');
}
{
  // Prisms arranged to bounce light at each other must still terminate.
  const b = blank();
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    if ((i + j) % 2 === 0) put(b, i, j, { type: PieceType.PRISM, rotation: (i * 90) % 360 });
  }
  const start = Date.now();
  const r = traceBeam(b, { x: 1.5, y: 7.9 }, UP);
  t(`a dense prism field terminates fast (${Date.now() - start}ms, ${r.events.length} events)`,
    Date.now() - start < 60 && r.events.length <= 48);
}
{
  // Every rotation must behave, and match the original game's TIR mapping.
  const expect: Record<number, { x: number; y: number }> = {
    0:   { x: -1, y: 0 }, // UP -> LEFT
    270: { x: 1, y: 0 }   // UP -> RIGHT
  };
  let ok = true;
  for (const rot of [0, 270]) {
    const b = blank();
    put(b, 4, 4, { type: PieceType.PRISM, rotation: rot });
    const r = traceBeam(b, { x: 4.5, y: 7.9 }, UP);
    if (!near(r.direction.x, expect[rot].x, 1e-6) || !near(r.direction.y, expect[rot].y, 1e-6)) ok = false;
  }
  t('TIR mapping matches the original game (rot 0 -> LEFT, rot 270 -> RIGHT)', ok);
}
{
  let crashed = 0;
  for (let n = 0; n < 500; n++) {
    const b = blank();
    for (let k = 0; k < 6; k++) {
      const x = Math.floor(Math.random() * 8);
      const y = Math.floor(Math.random() * 8);
      put(b, x, y, { type: PieceType.PRISM, rotation: Math.floor(Math.random() * 4) * 90 });
    }
    try {
      const r = traceBeam(b, { x: Math.random() * 8, y: 7.9 }, UP);
      if (!Number.isFinite(r.intensity) || !Number.isFinite(r.direction.x)) crashed++;
      if (r.segments.some(s => !Number.isFinite(s.to.x) || !Number.isFinite(s.to.y))) crashed++;
    } catch { crashed++; }
  }
  t('500 random prism fields produce no NaN and no crash', crashed === 0, `${crashed} bad`);
}

console.log('\n--- classroom mode: strike the slanted face and lose the shot ---');
{
  const b = blank();
  put(b, 4, 4, { type: PieceType.PRISM, rotation: 180 }); // hypotenuse faces the beam
  put(b, 4, 0, { type: PieceType.KING, owner: Owner.AI }); // sitting beyond it

  const physical = traceBeam(b, { x: 4.5, y: 7.9 }, UP);
  const classroom = traceBeam(b, { x: 4.5, y: 7.9 }, UP, { stopOnRefraction: true });

  t('physics mode lets the refracted beam keep travelling', physical.end !== 'dispersed', physical.end);
  t('classroom mode stops it at the slanted face', classroom.end === 'dispersed', classroom.end);
  t('classroom mode marks the leak stub for dashed drawing',
    classroom.segments.some(sg => sg.dispersed === true));
  t('the classroom leak is short', (() => {
    const stub = classroom.segments.find(sg => sg.dispersed);
    return !!stub && Math.hypot(stub.to.x - stub.from.x, stub.to.y - stub.from.y) <= 1.01;
  })());
  t('a dispersed shot hits nothing', classroom.hit === null);
  t('classroom mode still reports the physics honestly (45 deg entry)',
    near(classroom.events.find(e => e.kind === 'enter')?.incidenceDeg ?? 0, 45, 0.01));
}
{
  // A clean TIR shot must be untouched by classroom mode.
  const b = blank();
  put(b, 4, 4, { type: PieceType.PRISM, rotation: 0 }); // leg faces the beam
  const plain = traceBeam(b, { x: 4.5, y: 7.9 }, UP);
  const room = traceBeam(b, { x: 4.5, y: 7.9 }, UP, { stopOnRefraction: true });
  t('classroom mode never truncates a TIR path', room.end === plain.end && room.tirCount === 1, room.end);
  t('the TIR turn is still exactly 90 deg in classroom mode',
    near(angleBetween(room.direction, UP), 90, 1e-6));
}

console.log('\n--- DEMO tier must never kill the player ---');
{
  const { planTurn, bestShot } = require('../services/aiEngine');
  const { createBoard, findPiece } = require('../services/gameLogic');
  const { PieceType: PT, Owner: OW } = require('../types');

  const { fireBeam } = require('../services/gameLogic');

  /*
   * What matters is the shot the AI actually takes from where its head ends
   * up, not whether a lethal position existed somewhere on the board. Firing
   * for real is the only honest measure.
   */
  const firesKill = (level: any) => {
    let kills = 0;
    for (let n = 0; n < 400; n++) {
      // Build the board at the level being tested: core armour differs by tier,
      // and a hit on a two-hit core is not a kill.
      const b = createBoard({ prismCount: 3, blockCount: 2, difficulty: level });
      const plan = planTurn(b, 1 + (n % 3), level);
      const head = findPiece(plan.board, PT.SHOOTER, OW.AI);
      const shot = fireBeam(plan.board, head, OW.AI);
      if (shot?.hit?.piece.type === PT.KING && shot.hit.piece.owner === OW.PLAYER) kills++;
    }
    return kills;
  };

  const demoKills = firesKill('DEMO');
  const hardKills = firesKill('HARD');
  t(`DEMO fires 0 killing shots in 400 turns (got ${demoKills})`, demoKills === 0);
  t(`HARD fires ${hardKills} on comparable boards, so the test is meaningful`, hardKills > 0);
}




console.log('\n--- armoured cores on MODERATE and HARD ---');
{
  const { createBoard, coreHealthFor, findPiece, fireBeam } = require('../services/gameLogic');
  const { PieceType: PT, Owner: OW } = require('../types');

  t('DEMO cores fall to one hit',     coreHealthFor('DEMO') === 1);
  t('EASY cores fall to one hit',     coreHealthFor('EASY') === 1);
  t('MODERATE cores take two hits',   coreHealthFor('NORMAL') === 2);
  t('HARD cores take two hits',       coreHealthFor('HARD') === 2);

  for (const [level, expected] of [['EASY', 1], ['NORMAL', 2]] as const) {
    const b = createBoard({ prismCount: 2, blockCount: 2, difficulty: level });
    const mine = findPiece(b, PT.KING, OW.PLAYER)!;
    const theirs = findPiece(b, PT.KING, OW.AI)!;
    t(`${level}: both cores start on ${expected} hit${expected > 1 ? 's' : ''}`,
      b[mine.y][mine.x].health === expected && b[theirs.y][theirs.x].health === expected,
      `${b[mine.y][mine.x].health} / ${b[theirs.y][theirs.x].health}`);
  }

  // The AI must rate finishing a damaged core above scratching a fresh one.
  const { bestShot } = require('../services/aiEngine');
  const mk = (hp: number) => {
    const b = createBoard({ prismCount: 0, blockCount: 0, difficulty: 'HARD' });
    const pk = findPiece(b, PT.KING, OW.PLAYER)!;
    b[pk.y][pk.x] = { ...b[pk.y][pk.x], health: hp };
    return b;
  };
  const fresh = bestShot(mk(2), OW.AI);
  const wounded = bestShot(mk(1), OW.AI);
  t('a finishing shot outranks a first breach', wounded.value > fresh.value,
    `${wounded.value} vs ${fresh.value}`);
  t('only the finishing shot counts as a kill', wounded.kills && !fresh.kills,
    `${wounded.kills} / ${fresh.kills}`);
}



console.log('\n--- beam animation runs at constant speed ---');
{
  const { createBoard, findPiece, fireBeam } = require('../services/gameLogic');
  const { PieceType: PT3, Owner: OW3 } = require('../types');
  const { EMPTY_CELL: EC } = require('../services/gameLogic');

  const { beamDuration, beamPathLength } = require('../services/beamTiming');
  const blankB = () => Array.from({ length: 8 }, () => Array.from({ length: 8 }, EC));
  const lengthOf = (shot: any) => beamPathLength(shot.segments);

  // A short shot (block right in front) and a long one (clear run).
  const shortB = blankB();
  shortB[7][4] = { type: PT3.SHOOTER, owner: OW3.PLAYER, rotation: 0 };
  shortB[6][4] = { type: PT3.BLOCK, owner: OW3.NONE, rotation: 0, health: 2 };
  const shortShot = fireBeam(shortB, { x: 4, y: 7 }, OW3.PLAYER)!;

  const longB = blankB();
  longB[7][4] = { type: PT3.SHOOTER, owner: OW3.PLAYER, rotation: 0 };
  longB[0][4] = { type: PT3.KING, owner: OW3.AI, rotation: 0, health: 1 };
  const longShot = fireBeam(longB, { x: 4, y: 7 }, OW3.PLAYER)!;

  const shortLen = lengthOf(shortShot);
  const longLen = lengthOf(longShot);
  t('the long shot really is longer', longLen > shortLen * 3, `${shortLen.toFixed(1)} vs ${longLen.toFixed(1)}`);

  const sShort = shortLen / beamDuration(shortShot.segments);
  const sLong = longLen / beamDuration(longShot.segments);

  // Under the old fixed-duration timing these differed by the length ratio.
  t(`both travel at a comparable rate (${(sShort * 1000).toFixed(1)} vs ${(sLong * 1000).toFixed(1)} cells/s)`,
    Math.max(sShort, sLong) / Math.min(sShort, sLong) < 2.6);

  t('a very short shot still gets a visible minimum time',
    beamDuration(shortShot.segments) >= 60);
}

console.log(`\nTOTAL: ${pass} passed, ${fail} failed\n`);
process.exit(fail === 0 ? 0 : 1);
