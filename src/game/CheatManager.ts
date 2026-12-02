import { GAME_CONFIG, PLAYER_PHYSICS } from '../config/constants';

export type CheatTrigger = 'teleport' | null;

/**
 * The only cheat: type "goto" while playing to open the coordinate teleport.
 * Teleported runs are marked unranked.
 */
export class CheatManager {
  private buffer = '';

  public handleKey(key: string): CheatTrigger {
    if (key.length !== 1 || !/[a-z]/i.test(key)) return null;

    this.buffer = (this.buffer + key.toLowerCase()).slice(-10);

    if (this.buffer.endsWith('goto')) {
      this.buffer = '';
      return 'teleport';
    }
    return null;
  }

  public parseDestination(
    raw: string,
    totalScreens: number
  ): { x: number; y: number } | null {
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) return null;

    const worldHeight = totalScreens * GAME_CONFIG.VIRTUAL_HEIGHT;
    const minX = GAME_CONFIG.TILE_SIZE;
    const maxX =
      GAME_CONFIG.VIRTUAL_WIDTH - GAME_CONFIG.TILE_SIZE - PLAYER_PHYSICS.WIDTH;
    const minY = GAME_CONFIG.TILE_SIZE;
    const maxY = worldHeight - GAME_CONFIG.TILE_SIZE - PLAYER_PHYSICS.HEIGHT;

    const floorMatch = trimmed.match(/^(?:f|floor)\s*(\d+)$/);
    if (floorMatch) {
      const floor = Number(floorMatch[1]);
      if (floor < 1 || floor > totalScreens) return null;
      const screenIndex = totalScreens - floor;
      const x = Math.round(GAME_CONFIG.VIRTUAL_WIDTH / 2 - PLAYER_PHYSICS.WIDTH / 2);
      const y = screenIndex * GAME_CONFIG.VIRTUAL_HEIGHT + 240;
      return {
        x: Math.max(minX, Math.min(maxX, x)),
        y: Math.max(minY, Math.min(maxY, y)),
      };
    }

    const parts = trimmed.split(/[\s,]+/).filter(Boolean).map(Number);
    if (parts.length !== 2 || parts.some((n) => Number.isNaN(n))) {
      return null;
    }

    return {
      x: Math.max(minX, Math.min(maxX, parts[0])),
      y: Math.max(minY, Math.min(maxY, parts[1])),
    };
  }
}
