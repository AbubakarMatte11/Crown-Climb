import { GAME_CONFIG, PLAYER_PHYSICS } from '../config/constants';

export type CheatTrigger = 'teleport' | 'toggle_coords' | null;

export class CheatManager {
  private buffer = '';
  public showCoords = false;

  /** Call from keydown while playing; ignores modifier keys */
  public handleKey(key: string): CheatTrigger {
    if (key.length !== 1 || !/[a-z]/i.test(key)) return null;

    this.buffer = (this.buffer + key.toLowerCase()).slice(-8);

    if (this.buffer.endsWith('goto')) {
      this.buffer = '';
      this.showCoords = !this.showCoords;
      return 'teleport';
    }

    if (this.buffer.endsWith('coords')) {
      this.buffer = '';
      this.showCoords = !this.showCoords;
      return 'toggle_coords';
    }

    return null;
  }

  /**
   * Parses either "x, y" (e.g. "232, 80") or a floor shortcut (e.g. "f4", "floor 4").
   * Automatically clamps coordinates inside the playable tower bounds.
   */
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

    // Floor shortcut: "f1".."f5" or "floor 4"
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

    // Coordinate pair: "x, y" or "x y"
    const parts = trimmed.split(/[\s,]+/).map(Number);
    if (parts.length !== 2 || parts.some((n) => Number.isNaN(n))) {
      return null;
    }

    return {
      x: Math.max(minX, Math.min(maxX, parts[0])),
      y: Math.max(minY, Math.min(maxY, parts[1])),
    };
  }
}