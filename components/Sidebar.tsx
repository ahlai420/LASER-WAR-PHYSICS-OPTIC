import React from 'react';
import { Zap, Waves, SkipForward, Crosshair, BrainCircuit, Loader2, Flag } from 'lucide-react';
import { Owner, Phase, LogEntry, Board } from '../types';
import { ShotResult } from '../services/gameLogic';
import { Dice } from './Dice';
import { CoreStatus } from './CoreStatus';
import { LogTerminal } from './LogTerminal';
import { BeamReadout } from './Effects';

interface Props {
  phase: Phase; turnOwner: Owner; diceValue: number; isRolling: boolean;
  actionPoints: number; aimUsed: boolean; aiDialogue: string; logs: LogEntry[];
  beam: ShotResult | null; advisorLoading: boolean;
  board: Board; coreMax: number; nickname: string;
  onRoll: () => void; onFire: () => void; onSkip: () => void; onAdvice: () => void;
  onOpenAudio: () => void; onSurrender: () => void;
}

const PHASE_LABEL: Record<Phase, string> = {
  [Phase.ROLL]: 'Roll',
  [Phase.ACTION]: 'Set up',
  [Phase.SHOOT]: 'Fire',
  [Phase.ANIMATING]: 'Tracing'
};

export const Sidebar: React.FC<Props> = ({
  phase, turnOwner, diceValue, isRolling, actionPoints, aimUsed, aiDialogue, logs,
  beam, advisorLoading, board, coreMax, nickname,
  onRoll, onFire, onSkip, onAdvice, onOpenAudio, onSurrender
}) => {
  const mine = turnOwner === Owner.PLAYER;

  return (
    <aside className="w-full md:w-72 shrink-0 bench-panel p-3 md:flex md:flex-col md:gap-3 overflow-y-auto">
      {/*
       * Mobile is a single row -- label, control, buttons -- with the health
       * strip beneath it. Stacking these vertically made the panel tall enough
       * to push the action buttons off the bottom of the screen.
       */}
      <div className="flex items-center gap-3 md:contents">
      {/* status head */}
      <div className="shrink-0 md:border-b border-white/8 md:pb-3">
        <div className="label-engraved">{mine ? 'Your turn' : 'Opposing core'}</div>
        <div className={`display-xl text-2xl md:text-3xl mt-0.5 ${phase === Phase.SHOOT ? 'text-hene' : 'text-etch'}`}>
          {PHASE_LABEL[phase]}
        </div>
      </div>

      {/*
       * Fixed height on mobile. Each phase shows a different control -- dice,
       * an AP ring, a fire button -- and they are not the same height, so the
       * bar grew and shrank every turn and shoved the whole page up and down.
       * Reserving the tallest footprint keeps the board perfectly still.
       */}
      <div className="flex-1 flex md:flex-col items-center justify-center gap-3 h-[84px] md:h-auto min-h-0 md:min-h-[190px]">
        {phase === Phase.ROLL && (
          <div className="flex md:flex-col items-center gap-3">
            <Dice value={diceValue} rolling={isRolling} onClick={mine ? onRoll : () => {}} />
            <span className="label-engraved">{mine ? 'Tap to roll' : 'Opponent rolling'}</span>
          </div>
        )}

        {phase === Phase.ACTION && (
          <div className="flex md:flex-col items-center gap-3">
            <div className="relative w-20 h-20 md:w-24 md:h-24">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-rail)" strokeWidth="6" />
                <circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-brass-2)" strokeWidth="6"
                  strokeDasharray={`${(actionPoints / 3) * 264} 264`} strokeLinecap="round" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="readout text-2xl md:text-3xl text-brass-2 leading-none">{actionPoints}</span>
                <span className="label-engraved !text-[8px] mt-0.5">AP</span>
              </div>
            </div>
            {mine && (
              <button onClick={onSkip}
                className="machined bg-rail hover:bg-rail-2 px-3 py-1.5 flex items-center gap-1.5 rounded-sm">
                <SkipForward size={11} className="text-engrave" />
                <span className="label-engraved !text-[9px]">Hold and fire</span>
              </button>
            )}
          </div>
        )}

        {phase === Phase.SHOOT && mine && (
          <div className="flex md:flex-col items-center gap-3">
            <button onClick={onFire} aria-label="Fire the laser"
              className="machined rounded-full w-20 h-20 md:w-24 md:h-24 bg-hene/85 hover:bg-hene
                         flex items-center justify-center transition-all active:scale-95
                         shadow-[0_0_28px_rgba(255,45,31,0.35)]">
              <Zap size={30} className="text-white" fill="currentColor" />
            </button>
            {!aimUsed && (
              <span className="label-engraved !text-brass-2 flex items-center gap-1">
                <Crosshair size={10} /> Free aim left
              </span>
            )}
          </div>
        )}

        {beam && (
          <div className="hidden md:block w-full"><BeamReadout shot={beam} /></div>
        )}
      </div>

      {aiDialogue && (
        <div className="shrink-0 border-l-2 border-hene bg-hene/8 px-3 py-2 max-w-[180px] md:max-w-none">
          <div className="label-engraved !text-hene !text-[8px] mb-1">Intercept</div>
          <p className="text-[11px] text-etch italic leading-snug">{aiDialogue}</p>
        </div>
      )}

      <div className="hidden md:block"><LogTerminal logs={logs} /></div>

      <div className="shrink-0 flex md:flex-col gap-2 md:pt-3 md:border-t border-white/8">
        <div className="flex gap-2">
          <button onClick={onAdvice} disabled={advisorLoading} aria-label="Optics tip"
            className="machined bg-rail hover:bg-rail-2 flex-1 py-2 px-2 flex items-center justify-center gap-1.5 rounded-sm disabled:opacity-50">
            {advisorLoading ? <Loader2 size={13} className="animate-spin text-brass-2" /> : <BrainCircuit size={13} className="text-brass-2" />}
            <span className="label-engraved !text-[9px] hidden md:inline">Optics tip</span>
          </button>
          <button onClick={onOpenAudio} aria-label="Audio"
            className="machined bg-rail hover:bg-rail-2 py-2 px-3 flex items-center gap-1.5 rounded-sm">
            <Waves size={13} className="text-brass-2" />
            <span className="label-engraved !text-[9px] hidden md:inline">Audio</span>
          </button>
          <button onClick={onSurrender} title="Give up" aria-label="Give up"
            className="machined bg-rail hover:bg-hene/25 py-2 px-3 rounded-sm">
            <Flag size={13} className="text-hene/80" />
          </button>
        </div>
      </div>
      </div>

      {/* health strip: its own line on mobile, part of the column on desktop */}
      <div className="md:hidden mt-2">
        <CoreStatus board={board} maxHealth={coreMax} nickname={nickname} compact />
      </div>
    </aside>
  );
};
