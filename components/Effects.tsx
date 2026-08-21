import React from 'react';
import { GRID_SIZE, Owner } from '../types';
import { ShotResult, isAxisAligned } from '../services/gameLogic';
import { Vec, CRITICAL_ANGLE_DEG } from '../services/optics';

const pct = (v: number) => (v / GRID_SIZE) * 100;
const dist = (a: Vec, b: Vec) => Math.hypot(b.x - a.x, b.y - a.y);
const lerp = (a: Vec, b: Vec, t: number): Vec => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/**
 * The beam, drawn from the continuous ray trace.
 *
 * The whole lesson is visible here: a segment still running along a row or
 * column is carried by total internal reflection and is drawn as a solid
 * 633nm line. Once refraction has knocked it onto an odd angle it is drawn
 * dashed and cyan, because it can no longer be aimed.
 */
export const BeamOverlay = React.memo<{ shot: ShotResult | null; progress: number }>(({ shot, progress }) => {
  if (!shot || shot.segments.length === 0) return null;

  const total = shot.segments.reduce((sum, s) => sum + dist(s.from, s.to), 0);
  if (total <= 0) return null;
  const reveal = total * Math.min(1, Math.max(0, progress));

  let walked = 0;
  const drawn: { a: Vec; b: Vec; intensity: number; clean: boolean }[] = [];
  let head: Vec | null = null;

  for (const seg of shot.segments) {
    const l = dist(seg.from, seg.to);
    if (l <= 0) continue;
    if (walked >= reveal) break;
    const t = Math.min(1, (reveal - walked) / l);
    const b = lerp(seg.from, seg.to, t);
    const dir = { x: seg.to.x - seg.from.x, y: seg.to.y - seg.from.y };
    drawn.push({ a: seg.from, b, intensity: seg.intensity, clean: isAxisAligned(dir, 1e-4) });
    head = b;
    walked += l;
  }

  const shownEvents = shot.events.filter(e => {
    let d = 0;
    for (const seg of shot.segments) {
      d += dist(seg.from, seg.to);
      if (Math.hypot(seg.to.x - e.at.x, seg.to.y - e.at.y) < 1e-6) break;
    }
    return d <= reveal + 1e-6;
  });

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full absolute inset-0 pointer-events-none overflow-visible">
      <defs>
        <filter id="beamBloom" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="1.1" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {drawn.map((s, i) => {
        /*
         * Hue carries WHO fired. Solid versus dashed carries WHAT the light
         * did: a solid line is still on axis and lethal, a dashed one has been
         * refracted onto an angle you cannot aim. Keeping the two channels
         * separate means the physics still reads for either side.
         */
        const ally = shot.owner === Owner.PLAYER;
        const colour = ally ? 'var(--color-ally)' : 'var(--color-foe)';
        const core = ally ? 'var(--color-ally-hot)' : 'var(--color-foe-hot)';
        const x1 = pct(s.a.x), y1 = pct(s.a.y), x2 = pct(s.b.x), y2 = pct(s.b.y);
        return (
          <g key={i}>
            <line
              x1={x1} y1={y1} x2={x2} y2={y2}
              stroke={colour} strokeWidth={s.clean ? 3.4 : 2.0}
              strokeOpacity={0.30 * s.intensity} strokeLinecap="round"
              strokeDasharray={s.clean ? undefined : '1.6 1.9'}
              filter="url(#beamBloom)"
            />
            <line
              x1={x1} y1={y1} x2={x2} y2={y2}
              stroke={colour} strokeWidth={s.clean ? 1.9 : 1.2}
              strokeOpacity={0.55 * s.intensity} strokeLinecap="round"
              strokeDasharray={s.clean ? undefined : '1.6 1.9'}
              filter="url(#beamBloom)"
            />
            {/* incandescent core: the hottest, thinnest line down the middle */}
            <line
              x1={x1} y1={y1} x2={x2} y2={y2}
              stroke={core} strokeWidth={s.clean ? 0.62 : 0.42}
              strokeOpacity={0.95 * s.intensity} strokeLinecap="round"
              strokeDasharray={s.clean ? undefined : '1.6 1.9'}
            />
          </g>
        );
      })}

      {shownEvents.map((e, i) => {
        if (e.kind === 'tir') {
          return (
            <g key={`e${i}`}>
              <circle cx={pct(e.at.x)} cy={pct(e.at.y)} r="1.9" fill="none"
                stroke={shot.owner === Owner.PLAYER ? 'var(--color-ally-hot)' : 'var(--color-foe-hot)'} strokeWidth="0.45" strokeOpacity="0.9" />
              <circle cx={pct(e.at.x)} cy={pct(e.at.y)} r="0.7" fill="#FFE9E6" fillOpacity="0.95" />
            </g>
          );
        }
        if (e.kind === 'enter' || e.kind === 'exit') {
          return (
            <circle key={`e${i}`} cx={pct(e.at.x)} cy={pct(e.at.y)} r="1.2" fill="none"
              stroke="var(--color-refract)" strokeWidth="0.35" strokeOpacity="0.7"
              strokeDasharray="0.8 0.8" />
          );
        }
        return null;
      })}

      {head && progress < 1 && (
        <circle cx={pct(head.x)} cy={pct(head.y)} r="1.1" fill="#FFF4F2" filter="url(#beamBloom)" />
      )}
    </svg>
  );
});
BeamOverlay.displayName = 'BeamOverlay';

/** Readout strip: what the beam actually did, in instrument language. */
/**
 * Beam telemetry.
 *
 * Renders its frame even with no shot to report, showing dashes instead. An
 * element that appears and disappears between phases changes the height of the
 * column it sits in, which shoved the whole board up and down every turn.
 */
export const BeamReadout: React.FC<{ shot: ShotResult | null }> = ({ shot }) => {
  const clean = shot ? isAxisAligned(shot.direction, 1e-4) : false;
  const cells = shot
    ? [
        { k: 'TIR', v: String(shot.tirCount) },
        { k: 'REFRACT', v: String(shot.refractCount) },
        { k: 'POWER', v: `${(shot.intensity * 100).toFixed(1)}%` },
        { k: 'PATH', v: clean ? 'ON AXIS' : 'DEVIATED' }
      ]
    : [
        { k: 'TIR', v: '—' },
        { k: 'REFRACT', v: '—' },
        { k: 'POWER', v: '—' },
        { k: 'PATH', v: '—' }
      ];
  return (
    <div className="flex gap-px bench-panel">
      {cells.map(c => (
        <div key={c.k} className="px-3 py-1.5 min-w-[74px] text-center">
          <div className="label-engraved !text-[8px] !tracking-[0.2em]">{c.k}</div>
          <div className={`readout text-sm ${c.k === 'PATH' && !clean ? 'text-refract' : 'text-brass-2'}`}>{c.v}</div>
        </div>
      ))}
    </div>
  );
};

/** Generator failure: an expanding shock ring plus debris, not a cartoon puff. */
export const CoreBreach = React.memo(() => (
  <div className="absolute inset-0 pointer-events-none z-40 flex items-center justify-center">
    <div className="absolute w-[220%] h-[220%] rounded-full border-2 border-warn/70 animate-[ping_900ms_ease-out_2]" />
    <div className="absolute w-[130%] h-[130%] rounded-full bg-warn/25 blur-lg animate-pulse" />
    <div className="absolute w-1/2 h-1/2 rounded-full bg-white/85 blur-md" />
    {Array.from({ length: 10 }).map((_, i) => (
      <div
        key={i}
        className="absolute w-[3px] h-[3px] bg-warn rounded-full"
        style={{
          transform: `rotate(${i * 36}deg) translateX(${18 + (i % 3) * 8}px)`,
          opacity: 0.85,
          animation: `ping ${700 + i * 40}ms ease-out infinite`
        }}
      />
    ))}
  </div>
));
CoreBreach.displayName = 'CoreBreach';

/** Beam dump taking a hit: sparks at the absorber face. */
export const DumpImpact = React.memo(() => (
  <div className="absolute inset-0 pointer-events-none z-30 flex items-center justify-center">
    <div className="absolute w-2/3 h-2/3 rounded-full bg-hene/30 blur-md animate-pulse" />
    {Array.from({ length: 6 }).map((_, i) => (
      <div
        key={i}
        className="absolute w-[2px] h-[2px] bg-hene rounded-full"
        style={{
          transform: `rotate(${i * 60 + 20}deg) translateX(${10 + (i % 2) * 6}px)`,
          animation: `ping ${500 + i * 60}ms ease-out infinite`
        }}
      />
    ))}
  </div>
));
DumpImpact.displayName = 'DumpImpact';

export const CRITICAL_ANGLE = CRITICAL_ANGLE_DEG;
