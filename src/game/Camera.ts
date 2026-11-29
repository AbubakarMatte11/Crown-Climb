import { GAME_CONFIG } from '../config/constants';

export class Camera {
  public y = 0;
  public screenIndex = 0;

  constructor(private readonly totalScreens: number) {}

  public follow(targetCenterY: number): void {
    const rawIndex = Math.floor(targetCenterY / GAME_CONFIG.VIRTUAL_HEIGHT);
    this.screenIndex = Math.max(0, Math.min(this.totalScreens - 1, rawIndex));
    this.y = this.screenIndex * GAME_CONFIG.VIRTUAL_HEIGHT;
  }

  /** Human-friendly floor number: 1 at bottom, increasing as you climb */
  public get floorNumber(): number {
    return this.totalScreens - this.screenIndex;
  }
}