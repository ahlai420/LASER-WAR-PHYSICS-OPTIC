import React from 'react';
import { Zap } from 'lucide-react';
import { Owner } from '../types';
import { PRISM_GAP } from '../services/optics';

/**
 * Pieces are drawn as optical bench hardware rather than game tokens: a real
 * prism, a real beam dump, a laser head in a kinematic mount. The board is the
 * breadboard they are bolted to.
 */

const G = PRISM_GAP * 100; // the physics gap, in the 0-100 viewBox

/**
 * 45-45-90 prism. The outline matches the traced geometry exactly, so what the
 * student sees is what the ray tracer intersects.
 */
export const Prism = React.memo<{ owner: Owner; rotation: number; dim?: boolean }>(({ rotation, dim }) => {
  const uid = React.useId();
  const pts = `${G},${100 - G} ${G},${G} ${100 - G},${100 - G}`;
  return (
    <div className="w-full h-full p-[6%]">
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <defs>
          {/*
           * Neutral silver, deliberately NOT blue. Prisms belong to nobody, so
           * they must not share a hue with either side -- when the glass was
           * cyan it read as the player's, and the faction contrast collapsed.
           */}
          {/* V3 glass: plain translucent steel, belongs to neither side. */}
          <linearGradient id={`glass${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%"   stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="60%"  stopColor="#A3A3A3" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
          </linearGradient>
          {/*
           * The face that splits light gets a spectrum, which no faction owns
           * and which says "refraction" on sight.
           */}
          <linearGradient id={`spec${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%"   stopColor="#FF5A4E" />
            <stop offset="35%"  stopColor="#FFD34E" />
            <stop offset="65%"  stopColor="#5BE08A" />
            <stop offset="100%" stopColor="#6AA8FF" />
          </linearGradient>
          <filter id={`gl${uid}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.4" />
          </filter>
        </defs>

        <g transform={`rotate(${rotation} 50 50)`} opacity={dim ? 0.35 : 1}>
          {/* shadow cast onto the bench */}
          <polygon points={pts} fill="#000" opacity="0.5" transform="translate(3,4)" filter={`url(#gl${uid})`} />
          {/* glass body */}
          <polygon points={pts} fill={`url(#glass${uid})`} stroke="#A3A3A3" strokeWidth="2" strokeOpacity="0.85" />
          {/* legs: polished mirror faces, bright steel */}
          <line x1={G} y1={100 - G} x2={G} y2={G} stroke="#E5E5E5" strokeWidth="3" strokeOpacity="0.9" strokeLinecap="round" />
          <line x1={G} y1={100 - G} x2={100 - G} y2={100 - G} stroke="#E5E5E5" strokeWidth="3" strokeOpacity="0.9" strokeLinecap="round" />
          {/*
           * The hypotenuse still gets a spectral edge. It is not a faction
           * colour, and it is the only on-board cue for which face reflects
           * and which face leaks -- the whole lesson. Swap the stroke to
           * "#6E7376" for a plain V3 look if it is not wanted.
           */}
          <line x1={G} y1={G} x2={100 - G} y2={100 - G} stroke={`url(#spec${uid})`} strokeWidth="3.2" strokeOpacity="0.9" strokeLinecap="round" />
          {/* specular glint */}
          <line x1={G + 10} y1={100 - G - 8} x2={G + 10} y2={G + 22} stroke="#ffffff" strokeWidth="1.6" strokeOpacity="0.3" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
});
Prism.displayName = 'Prism';

/**
 * Beam dump: the matte absorber used on a real bench to terminate a beam.
 * Cracks after the first hit and fails on the second.
 */
export const Block = React.memo<{ health?: number }>(({ health = 2 }) => {
  const cracked = health <= 1;
  return (
    <div className="w-full h-full p-[8%]">
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {/*
         * A beam dump is meant to absorb light, but drawing it near-black on a
         * near-black bench made it disappear. It now reads as a machined steel
         * block: pale bevelled housing, dark absorbing throat, hazard chevrons.
         * Neutral warm grey, so it is never mistaken for either faction.
         */}
        <rect x="5" y="5" width="90" height="90" rx="3" fill="#424242" stroke="#616161" strokeWidth="3" />
        <rect x="10" y="10" width="80" height="80" rx="2" fill="#1A1A1A" stroke="#757575" strokeWidth="1.6" />
        {/* absorber fins, lit from above so the ridges catch the light */}
        {[20, 31, 42, 53, 64, 75].map(y => (
          <line key={y} x1="15" y1={y} x2="85" y2={y} stroke="#05070A" strokeWidth="6" strokeOpacity="0.95" />
        ))}
        {[20, 31, 42, 53, 64, 75].map(y => (
          <line key={`h${y}`} x1="15" y1={y - 3.1} x2="85" y2={y - 3.1} stroke="#75757580" strokeWidth="1.6" />
        ))}
        {/* hazard chevrons on the top edge */}
        {[0, 1, 2, 3, 4].map(i => (
          <path key={`c${i}`} d={`M${14 + i * 15},9 l6,-4 l6,4`} fill="none"
            stroke="#EAB308" strokeWidth="1.5" strokeOpacity="0.6" />
        ))}
        {/* mounting bolts */}
        {[[13, 13], [87, 13], [13, 87], [87, 87]].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="3.4" fill="#757575" stroke="#0A0A0A" strokeWidth="0.9" />
        ))}
        {cracked && (
          <g stroke="var(--color-warn)" strokeWidth="1.8" strokeOpacity="0.95" fill="none">
            <path d="M28,20 L46,50 L34,58 L58,84" />
            <path d="M46,50 L70,38" />
          </g>
        )}
      </svg>
    </div>
  );
});
Block.displayName = 'Block';

/** Power core: the generator each side has to protect. */
/**
 * V3 hardware, restored for the competition build.
 *
 * Kept deliberately flat and iconic: a bordered box with a bolt, a turret with
 * a white emitter. The detailed instrument renderings that replaced these read
 * better up close but did not match the version the judges saw.
 *
 * `critical` is still honoured -- an armoured core that has taken a hit pulses
 * fast instead of slow.
 */
export const PowerSupplyPiece = React.memo<{ owner: Owner; critical?: boolean }>(({ owner, critical }) => {
  const ally = owner === Owner.PLAYER;
  return (
    <div className="w-full h-full p-1 flex items-center justify-center relative group">
      <div
        className={`absolute inset-0 rounded-sm opacity-30 ${ally ? 'bg-emerald-500' : 'bg-red-600'}`}
        style={{ animation: `core-pulse ${critical ? '0.6s' : '3.2s'} cubic-bezier(0.4, 0, 0.6, 1) infinite` }}
      />
      <div className={`relative z-10 w-3/4 h-3/4 border-2 flex items-center justify-center shadow-lg
        ${ally ? 'border-emerald-500 bg-emerald-900/80' : 'border-red-500 bg-red-900/80'}`}>
        <Zap size={24} strokeWidth={0}
          className={`drop-shadow-lg ${ally ? 'text-emerald-400 fill-emerald-400' : 'text-red-500 fill-red-500'}`} />
      </div>
      <div className={`absolute -bottom-1 text-[6px] font-black tracking-widest text-black px-1 rounded-sm
        ${ally ? 'bg-emerald-500' : 'bg-red-500'}`}>PWR</div>
    </div>
  );
});
PowerSupplyPiece.displayName = 'PowerSupplyPiece';

export const ShooterPiece = React.memo<{ owner: Owner; rotation: number }>(({ owner, rotation }) => {
  const ally = owner === Owner.PLAYER;
  return (
    <div className="w-full h-full flex items-center justify-center relative transition-transform duration-300"
      style={{ transform: `rotate(${rotation}deg)` }}>
      <div className={`w-8 h-10 rounded-t-sm border-2 flex flex-col items-center relative z-10 shadow-lg
        ${ally ? 'bg-emerald-900 border-emerald-500' : 'bg-red-900 border-red-500'}`}>
        <div className="w-1 h-3 bg-white animate-pulse mt-1 shadow-[0_0_5px_white]" />
        <div className="w-6 h-px bg-black/50 mt-1" />
        <div className="w-6 h-px bg-black/50 mt-1" />
        <div className="w-6 h-px bg-black/50 mt-1" />
        <div className="mt-auto mb-1 text-[6px] text-white/80 font-bold tracking-tighter">LASER</div>
      </div>
      <div className={`absolute bottom-1 w-10 h-2 blur-sm opacity-50 ${ally ? 'bg-emerald-500' : 'bg-red-500'}`} />
    </div>
  );
});
ShooterPiece.displayName = 'ShooterPiece';
