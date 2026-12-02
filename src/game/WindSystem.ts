import { GAME_CONFIG } from '../config/constants';
import { devConfig } from '../config/devConfig';
import { rectsOverlap } from './collision';
import type { Rect, WindZone } from './types';

export type WindPhase = 'right' | 'left' | 'calm';

/**
 * Wind cycles right -> calm -> left -> calm. In solo play the cycle runs on the
 * simulation clock (pauses with the game, replays exactly). In a multiplayer room
 * outside a race it runs on the shared room clock so everyone feels the same gusts.
 */
export class WindSystem {
  private time = 0;
  private simTime = 0;
  private sharedOffsetSeconds: number | null = null;
  private zones: WindZone[];
  /** NG+ / Mirror Tower strength multiplier */
  public strengthScale = 1;
  public reducedMotion = false;

  constructor(zones: readonly WindZone[]) {
    this.zones = [...zones];
  }

  public setZones(zones: readonly WindZone[]): void {
    this.zones = [...zones];
  }

  public getZones(): readonly WindZone[] {
    return this.zones;
  }

  /** Switches to the shared room clock (offset vs Date.now) or back to the sim clock (null) */
  public setClockOffsetMs(offsetMs: number | null): void {
    this.sharedOffsetSeconds = offsetMs === null ? null : offsetMs / 1000;
    this.syncTime();
  }

  public get usesSharedClock(): boolean {
    return this.sharedOffsetSeconds !== null;
  }

  public getSimTime(): number {
    return this.simTime;
  }

  public setSimTime(t: number): void {
    this.simTime = Number.isFinite(t) ? t : 0;
    this.syncTime();
  }

  public update(dt: number): void {
    this.simTime += dt;
    this.syncTime();
  }

  private syncTime(): void {
    this.time =
      this.sharedOffsetSeconds === null
        ? this.simTime
        : Date.now() / 1000 + this.sharedOffsetSeconds;
  }

  public getPhase(): WindPhase {
    if (devConfig.cheats.disableWind || devConfig.physics.windStrength <= 0) {
      return 'calm';
    }
    return this.phaseAt(this.time);
  }

  private phaseAt(time: number): WindPhase {
    const blow = Math.max(0.2, devConfig.physics.windBlowDuration);
    const calm = Math.max(0.1, devConfig.physics.windCalmDuration);
    const cycleLength = (blow + calm) * 2;
    const t = ((time % cycleLength) + cycleLength) % cycleLength;

    if (t < blow) return 'right';
    if (t < blow + calm) return 'calm';
    if (t < blow * 2 + calm) return 'left';
    return 'calm';
  }

  /** Seconds until the next gust starts (0 while blowing) — drives the warning whoosh */
  public secondsUntilGust(): number {
    if (this.getPhase() !== 'calm') return 0;
    for (let s = 0.05; s <= 10; s += 0.05) {
      if (this.phaseAt(this.time + s) !== 'calm') return s;
    }
    return 10;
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
        return devConfig.physics.windStrength * zone.strengthMultiplier * this.strengthScale * direction;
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
      const streakCount = Math.round((this.reducedMotion ? 6 : 16) * zone.strengthMultiplier);
      const t = this.reducedMotion ? 0 : this.time;

      for (let i = 0; i < streakCount; i++) {
        const rawX = (i * 73 + t * speed * dir) % zone.rect.width;
        const wrappedX = rawX < 0 ? rawX + zone.rect.width : rawX;
        const y = zone.rect.y + ((i * 53) % zone.rect.height);
        const length = 16 + (i % 3) * 10;

        const x0 = zone.rect.x + wrappedX;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + length * dir, y + Math.sin(t * 4 + i) * 1.5);
        ctx.stroke();
      }
    }
    // Direction arrow so reduced-motion players still read the gust
    if (this.reducedMotion) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.6)';
      ctx.font = '700 14px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(dir > 0 ? '»»»' : '«««', GAME_CONFIG.VIRTUAL_WIDTH / 2, cameraY + 330);
    }
    ctx.restore();
  }
}
