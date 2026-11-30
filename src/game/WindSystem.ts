import { GAME_CONFIG } from '../config/constants';
import { devConfig } from '../config/devConfig';
import { rectsOverlap } from './collision';
import type { Rect, WindZone } from './types';

export type WindPhase = 'right' | 'left' | 'calm';

export class WindSystem {
  private time = 0;
  private clockOffsetSeconds = 0;
  private zones: WindZone[];

  constructor(zones: readonly WindZone[]) {
    this.zones = [...zones];
  }

  public setZones(zones: readonly WindZone[]): void {
    this.zones = [...zones];
  }

  public getZones(): readonly WindZone[] {
    return this.zones;
  }

  public setClockOffsetMs(offsetMs: number): void {
    this.clockOffsetSeconds = offsetMs / 1000;
  }

  public update(_dt: number): void {
    this.time = Date.now() / 1000 + this.clockOffsetSeconds;
  }

  public getPhase(): WindPhase {
    if (devConfig.cheats.disableWind || devConfig.physics.windStrength <= 0) {
      return 'calm';
    }
    const blow = Math.max(0.2, devConfig.physics.windBlowDuration);
    const calm = Math.max(0.1, devConfig.physics.windCalmDuration);
    const cycleLength = (blow + calm) * 2;
    const t = ((this.time % cycleLength) + cycleLength) % cycleLength;

    if (t < blow) return 'right';
    if (t < blow + calm) return 'calm';
    if (t < blow * 2 + calm) return 'left';
    return 'calm';
  }

  public isInWindZone(bounds: Rect): boolean {
    if (devConfig.cheats.disableWind) return false;
    return this.zones.some((z) => rectsOverlap(bounds, z.rect));
  }

  public getForceAt(bounds: Rect): number {
    const phase = this.getPhase();
    if (phase === 'calm') return 0;

    const direction = phase === 'right' ? 1 : -1;
    for (const zone of this.zones) {
      if (rectsOverlap(bounds, zone.rect)) {
        return devConfig.physics.windStrength * zone.strengthMultiplier * direction;
      }
    }
    return 0;
  }

  public render(ctx: CanvasRenderingContext2D, cameraY: number): void {
    const phase = this.getPhase();
    if (phase === 'calm') return;

    const dir = phase === 'right' ? 1 : -1;
    const viewport: Rect = {
      x: 0,
      y: cameraY,
      width: GAME_CONFIG.VIRTUAL_WIDTH,
      height: GAME_CONFIG.VIRTUAL_HEIGHT,
    };

    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.44)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.25;

    for (const zone of this.zones) {
      if (!rectsOverlap(viewport, zone.rect)) continue;

      const speed = Math.max(
        70,
        devConfig.physics.windStrength * zone.strengthMultiplier * 1.35
      );
      const streakCount = Math.round(16 * zone.strengthMultiplier);

      for (let i = 0; i < streakCount; i++) {
        const rawX = (i * 73 + this.time * speed * dir) % zone.rect.width;
        const wrappedX = rawX < 0 ? rawX + zone.rect.width : rawX;
        const y = zone.rect.y + ((i * 53) % zone.rect.height);
        const length = 16 + (i % 3) * 10;

        const x0 = zone.rect.x + wrappedX;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + length * dir, y + Math.sin(this.time * 4 + i) * 1.5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}