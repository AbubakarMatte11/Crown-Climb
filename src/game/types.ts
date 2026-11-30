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

export type GroundSurface = 'normal' | 'ice' | 'snow';

export const TILE = {
  EMPTY: 0,
  SOLID: 1,
  /** Rises up-right (/): slides player down-left */
  SLOPE_RIGHT: 2,
  /** Rises up-left (\): slides player down-right */
  SLOPE_LEFT: 3,
  ICE: 4,
  SNOW: 5,
} as const;

export type TileType = (typeof TILE)[keyof typeof TILE];

export interface SolidTile extends Rect {
  tile: TileType;
}

export interface SlopeTile {
  x: number;
  y: number;
  size: number;
  type: typeof TILE.SLOPE_RIGHT | typeof TILE.SLOPE_LEFT;
}

export interface WindZone {
  readonly rect: Rect;
  /** Horizontal acceleration in px/s^2 (negative = blows left, positive = blows right) */
  readonly forceX: number;
}