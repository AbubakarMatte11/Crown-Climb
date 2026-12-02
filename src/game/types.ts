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

export type GroundSurface =
  | 'normal'
  | 'ice'
  | 'snow'
  | 'spring'
  | 'belt-left'
  | 'belt-right'
  | 'crumble'
  | 'gear'
  | 'oneway';

export const TILE = {
  EMPTY: 0,
  SOLID: 1,
  /** Rises up-right (/): slides player down-left */
  SLOPE_RIGHT: 2,
  /** Rises up-left (\): slides player down-right */
  SLOPE_LEFT: 3,
  ICE: 4,
  SNOW: 5,
  /** Fake platform that crumbles when touched */
  DECOY: 6,
  /** Pass-through illusory masonry concealing secret paths */
  HIDDEN: 7,
  /** Secret warp archway to a higher floor */
  WARP: 8,
  /** Spring moss: bounces you back up on a hard landing */
  SPRING: 9,
  /** One-way ledge: solid only when landing from above */
  ONEWAY: 10,
  /** Crumble ledge: solid, falls shortly after you stand on it, then re-forms */
  CRUMBLE: 11,
  /** Gear block A: solid during the first half of the gear cycle */
  GEAR_A: 12,
  /** Gear block B: solid during the second half of the gear cycle */
  GEAR_B: 13,
  /** Conveyor belt moving left */
  BELT_LEFT: 14,
  /** Conveyor belt moving right */
  BELT_RIGHT: 15,
  /** Updraft column (air): pushes you upward while airborne */
  UPDRAFT: 16,
  /** Hidden relic collectible (air) */
  RELIC: 17,
} as const;

export type TileType = (typeof TILE)[keyof typeof TILE];

export interface SolidTile extends Rect {
  tile: TileType;
  col: number;
  row: number;
}

export interface SlopeTile {
  x: number;
  y: number;
  size: number;
  type: typeof TILE.SLOPE_RIGHT | typeof TILE.SLOPE_LEFT;
}

export interface WindZone {
  readonly rect: Rect;
  /** Multiplier applied to devConfig.physics.windStrength */
  readonly strengthMultiplier: number;
  /** Human-readable label for debug/HUD */
  readonly label?: string;
}

export interface SecretWarpDef {
  readonly sourceFloor: number;
  readonly targetFloor: number;
  readonly destCol: number;
  /** Local row (0..21) of the floor the player lands ON inside targetFloor */
  readonly destFloorRow: number;
  readonly label: string;
}

export type FloorTheme =
  | 'stone'
  | 'wood'
  | 'frost'
  | 'temple'
  | 'brass'
  | 'village'
  | 'storm'
  | 'alpine'
  | 'cathedral'
  | 'crystal'
  | 'garden';

export interface FloorMeta {
  readonly name: string;
  readonly windMultiplier: number;
  /** Tile skin used to draw this floor's blocks */
  readonly theme?: FloorTheme;
}
