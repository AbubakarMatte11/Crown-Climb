import { PLAYER_PHYSICS, BIOME_PHYSICS } from '../config/constants';
import { Animator, type AnimationClip } from '../engine/Animator';
import type { InputManager } from '../engine/InputManager';
import type { SoundManager } from '../engine/SoundManager';
import type { SpriteSheet } from '../engine/SpriteSheet';
import { rectsOverlap } from './collision';
import type { TileMap } from './TileMap';
import { TILE, type FacingDirection, type PlayerState, type Rect, GroundSurface } from './types';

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

function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

export class Player {
  public x: number;
  public y: number;
  public readonly width = PLAYER_PHYSICS.WIDTH;
  public readonly height = PLAYER_PHYSICS.HEIGHT;

  public vx = 0;
  public vy = 0;
  public state: PlayerState = 'idle';
  public facing: FacingDirection = 1;

  private chargeTimer = 0;
  private splatTimer = 0;
  private hasBounced = false;
  private readonly animator = new Animator<PlayerAnim>(PLAYER_CLIPS, 'idle');
  private groundSurface: GroundSurface = 'normal';
  private snowSink = 0;

  public jumps = 0;
  public falls = 0;

  constructor(
    startX: number,
    startY: number,
    private readonly spriteSheet: SpriteSheet,
    private readonly sound: SoundManager,
    private readonly onLand?: () => void
  ) {
    this.x = startX;
    this.y = startY;
  }

  public reset(startX: number, startY: number): void {
    this.x = startX;
    this.y = startY;
    this.vx = 0;
    this.vy = 0;
    this.state = 'idle';
    this.facing = 1;
    this.chargeTimer = 0;
    this.splatTimer = 0;
    this.hasBounced = false;
    this.jumps = 0;
    this.falls = 0;
    this.groundSurface = 'normal';
    this.snowSink = 0;
  }
  public teleport(targetX: number, targetY: number): void {
    this.x = targetX;
    this.y = targetY;
    this.vx = 0;
    this.vy = 0;
    this.chargeTimer = 0;
    this.splatTimer = 0;
    this.hasBounced = false;
    this.state = 'airborne';
    this.snowSink = 0;
  }

  public get centerY(): number {
    return this.y + this.height / 2;
  }

  public get chargeRatio(): number {
    return Math.min(1, this.chargeTimer / PLAYER_PHYSICS.MAX_CHARGE_TIME);
  }

  public get animFrame(): number {
    return this.animator.currentFrame;
  }

  public get currentSnowSink(): number {
    return Math.round(this.snowSink);
  }

  public update(
    dt: number,
    input: InputManager,
    tileMap: TileMap,
    windForceX = 0
  ): void {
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
        break;
      case 'sliding':
        break;
      case 'splat':
        this.handleSplatState(dt);
        break;
    }

    this.applyPhysicsAndCollisions(dt, tileMap);
    const inSnow =
      this.groundSurface === 'snow' &&
      this.state !== 'airborne' &&
      this.state !== 'sliding';
    this.snowSink = inSnow ? moveToward(this.snowSink, 7, 65 * dt) : 0;
    this.syncAnimation(dt);
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const spriteX = this.x - (this.spriteSheet.frameWidth - this.width) / 2;
    const spriteY = this.y + this.height - this.spriteSheet.frameHeight;
    const sinkPx = Math.round(this.snowSink);

    if (sinkPx > 0) {
      const groundY = Math.round(this.y + this.height);

      // Clip at the snow surface so boots and lower body vanish inside the snow
      ctx.save();
      ctx.beginPath();
      ctx.rect(
        Math.round(spriteX) - 4,
        Math.round(spriteY) - 8,
        this.spriteSheet.frameWidth + 8,
        groundY - (Math.round(spriteY) - 8)
      );
      ctx.clip();

      this.spriteSheet.drawFrame(
        ctx,
        this.animator.currentFrame,
        spriteX,
        spriteY + sinkPx,
        this.facing === -1
      );
      ctx.restore();

      // Foreground snow puffs piled around the knight's waist
      const cx = Math.round(this.x + this.width / 2);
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
      this.spriteSheet.drawFrame(
        ctx,
        this.animator.currentFrame,
        spriteX,
        spriteY,
        this.facing === -1
      );
    }

    if (this.state === 'charging') {
      const barX = Math.round(this.x);
      const barY = Math.round(this.y) - 6 + sinkPx;
      ctx.fillStyle = '#2d3748';
      ctx.fillRect(barX, barY, this.width, 3);
      ctx.fillStyle = '#f6e05e';
      ctx.fillRect(barX, barY, Math.round(this.width * this.chargeRatio), 3);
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

  private handleGroundedState(
    dt: number,
    input: InputManager,
    windForceX: number
  ): void {
    const left = input.isDown('left');
    const right = input.isDown('right');

    if (input.wasJustPressed('jump')) {
      if (this.groundSurface !== 'ice') {
        this.vx = 0;
      }
      this.chargeTimer = 0;
      this.state = 'charging';
      return;
    }

    const walkSpeed =
      this.groundSurface === 'snow'
        ? BIOME_PHYSICS.SNOW_WALK_SPEED
        : PLAYER_PHYSICS.WALK_SPEED;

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
      const rate =
        targetVx !== 0
          ? BIOME_PHYSICS.ICE_ACCEL
          : BIOME_PHYSICS.ICE_FRICTION;
      this.vx = moveToward(this.vx, targetVx, rate * dt);
      this.vx += windForceX * 0.35 * dt;
    } else {
      this.vx = targetVx;
    }
  }

  private handleChargingState(
    dt: number,
    input: InputManager,
    windForceX: number
  ): void {
    if (this.groundSurface === 'ice') {
      this.vx = moveToward(this.vx, 0, BIOME_PHYSICS.ICE_FRICTION * dt);
      this.vx += windForceX * 0.35 * dt;
    } else {
      this.vx = 0;
    }

    this.chargeTimer += dt;

    const left = input.isDown('left');
    const right = input.isDown('right');
    if (left && !right) this.facing = -1;
    if (right && !left) this.facing = 1;

    const reachedMax = this.chargeTimer >= PLAYER_PHYSICS.MAX_CHARGE_TIME;
    if (reachedMax || input.wasJustReleased('jump')) {
      this.launchJump(left, right);
    }
  }

  private applyAirWind(dt: number, windForceX: number): void {
    if (windForceX === 0) return;
    this.vx = Math.max(
      -BIOME_PHYSICS.MAX_WIND_VX,
      Math.min(BIOME_PHYSICS.MAX_WIND_VX, this.vx + windForceX * dt)
    );
  }

  private launchJump(left: boolean, right: boolean): void {
    const ratio = this.chargeRatio;
    const jumpSpeedY =
      PLAYER_PHYSICS.MIN_JUMP_VY +
      (PLAYER_PHYSICS.MAX_JUMP_VY - PLAYER_PHYSICS.MIN_JUMP_VY) * ratio;

    this.vy = -jumpSpeedY;

    if (left && !right) {
      this.vx = -PLAYER_PHYSICS.JUMP_VX;
      this.facing = -1;
    } else if (right && !left) {
      this.vx = PLAYER_PHYSICS.JUMP_VX;
      this.facing = 1;
    } else {
      this.vx = 0;
    }

    this.chargeTimer = 0;
    this.hasBounced = false;
    this.state = 'airborne';
    this.sound.play('jump');
    this.jumps++;
  }

  private handleSplatState(dt: number): void {
    this.vx = 0;
    this.splatTimer -= dt;
    if (this.splatTimer <= 0) {
      this.splatTimer = 0;
      this.state = 'idle';
    }
  }

  private applyPhysicsAndCollisions(dt: number, tileMap: TileMap): void {
    this.x += this.vx * dt;
    const xSolids = tileMap.getSolidRectsNear(this.getBounds());
    for (const solid of xSolids) {
      if (!rectsOverlap(this.getBounds(), solid)) continue;

      if (this.vx > 0) {
        this.x = solid.x - this.width;
      } else if (this.vx < 0) {
        this.x = solid.x + solid.width;
      }

      if (this.state === 'airborne') {
        this.vx = -this.vx * PLAYER_PHYSICS.WALL_BOUNCE_RESTITUTION;
        this.hasBounced = true;
        this.sound.play('bounce');
      } else {
        this.vx = 0;
      }
      break;
    }

    this.vy = Math.min(
      this.vy + PLAYER_PHYSICS.GRAVITY * dt,
      PLAYER_PHYSICS.MAX_FALL_SPEED
    );
    this.y += this.vy * dt;

    let grounded = false;
    const ySolids = tileMap.getSolidRectsNear(this.getBounds());
    for (const solid of ySolids) {
      if (!rectsOverlap(this.getBounds(), solid)) continue;

      if (this.vy > 0) {
        const impactVy = this.vy;
        this.y = solid.y - this.height;
        this.vy = 0;
        grounded = true;

        this.groundSurface =
          solid.tile === TILE.ICE
            ? 'ice'
            : solid.tile === TILE.SNOW
              ? 'snow'
              : 'normal';

        if (this.state === 'airborne' || this.state === 'sliding') {
          this.hasBounced = false;

          if (this.groundSurface === 'ice') {
            this.vx *= BIOME_PHYSICS.ICE_LAND_KEEP;
          } else {
            this.vx = 0;
          }

          const shouldSplat =
            this.state === 'airborne' &&
            this.groundSurface !== 'snow' &&
            impactVy >= PLAYER_PHYSICS.SPLAT_FALL_VELOCITY;

          if (shouldSplat) {
            this.state = 'splat';
            this.splatTimer = PLAYER_PHYSICS.SPLAT_DURATION;
            this.falls++;
            this.sound.play('splat');
          } else {
            this.state = 'idle';
            this.sound.play('land');
          }
          this.onLand?.();
        }
      } else if (this.vy < 0) {
        this.y = solid.y + solid.height;
        this.vy = 0;
      }
      break;
    }

    const onSlope = this.resolveSlopes(tileMap);

    if (!grounded && !onSlope && this.state !== 'airborne') {
      this.chargeTimer = 0;
      this.state = 'airborne';
    }
  }

  private resolveSlopes(tileMap: TileMap): boolean {
    if (this.vy < 0) return false;

    const slopes = tileMap.getSlopeTilesNear(this.getBounds());
    const feetY = this.y + this.height;

    for (const slope of slopes) {
      const isRightSlope = slope.type === TILE.SLOPE_RIGHT;
      const probeX = isRightSlope ? this.x + this.width : this.x;

      if (probeX < slope.x || probeX > slope.x + slope.size) continue;

      const relX = probeX - slope.x;
      const surfaceY = isRightSlope
        ? slope.y + slope.size - relX
        : slope.y + relX;

      if (feetY >= surfaceY - 2 && feetY <= slope.y + slope.size + 4) {
        this.y = surfaceY - this.height;
        const slideDir: FacingDirection = isRightSlope ? -1 : 1;
        this.vx = slideDir * PLAYER_PHYSICS.SLIDE_SPEED;
        this.vy = PLAYER_PHYSICS.SLIDE_SPEED;
        this.facing = slideDir;
        this.chargeTimer = 0;
        this.hasBounced = false;
        this.state = 'sliding';
        return true;
      }
    }

    return false;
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