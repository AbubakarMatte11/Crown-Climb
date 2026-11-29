import { PLAYER_PHYSICS } from '../config/constants';
import type { InputManager } from '../engine/InputManager';
import { rectsOverlap } from './collision';
import type { TileMap } from './TileMap';
import { TILE, type FacingDirection, type PlayerState, type Rect } from './types';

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

  constructor(startX: number, startY: number) {
    this.x = startX;
    this.y = startY;
  }

  public get centerY(): number {
    return this.y + this.height / 2;
  }

  public get chargeRatio(): number {
    return Math.min(1, this.chargeTimer / PLAYER_PHYSICS.MAX_CHARGE_TIME);
  }

  public update(dt: number, input: InputManager, tileMap: TileMap): void {
    switch (this.state) {
      case 'idle':
      case 'walking':
        this.handleGroundedState(input);
        break;
      case 'charging':
        this.handleChargingState(dt, input);
        break;
      case 'airborne':
      case 'sliding':
        // No player control while airborne or sliding down a slope
        break;
      case 'splat':
        this.handleSplatState(dt);
        break;
    }

    this.applyPhysicsAndCollisions(dt, tileMap);
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const drawX = Math.round(this.x);
    let drawY = Math.round(this.y);
    let drawHeight: number = this.height;
    let drawWidth: number = this.width;

    if (this.state === 'charging') {
      const squash = Math.round(this.chargeRatio * 8);
      drawHeight = this.height - squash;
      drawY += squash;
      ctx.fillStyle = '#f6ad55';
    } else if (this.state === 'splat') {
      drawHeight = 10;
      drawWidth = this.width + 6;
      drawY += this.height - drawHeight;
      ctx.fillStyle = '#e53e3e';
    } else if (this.state === 'sliding') {
      ctx.fillStyle = '#d6bcfa'; // lavender while sliding on slope
    } else if (this.state === 'airborne') {
      ctx.fillStyle = this.hasBounced ? '#fc8181' : '#63b3ed';
    } else {
      ctx.fillStyle = '#4fd1c5';
    }

    const xOffset = Math.round((this.width - drawWidth) / 2);
    ctx.fillRect(drawX + xOffset, drawY, drawWidth, drawHeight);

    if (this.state !== 'splat') {
      ctx.fillStyle = '#0d0f14';
      const eyeX = this.facing === 1 ? drawX + this.width - 5 : drawX + 2;
      ctx.fillRect(eyeX, drawY + 4, 3, 3);
    }

    if (this.state === 'charging') {
      ctx.fillStyle = '#2d3748';
      ctx.fillRect(drawX, drawY - 7, this.width, 3);
      ctx.fillStyle = '#f6e05e';
      ctx.fillRect(drawX, drawY - 7, Math.round(this.width * this.chargeRatio), 3);
    }
  }

  private handleGroundedState(input: InputManager): void {
    const left = input.isDown('left');
    const right = input.isDown('right');

    if (input.wasJustPressed('jump')) {
      this.vx = 0;
      this.chargeTimer = 0;
      this.state = 'charging';
      return;
    }

    if (left && !right) {
      this.vx = -PLAYER_PHYSICS.WALK_SPEED;
      this.facing = -1;
      this.state = 'walking';
    } else if (right && !left) {
      this.vx = PLAYER_PHYSICS.WALK_SPEED;
      this.facing = 1;
      this.state = 'walking';
    } else {
      this.vx = 0;
      this.state = 'idle';
    }
  }

  private handleChargingState(dt: number, input: InputManager): void {
    this.vx = 0;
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
    // 1. Move X and resolve solid horizontal collisions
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
      } else {
        this.vx = 0;
      }
      break;
    }

    // 2. Apply gravity, move Y, and resolve solid vertical collisions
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

        if (this.state === 'airborne' || this.state === 'sliding') {
          this.vx = 0;
          this.hasBounced = false;
          if (
            this.state === 'airborne' &&
            impactVy >= PLAYER_PHYSICS.SPLAT_FALL_VELOCITY
          ) {
            this.state = 'splat';
            this.splatTimer = PLAYER_PHYSICS.SPLAT_DURATION;
          } else {
            this.state = 'idle';
          }
        }
      } else if (this.vy < 0) {
        this.y = solid.y + solid.height;
        this.vy = 0;
      }
      break;
    }

    // 3. Resolve 45-degree slopes when falling or sliding downward
    const onSlope = this.resolveSlopes(tileMap);

    // 4. Transition to airborne if we walked or slid off an edge
    if (!grounded && !onSlope && this.state !== 'airborne') {
      this.chargeTimer = 0;
      this.state = 'airborne';
    }
  }

  private resolveSlopes(tileMap: TileMap): boolean {
    if (this.vy < 0) return false; // Never snap upward when jumping into underside

    const slopes = tileMap.getSlopeTilesNear(this.getBounds());
    const feetY = this.y + this.height;

    for (const slope of slopes) {
      const isRightSlope = slope.type === TILE.SLOPE_RIGHT;
      // Right foot hits '/' first; left foot hits '\' first
      const probeX = isRightSlope ? this.x + this.width : this.x;

      if (probeX < slope.x || probeX > slope.x + slope.size) continue;

      const relX = probeX - slope.x;
      const surfaceY = isRightSlope
        ? slope.y + slope.size - relX
        : slope.y + relX;

      // Only catch the player if their feet reached the ramp surface from above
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

  private getBounds(): Rect {
    return {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
    };
  }
}