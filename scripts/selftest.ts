import { PieceType, Owner, GRID_SIZE, Board, Piece } from '../types';
import {
  fireBeam, shotDestroysCore, createBoard, findPiece, EMPTY_CELL,
  calculateScore, isPathClear, getLegalMoves, isAxisAligned
} from '../services/gameLogic';
import { planTurn, bestShot } from '../services/aiEngine';

let pass = 0, fail = 0;
const t = (name: string, cond: boolean, extra = '') => {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.log(`  FAIL ${name} ${extra}`); }
};

const blank = (): Board =>
  Array.from({ length: GRID_SIZE }, () => Array.from({ length: GRID_SIZE }, EMPTY_CELL));

const put = (b: Board, x: number, y: number, p: Partial<Piece> & { type: PieceType }) => {
  b[y][x] = { owner: Owner.NONE, rotation: 0, ...p };
};

console.log('\n--- firing (game rules over the optics engine) ---');
{
  const b = blank();
  put(b, 4, 7, { type: PieceType.SHOOTER, owner: Owner.PLAYER });
  put(b, 4, 0, { type: PieceType.KING, owner: Owner.AI });
  const shot = fireBeam(b, { x: 4, y: 7 }, Owner.PLAYER)!;
  t('a clear shot reaches the enemy core', shot.hit?.piece.owner === Owner.AI);
  t('a clear shot is lethal under both rules',
    shotDestroysCore(shot, 'physical') && shotDestroysCore(shot, 'classroom'));
  t('a direct hit earns no reflection credit', shot.tir === 0, `got ${shot.tir}`);
}
{
  // One TIR bounce into the core: the intended skill shot.
  const b = blank();
  put(b, 5, 7, { type: PieceType.SHOOTER, owner: Owner.PLAYER });
  put(b, 5, 3, { type: PieceType.PRISM, rotation: 0 });
  put(b, 1, 3, { type: PieceType.KING, owner: Owner.AI });
  const shot = fireBeam(b, { x: 5, y: 7 }, Owner.PLAYER)!;
  t('a reflected shot reaches the core', shot.hit?.piece.owner === Owner.AI);
  t('the bounce is counted as one reflection', shot.tir === 1, `got ${shot.tir}`);
  t('a reflected beam stays on axis', isAxisAligned(shot.direction, 1e-4));
  t('reflection scores 100', calculateScore(shot.tir) === 100);
}
{
  // PEDAGOGY: a refracted beam is deviated, so classroom mode rejects it even
  // when it lands on the core. Physical mode allows it, because real optics does.
  const b = blank();
  put(b, 4, 7, { type: PieceType.SHOOTER, owner: Owner.PLAYER });
  put(b, 4, 4, { type: PieceType.PRISM, rotation: 180 });
  const shot = fireBeam(b, { x: 4, y: 7 }, Owner.PLAYER)!;
  t('refraction knocks the beam off axis', !isAxisAligned(shot.direction, 1e-4));
  t('refraction earns no reflection credit', shot.tir === 0, `got ${shot.tir}`);
  t('refraction still carries most of its power', shot.intensity > 0.85, `${shot.intensity}`);
}
{
  // A beam dump stops the beam and is reported as the thing that was struck.
  const b = blank();
  put(b, 3, 7, { type: PieceType.SHOOTER, owner: Owner.PLAYER });
  put(b, 3, 4, { type: PieceType.BLOCK, health: 2 });
  put(b, 3, 0, { type: PieceType.KING, owner: Owner.AI });
  const shot = fireBeam(b, { x: 3, y: 7 }, Owner.PLAYER)!;
  t('a beam dump shields the core', shot.hit?.piece.type === PieceType.BLOCK);
  t('a shielded shot is not lethal', !shotDestroysCore(shot, 'physical'));
}
{
  const b = blank();
  put(b, 2, 7, { type: PieceType.SHOOTER, owner: Owner.PLAYER });
  const shot = fireBeam(b, { x: 2, y: 7 }, Owner.PLAYER)!;
  t('an empty column lets the beam leave the bench', shot.end === 'board-exit');
}

console.log('\n--- movement ---');
{
  const b = blank();
  put(b, 3, 3, { type: PieceType.PRISM });
  put(b, 3, 5, { type: PieceType.BLOCK });
  t('blocked path rejected', !isPathClear(b, { x: 3, y: 3 }, { x: 3, y: 6 }));
  t('clear path accepted', isPathClear(b, { x: 3, y: 3 }, { x: 3, y: 4 }));
  t('diagonal move rejected', !isPathClear(b, { x: 3, y: 3 }, { x: 4, y: 4 }));
  const moves = getLegalMoves(b, { x: 3, y: 3 }, 2);
  t('legal moves stop before the block', !moves.some(m => m.x === 3 && m.y === 5));
}

console.log('\n--- scoring ---');
t('direct hit = 50', calculateScore(0) === 50);
t('1 reflection = 100', calculateScore(1) === 100);
t('2 reflections = 200', calculateScore(2) === 200);
t('3 reflections = super combo 600', calculateScore(3) === 600);

console.log('\n--- ai engine ---');
{
  // AI must take a guaranteed kill when one exists.
  const b = blank();
  put(b, 2, 0, { type: PieceType.SHOOTER, owner: Owner.AI });
  put(b, 2, 7, { type: PieceType.KING, owner: Owner.PLAYER });
  put(b, 6, 0, { type: PieceType.KING, owner: Owner.AI });
  const shot = bestShot(b, Owner.AI);
  t('AI sees the winning shot', shot.kills, JSON.stringify(shot));
}
{
  // AI must slide its shooter to the killing column rather than fire blind.
  const b = blank();
  put(b, 0, 0, { type: PieceType.SHOOTER, owner: Owner.AI });
  put(b, 5, 7, { type: PieceType.KING, owner: Owner.PLAYER });
  put(b, 6, 0, { type: PieceType.KING, owner: Owner.AI });
  const plan = planTurn(b, 2, 'HARD');
  const shot = bestShot(plan.board, Owner.AI);
  t('AI aims onto the winning column', shot.kills && shot.from?.x === 5, JSON.stringify(shot.from));
}
{
  // AI should never line its own king up in front of its own shooter.
  const b = blank();
  put(b, 3, 0, { type: PieceType.SHOOTER, owner: Owner.AI });
  put(b, 3, 2, { type: PieceType.KING, owner: Owner.AI });
  put(b, 7, 7, { type: PieceType.KING, owner: Owner.PLAYER });
  const plan = planTurn(b, 3, 'HARD');
  const shot = bestShot(plan.board, Owner.AI);
  t('AI avoids shooting its own core', !shot.from || shot.value > -1000, `value ${shot.value}`);
}
{
  // Performance guard on a realistic board.
  const b = createBoard({ prismCount: 3, blockCount: 3, difficulty: 'NORMAL' });
  const start = Date.now();
  for (let i = 0; i < 20; i++) planTurn(b, 3, 'HARD');
  const ms = (Date.now() - start) / 20;
  t(`HARD plan averages under 60ms (${ms.toFixed(1)}ms)`, ms < 60);
}
{
  // Determinism/robustness sweep: no crashes over many random boards.
  let crashed = 0;
  for (let i = 0; i < 200; i++) {
    try {
      const b = createBoard({ prismCount: 3, blockCount: 3, difficulty: 'NORMAL' });
      const plan = planTurn(b, 1 + (i % 3), (['EASY', 'NORMAL', 'HARD'] as const)[i % 3]);
      const s = findPiece(plan.board, PieceType.SHOOTER, Owner.AI);
      if (!s) crashed++;
      fireBeam(plan.board, s, Owner.AI);
    } catch { crashed++; }
  }
  t('200 random turns without a crash or lost shooter', crashed === 0, `${crashed} failures`);
}

console.log('\n--- audio loudness matching ---');
{
  const { normalisationFor } = require('../services/audio');
  // A file mastered near full scale must be pulled down hard; that is the
  // "my MP3 is deafening" case.
  const hot = normalisationFor(1.0);
  const quiet = normalisationFor(0.2);
  t('a full-scale file is attenuated', hot < 0.5, `got ${hot}`);
  t('a quiet file is boosted', quiet > 1, `got ${quiet}`);
  t('both land on the same peak',
    Math.abs(1.0 * hot - 0.2 * quiet) < 1e-9, `${1.0 * hot} vs ${0.2 * quiet}`);
  // The boost is capped, so a very quiet file stays quieter rather than
  // amplifying its own noise floor to the target.
  t('boost is capped at 4x', normalisationFor(0.0001) === 4);
  t('a capped file lands below target, not above', 0.05 * normalisationFor(0.05) <= 0.45);
  t('a silent or broken file is left alone', normalisationFor(0) === 1 && normalisationFor(NaN) === 1);
}

console.log('\n--- reducer: the stale-closure regression ---');
{
  const { gameReducer, initialState } = require('../state/gameReducer');
  const { PieceType: PT, Owner: OW, Phase: PH } = require('../types');

  let s = gameReducer(initialState, { type: 'SET_NICKNAME', value: 'TEST' });
  s = gameReducer(s, { type: 'START_GAME' });
  s = gameReducer(s, { type: 'ROLL_DONE', value: 3 });

  // Find three empty tiles in a row we can shuffle a piece across.
  const board = s.board;
  let src: any = null;
  for (let y = 1; y < 7 && !src; y++)
    for (let x = 0; x < 6; x++)
      if (board[y][x].type === PT.PRISM &&
          board[y][x + 1].type === PT.EMPTY &&
          board[y][x + 2].type === PT.EMPTY) { src = { x, y }; break; }

  if (!src) {
    console.log('  skip (no suitable prism on this random board)');
  } else {
    const step1 = { x: src.x + 1, y: src.y };
    const step2 = { x: src.x + 2, y: src.y };

    // Two moves in one turn. The old implementation derived both from the same
    // stale board snapshot, so the second silently undid the first.
    s = gameReducer(s, { type: 'MOVE', from: src, to: step1, cost: 1 });
    s = gameReducer(s, { type: 'MOVE', from: step1, to: step2, cost: 1 });

    t('sequential moves compose instead of overwriting',
      s.board[step2.y][step2.x].type === PT.PRISM &&
      s.board[src.y][src.x].type === PT.EMPTY &&
      s.board[step1.y][step1.x].type === PT.EMPTY,
      JSON.stringify({ src: s.board[src.y][src.x].type, mid: s.board[step1.y][step1.x].type, end: s.board[step2.y][step2.x].type }));

    t('AP is deducted across both moves', s.actionPoints === 1, `got ${s.actionPoints}`);
  }

  // Spending the last AP must open the shot.
  let s2 = gameReducer(initialState, { type: 'SET_NICKNAME', value: 'T' });
  s2 = gameReducer(s2, { type: 'START_GAME' });
  s2 = gameReducer(s2, { type: 'ROLL_DONE', value: 1 });
  s2 = gameReducer(s2, { type: 'SKIP_ACTION' });
  t('skip advances to the shoot phase', s2.phase === PH.SHOOT);

  // Logs must carry their own timestamps rather than rendering "now".
  t('log entries store a timestamp', typeof s2.logs[0]?.at === 'number' && s2.logs[0].at > 0);
  t('log entries have stable ids', new Set(s2.logs.map((l: any) => l.id)).size === s2.logs.length);

  // A round is both sides acting, not each individual shot.
  let s3 = gameReducer(s2, { type: 'END_TURN' });
  t('AI turn does not increment the round counter', s3.rounds === 0, `got ${s3.rounds}`);
  s3 = gameReducer(s3, { type: 'END_TURN' });
  t('a full round counts once', s3.rounds === 1, `got ${s3.rounds}`);
}



console.log('\n--- explosions must never outlive their turn ---');
{
  const { gameReducer, initialState } = require('../state/gameReducer');
  const { PieceType: PT2, Owner: OW2 } = require('../types');

  let st = gameReducer(initialState, { type: 'SET_NICKNAME', value: 'T' });
  st = gameReducer(st, { type: 'SET_CONFIG', value: { difficulty: 'HARD' } });
  st = gameReducer(st, { type: 'START_GAME' });

  const at = { x: 3, y: 0 };
  st = gameReducer(st, { type: 'DAMAGE_CORE', at });
  t('a core hit raises a burst', st.explosions.some((e: any) => e.x === at.x && e.y === at.y));

  st = gameReducer(st, { type: 'CLEAR_EXPLOSION', at });
  t('the burst can be cleared', !st.explosions.some((e: any) => e.x === at.x && e.y === at.y));

  // Ending a turn must never leave one behind either: bursts are pinned to a
  // grid square, so a stale one keeps flashing after the piece has moved on.
  let st2 = gameReducer(initialState, { type: 'SET_NICKNAME', value: 'T' });
  st2 = gameReducer(st2, { type: 'START_GAME' });
  st2 = gameReducer(st2, { type: 'DAMAGE_CORE', at });
  st2 = gameReducer(st2, { type: 'END_TURN' });
  t('no burst survives into the next turn', st2.explosions.length === 0,
    JSON.stringify(st2.explosions));
}

console.log(`\nFINAL: ${pass} passed, ${fail} failed\n`);
process.exit(fail === 0 ? 0 : 1);
