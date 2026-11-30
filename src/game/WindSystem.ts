import { BIOME_PHYSICS, GAME_CONFIG } from '../config/constants';
import { rectsOverlap } from './collision';
import type { Rect, WindZone } from './types';

export type WindPhase = 'right' | 'left' | 'calm';

export class WindSystem {
  private time = 0;

  constructor(private readonly zones: readonly WindZone[]) {}

  public update(_dt: number): void {
    this.time = Date.now() / 1000;
  }

  /**
   * 4-phase loop:
   * 1. Blow Left -> Right (+1)
   * 2. Calm (0)
   * 3. Blow Right -> Left (-1)
   * 4. Calm (0)
   */
  public getPhase(): WindPhase {
    const blow = BIOME_PHYSICS.WIND_BLOW_DURATION;
    const calm = BIOME_PHYSICS.WIND_CALM_DURATION;
    const cycleLength = (blow + calm) * 2;
    const t = this.time % cycleLength;

    if (t < blow) return 'right';
    if (t < blow + calm) return 'calm';
    if (t < blow * 2 + calm) return 'left';
    return 'calm';
  }

  public getForceAt(bounds: Rect): number {
    const phase = this.getPhase();
    if (phase === 'calm') return 0;

    const direction = phase === 'right' ? 1 : -1;
    for (const zone of this.zones) {
      if (rectsOverlap(bounds, zone.rect)) {
        return Math.abs(zone.forceX) * direction;
      }
    }
    return 0;
  }

  public render(ctx: CanvasRenderingContext2D, cameraY: number): void {
    const phase = this.getPhase();
    if (phase === 'calm') return; // Visually clear static pause between gusts

    const dir = phase === 'right' ? 1 : -1;
    const viewport: Rect = {
      x: 0,
      y: cameraY,
      width: GAME_CONFIG.VIRTUAL_WIDTH,
      height: GAME_CONFIG.VIRTUAL_HEIGHT,
    };

    ctx.fillStyle = 'rgba(226, 232, 240, 0.38)';

    for (const zone of this.zones) {
      if (!rectsOverlap(viewport, zone.rect)) continue;

      const speed = Math.abs(zone.forceX) * 1.25;
      const streakCount = 16;

      for (let i = 0; i < streakCount; i++) {
        const rawX = (i * 73 + this.time * speed * dir) % zone.rect.width;
        const wrappedX = rawX < 0 ? rawX + zone.rect.width : rawX;
        const y = zone.rect.y + ((i * 53) % zone.rect.height);
        const length = 14 + (i % 3) * 8;

        ctx.fillRect(Math.round(zone.rect.x + wrappedX), Math.round(y), length, 1);
      }
    }
  }
}