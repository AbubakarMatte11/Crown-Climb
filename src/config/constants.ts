export const GAME_CONFIG = {
    /** Internal virtual resolution (matches original Jump King 4:3 ratio) */
  VIRTUAL_WIDTH: 480,
  VIRTUAL_HEIGHT: 360,
  /** Base tile size in virtual pixels */
  TILE_SIZE: 16,
  /** Fixed physics tick rate (60 updates per second) */
  FIXED_FPS: 60,
  FIXED_DT: 1 / 60,
  /** Caps elapsed frame time (seconds) to avoid spiral-of-death after tab switches */
  MAX_FRAME_TIME: 0.1,
} as const;