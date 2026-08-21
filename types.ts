export enum PieceType {
  EMPTY = 0,
  KING = 1,
  PRISM = 2,
  BLOCK = 3,
  SHOOTER = 4
}

export enum Owner {
  NONE = 0,
  PLAYER = 1,
  AI = 2
}

export enum Phase {
  ROLL = 'ROLL',
  ACTION = 'ACTION',
  SHOOT = 'SHOOT',
  ANIMATING = 'ANIMATING'
}

/**
 * DEMO exists for teaching. On the lower tiers the opponent can still land a
 * lucky shot, which ends the lesson before a combo can be demonstrated, so
 * DEMO deliberately refuses to take a killing shot.
 */
export type Difficulty = 'DEMO' | 'EASY' | 'NORMAL' | 'HARD';

export interface Position {
  x: number;
  y: number;
}

export interface Piece {
  type: PieceType;
  owner: Owner;
  rotation: number;
  health?: number;
}

export type Board = Piece[][];

export interface BoardCell extends Piece, Position {}

export interface GameConfig {
  prismCount: number;
  blockCount: number;
  difficulty: Difficulty;
}

/**
 * Logs carry their own timestamp. Rendering `new Date()` inside the log list
 * made every row show the current time instead of when the event happened.
 */
export interface LogEntry {
  id: number;
  at: number;
  text: string;
}

/** Piece movement directions. Light is traced continuously -- see services/optics.ts. */
export type DirKey = 'UP' | 'RIGHT' | 'DOWN' | 'LEFT' | 'NE' | 'SE' | 'SW' | 'NW';

export interface Direction {
  x: number;
  y: number;
  label: DirKey;
}

export interface LeaderboardEntry {
  id?: string;
  player: string;
  score: number;
  date: string;
}

export const GRID_SIZE = 8;
