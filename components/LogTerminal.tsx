import React from 'react';
import { LogEntry } from '../types';

const stamp = (at: number) => new Date(at).toLocaleTimeString([], { hour12: false });

/**
 * Event log, built as a phosphor instrument readout rather than a list of
 * text: a recessed CRT panel with a bezel, scanlines, a curved corner sweep
 * and a live indicator lamp.
 *
 * Rows carry their own timestamps rather than rendering "now" at paint time.
 */
export const LogTerminal = React.memo<{ logs: LogEntry[]; rows?: number; compact?: boolean }>(
  ({ logs, rows = 5, compact }) => {
    const slots = Array.from({ length: rows }, (_, i) => logs[i]);

    return (
      <div className="crt-bezel w-full">
        {!compact && (
          <div className="flex items-center justify-between px-2 pt-1.5 pb-1">
            <span className="label-engraved !text-[8px] !text-[#C2B280]/70">Event log</span>
            <span className="flex items-center gap-1.5">
              <span className="label-engraved !text-[7px] !text-[#C2B280]/40">live</span>
              <span className="crt-lamp" />
            </span>
          </div>
        )}

        <div className={`crt-screen ${compact ? 'px-2 py-1' : 'px-2 py-1.5'}`}>
          {/* sweep: a slow bar of light crossing the phosphor */}
          <span className="crt-sweep" aria-hidden="true" />

          <div className="relative z-10 space-y-0.5">
            {slots.map((e, i) => (
              <div key={e?.id ?? `slot-${i}`} className="flex gap-2 items-baseline h-[15px] overflow-hidden">
                {e ? (
                  <>
                    <span className="crt-text !text-[#10B981] shrink-0 select-none" aria-hidden="true">
                      {i === 0 ? '>' : ' '}
                    </span>
                    {!compact && (
                      <span className="crt-text !text-[9px] !text-[#4B5320] shrink-0">{stamp(e.at)}</span>
                    )}
                    <span className={`crt-text truncate ${i === 0 ? '!text-[#34D399]' : '!text-[#10B981]/70'}`}>
                      {e.text}
                    </span>
                  </>
                ) : (
                  <span className="crt-text !text-[#10B981]/15 select-none">· · · · · ·</span>
                )}
              </div>
            ))}
          </div>

          {/* scanlines and glass curvature sit above the text */}
          <span className="crt-scanlines" aria-hidden="true" />
          <span className="crt-glass" aria-hidden="true" />
        </div>
      </div>
    );
  }
);
LogTerminal.displayName = 'LogTerminal';
