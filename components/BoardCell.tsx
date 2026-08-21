import React from 'react';
import { Move, RotateCw } from 'lucide-react';
import { PieceType, Owner, GRID_SIZE } from '../types';
import { Prism, Block, PowerSupplyPiece, ShooterPiece } from './Pieces';
import { CoreBreach, DumpImpact } from './Effects';
import { Goniometer } from './Goniometer';

export interface BoardCellProps {
  x: number;
  y: number;
  /** Primitives, not the cell object: the board is cloned every turn, so
   *  object identity always changes and would defeat memoisation. */
  type: PieceType;
  owner: Owner;
  rotation: number;
  health?: number;

  isSelected: boolean;
  isMoveTarget: boolean;
  isAimTarget: boolean;
  showMenu: boolean;
  showRotate: boolean;
  explosion: 'generic' | 'block' | null;
  isExplodingKing: boolean;

  onSelect: (x: number, y: number) => void;
  onPrismAction: (action: 'MOVE' | 'ROTATE') => void;
  onRotate: (deg: number) => void;
}

const BoardCellBase: React.FC<BoardCellProps> = ({
  x, y, type, owner, rotation, health,
  isSelected, isMoveTarget, isAimTarget, showMenu, showRotate,
  explosion, isExplodingKing,
  onSelect, onPrismAction, onRotate
}) => {
  const interactive = isMoveTarget || isAimTarget || type !== PieceType.EMPTY;
  /*
   * The dial and the action menu spill over neighbouring cells. The wrapper
   * they sit in carries a `transform`, and a transform creates its own
   * stacking context -- which traps their z-index inside this cell. Cells
   * later in the grid then paint straight over them and swallow the clicks.
   * Raising the whole cell while an overlay is open is what actually fixes it.
   */
  const raised = showRotate || showMenu;
  const menuBelow = y < 2;
  const menuFlipX = x >= GRID_SIZE - 2;

  return (
    <div
      role="gridcell"
      tabIndex={interactive ? 0 : -1}
      aria-label={`${String.fromCharCode(65 + x)}${GRID_SIZE - y}`}
      onClick={() => onSelect(x, y)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(x, y); }
      }}
      style={raised ? { zIndex: 60 } : undefined}
      className={`relative transition-colors duration-150 outline-none
        ${isSelected ? 'bg-brass/8' : ''}
        ${isMoveTarget ? 'cursor-pointer hover:bg-brass/10' : ''}
        ${isAimTarget ? 'cursor-crosshair hover:bg-hene/12' : ''}`}
    >
      {/* engraved cell boundary */}
      <div className="absolute inset-0 border-r border-b border-white/[0.045] pointer-events-none" />
      {/* M6 mounting hole at the cell corner, as on a real breadboard */}
      <div className="absolute -right-[2px] -bottom-[2px] w-[4px] h-[4px] rounded-full bg-black/70 ring-[0.5px] ring-white/10 pointer-events-none" />

      {isSelected && (
        <>
          <div className="absolute inset-0 border border-brass/60 pointer-events-none" />
          {[['left-0 top-0', 'border-l border-t'], ['right-0 top-0', 'border-r border-t'],
            ['left-0 bottom-0', 'border-l border-b'], ['right-0 bottom-0', 'border-r border-b']].map(([pos, edge]) => (
            <div key={pos} className={`absolute ${pos} w-2 h-2 ${edge} border-brass-2 pointer-events-none`} />
          ))}
        </>
      )}

      {isMoveTarget && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-1.5 h-1.5 rounded-full bg-brass-2/80" />
          <div className="absolute w-4 h-4 rounded-full border border-brass/40 animate-ping" />
        </div>
      )}

      {isAimTarget && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-3 h-px bg-hene/70" />
          <div className="absolute h-3 w-px bg-hene/70" />
        </div>
      )}

      <div className="absolute inset-0">
        {type === PieceType.PRISM && <Prism owner={owner} rotation={rotation} />}
        {type === PieceType.BLOCK && <Block health={health} />}
        {type === PieceType.KING && <PowerSupplyPiece owner={owner} critical={isExplodingKing} />}
        {type === PieceType.SHOOTER && <ShooterPiece owner={owner} rotation={rotation} />}
      </div>

      {explosion === 'block' && <DumpImpact />}
      {(explosion === 'generic' || isExplodingKing) && <CoreBreach />}

      {showMenu && (
        <div
          className={`absolute z-50 flex gap-1 ${menuBelow ? 'top-full mt-1' : 'bottom-full mb-1'}
            ${menuFlipX ? 'right-0' : 'left-0'}`}
        >
          <button
            onClick={e => { e.stopPropagation(); onPrismAction('MOVE'); }}
            className="machined bg-rail hover:bg-rail-2 text-etch px-2 py-1 flex items-center gap-1 rounded-sm whitespace-nowrap"
          >
            <Move size={11} /><span className="label-engraved !text-[8px] !text-etch">Move</span>
          </button>
          <button
            onClick={e => { e.stopPropagation(); onPrismAction('ROTATE'); }}
            className="machined bg-rail hover:bg-rail-2 text-brass-2 px-2 py-1 flex items-center gap-1 rounded-sm whitespace-nowrap"
          >
            <RotateCw size={11} /><span className="label-engraved !text-[8px] !text-brass-2">Angle</span>
          </button>
        </div>
      )}

      {showRotate && (
        <div
          className="absolute inset-0"
          style={{
            // Pull the dial inward at the board edges so it never leaves the bench.
            transform: `translate(${x === 0 ? 30 : x === GRID_SIZE - 1 ? -30 : 0}%, ${y === 0 ? 30 : y === GRID_SIZE - 1 ? -30 : 0}%)`
          }}
        >
          <Goniometer rotation={rotation} onSelect={onRotate} />
        </div>
      )}
    </div>
  );
};

export const BoardCell = React.memo(BoardCellBase);
BoardCell.displayName = 'BoardCell';
