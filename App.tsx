import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Cpu, User, Clock } from 'lucide-react';

import { Owner, Phase, PieceType, GameConfig } from './types';
import {
  findPiece, fireBeam, shotDestroysCore, isPathClear, isControllable,
  homeRow, opponentOf, KillRule, ShotResult, isAxisAligned
} from './services/gameLogic';
import { planTurn } from './services/aiEngine';
import { geminiService } from './services/geminiService';
import {
  playDice, playCrackle, playLaser, playExplosion,
  unlockAudio, bindAutoUnlock, startBgm, stopBgm
} from './services/audio';
import { gameReducer, initialState } from './state/gameReducer';
import { coreHealthFor } from './services/gameLogic';

import { Particles } from './components/Atmosphere';
import { LogTerminal } from './components/LogTerminal';
import { MissionClock } from './components/MissionClock';
import { GameBoard } from './components/GameBoard';
import { CoreStatus } from './components/CoreStatus';
import { QuestionBank } from './components/QuestionBank';
import { getSavedState, saveState, recordPlay } from './services/backend';
import { beamDuration } from './services/beamTiming';
import { Sidebar } from './components/Sidebar';
import { Lobby } from './components/Lobby';
import { GameOverModal } from './components/GameOverModal';
import { Briefing, BriefingTab } from './components/Briefing';
import { AudioSettings } from './components/AudioSettings';

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export default function LaserWarApp() {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  /** Async turn sequences read state through a ref, never through their render
   *  closure — closure capture is what made the old AI turn overwrite itself. */
  const stateRef = useRef(state);
  stateRef.current = state;

  const epochRef = useRef(0);
  const aiBusyRef = useRef(false);
  const secondsRef = useRef(0);
  const finalShotRef = useRef<ShotResult | null>(null);

  const [briefing, setBriefing] = useState<BriefingTab | null>(null);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [playerState, setPlayerState] = useState<string>(() => getSavedState());
  const [showBank, setShowBank] = useState(false);
  /** One record per finished match, never more. */
  const recordedRef = useRef(false);

  const { view, board, phase, turnOwner, winner, config, logs } = state;

  useEffect(() => () => { epochRef.current++; }, []);

  /*
   * Telemetry, sent once per finished match. Fire and forget inside the
   * service, so a slow or blocked network never delays the results screen.
   */
  useEffect(() => {
    if (!winner || recordedRef.current) return;
    recordedRef.current = true;
    const s = stateRef.current;
    recordPlay({
      state: playerState,
      difficulty: s.config.difficulty,
      result: winner === Owner.PLAYER ? 'WIN' : 'LOSE',
      rounds: s.rounds,
      score: winner === Owner.PLAYER ? s.score : 0
    });
  }, [winner, playerState]);
  useEffect(() => bindAutoUnlock(), []);
  useEffect(() => {
    if (view === 'game' && !winner) startBgm();
    else stopBgm();
  }, [view, winner]);

  // --- firing -----------------------------------------------------------------

  const fireLaser = useCallback(async (owner: Owner, epoch: number) => {
    const alive = () => epochRef.current === epoch;
    dispatch({ type: 'SET_PHASE', phase: Phase.ANIMATING });

    const s = stateRef.current;
    const shooter = findPiece(s.board, PieceType.SHOOTER, owner);
    const shot = fireBeam(s.board, shooter, owner, s.killRule);
    if (!shot) { dispatch({ type: 'END_TURN' }); return; }

    finalShotRef.current = shot;
    dispatch({ type: 'SET_BEAM', shot });
    playLaser();

    /*
     * Constant speed, not constant duration.
     *
     * The trace used to run for a fixed BEAM_TRACE_MS whatever the path, so a
     * short shot -- a block right in front, or a beam that refracts and dies
     * quickly -- crawled, while a long one across the whole bench flew. Timing
     * the travel by distance makes every shot move at the same rate.
     */
    const duration = beamDuration(shot.segments);

    const start = Date.now();
    for (;;) {
      const t = Math.min(1, (Date.now() - start) / duration);
      if (!alive()) return;
      dispatch({ type: 'SET_BEAM_PROGRESS', t });
      if (t >= 1) break;
      await sleep(16);
    }

    // What the beam did, in the language the lesson uses.
    const onAxis = isAxisAligned(shot.direction, 1e-4);
    dispatch({
      type: 'LOG',
      text: `${shot.tirCount} reflection${shot.tirCount === 1 ? '' : 's'} · ` +
            `${shot.refractCount} refraction${shot.refractCount === 1 ? '' : 's'} · ` +
            `${(shot.intensity * 100).toFixed(0)}% power · ${onAxis ? 'on axis' : 'deviated off axis'}`
    });

    if (shot.hit?.piece.type === PieceType.KING) {
      if (shotDestroysCore(shot, s.killRule)) {
        const loser = shot.hit.piece.owner;
        const victor = loser === owner ? opponentOf(owner) : owner;
        const remaining = (shot.hit.piece.health ?? 1) - 1;

        // Armoured cores absorb the first breach and keep the match alive.
        if (remaining > 0) {
          playCrackle();
          dispatch({ type: 'DAMAGE_CORE', at: shot.hit.cell });
          dispatch({
            type: 'LOG',
            text: `${loser === owner ? 'Your own' : 'Enemy'} core breached — shielding holds, ${remaining} hit remaining`
          });
          await sleep(700);
          if (!alive()) return;
          /*
           * Clear the burst. Explosions are pinned to a grid cell, not to the
           * piece, so one left behind stays lit on that square forever and
           * keeps flashing after the generator has moved away.
           */
          dispatch({ type: 'CLEAR_EXPLOSION', at: shot.hit.cell });
          dispatch({ type: 'END_TURN' });
          return;
        }

        playExplosion();
        dispatch({
          type: 'LOG',
          text: loser === owner ? 'Your own beam breached your core' : 'Generator destroyed'
        });
        dispatch({ type: 'WIN', winner: victor, loser, prismHits: shot.tirCount });
        await sleep(1500);
        if (!alive()) return;
        dispatch({ type: 'FINALISE_WIN' });
        geminiService
          .getTaunt(victor === Owner.PLAYER ? 'Critical failure. System shutdown.' : 'Target eliminated.')
          .then(text => { if (alive()) dispatch({ type: 'SET_DIALOGUE', text }); });
        return;
      }
      // Classroom mode: it arrived, but not on a clean reflected path.
      dispatch({
        type: 'LOG',
        text: 'Beam reached the core off axis — refracted light cannot breach it'
      });
    } else if (shot.hit?.piece.type === PieceType.BLOCK) {
      playCrackle();
      dispatch({ type: 'DAMAGE_BLOCK', at: shot.hit.cell });
      await sleep(560);
      if (!alive()) return;
      dispatch({ type: 'CLEAR_EXPLOSION', at: shot.hit.cell });
    } else if (shot.end === 'dispersed') {
      dispatch({
        type: 'LOG',
        text: 'Refracted at the slanted face — the light leaked out and the shot is lost'
      });
      await sleep(400);
      if (!alive()) return;
    } else if (shot.end === 'board-exit') {
      dispatch({ type: 'LOG', text: 'Beam left the bench' });
    }

    await sleep(520);
    if (!alive()) return;
    dispatch({ type: 'END_TURN' });
  }, []);

  // --- AI turn ----------------------------------------------------------------

  const runAITurn = useCallback(async (epoch: number) => {
    const alive = () => epochRef.current === epoch;

    dispatch({ type: 'ROLL_START' });
    playDice();
    await sleep(700);
    if (!alive()) return;

    const roll = 1 + Math.floor(Math.random() * 3);
    dispatch({ type: 'ROLL_DONE', value: roll });
    await sleep(420);
    if (!alive()) return;

    // Planned once against the live board, then replayed action by action so
    // each dispatch lands on fresh reducer state.
    const plan = planTurn(stateRef.current.board, roll, stateRef.current.config.difficulty);

    for (const action of plan.actions) {
      if (!alive()) return;
      if (action.kind === 'MOVE') {
        dispatch({ type: 'MOVE', from: action.from, to: action.to, cost: action.cost, note: `Opponent ${action.label}` });
      } else if (action.kind === 'ROTATE') {
        dispatch({ type: 'ROTATE', at: action.at, rotation: action.rotation, cost: action.cost, note: `Opponent ${action.label}` });
      } else {
        dispatch({ type: 'AIM', from: action.from, to: action.to, note: `Opponent ${action.label}` });
      }
      await sleep(430);
    }

    if (!alive()) return;
    dispatch({ type: 'SET_PHASE', phase: Phase.SHOOT });
    await sleep(420);
    if (!alive()) return;
    await fireLaser(Owner.AI, epoch);
  }, [fireLaser]);

  useEffect(() => {
    if (view !== 'game' || winner || turnOwner !== Owner.AI || phase !== Phase.ROLL) return;
    // Guards against StrictMode's double effect call and against a second turn
    // starting while the first is still animating.
    if (aiBusyRef.current) return;
    aiBusyRef.current = true;
    const epoch = epochRef.current;
    void runAITurn(epoch).finally(() => { aiBusyRef.current = false; });
  }, [view, winner, turnOwner, phase, runAITurn]);

  // --- player actions ---------------------------------------------------------

  const startGame = useCallback(() => {
    const name = stateRef.current.nickname.trim();
    if (!name) {
      setLobbyError('Masukkan nama anda. / Enter your name to start.');
      return;
    }
    // Required: usage is mapped by state, and an optional field gets skipped.
    if (!playerState) {
      setLobbyError('Sila pilih negeri anda. / Please choose your state.');
      return;
    }
    setLobbyError(null);
    recordedRef.current = false;
    epochRef.current++;
    aiBusyRef.current = false;
    secondsRef.current = 0;
    finalShotRef.current = null;
    unlockAudio();
    dispatch({ type: 'START_GAME' });
  }, [playerState]);

  const rollDice = useCallback(async () => {
    const s = stateRef.current;
    if (s.isRolling || s.phase !== Phase.ROLL || s.turnOwner !== Owner.PLAYER || s.winner) return;
    const epoch = epochRef.current;
    dispatch({ type: 'ROLL_START' });
    playDice();
    await sleep(560);
    if (epochRef.current !== epoch) return;
    dispatch({ type: 'ROLL_DONE', value: 1 + Math.floor(Math.random() * 3) });
  }, []);

  const handleSelect = useCallback((x: number, y: number) => {
    const s = stateRef.current;
    if (s.winner || s.turnOwner !== Owner.PLAYER) return;
    const cell = s.board[y][x];

    if (s.phase === Phase.SHOOT) {
      if (!s.aimUsed && y === homeRow(Owner.PLAYER) && cell.type === PieceType.EMPTY) {
        const shooter = findPiece(s.board, PieceType.SHOOTER, Owner.PLAYER);
        if (shooter) dispatch({ type: 'AIM', from: shooter, to: { x, y } });
      }
      return;
    }
    if (s.phase !== Phase.ACTION) return;

    if (s.interactionMode === 'MOVE' && s.selected) {
      const dist = Math.abs(x - s.selected.x) + Math.abs(y - s.selected.y);
      const linear = x === s.selected.x || y === s.selected.y;
      if (cell.type === PieceType.EMPTY && linear && dist > 0 && dist <= s.actionPoints &&
          isPathClear(s.board, s.selected, { x, y })) {
        dispatch({ type: 'MOVE', from: s.selected, to: { x, y }, cost: dist });
      } else {
        dispatch({ type: 'SELECT', selection: null, mode: 'NONE' });
      }
      return;
    }

    if (isControllable(cell, Owner.PLAYER)) {
      dispatch({
        type: 'SELECT',
        selection: { x, y, type: cell.type },
        mode: cell.type === PieceType.PRISM ? 'MENU' : 'MOVE'
      });
    } else {
      dispatch({ type: 'SELECT', selection: null, mode: 'NONE' });
    }
  }, []);

  const handlePrismAction = useCallback((a: 'MOVE' | 'ROTATE') => dispatch({ type: 'SET_MODE', mode: a }), []);

  const handleRotate = useCallback((deg: number) => {
    const s = stateRef.current;
    if (!s.selected || s.interactionMode !== 'ROTATE' || s.actionPoints < 1) return;
    dispatch({ type: 'ROTATE', at: s.selected, rotation: deg, cost: 1 });
  }, []);

  const handleSkip = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== Phase.ACTION || s.turnOwner !== Owner.PLAYER || s.winner) return;
    dispatch({ type: 'SKIP_ACTION' });
  }, []);

  const handleFire = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== Phase.SHOOT || s.turnOwner !== Owner.PLAYER || s.winner) return;
    void fireLaser(Owner.PLAYER, epochRef.current);
  }, [fireLaser]);

  const handleSurrender = useCallback(async () => {
    const s = stateRef.current;
    if (s.winner) return;
    const epoch = epochRef.current;
    dispatch({ type: 'LOG', text: 'Operator conceded' });
    dispatch({ type: 'WIN', winner: Owner.AI, loser: Owner.PLAYER, prismHits: 0 });
    await sleep(1100);
    if (epochRef.current !== epoch) return;
    dispatch({ type: 'FINALISE_WIN' });
  }, []);

  const getAdvice = useCallback(async () => {
    if (advisorLoading) return;
    setAdvisorLoading(true);
    try {
      dispatch({ type: 'LOG', text: await geminiService.getTacticalAdvice() });
    } finally {
      setAdvisorLoading(false);
    }
  }, [advisorLoading]);


  const goLobby = useCallback(() => {
    epochRef.current++;
    aiBusyRef.current = false;
    dispatch({ type: 'GO_LOBBY' });
  }, []);

  // --- render -----------------------------------------------------------------

  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden relative bg-bench-2">
      <Particles />

      <header className="h-14 md:h-16 shrink-0 bg-[#1a1a1a] border-b-2 border-[#4B5320] flex items-center justify-between px-4 md:px-6 z-30 shadow-lg relative">
        <div className="flex items-baseline gap-2.5">
          <span className="display-xl text-lg md:text-2xl tracking-[0.2em] text-brass-2 drop-shadow-md">LASER WAR</span>
          <span className="label-engraved hidden sm:inline">Tactical optics</span>
        </div>

        {view === 'game' && (
          <div className="flex items-center gap-3 md:gap-5">
            <div className="hidden sm:flex items-center gap-1.5 readout text-[11px] text-engrave">
              <Clock size={12} />
              <MissionClock running={!winner} onTick={s => { secondsRef.current = s; }} />
            </div>
            <div className="flex items-center gap-3 md:gap-4">
              <span className={`flex items-center gap-1.5 readout text-[11px] transition-colors
                ${turnOwner === Owner.PLAYER ? 'text-brass-2' : 'text-engrave/60'}`}>
                <User size={12} />{state.nickname.toUpperCase().slice(0, 8)}
              </span>
              <span className="w-px h-3.5 bg-rail-2" />
              <span className={`flex items-center gap-1.5 readout text-[11px] transition-colors
                ${turnOwner === Owner.AI ? 'text-hene' : 'text-engrave/60'}`}>
                AI CORE<Cpu size={12} />
              </span>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 relative flex flex-col md:flex-row min-h-0 z-10">
        {view === 'lobby' ? (
          <Lobby
            nickname={state.nickname} config={config} killRule={state.killRule} error={lobbyError}
            onNickname={v => dispatch({ type: 'SET_NICKNAME', value: v })}
            onConfig={(v: Partial<GameConfig>) => dispatch({ type: 'SET_CONFIG', value: v })}
            onKillRule={(r: KillRule) => dispatch({ type: 'SET_KILL_RULE', rule: r })}
            state={playerState}
            onState={v => { setPlayerState(v); saveState(v); setLobbyError(null); }}
            onStart={startGame} onOpen={setBriefing} onBank={() => setShowBank(true)}
          />
        ) : (
          <>
            {/*
              * `justify-center` re-centres this whole column whenever anything
              * inside it changes height, so a single element appearing moved
              * the board too. On mobile the column is pinned to the top and
              * every slot below the board is permanently reserved.
              */}
            <div className="flex-1 flex flex-col items-center justify-start md:justify-center p-2 md:p-4 min-h-0 relative order-1 md:order-2">
              {state.combo && (
                <div className="absolute top-3 z-40 pointer-events-none"
                  style={{ animation: 'stamp-in 420ms cubic-bezier(0.2,1.4,0.4,1) forwards' }}>
                  <div className="machined bg-bench-2/95 px-5 py-2">
                    <span className="display-xl text-xl md:text-2xl text-warn">{state.combo}</span>
                  </div>
                </div>
              )}

              {board.length > 0 && (
                <GameBoard
                  board={board} selected={state.selected} interactionMode={state.interactionMode}
                  actionPoints={state.actionPoints} phase={phase} turnOwner={turnOwner}
                  aimUsed={state.aimUsed} beam={state.beam} beamProgress={state.beamProgress}
                  explosions={state.explosions} explodingKing={state.explodingKing}
                  onSelect={handleSelect} onPrismAction={handlePrismAction} onRotate={handleRotate}
                />
              )}

              {/* generator integrity, in the clear space beside the bench */}
              {board.length > 0 && (
                <div className="hidden md:block absolute right-4 top-1/2 -translate-y-1/2 w-56 z-20">
                  <CoreStatus
                    board={board}
                    maxHealth={coreHealthFor(config.difficulty)}
                    nickname={state.nickname}
                  />
                </div>
              )}
              <div className="mt-2 w-full max-w-md md:hidden">
                <LogTerminal logs={logs} rows={2} compact />
              </div>
            </div>

            <div className="order-2 md:order-1 shrink-0">
              <Sidebar
                phase={phase} turnOwner={turnOwner} diceValue={state.diceValue}
                isRolling={state.isRolling} actionPoints={state.actionPoints}
                aimUsed={state.aimUsed} aiDialogue={state.aiDialogue} logs={logs}
                beam={state.beam} advisorLoading={advisorLoading}
                board={board} coreMax={coreHealthFor(config.difficulty)} nickname={state.nickname}
                onRoll={rollDice} onFire={handleFire} onSkip={handleSkip} onAdvice={getAdvice}
                onOpenAudio={() => setAudioOpen(true)} onSurrender={handleSurrender}
              />
            </div>
          </>
        )}
      </main>

      {winner && (
        <GameOverModal
          winner={winner} nickname={state.nickname} seconds={secondsRef.current}
          rounds={state.rounds} score={state.score} config={config} killRule={state.killRule}
          finalShot={finalShotRef.current} onMenu={goLobby} onRetry={startGame}
        />
      )}

      {briefing && <Briefing tab={briefing} onClose={() => setBriefing(null)} />}
      {showBank && <QuestionBank onClose={() => setShowBank(false)} />}
      {audioOpen && <AudioSettings onClose={() => setAudioOpen(false)} />}
    </div>
  );
}
