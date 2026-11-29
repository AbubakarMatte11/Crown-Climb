import type { FacingDirection } from '../game/types';

export interface SaveData {
  version: 1;
  x: number;
  y: number;
  facing: FacingDirection;
  jumps: number;
  falls: number;
  elapsedSeconds: number;
  screenIndex: number;
}

const SAVE_KEY = 'jump_clone_save_v1';

export class SaveManager {
  public load(): SaveData | null {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;

      const parsed: unknown = JSON.parse(raw);
      if (!this.isValidSave(parsed)) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  public save(data: SaveData): void {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota or private-mode errors silently
    }
  }

  public clear(): void {
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch {
      // Ignore storage errors silently
    }
  }

  private isValidSave(value: unknown): value is SaveData {
    if (typeof value !== 'object' || value === null) return false;
    const d = value as Record<string, unknown>;
    return (
      d.version === 1 &&
      typeof d.screenIndex === 'number' &&
      typeof d.x === 'number' &&
      typeof d.y === 'number' &&
      (d.facing === -1 || d.facing === 1) &&
      typeof d.jumps === 'number' &&
      typeof d.falls === 'number' &&
      typeof d.elapsedSeconds === 'number'
    );
  }
}