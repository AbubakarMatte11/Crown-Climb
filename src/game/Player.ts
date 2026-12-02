import { BLOCK_PHYSICS, GAME_CONFIG, PLAYER_PHYSICS } from '../config/constants';
import { devConfig } from '../config/devConfig';
import { Animator, type AnimationClip } from '../engine/Animator';
import type { InputSource } from '../engine/InputSource';
import type { SpriteSheet } from '../engine/SpriteSheet';
import { rectsOverlap } from './collision';
import type { CollisionQuery, TileMap } from './TileMap';
import {
  TILE,
  type FacingDirection,
  type GroundSurface,
  type PlayerState,
  type Rect,
  type SolidTile,
} from './types';

type PlayerAnim =
  | 'idle'
  | 'walk'
  | 'charge'
  | 'jump'
  | 'fall'
  | 'bounce'
  | 'splat';

const PLAYER_CLIPS: Record<PlayerAnim, AnimationClip> = {
  idle: { frames: [0], fps: 1, loop: true },
  walk: { frames: [1, 2], fps: 8, loop: true },
  charge: { frames: [3], fps: 1, loop: false },
  jump: { frames: [4], fps: 1, loop: false },
  fall: { frames: [5], fps: 1, loop: false },
  bounce: { frames: [6], fps: 1, loop: false },
  splat: { frames: [7], fps: 1, loop: false },
};

const STEP_INTERVAL = 0.27;

/** Things that happened during one tick (sound, particles, haptics and saves react to these) */
export type PlayerEvent =
  | { type: 'jump'; ratio: number; x: number; y: number }
  | { type: 'charge-full' }
  | { type: 'land'; surface: GroundSurface; fallDistance: number; x: number; y: number }
  | { type: 'splat'; fallDistance: number; x: number; y: number }
  | { type: 'bounce'; x: number; y: number; dir: number }
  | { type: 'bonk'; x: number; y: number }
  | { type: 'spring'; col: number; row: number; x: number; y: number }
  | { type: 'step'; surface: GroundSurface; x: number; y: number }
  | { type: 'recover' };

export interface PlayerSnapshot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: PlayerState;
  facing: FacingDirection;
  chargeTimer: number;
  splatTimer: number;
  recoverTimer: number;
  hasBounced: boolean;
  groundSurface: GroundSurface;
  snowSink: number;
  apexY: number;
  jumps: number;
  falls: number;
  /** Input buffers that affect physics (must survive save/restore for replays to match) */
  bufferedDir?: number;
  bufferedDirAge?: number;
  airJumpBuffered?: boolean;
}

const PLAYER_STATES: ReadonlySet<string> = new Set(['idle', 'walking', 'charging', 'airborne', 'sliding', 'splat']);

function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

function surfaceForTile(tile: SolidTile['tile']): GroundSurface {
  switch (tile) {
    case TILE.ICE:
      return 'ice';
    case TILE.SNOW:
      return 'snow';
    case TILE.SPRING:
      return 'spring';
    case TILE.BELT_LEFT:
      return 'belt-left';
    case TILE.BELT_RIGHT:
      return 'belt-right';
    case TILE.CRUMBLE:
      return 'crumble';
    case TILE.GEAR_A:
    case TILE.GEAR_B:
      return 'gear';
    case TILE.ONEWAY:
      return 'oneway';
    default:
      return 'normal';
  }
}

export class Player {
  public x: number;
  public y: number;
  /** Position at the start of the last tick (render interpolation) */
  public prevX: number;
  public prevY: number;
  public readonly width = PLAYER_PHYSICS.WIDTH;
  public readonly height = PLAYER_PHYSICS.HEIGHT;

  public vx = 0;
  public vy = 0;
  public state: PlayerState = 'idle';
  public facing: FacingDirection = 1;

  private chargeTimer = 0;
  private splatTimer = 0;
  private recoverTimer = 0;
  private hasBounced = false;
  private readonly animator = new Animator<PlayerAnim>(PLAYER_CLIPS, 'idle');
  private groundSurface: GroundSurface = 'normal';
  private snowSink = 0;
  /** Highest point (smallest y) of the current airborne phase */
  private apexY = 0;
  private stepTimer = 0;
  /** Last non-zero direction input and how many ticks ago it was held */
  private bufferedDir: -1 | 0 | 1 = 0;
  private bufferedDirAge = 99;
  private jumpHeldNow = false;
  private airJumpBuffered = false;

  /** Visual-only squash after landing */
  private landSquash = 0;

  public jumps = 0;
  public falls = 0;

  /** Mirror/NG+ modifier: snow no longer cushions long falls */
  public snowCushions = true;

  /** Assist mode: long falls never splat (run is marked assisted) */
  public noSplat = false;

  /** Events produced during the last update (drained by GameSim) */
  public readonly events: PlayerEvent[] = [];

  constructor(
    startX: number,
    startY: number,
    private readonly spriteSheet: SpriteSheet | null
  ) {
    this.x = startX;
    this.y = startY;
    this.prevX = startX;
    this.prevY = startY;
    this.apexY = startY;
  }

  public reset(startX: number, startY: number): void {
    this.x = startX;
    this.y = startY;
    this.prevX = startX;
    this.prevY = startY;
    this.vx = 0;
    this.vy = 0;
    this.state = 'idle';
    this.facing = 1;
    this.chargeTimer = 0;
    this.splatTimer = 0;
    this.recoverTimer = 0;
    this.hasBounced = false;
    this.jumps = 0;
    this.falls = 0;
    this.groundSurface = 'normal';
    this.snowSink = 0;
    this.apexY = startY;
    this.stepTimer = 0;
    this.landSquash = 0;
    this.bufferedDir = 0;
    this.bufferedDirAge = 99;
    this.airJumpBuffered = false;
    this.jumpHeldNow = false;
    this.events.length = 0;
  }

  public teleport(targetX: number, targetY: number): void {
    this.x = targetX;
    this.y = targetY;
    this.prevX = targetX;
    this.prevY = targetY;
    this.vx = 0;
    this.vy = 0;
    this.chargeTimer = 0;
    this.splatTimer = 0;
    this.recoverTimer = 0;
    this.hasBounced = false;
    this.state = 'airborne';
    this.snowSink = 0;
    this.apexY = targetY;
  }

  public getSnapshot(): PlayerSnapshot {
    return {
      x: this.x,
      y: this.y,
      vx: this.vx,
      vy: this.vy,
      state: this.state,
      facing: this.facing,
      chargeTimer: this.chargeTimer,
      splatTimer: this.splatTimer,
      recoverTimer: this.recoverTimer,
      hasBounced: this.hasBounced,
      groundSurface: this.groundSurface,
      snowSink: this.snowSink,
      apexY: this.apexY,
      jumps: this.jumps,
      falls: this.falls,
      bufferedDir: this.bufferedDir,
      bufferedDirAge: this.bufferedDirAge,
      airJumpBuffered: this.airJumpBuffered,
    };
  }

  public applySnapshot(s: Partial<PlayerSnapshot>): void {
    const num = (v: unknown, fallback: number): number =>
      typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    this.x = num(s.x, this.x);
    this.y = num(s.y, this.y);
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = num(s.vx, 0);
    this.vy = num(s.vy, 0);
    this.state = typeof s.state === 'string' && PLAYER_STATES.has(s.state) ? s.state : 'airborne';
    this.facing = s.facing === -1 ? -1 : 1;
    this.chargeTimer = num(s.chargeTimer, 0);
    this.splatTimer = num(s.splatTimer, 0);
    this.recoverTimer = num(s.recoverTimer, 0);
    this.hasBounced = Boolean(s.hasBounced);
    this.groundSurface = (s.groundSurface as GroundSurface) ?? 'normal';
    this.snowSink = num(s.snowSink, 0);
    this.apexY = num(s.apexY, this.y);
    this.jumps = Math.max(0, Math.floor(num(s.jumps, 0)));
    this.falls = Math.max(0, Math.floor(num(s.falls, 0)));
    this.bufferedDir = s.bufferedDir === -1 || s.bufferedDir === 1 ? s.bufferedDir : 0;
    this.bufferedDirAge = Math.max(0, Math.min(99, Math.floor(num(s.bufferedDirAge, 99))));
    this.airJumpBuffered = Boolean(s.airJumpBuffered);
  }

  public get centerY(): number {
    return this.y + this.height / 2;
  }

  public get chargeRatio(): number {
    if (this.state !== 'charging') return 0;
    const maxTime = Math.max(0.05, devConfig.physics.maxChargeTime);
    return Math.min(1, this.chargeTimer / maxTime);
  }

  public get animFrame(): number {
    return this.animator.currentFrame;
  }

  public get currentSnowSink(): number {
    return Math.round(this.snowSink);
  }

  public get currentSurface(): GroundSurface {
    return this.groundSurface;
  }

  /** True while standing on something (crumble ledges react to this) */
  public get isStanding(): boolean {
    return this.state === 'idle' || this.state === 'walking' || this.state === 'charging' || this.state === 'splat';
  }

  public update(
    dt: number,
    input: InputSource,
    tileMap: TileMap,
    windForceX = 0
  ): void {
    this.prevX = this.x;
    this.prevY = this.y;
    if (this.landSquash > 0) this.landSquash = Math.max(0, this.landSquash - dt);

    // Dev Cheat: Noclip Free Fly
    if (devConfig.cheats.noclipFly) {
      this.handleNoclipFly(dt, input, tileMap);
      this.snowSink = 0;
      this.syncAnimation(dt);
      return;
    }

    this.unstick(tileMap);

    // Direction buffer: remember the last held direction for a few ticks (used at release)
    const dirNow = input.isDown('left') && !input.isDown('right') ? -1 : input.isDown('right') && !input.isDown('left') ? 1 : 0;
    if (dirNow !== 0) {
      this.bufferedDir = dirNow;
      this.bufferedDirAge = 0;
    } else if (this.bufferedDirAge < 99) {
      this.bufferedDirAge++;
    }
    // Pressing jump in mid-air and holding it starts the charge on the landing tick
    this.jumpHeldNow = input.isDown('jump');
    if (this.state === 'airborne' || this.state === 'sliding') {
      if (input.wasJustPressed('jump')) this.airJumpBuffered = true;
      if (!this.jumpHeldNow) this.airJumpBuffered = false;
    } else {
      this.airJumpBuffered = false;
    }

    switch (this.state) {
      case 'idle':
      case 'walking':
        this.handleGroundedState(dt, input, windForceX);
        break;
      case 'charging':
        this.handleChargingState(dt, input, windForceX);
        break;
      case 'airborne':
        this.applyAirWind(dt, windForceX);
        if (devConfig.cheats.infiniteAirJump && input.wasJustPressed('jump')) {
          this.chargeTimer = devConfig.physics.maxChargeTime * 0.72;
          this.launchJump(input.isDown('left'), input.isDown('right'));
        }
        break;
      case 'sliding':
        if (devConfig.cheats.infiniteAirJump && input.wasJustPressed('jump')) {
          this.chargeTimer = devConfig.physics.maxChargeTime * 0.72;
          this.launchJump(input.isDown('left'), input.isDown('right'));
        }
        break;
      case 'splat':
        this.handleSplatState(dt, input);
        break;
    }

    this.applyPhysicsAndCollisions(dt, tileMap);

    const inSnow =
      this.groundSurface === 'snow' &&
      this.state !== 'airborne' &&
      this.state !== 'sliding';
    this.snowSink = inSnow ? moveToward(this.snowSink, 7, 65 * dt) : 0;

    if (this.state === 'walking') {
      this.stepTimer += dt;
      if (this.stepTimer >= STEP_INTERVAL) {
        this.stepTimer -= STEP_INTERVAL;
        this.events.push({ type: 'step', surface: this.groundSurface, x: this.x + this.width / 2, y: this.y + this.height });
      }
    } else {
      this.stepTimer = STEP_INTERVAL * 0.6;
    }

    this.syncAnimation(dt);
  }

  /** Pushes the knight out of solid tiles (after warps, editor paint or bad saves) */
  public unstick(tileMap: TileMap): boolean {
    const overlapping = (bx: number, by: number): boolean => {
      const b = { x: bx, y: by, width: this.width, height: this.height };
      return tileMap.getSolidRectsNear(b).some((s) => rectsOverlap(b, s));
    };
    if (!overlapping(this.x, this.y)) return false;
    for (let d = 1; d <= 48; d++) {
      const candidates: [number, number][] = [
        [0, -d],
        [-d, 0],
        [d, 0],
        [0, d],
        [-d, -d],
        [d, -d],
      ];
      for (const [dx, dy] of candidates) {
        const nx = this.x + dx;
        const ny = this.y + dy;
        if (nx < GAME_CONFIG.TILE_SIZE || nx + this.width > GAME_CONFIG.VIRTUAL_WIDTH - GAME_CONFIG.TILE_SIZE) continue;
        if (!overlapping(nx, ny)) {
          this.x = nx;
          this.y = ny;
          this.prevX = nx;
          this.prevY = ny;
          return true;
        }
      }
    }
    return false;
  }

  private handleNoclipFly(
    dt: number,
    input: InputSource,
    tileMap: TileMap
  ): void {
    const flySpeed = 280;
    const dx = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
    const dy =
      (input.isDown('down') ? 1 : 0) -
      (input.isDown('up') || input.isDown('jump') ? 1 : 0);

    if (dx !== 0) this.facing = dx > 0 ? 1 : -1;
    this.vx = dx * flySpeed;
    this.vy = dy * flySpeed;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const minX = GAME_CONFIG.TILE_SIZE;
    const maxX = GAME_CONFIG.VIRTUAL_WIDTH - GAME_CONFIG.TILE_SIZE - this.width;
    const minY = GAME_CONFIG.TILE_SIZE;
    const maxY =
      tileMap.rows * GAME_CONFIG.TILE_SIZE - GAME_CONFIG.TILE_SIZE - this.height;

    this.x = Math.max(minX, Math.min(maxX, this.x));
    this.y = Math.max(minY, Math.min(maxY, this.y));
    this.state = 'airborne';
    this.hasBounced = false;
    this.apexY = this.y;
  }

  /**
   * @param alpha render interpolation between the previous and current tick (0..1)
   */
  public render(ctx: CanvasRenderingContext2D, alpha = 1): void {
    const sheet = this.spriteSheet;
    if (!sheet) return;
    const rx = this.prevX + (this.x - this.prevX) * alpha;
    const ry = this.prevY + (this.y - this.prevY) * alpha;
    const spriteX = rx - (sheet.frameWidth - this.width) / 2;
    const spriteY = ry + this.height - sheet.frameHeight;
    const sinkPx = Math.round(this.snowSink);

    // Squash & stretch around the feet
    let sx = 1;
    let sy = 1;
    if (this.state === 'charging') {
      const r = this.chargeRatio;
      sx = 1 + 0.08 * r;
      sy = 1 - 0.1 * r;
    } else if (this.landSquash > 0) {
      const k = this.landSquash / 0.16;
      sx = 1 + 0.14 * k;
      sy = 1 - 0.14 * k;
    } else if (this.state === 'airborne' && this.vy < -200) {
      sx = 0.94;
      sy = 1.06;
    }
    const feetX = rx + this.width / 2;
    const feetY = ry + this.height;

    const drawSprite = (yOffset: number): void => {
      ctx.save();
      if (sx !== 1 || sy !== 1) {
        ctx.translate(feetX, feetY + yOffset);
        ctx.scale(sx, sy);
        ctx.translate(-feetX, -(feetY + yOffset));
      }
      sheet.drawFrame(ctx, this.animator.currentFrame, spriteX, spriteY + yOffset, this.facing === -1);
      ctx.restore();
    };

    if (sinkPx > 0) {
      const groundY = Math.round(ry + this.height);

      ctx.save();
      ctx.beginPath();
      ctx.rect(
        spriteX - 4,
        spriteY - 8,
        sheet.frameWidth + 8,
        groundY - (spriteY - 8)
      );
      ctx.clip();
      drawSprite(sinkPx);
      ctx.restore();

      const cx = rx + this.width / 2;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(cx - 10, groundY - 3, 20, 5, 3);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 5, groundY - 2, 3.5, 0, Math.PI * 2);
      ctx.arc(cx + 1, groundY - 3, 4, 0, Math.PI * 2);
      ctx.arc(cx + 6, groundY - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawSprite(0);
    }

    // Crisp rounded jump charge bar
    if (this.state === 'charging') {
      const barW = 20;
      const barX = rx + this.width / 2 - barW / 2;
      const barY = ry - 7 + sinkPx;
      ctx.fillStyle = 'rgba(13, 16, 24, 0.85)';
      ctx.beginPath();
      ctx.roundRect(barX - 1, barY - 1, barW + 2, 5, 2.5);
      ctx.fill();

      const fillGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      fillGrad.addColorStop(0, '#68d391');
      fillGrad.addColorStop(0.6, '#f6e05e');
      fillGrad.addColorStop(1, '#fc8181');
      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(2, barW * this.chargeRatio), 3, 1.5);
      ctx.fill();
    }

    // Dev Debug Hitbox
    if (devConfig.cheats.showHitboxes) {
      ctx.save();
      ctx.strokeStyle = devConfig.cheats.noclipFly ? '#63b3ed' : '#68d391';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx, ry, this.width, this.height);
      ctx.restore();
    }
  }

  private syncAnimation(dt: number): void {
    if (this.state === 'splat') {
      this.animator.play('splat');
    } else if (this.state === 'charging') {
      this.animator.play('charge');
    } else if (this.state === 'walking') {
      this.animator.play('walk');
    } else if (this.state === 'sliding') {
      this.animator.play('fall');
    } else if (this.state === 'airborne') {
      if (this.hasBounced) {
        this.animator.play('bounce');
      } else {
        this.animator.play(this.vy < 0 ? 'jump' : 'fall');
      }
    } else {
      this.animator.play('idle');
    }

    this.animator.update(dt);
  }

  private beltVx(): number {
    if (this.groundSurface === 'belt-left') return -BLOCK_PHYSICS.BELT_SPEED;
    if (this.groundSurface === 'belt-right') return BLOCK_PHYSICS.BELT_SPEED;
    return 0;
  }

  private handleGroundedState(
    dt: number,
    input: InputSource,
    windForceX: number
  ): void {
    const p = devConfig.physics;
    const left = input.isDown('left');
    const right = input.isDown('right');

    if (input.wasJustPressed('jump')) {
      if (this.groundSurface !== 'ice') {
        this.vx = this.beltVx();
      }
      this.chargeTimer = 0;
      this.state = 'charging';
      return;
    }

    const walkSpeed =
      this.groundSurface === 'snow' ? p.snowWalkSpeed : p.walkSpeed;

    let targetVx = 0;
    if (left && !right) {
      this.facing = -1;
      targetVx = -walkSpeed;
      this.state = walkSpeed > 0 ? 'walking' : 'idle';
    } else if (right && !left) {
      this.facing = 1;
      targetVx = walkSpeed;
      this.state = walkSpeed > 0 ? 'walking' : 'idle';
    } else {
      this.state = 'idle';
    }

    if (this.groundSurface === 'ice') {
      const rate = targetVx !== 0 ? p.iceAccel : p.iceFriction;
      this.vx = moveToward(this.vx, targetVx, rate * dt);
      this.vx += windForceX * 0.35 * dt;
    } else {
      this.vx = targetVx + this.beltVx();
    }
  }

  private handleChargingState(
    dt: number,
    input: InputSource,
    windForceX: number
  ): void {
    const p = devConfig.physics;
    if (this.groundSurface === 'ice') {
      this.vx = moveToward(this.vx, 0, p.iceFriction * dt);
      this.vx += windForceX * 0.35 * dt;
    } else {
      this.vx = this.beltVx();
    }

    const before = this.chargeRatio;
    this.chargeTimer += dt;
    if (before < 1 && this.chargeRatio >= 1) this.events.push({ type: 'charge-full' });

    const left = input.isDown('left');
    const right = input.isDown('right');
    if (left && !right) this.facing = -1;
    if (right && !left) this.facing = 1;

    const reachedMax = this.chargeTimer >= p.maxChargeTime;
    if (reachedMax || input.wasJustReleased('jump') || !input.isDown('jump')) {
      this.launchJump(left, right);
    }
  }

  private applyAirWind(dt: number, windForceX: number): void {
    if (windForceX === 0) return;
    const maxWind = devConfig.physics.maxWindVx;
    this.vx = Math.max(-maxWind, Math.min(maxWind, this.vx + windForceX * dt));
  }

  private launchJump(left: boolean, right: boolean): void {
    const p = devConfig.physics;
    const maxTime = Math.max(0.05, p.maxChargeTime);
    let ratio = Math.min(1, this.chargeTimer / maxTime);

    // Deep snow: a feeble tap does nothing, weak jumps are raised to a minimum power
    if (this.groundSurface === 'snow') {
      if (ratio <= 0.2) {
        this.chargeTimer = 0;
        this.state = 'idle';
        return;
      }
      ratio = Math.max(0.3, ratio);
    }

    const boost = this.groundSurface === 'spring' ? BLOCK_PHYSICS.SPRING_JUMP_BOOST : 1;
    const jumpSpeedY = (p.minJumpVy + (p.maxJumpVy - p.minJumpVy) * ratio) * boost;

    this.vy = -jumpSpeedY;

    // Direction is taken at release; a direction let go of a few ticks earlier still counts
    let dir = left && !right ? -1 : right && !left ? 1 : 0;
    if (dir === 0 && this.bufferedDirAge <= 3) dir = this.bufferedDir;

    if (this.groundSurface === 'ice') {
      // On ice the jump adds to the momentum you already have
      this.vx = Math.max(-p.jumpVx, Math.min(p.jumpVx, this.vx + dir * p.jumpVx));
    } else {
      this.vx = dir * p.jumpVx;
    }
    if (dir !== 0) this.facing = dir as FacingDirection;

    this.chargeTimer = 0;
    this.hasBounced = false;
    this.state = 'airborne';
    this.apexY = this.y;
    this.jumps++;
    this.events.push({ type: 'jump', ratio, x: this.x + this.width / 2, y: this.y + this.height });
  }

  private handleSplatState(dt: number, input: InputSource): void {
    this.vx = 0;
    if (this.splatTimer > 0) {
      this.splatTimer -= dt;
      if (this.splatTimer <= 0) {
        this.splatTimer = 0;
        this.recoverTimer = PLAYER_PHYSICS.SPLAT_AUTO_RECOVER;
      }
      return;
    }
    this.recoverTimer -= dt;
    const wantsUp =
      input.wasJustPressed('jump') ||
      input.wasJustPressed('left') ||
      input.wasJustPressed('right') ||
      input.isDown('left') ||
      input.isDown('right');
    if (wantsUp || this.recoverTimer <= 0) {
      this.recoverTimer = 0;
      this.state = 'idle';
      this.events.push({ type: 'recover' });
    }
  }

  private query(axis: 'x' | 'y', prevX: number, prevY: number): CollisionQuery {
    return {
      axis,
      vx: this.vx,
      vy: this.vy,
      prevX,
      prevY,
      width: this.width,
      height: this.height,
    };
  }

  private applyPhysicsAndCollisions(dt: number, tileMap: TileMap): void {
    const p = devConfig.physics;

    // Updraft columns lift you while airborne (never slow a faster rise)
    if (this.state === 'airborne' && tileMap.isInUpdraft(this.getBounds())) {
      if (this.vy > -BLOCK_PHYSICS.UPDRAFT_MAX_RISE) {
        this.vy = Math.max(-BLOCK_PHYSICS.UPDRAFT_MAX_RISE, this.vy - BLOCK_PHYSICS.UPDRAFT_ACCEL * dt);
      }
    }

    // Grounded bodies probe the floor every tick (move first, then gravity, as in the genre classic)
    const standing = this.state === 'idle' || this.state === 'walking' || this.state === 'charging' || this.state === 'splat';
    if (standing && this.vy >= 0 && this.vy < p.gravity * dt) this.vy = p.gravity * dt;

    const travel = Math.max(Math.abs(this.vx), Math.abs(this.vy)) * dt;
    const steps = Math.max(1, Math.ceil(travel / PLAYER_PHYSICS.MAX_STEP_PX));
    const sdt = dt / steps;

    let landing: SolidTile | null = null;
    let impactVy = 0;
    for (let i = 0; i < steps; i++) {
      this.moveX(sdt, tileMap);
      const hit = this.moveY(sdt, tileMap);
      if (hit && hit.kind === 'land') {
        landing = hit.tile;
        impactVy = Math.max(impactVy, hit.impactVy);
      }
    }

    let grounded = false;
    if (landing) {
      grounded = this.onGroundContact(landing, impactVy, tileMap);
    }

    // Gravity after the move: the first airborne tick travels at the full jump speed
    if (!grounded) this.vy = Math.min(this.vy + p.gravity * dt, p.maxFallSpeed);

    const onSlope = this.resolveSlopes(tileMap, grounded);

    if (!grounded && !onSlope && this.state !== 'airborne') {
      this.chargeTimer = 0;
      this.state = 'airborne';
      this.apexY = this.y;
    }

    if (this.state === 'airborne') {
      this.apexY = Math.min(this.apexY, this.y);
    }
  }

  private isLedgeCatch(s: SolidTile): boolean {
    if (this.state !== 'airborne' || this.vy < 0) return false;
    if (s.tile === TILE.SLOPE_LEFT || s.tile === TILE.SLOPE_RIGHT) return false;
    const sink = this.y + this.height - s.y;
    return sink > 0 && sink <= PLAYER_PHYSICS.LEDGE_TOLERANCE;
  }

  private moveX(sdt: number, tileMap: TileMap): void {
    if (this.vx === 0) return;
    const p = devConfig.physics;
    const prevX = this.x;
    this.x += this.vx * sdt;

    const bounds = this.getBounds();
    const hits = tileMap
      .getSolidRectsNear(bounds, this.query('x', prevX, this.y))
      .filter((s) => rectsOverlap(bounds, s) && !this.isLedgeCatch(s));
    if (hits.length === 0) return;

    if (this.vx > 0) {
      this.x = Math.min(...hits.map((s) => s.x)) - this.width;
    } else {
      this.x = Math.max(...hits.map((s) => s.x + s.width));
    }

    if (this.state === 'airborne' && Math.abs(this.vx) > 1) {
      const limit = Math.max(p.jumpVx, p.maxWindVx);
      const dir = Math.sign(this.vx);
      this.vx = Math.max(-limit, Math.min(limit, -this.vx * p.wallBounceRestitution));
      this.hasBounced = true;
      this.events.push({ type: 'bounce', x: this.x + (dir > 0 ? this.width : 0), y: this.y + this.height / 2, dir });
    } else {
      this.vx = 0;
    }
  }

  private moveY(
    sdt: number,
    tileMap: TileMap
  ): { kind: 'land'; tile: SolidTile; impactVy: number } | { kind: 'bonk' } | null {
    if (this.vy === 0) return null;
    const prevY = this.y;
    this.y += this.vy * sdt;

    const bounds = this.getBounds();
    const hits = tileMap
      .getSolidRectsNear(bounds, this.query('y', this.x, prevY))
      .filter((s) => rectsOverlap(bounds, s));
    if (hits.length === 0) return null;

    if (this.vy > 0) {
      const top = Math.min(...hits.map((s) => s.y));
      this.y = top - this.height;
      const cx = this.x + this.width / 2;
      const atTop = hits.filter((s) => s.y === top);
      const tile = atTop.find((s) => cx >= s.x && cx < s.x + s.width) ?? atTop[0];
      const impactVy = this.vy;
      this.vy = 0;
      return { kind: 'land', tile, impactVy };
    }

    const bottom = Math.max(...hits.map((s) => s.y + s.height));
    this.y = bottom;
    const speed = this.vy;
    this.vy = 0;
    // Ceiling bonk: upward speed stops and sideways speed halves
    if (this.state === 'airborne') this.vx *= 0.5;
    if (this.state === 'airborne' && speed < -60) {
      this.events.push({ type: 'bonk', x: this.x + this.width / 2, y: this.y });
      return { kind: 'bonk' };
    }
    return null;
  }

  /** Handles touching the ground; returns false when a spring launched the knight */
  private onGroundContact(tile: SolidTile, impactVy: number, tileMap: TileMap): boolean {
    const p = devConfig.physics;
    const surface = surfaceForTile(tile.tile);

    if (this.state !== 'airborne' && this.state !== 'sliding') {
      this.groundSurface = surface;
      return true;
    }

    const fallDistance = Math.max(0, this.y - this.apexY);
    this.hasBounced = false;

    if (tile.tile === TILE.SPRING && impactVy >= BLOCK_PHYSICS.SPRING_MIN_IMPACT) {
      this.vy = -Math.min(BLOCK_PHYSICS.SPRING_MAX_LAUNCH, impactVy * BLOCK_PHYSICS.SPRING_RESTITUTION);
      this.state = 'airborne';
      this.apexY = this.y;
      tileMap.pokeSpring(tile.col, tile.row);
      this.events.push({ type: 'spring', col: tile.col, row: tile.row, x: this.x + this.width / 2, y: this.y + this.height });
      return false;
    }

    this.groundSurface = surface;
    if (surface === 'ice') {
      this.vx *= p.iceLandKeep;
    } else {
      this.vx = 0;
    }

    const cushioned = surface === 'snow' && this.snowCushions;
    const shouldSplat =
      !devConfig.cheats.godModeNoSplat &&
      !this.noSplat &&
      this.state === 'airborne' &&
      !cushioned &&
      impactVy >= p.maxFallSpeed - 0.5;

    const fx = this.x + this.width / 2;
    const fy = this.y + this.height;
    if (shouldSplat) {
      this.state = 'splat';
      this.splatTimer = p.splatDuration;
      this.recoverTimer = p.splatDuration <= 0 ? PLAYER_PHYSICS.SPLAT_AUTO_RECOVER : 0;
      this.falls++;
      this.landSquash = 0.16;
      this.events.push({ type: 'splat', fallDistance, x: fx, y: fy });
    } else {
      this.state = 'idle';
      this.landSquash = 0.16;
      this.events.push({ type: 'land', surface, fallDistance, x: fx, y: fy });
      // Jump pressed in mid-air and still held: start charging on the landing tick
      if (this.airJumpBuffered && this.jumpHeldNow) {
        this.state = 'charging';
        this.chargeTimer = 0;
      }
    }
    this.airJumpBuffered = false;
    return true;
  }

  private resolveSlopes(tileMap: TileMap, grounded: boolean): boolean {
    if (this.vy < 0) return false;

    const slopes = tileMap.getSlopeTilesNear(this.getBounds());
    const feetY = this.y + this.height;
    const slideSpeed = devConfig.physics.slideSpeed;

    let bestSurface = Infinity;
    let bestType: (typeof slopes)[number]['type'] | null = null;
    for (const slope of slopes) {
      const left = Math.max(this.x, slope.x);
      const right = Math.min(this.x + this.width, slope.x + slope.size);
      if (right <= left) continue;
      const isRightSlope = slope.type === TILE.SLOPE_RIGHT;
      const relX = isRightSlope ? right - slope.x : left - slope.x;
      const surfaceY = isRightSlope ? slope.y + slope.size - relX : slope.y + relX;
      if (grounded && surfaceY >= feetY - 0.5) continue;
      if (feetY >= surfaceY - 2 && feetY <= surfaceY + 12 && surfaceY < bestSurface) {
        bestSurface = surfaceY;
        bestType = slope.type;
      }
    }
    if (bestType === null) return false;

    const newY = bestSurface - this.height;
    const test = { x: this.x, y: newY, width: this.width, height: this.height };
    if (tileMap.getSolidRectsNear(test).some((s) => rectsOverlap(test, s))) return false;

    this.y = newY;
    const slideDir: FacingDirection = bestType === TILE.SLOPE_RIGHT ? -1 : 1;
    this.vx = slideDir * slideSpeed;
    this.vy = slideSpeed;
    this.facing = slideDir;
    this.chargeTimer = 0;
    this.hasBounced = false;
    this.state = 'sliding';
    this.apexY = this.y;
    return true;
  }

  public getBounds(): Rect {
    return {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
    };
  }
}
