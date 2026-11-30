export const GAME_CONFIG = {
  /** Internal logical resolution: 30 x 22 tiles at 16px each */
  VIRTUAL_WIDTH: 480,
  VIRTUAL_HEIGHT: 352,
  /** Base tile size in logical pixels */
  TILE_SIZE: 16,
  /** Fixed physics tick rate (60 updates per second) */
  FIXED_FPS: 60,
  FIXED_DT: 1 / 60,
  /** Caps elapsed frame time (seconds) to avoid spiral-of-death after tab switches */
  MAX_FRAME_TIME: 0.1,
} as const;

export const PLAYER_PHYSICS = {
  WIDTH: 16,
  HEIGHT: 24,
  WALK_SPEED: 75,
  SLIDE_SPEED: 130,
  GRAVITY: 1200,
  MAX_FALL_SPEED: 660,
  MAX_CHARGE_TIME: 0.6,
  MIN_JUMP_VY: 160,
  MAX_JUMP_VY: 560,
  JUMP_VX: 155,
  WALL_BOUNCE_RESTITUTION: 0.5,
  SPLAT_FALL_VELOCITY: 600,
  SPLAT_DURATION: 0.6,
} as const;

export const BIOME_PHYSICS = {
  ICE_ACCEL: 200,
  ICE_FRICTION: 85,
  ICE_LAND_KEEP: 0.85,
  SNOW_WALK_SPEED: 0,
  WIND_STRENGTH: 155,
  WIND_BLOW_DURATION: 3.5,
  WIND_CALM_DURATION: 2.0,
  MAX_WIND_VX: 260,
} as const;