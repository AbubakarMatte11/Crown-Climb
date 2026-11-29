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
  | 'splat';

export type FacingDirection = -1 | 1;