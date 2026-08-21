/**
 * Beam travel timing, in one place.
 *
 * The trace once ran for a fixed duration regardless of distance, so a shot
 * that stopped at a block one cell away crawled while a full-board shot flew.
 * Timing by distance fixes that -- but only if the floor stays small enough
 * that it rarely binds, otherwise short shots are slow all over again.
 *
 * Exported so the animation and its test read the same numbers and cannot
 * drift apart.
 */
export const BEAM_MS_PER_CELL = 62;
export const BEAM_MIN_MS = 60;
export const BEAM_MAX_MS = 1600;

export interface BeamSegmentLike {
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export const beamPathLength = (segments: BeamSegmentLike[]): number =>
  segments.reduce(
    (sum, s) => sum + Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y),
    0
  );

export const beamDuration = (segments: BeamSegmentLike[]): number =>
  Math.max(BEAM_MIN_MS, Math.min(BEAM_MAX_MS, beamPathLength(segments) * BEAM_MS_PER_CELL));
