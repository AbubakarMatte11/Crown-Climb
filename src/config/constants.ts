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
  /** Caps device pixel ratio for fill-rate on phones */
  MAX_DPR: 2,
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
  /** Legacy impact-speed splat threshold (kept for config compatibility; splat now uses fall distance) */
  SPLAT_FALL_VELOCITY: 600,
  /** Falling at least this many pixels from the apex of a jump causes a splat */
  SPLAT_FALL_DISTANCE: 200,
  SPLAT_DURATION: 0.6,
  /** After the splat stun, the knight stays down until any input (or this many seconds) */
  SPLAT_AUTO_RECOVER: 3.0,
  /** Feet may clip a ledge corner by this many px and still count as a landing */
  LEDGE_TOLERANCE: 3,
  /** Movement is sub-stepped so no single step moves more than this many px */
  MAX_STEP_PX: 6,
} as const;

export const BIOME_PHYSICS = {
  ICE_ACCEL: 200,
  ICE_FRICTION: 120,
  ICE_LAND_KEEP: 0.6,
  SNOW_WALK_SPEED: 0,
  WIND_STRENGTH: 155,
  WIND_BLOW_DURATION: 3.5,
  WIND_CALM_DURATION: 2.0,
  MAX_WIND_VX: 260,
} as const;

/** Tuning for the new block types */
export const BLOCK_PHYSICS = {
  /** Spring moss keeps this share of the landing speed as an upward bounce */
  SPRING_RESTITUTION: 0.78,
  /** Landings slower than this just stand on the spring */
  SPRING_MIN_IMPACT: 170,
  SPRING_MAX_LAUNCH: 620,
  /** Charge-jumping off spring moss multiplies launch speed */
  SPRING_JUMP_BOOST: 1.22,
  /** Conveyor belt speed (px/s) applied while standing on it */
  BELT_SPEED: 55,
  /** Crumble ledge: delay before it falls, and time until it re-forms */
  CRUMBLE_DELAY: 0.9,
  CRUMBLE_RESPAWN: 3.0,
  /** Gear blocks swap solidity every half period */
  GEAR_HALF_PERIOD: 2.0,
  /** Updraft upward acceleration and max rise speed */
  UPDRAFT_ACCEL: 1900,
  UPDRAFT_MAX_RISE: 240,
  /** Updrafts gust: on for ON seconds out of every CYCLE seconds (no endless hovering) */
  UPDRAFT_CYCLE: 4,
  UPDRAFT_ON: 3,
} as const;
