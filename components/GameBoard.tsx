import React, { useCallback, useMemo } from 'react';
import { Board, GRID_SIZE, Owner, Phase, PieceType, Position } from '../types';
import { isPathClear, homeRow, ShotResult } from '../services/gameLogic';
import { BoardCell } from './BoardCell';
import { BeamOverlay } from './Effects';
import { Explosion, InteractionMode, Selection } from '../state/gameReducer';

interface Props {
  board: Board;
  selected: Selection | null;
  interactionMode: InteractionMode;
  actionPoints: number;
  phase: Phase;
  turnOwner: Owner;
  aimUsed: boolean;
  beam: ShotResult | null;
  beamProgress: number;
  explosions: Explosion[];
  explodingKing: Owner | null;
  onSelect: (x: number, y: number) => void;
  onPrismAction: (action: 'MOVE' | 'ROTATE') => void;
  onRotate: (deg: number) => void;
}

const COLS = Array.from({ length: GRID_SIZE }, (_, i) => String.fromCharCode(65 + i));

export const GameBoard: React.FC<Props> = ({
  board, selected, interactionMode, actionPoints, phase, turnOwner,
  aimUsed, beam, beamProgress, explosions, explodingKing,
  onSelect, onPrismAction, onRotate
}) => {
  const moveTargets = useMemo(() => {
    const set = new Set<string>();
    if (interactionMode !== 'MOVE' || !selected) return set;
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (board[y][x].type !== PieceType.EMPTY) continue;
        const dist = Math.abs(x - selected.x) + Math.abs(y - selected.y);
        const linear = x === selected.x || y === selected.y;
        if (linear && dist > 0 && dist <= actionPoints && isPathClear(board, selected, { x, y })) {
          set.add(`${x},${y}`);
        }
      }
    }
    return set;
  }, [board, selected, interactionMode, actionPoints]);

  const aimTargets = useMemo(() => {
    const set = new Set<string>();
    if (phase !== Phase.SHOOT || turnOwner !== Owner.PLAYER || aimUsed) return set;
    const row = homeRow(Owner.PLAYER);
    for (let x = 0; x < GRID_SIZE; x++) {
      if (board[row][x].type === PieceType.EMPTY) set.add(`${x},${row}`);
    }
    return set;
  }, [board, phase, turnOwner, aimUsed]);

  const explosionAt = useCallback(
    (x: number, y: number) => explosions.find(e => e.x === x && e.y === y)?.type ?? null,
    [explosions]
  );

  return (
    <div className="relative">
      {/* column and row engraving, as on a breadboard edge */}
      <div className="absolute -top-5 left-0 right-0 flex justify-around label-engraved !text-[9px] pointer-events-none">
        {COLS.map(c => <span key={c}>{c}</span>)}
      </div>
      <div className="absolute -left-5 top-0 bottom-0 flex flex-col justify-around label-engraved !text-[9px] pointer-events-none">
        {Array.from({ length: GRID_SIZE }, (_, i) => <span key={i}>{GRID_SIZE - i}</span>)}
      </div>

      <div
        className="relative w-[min(97vw,68vh)] md:w-[min(64vw,86vh)] aspect-square rounded-sm
          bg-[#1e1e1e] border-4 border-[#424242] shadow-[0_0_50px_rgba(0,0,0,0.8)]
          transition-all duration-300 overflow-visible"
        style={{ boxShadow: '0 24px 60px rgba(0,0,0,0.7), inset 0 0 90px rgba(0,0,0,0.55)' }}
      >
        {/* midline: the two home rows face each other across it */}
        <div className="absolute left-0 right-0 top-1/2 h-px bg-brass/12 pointer-events-none" />

        <div
          role="grid"
          aria-label="Optical bench"
          className="absolute inset-0 grid"
          style={{
            gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
            gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`
          }}
        >
          {board.map((row, y) =>
            row.map((cell, x) => {
              const isSelected = selected?.x === x && selected?.y === y;
              return (
                <BoardCell
                  key={`${x}-${y}`}
                  x={x} y={y}
                  type={cell.type} owner={cell.owner}
                  rotation={cell.rotation} health={cell.health}
                  isSelected={isSelected}
                  isMoveTarget={moveTargets.has(`${x},${y}`)}
                  isAimTarget={aimTargets.has(`${x},${y}`)}
                  showMenu={isSelected && interactionMode === 'MENU'}
                  showRotate={isSelected && interactionMode === 'ROTATE'}
                  explosion={explosionAt(x, y)}
                  isExplodingKing={cell.type === PieceType.KING && explodingKing === cell.owner}
                  onSelect={onSelect}
                  onPrismAction={onPrismAction}
                  onRotate={onRotate}
                />
              );
            })
          )}
        </div>

        <div className="absolute inset-0 pointer-events-none">
          <BeamOverlay shot={beam} progress={beamProgress} />
        </div>
      </div>
    </div>
  );
};
