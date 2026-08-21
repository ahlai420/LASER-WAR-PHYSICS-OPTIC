import React from 'react';
import { Board, Owner, PieceType } from '../types';
import { findPiece } from '../services/gameLogic';

/**
 * Generator integrity readout for both sides.
 *
 * On MODERATE and HARD a core survives two breaches, so the match no longer
 * turns on a single shot and the player needs to see how much shielding is
 * left on each side. Rendered as a pair of instrument gauges beside the bench.
 */

interface Props {
  board: Board;
  maxHealth: number;
  nickname: string;
}

const Gauge: React.FC<{
  label: string;
  sub: string;
  health: number;
  max: number;
  tint: string;
  hot: string;
  compact?: boolean;
}> = ({ label, sub, health, max, tint, hot, compact }) => {
  const destroyed = health <= 0;
  const critical = !destroyed && health === 1 && max > 1;

  return (
    <div
      className={`bench-panel w-full ${compact ? 'px-2 py-1.5' : 'px-3 py-2.5'}`}
      style={{ borderLeft: `3px solid ${destroyed ? 'var(--color-engrave)' : tint}` }}
    >
      {/* Compact form puts the label, bars and status on one line: on a phone
          the full-size gauges ate more height than the board could spare. */}
      <div className={compact ? 'flex items-center gap-2' : ''}>
        <div className={compact ? 'flex items-center gap-2 shrink-0' : 'flex items-baseline justify-between gap-2'}>
          <span className="label-engraved !text-[9px] whitespace-nowrap"
            style={{ color: destroyed ? undefined : tint }}>
            {label}
          </span>
          {!compact && <span className="readout !text-[9px] text-engrave truncate max-w-[9rem]">{sub}</span>}
        </div>

      {/* segmented shielding: one bar per remaining hit */}
      <div className={`flex gap-1 ${compact ? 'flex-1 min-w-0' : 'mt-2'}`} role="img"
        aria-label={`${label} generator: ${Math.max(0, health)} of ${max} hits remaining`}>
        {Array.from({ length: max }, (_, i) => {
          const lit = i < health;
          return (
            <div
              key={i}
              className={`flex-1 rounded-[1px] ${compact ? 'h-2' : 'h-2.5'}`}
              style={{
                background: lit ? tint : '#14161A',
                boxShadow: lit ? `0 0 8px ${tint}, inset 0 1px 0 ${hot}` : 'inset 0 0 4px rgba(0,0,0,0.9)',
                border: `1px solid ${lit ? hot : '#2B2F36'}`,
                animation: lit && critical ? 'core-breathe 0.6s ease-in-out infinite' : undefined
              }}
            />
          );
        })}
      </div>

        <div className={`readout !text-[9px] ${compact ? 'shrink-0 whitespace-nowrap' : 'mt-1.5'}`}
          style={{ color: destroyed ? 'var(--color-engrave)' : critical ? 'var(--color-warn)' : tint }}>
          {destroyed
            ? (compact ? 'DOWN' : 'DESTROYED')
            : critical
              ? (compact ? 'CRITICAL' : 'SHIELDING FAILING')
              : `${health}/${max}`}
        </div>
      </div>
    </div>
  );
};

export const CoreStatus = React.memo<Props & { compact?: boolean }>(({ board, maxHealth, nickname, compact }) => {
  const mine = findPiece(board, PieceType.KING, Owner.PLAYER);
  const theirs = findPiece(board, PieceType.KING, Owner.AI);
  const myHp = mine ? board[mine.y][mine.x].health ?? 1 : 0;
  const theirHp = theirs ? board[theirs.y][theirs.x].health ?? 1 : 0;

  return (
    <div className={`w-full ${compact ? 'space-y-1' : 'space-y-2'}`}>
      <Gauge
        label={compact ? 'ENEMY' : 'Hostile power'} sub="AI Core"
        health={theirHp} max={maxHealth} compact={compact}
        tint="var(--color-foe)" hot="var(--color-foe-hot)"
      />
      <Gauge
        label={compact ? 'YOU' : 'Your power'} sub={nickname || 'You'}
        health={myHp} max={maxHealth} compact={compact}
        tint="var(--color-ally)" hot="var(--color-ally-hot)"
      />
    </div>
  );
});
CoreStatus.displayName = 'CoreStatus';
