import { GAME_CONFIG } from '../config/constants';

export type UpdateFn = (dt: number) => void;
/** alpha = how far (0..1) real time is between the last two fixed ticks (render interpolation) */
export type RenderFn = (alpha: number) => void;

export class GameLoop {
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private isRunning = false;

  constructor(
    private readonly onUpdate: UpdateFn,
    private readonly onRender: RenderFn
  ) {}

  public start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimestamp = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  public stop(): void {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private readonly tick = (timestamp: number): void => {
    if (!this.isRunning) return;

    const rawDeltaSeconds = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;

    // Clamp delta to prevent huge physics catch-up after switching browser tabs
    const clampedDelta = Math.min(rawDeltaSeconds, GAME_CONFIG.MAX_FRAME_TIME);
    this.accumulator += clampedDelta;

    while (this.accumulator >= GAME_CONFIG.FIXED_DT) {
      this.onUpdate(GAME_CONFIG.FIXED_DT);
      this.accumulator -= GAME_CONFIG.FIXED_DT;
    }

    this.onRender(Math.min(1, this.accumulator / GAME_CONFIG.FIXED_DT));
    this.rafId = requestAnimationFrame(this.tick);
  };
}