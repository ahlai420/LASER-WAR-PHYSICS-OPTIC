import React from 'react';
import { CRITICAL_ANGLE_DEG, PRISM_GAP } from '../services/optics';

/**
 * SIGNATURE ELEMENT.
 *
 * A goniometer is the rotation stage an optics bench uses to set a component's
 * angle precisely. Here it is both the rotation control and the lesson: the
 * dial is marked with the 41.81 degree critical angle, so the threshold the
 * whole game turns on is visible while the student is setting the angle.
 *
 * Each detent shows the prism as it will actually sit, not just a number. An
 * angle label alone is unreadable: "90 degrees" tells a student nothing about
 * which way the faces will end up pointing, which is the only thing they need
 * in order to plan a shot. Colours match the prism on the bench exactly --
 * pale legs are the faces that give total internal reflection, the cyan
 * hypotenuse is the face light leaks through.
 */

const G = PRISM_GAP * 100;
const TRI = `${G},${100 - G} ${G},${G} ${100 - G},${100 - G}`;

/** The prism as it will sit at `deg`, small enough to read inside a detent. */
const DetentPrism: React.FC<{ deg: number; dim?: boolean }> = ({ deg, dim }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible" aria-hidden="true">
    <defs>
      <linearGradient id={`gs${deg}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FF5A4E" /><stop offset="35%" stopColor="#FFD34E" />
        <stop offset="65%" stopColor="#5BE08A" /><stop offset="100%" stopColor="#6AA8FF" />
      </linearGradient>
    </defs>
    <g transform={`rotate(${deg} 50 50)`} opacity={dim ? 0.32 : 1}>
      <polygon points={TRI} fill="#D6DEE6" fillOpacity="0.12" />
      {/* the two legs: strike these and the beam reflects a clean 90 degrees */}
      <line x1={G} y1={100 - G} x2={G} y2={G}
        stroke="#FFFFFF" strokeWidth="8" strokeOpacity="0.92" strokeLinecap="round" />
      <line x1={G} y1={100 - G} x2={100 - G} y2={100 - G}
        stroke="#FFFFFF" strokeWidth="8" strokeOpacity="0.92" strokeLinecap="round" />
      {/* the hypotenuse: spectrum marks the face light leaks through */}
      <line x1={G} y1={G} x2={100 - G} y2={100 - G}
        stroke={`url(#gs${deg})`} strokeWidth="8" strokeOpacity="1" strokeLinecap="round" />
    </g>
  </svg>
);
export const Goniometer: React.FC<{
  rotation: number;
  onSelect: (deg: number) => void;
  disabled?: boolean;
}> = ({ rotation, onSelect, disabled }) => {
  const current = ((rotation % 360) + 360) % 360;
  const detents = [0, 90, 180, 270];

  return (
    <div
      className="absolute z-50 pointer-events-none"
      style={{ left: '-75%', top: '-75%', width: '250%', height: '250%' }}
    >
      <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible">
        {/* stage ring */}
        <circle cx="100" cy="100" r="78" fill="rgba(12,14,17,0.82)" stroke="var(--color-rail-2)" strokeWidth="1.4" />
        <circle cx="100" cy="100" r="66" fill="none" stroke="var(--color-rail)" strokeWidth="0.8" />

        {/* calibration ticks every 15 degrees, longer every 45 */}
        {Array.from({ length: 24 }).map((_, i) => {
          const a = i * 15;
          const major = a % 45 === 0;
          const r1 = major ? 62 : 68;
          const rad = ((a - 90) * Math.PI) / 180;
          return (
            <line
              key={a}
              x1={100 + r1 * Math.cos(rad)} y1={100 + r1 * Math.sin(rad)}
              x2={100 + 74 * Math.cos(rad)} y2={100 + 74 * Math.sin(rad)}
              stroke="var(--color-engrave)" strokeWidth={major ? 1.2 : 0.6}
              strokeOpacity={major ? 0.9 : 0.5}
            />
          );
        })}

        {/* the critical angle, marked on the dial where the student sets angles */}
        {[CRITICAL_ANGLE_DEG, -CRITICAL_ANGLE_DEG].map((a, i) => {
          const rad = ((a - 90) * Math.PI) / 180;
          return (
            <line
              key={i}
              x1={100 + 58 * Math.cos(rad)} y1={100 + 58 * Math.sin(rad)}
              x2={100 + 78 * Math.cos(rad)} y2={100 + 78 * Math.sin(rad)}
              stroke="var(--color-warn)" strokeWidth="1.4" strokeOpacity="0.95"
            />
          );
        })}
        <text x="100" y="20" textAnchor="middle" fill="var(--color-warn)"
          style={{ font: '600 8px var(--font-display)', letterSpacing: '1.4px' }}>
          θc {CRITICAL_ANGLE_DEG.toFixed(2)}°
        </text>

        {/* needle at the current setting */}
        <g style={{ transformOrigin: '100px 100px', animation: 'needle-settle 220ms ease-out' }}
           transform={`rotate(${current} 100 100)`}>
          <line x1="100" y1="100" x2="100" y2="34" stroke="var(--color-brass-2)" strokeWidth="1.6" />
          <circle cx="100" cy="34" r="3" fill="var(--color-brass-2)" />
        </g>
        <circle cx="100" cy="100" r="4" fill="var(--color-rail-2)" stroke="var(--color-brass)" strokeWidth="1" />
      </svg>

      {/* the four settable positions, as knurled detent buttons on the ring */}
      {detents.map(deg => {
        const rad = ((deg - 90) * Math.PI) / 180;
        const isCurrent = deg === current;
        return (
          <button
            key={deg}
            disabled={disabled || isCurrent}
            aria-label={`Set prism to ${deg} degrees`}
            aria-pressed={isCurrent}
            onClick={e => { e.stopPropagation(); onSelect(deg); }}
            className={`absolute pointer-events-auto machined knurled rounded-sm transition-all
              ${isCurrent
                ? 'bg-bench text-engrave cursor-default'
                : 'bg-rail hover:bg-rail-2 text-brass-2 hover:scale-110'}`}
            title={`${deg}° — pale edges reflect, blue edge leaks`}
            style={{
              width: '27%', height: '27%',
              left: `${50 + 38 * Math.cos(rad) - 13.5}%`,
              top: `${50 + 38 * Math.sin(rad) - 13.5}%`
            }}
          >
            <span className="flex flex-col items-center justify-center w-full h-full p-[7%] gap-[2px]">
              <span className="flex-1 min-h-0 w-full">
                <DetentPrism deg={deg} dim={isCurrent} />
              </span>
              <span className="readout text-[8px] leading-none shrink-0">{deg}°</span>
            </span>
          </button>
        );
      })}
    </div>
  );
};
