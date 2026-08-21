import React, { useMemo } from 'react';

/**
 * Dust in the laser path. Seeded once with useMemo -- generating these inline
 * during render re-randomised every mote on every re-render, including the
 * once-per-second clock tick.
 */
export const Particles = React.memo<{ count?: number }>(({ count = 14 }) => {
  const motes = useMemo(
    () => Array.from({ length: count }, () => ({
      left: `${Math.random() * 100}%`,
      top: `${40 + Math.random() * 60}%`,
      delay: `${Math.random() * 14}s`,
      size: `${1 + Math.random() * 2}px`
    })),
    [count]
  );
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-25">
      {motes.map((m, i) => (
        <div key={i} className="mote"
          style={{ left: m.left, top: m.top, animationDelay: m.delay, width: m.size, height: m.size }} />
      ))}
    </div>
  );
});
Particles.displayName = 'Particles';
