export const GAME_CONFIG = {
/** Internal virtual resolution: 30 x 22 tiles at 16px each */
  VIRTUAL_WIDTH: 480,
  VIRTUAL_HEIGHT: 352,  /** Base tile size in virtual pixels */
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
  WALK_SPEED: 75, // px/s (deliberate grounded pace)
  SLIDE_SPEED: 130, // px/s forced 45-degree slope slide speed
  GRAVITY: 1200, // px/s^2
  MAX_FALL_SPEED: 660, // px/s terminal velocity
  MAX_CHARGE_TIME: 0.6, // seconds until automatic jump release
  MIN_JUMP_VY: 160, // px/s (short tap hop)
  MAX_JUMP_VY: 560, // px/s (~131px apex height, ~8.2 tiles)
  JUMP_VX: 155, // px/s locked horizontal jump speed
  WALL_BOUNCE_RESTITUTION: 0.5, // horizontal bounce multiplier
  SPLAT_FALL_VELOCITY: 600, // px/s downward speed needed to trigger splat
  SPLAT_DURATION: 0.6, // seconds of input lock after hard fall
} as const;