import { GAME_CONFIG } from '../config/constants';

export class Camera {
  public y = 0;
  public screenIndex = 0;
  private totalScreens: number;

  constructor(totalScreens: number) {
    this.totalScreens = totalScreens;
  }

  public setTotalScreens(count: number): void {
    this.totalScreens = Math.max(1, count);
    this.screenIndex = Math.max(0, Math.min(this.totalScreens - 1, this.screenIndex));
    this.y = this.screenIndex * GAME_CONFIG.VIRTUAL_HEIGHT;
  }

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