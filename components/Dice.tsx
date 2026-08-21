import React, { useEffect, useState } from 'react';

/**
 * A real cube.
 *
 * The flat SVG die read as a static square no matter how hard it was shaken,
 * because a 2D card cannot show a tumble. This is six faces in CSS 3D space:
 * rolling spins the cube on two axes, and settling rotates the winning face
 * to camera.
 *
 * Only 1 to 3 are ever rolled, but a die missing half its faces looks wrong,
 * so all six are built and the opposite pairs still sum to seven.
 */

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[30, 30], [70, 70]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[30, 30], [70, 30], [50, 50], [30, 70], [70, 70]],
  6: [[30, 26], [70, 26], [30, 50], [70, 50], [30, 74], [70, 74]]
};

/** front, right, top, bottom, left, back — opposite faces sum to seven. */
const FACES: { value: number; transform: (h: number) => string }[] = [
  { value: 1, transform: h => `translateZ(${h}px)` },
  { value: 2, transform: h => `rotateY(90deg) translateZ(${h}px)` },
  { value: 3, transform: h => `rotateX(-90deg) translateZ(${h}px)` },
  { value: 4, transform: h => `rotateX(90deg) translateZ(${h}px)` },
  { value: 5, transform: h => `rotateY(-90deg) translateZ(${h}px)` },
  { value: 6, transform: h => `rotateY(180deg) translateZ(${h}px)` }
];

/** Cube rotation that brings a given face to camera. */
const SETTLE: Record<number, string> = {
  1: 'rotateX(-14deg) rotateY(-16deg)',
  2: 'rotateX(-14deg) rotateY(-90deg)',
  3: 'rotateX(90deg) rotateY(0deg)',
  4: 'rotateX(-90deg) rotateY(0deg)',
  5: 'rotateX(-14deg) rotateY(90deg)',
  6: 'rotateX(-14deg) rotateY(180deg)'
};

const Face: React.FC<{ value: number; half: number }> = ({ value, half }) => (
  <div
    className="absolute inset-0 rounded-[10%] border-2"
    style={{
      transform: FACES.find(f => f.value === value)!.transform(half),
      background: 'linear-gradient(150deg, #2E343D 0%, #1A1E24 60%, #12151A 100%)',
      borderColor: 'var(--color-rail-2)',
      boxShadow: 'inset 0 0 12px rgba(0,0,0,0.75)',
      backfaceVisibility: 'hidden'
    }}
  >
    <svg viewBox="0 0 100 100" className="w-full h-full">
      {PIPS[value].map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r="10" fill="#0A0B0D" />
          <circle cx={cx} cy={cy} r="8" fill="var(--color-brass-2)" />
          <circle cx={cx - 2} cy={cy - 2.5} r="2.6" fill="#fff" fillOpacity="0.45" />
        </g>
      ))}
    </svg>
  </div>
);

export const Dice = React.memo<{ value: number; rolling: boolean; onClick: () => void }>(
  ({ value, rolling, onClick }) => {
    const [face, setFace] = useState(value);

    useEffect(() => {
      if (!rolling) { setFace(value); return; }
      const id = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 70);
      return () => clearInterval(id);
    }, [rolling, value]);

    const size = 72;
    const half = size / 2;

    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={rolling ? 'Rolling' : `Roll for action points, showing ${value}`}
        className="relative outline-none focus-visible:ring-2 focus-visible:ring-brass rounded-sm"
        style={{ width: size, height: size, perspective: '420px' }}
      >
        <div
          className="relative w-full h-full"
          style={{
            transformStyle: 'preserve-3d',
            transform: rolling ? undefined : SETTLE[value] ?? SETTLE[1],
            transition: rolling ? undefined : 'transform 460ms cubic-bezier(.2,.9,.3,1.25)',
            animation: rolling ? 'dice-spin 420ms linear infinite' : undefined
          }}
        >
          {FACES.map(f => <Face key={f.value} value={f.value} half={half} />)}
        </div>

        {/* contact shadow on the bench */}
        <div
          className="absolute left-1/2 -translate-x-1/2 rounded-[50%] pointer-events-none"
          style={{
            bottom: -10, width: size * 0.8, height: 8,
            background: 'radial-gradient(ellipse, rgba(0,0,0,0.7), transparent 70%)'
          }}
        />
        <span className="sr-only">{rolling ? 'Rolling' : face}</span>
      </button>
    );
  }
);
Dice.displayName = 'Dice';
