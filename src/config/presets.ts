import { BIOME_PHYSICS, PLAYER_PHYSICS } from './constants';

/** Every tunable physics value. Presets fill all of them; dev overrides patch a few. */
export interface PhysicsValues {
  walkSpeed: number;
  slideSpeed: number;
  gravity: number;
  maxFallSpeed: number;
  maxChargeTime: number;
  minJumpVy: number;
  maxJumpVy: number;
  jumpVx: number;
  wallBounceRestitution: number;
  /** Legacy (unused by the splat rule since the fall-distance change; kept for JSON compatibility) */
  splatFallVelocity: number;
  splatFallDistance: number;
  splatDuration: number;
  iceAccel: number;
  iceFriction: number;
  iceLandKeep: number;
  snowWalkSpeed: number;
  windStrength: number;
  windBlowDuration: number;
  windCalmDuration: number;
  maxWindVx: number;
  timeScale: number;
}

export type PhysicsPresetId = 'crown' | 'classic';

export interface PhysicsPreset {
  readonly id: PhysicsPresetId;
  readonly label: string;
  readonly description: string;
  readonly values: Readonly<PhysicsValues>;
}

const CROWN_VALUES: PhysicsValues = {
  walkSpeed: PLAYER_PHYSICS.WALK_SPEED,
  slideSpeed: PLAYER_PHYSICS.SLIDE_SPEED,
  gravity: PLAYER_PHYSICS.GRAVITY,
  maxFallSpeed: PLAYER_PHYSICS.MAX_FALL_SPEED,
  maxChargeTime: PLAYER_PHYSICS.MAX_CHARGE_TIME,
  minJumpVy: PLAYER_PHYSICS.MIN_JUMP_VY,
  maxJumpVy: PLAYER_PHYSICS.MAX_JUMP_VY,
  jumpVx: PLAYER_PHYSICS.JUMP_VX,
  wallBounceRestitution: PLAYER_PHYSICS.WALL_BOUNCE_RESTITUTION,
  splatFallVelocity: PLAYER_PHYSICS.SPLAT_FALL_VELOCITY,
  splatFallDistance: PLAYER_PHYSICS.SPLAT_FALL_DISTANCE,
  splatDuration: PLAYER_PHYSICS.SPLAT_DURATION,
  iceAccel: BIOME_PHYSICS.ICE_ACCEL,
  iceFriction: BIOME_PHYSICS.ICE_FRICTION,
  iceLandKeep: BIOME_PHYSICS.ICE_LAND_KEEP,
  snowWalkSpeed: BIOME_PHYSICS.SNOW_WALK_SPEED,
  windStrength: BIOME_PHYSICS.WIND_STRENGTH,
  windBlowDuration: BIOME_PHYSICS.WIND_BLOW_DURATION,
  windCalmDuration: BIOME_PHYSICS.WIND_CALM_DURATION,
  maxWindVx: BIOME_PHYSICS.MAX_WIND_VX,
  timeScale: 1,
};

/**
 * "Classic" follows community-measured charge-jump numbers for the genre
 * (60 fps: gravity ~0.257 px/f², full jump ~8.74 px/f, sideways 3.5 px/f,
 * walk 1.5 px/f, terminal 10 px/f, half-speed wall bounce, 0.6 s charge).
 */
const CLASSIC_VALUES: PhysicsValues = {
  ...CROWN_VALUES,
  walkSpeed: 90,
  gravity: 926,
  maxFallSpeed: 600,
  maxChargeTime: 0.6,
  minJumpVy: 0,
  maxJumpVy: 525,
  jumpVx: 210,
  wallBounceRestitution: 0.5,
  splatFallDistance: 191,
  splatDuration: 0.5,
  // Ice keeps your momentum: slow friction, landing keeps the jump speed
  iceAccel: 720,
  iceFriction: 360,
  iceLandKeep: 1,
  windStrength: 300,
  maxWindVx: 400,
};

export const PHYSICS_PRESETS: Readonly<Record<PhysicsPresetId, PhysicsPreset>> = {
  crown: {
    id: 'crown',
    label: 'Crown',
    description: 'The original Crown Climb feel: snappy, shorter arcs.',
    values: CROWN_VALUES,
  },
  classic: {
    id: 'classic',
    label: 'Classic',
    description: 'Genre-classic charge jump: floatier, longer sideways leaps.',
    values: CLASSIC_VALUES,
  },
};

export function isPresetId(v: unknown): v is PhysicsPresetId {
  return v === 'crown' || v === 'classic';
}

/** Safe ranges used by dev sliders, JSON import and stored overrides */
export const PHYSICS_LIMITS: Readonly<Record<keyof PhysicsValues, readonly [number, number]>> = {
  walkSpeed: [0, 260],
  slideSpeed: [20, 300],
  gravity: [200, 2400],
  maxFallSpeed: [100, 900],
  maxChargeTime: [0.15, 1.5],
  minJumpVy: [0, 400],
  maxJumpVy: [100, 1100],
  jumpVx: [0, 320],
  wallBounceRestitution: [0, 1],
  splatFallVelocity: [100, 1200],
  splatFallDistance: [40, 1200],
  splatDuration: [0, 3],
  iceAccel: [10, 600],
  iceFriction: [10, 400],
  iceLandKeep: [0, 1],
  snowWalkSpeed: [0, 100],
  windStrength: [0, 400],
  windBlowDuration: [0.2, 10],
  windCalmDuration: [0.1, 10],
  maxWindVx: [0, 400],
  timeScale: [0.25, 2],
};

export function clampPhysicsValue(key: keyof PhysicsValues, value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const [min, max] = PHYSICS_LIMITS[key];
  return Math.max(min, Math.min(max, value));
}
