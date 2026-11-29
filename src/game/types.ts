export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type PlayerState =
  | 'idle'
  | 'walking'
  | 'charging'
  | 'airborne'
  | 'sliding'
  | 'splat';

export type FacingDirection = -1 | 1;

export const TILE = {
  EMPTY: 0,
  SOLID: 1,
  /** Rises up-right (/): slides player down-left */
  SLOPE_RIGHT: 2,
  /** Rises up-left (\): slides player down-right */
  SLOPE_LEFT: 3,
} as const;

export type TileType = (typeof TILE)[keyof typeof TILE];

export interface SlopeTile {
  x: number;
  y: number;
  size: number;
  type: typeof TILE.SLOPE_RIGHT | typeof TILE.SLOPE_LEFT;
}