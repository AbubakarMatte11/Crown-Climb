import { GAME_CONFIG, PLAYER_PHYSICS } from '../config/constants';
import { MaskInput } from '../engine/InputSource';
import type { SpriteSheet } from '../engine/SpriteSheet';
import { GameSim } from './GameSim';
import { InputRecorder } from './Replay';
import type { TowerDef } from './TowerDef';

/**
 * Replays a recorded run as a translucent ghost by re-simulating its inputs
 * in its own GameSim (same tower + physics), kept in lock-step with the live run's tick count.
 */
export class GhostRunner {
  private readonly sim: GameSim;
  private readonly input = new MaskInput();
  private readonly masks: Uint8Array;
  private cursor = 0;
  public readonly label: string;
  public readonly color: string;

  constructor(def: TowerDef, mirror: boolean, inputs: string, label: string, color = '#f6d55c') {
    this.sim = new GameSim(def, null);
    this.sim.setModifiers({ mirror });
    this.sim.reset();
    this.masks = InputRecorder.decode(inputs)?.toMasks() ?? new Uint8Array(0);
    this.label = label;
    this.color = color;
  }

  public get finished(): boolean {
    return this.cursor >= this.masks.length;
  }

  /** Advances the ghost until it has simulated `tick` ticks (fast-forwards after loading a save) */
  public stepTo(tick: number): void {
    const target = Math.min(tick, this.masks.length);
    while (this.cursor < target) {
      this.input.push(this.masks[this.cursor]);
      this.sim.step(GAME_CONFIG.FIXED_DT, this.input);
      this.cursor++;
    }
  }

  public reset(): void {
    this.sim.reset();
    this.input.reset();
    this.cursor = 0;
  }

  public render(ctx: CanvasRenderingContext2D, sheet: SpriteSheet, cameraY: number): void {
    const p = this.sim.player;
    const H = GAME_CONFIG.VIRTUAL_HEIGHT;
    if (p.y + p.height < cameraY - 8 || p.y > cameraY + H + 8) {
      // Off-screen marker
      const above = p.y < cameraY;
      const x = Math.max(28, Math.min(GAME_CONFIG.VIRTUAL_WIDTH - 28, p.x + 8));
      const y = above ? cameraY + 50 : cameraY + H - 26;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
      ctx.beginPath();
      ctx.roundRect(x - 24, y - 6, 48, 12, 4);
      ctx.fill();
      ctx.fillStyle = this.color;
      ctx.font = '700 7.5px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${above ? '▲' : '▼'} ${this.label}`, x, y);
      ctx.restore();
      return;
    }
    const spriteX = p.x - (sheet.frameWidth - PLAYER_PHYSICS.WIDTH) / 2;
    const spriteY = p.y + PLAYER_PHYSICS.HEIGHT - sheet.frameHeight + p.currentSnowSink;
    ctx.save();
    ctx.globalAlpha = 0.38;
    sheet.drawFrame(ctx, p.animFrame, spriteX, spriteY, p.facing === -1);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = this.color;
    ctx.font = '700 7px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.label, p.x + PLAYER_PHYSICS.WIDTH / 2, p.y - 6);
    ctx.restore();
  }
}
