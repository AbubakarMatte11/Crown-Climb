import type { FacingDirection } from '../game/types';
import type { SimSnapshot } from '../game/GameSim';

/** Legacy v1 save (position only, y measured from the top of the world) */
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

/** v2: the full simulation state, tied to one tower layout and run config */
export interface SaveDataV2 {
  version: 2;
  towerHash: string;
  preset: string;
  mirror: boolean;
  totalRows: number;
  sim: SimSnapshot;
  /** Replay of the run so far (RLE masks); empty when the run can't be replayed */
  replay: string;
  replayValid: boolean;
  /** Run integrity flags */
  cheated: boolean;
  assisted: boolean;
  splits: number[];
  savedAt: number;
}

const SAVE_KEY_V1 = 'jump_clone_save_v1';
const SAVE_KEY_V2 = 'crown_climb_save_v2';

export class SaveManager {
  /** Slot suffix: solo runs of the default tower use '', shared towers/races use their own slot */
  constructor(private slot = '') {}

  public setSlot(slot: string): void {
    this.slot = slot;
  }

  private get key(): string {
    return this.slot ? `${SAVE_KEY_V2}:${this.slot}` : SAVE_KEY_V2;
  }

  public load(): SaveDataV2 | null {
    try {
      const raw = window.localStorage.getItem(this.key);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      return this.isValidV2(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  /** Old position-only save from before v2 (default slot only) */
  public loadLegacy(): SaveData | null {
    if (this.slot) return null;
    try {
      const raw = window.localStorage.getItem(SAVE_KEY_V1);
      if (!raw) return null;
      const d = JSON.parse(raw) as Record<string, unknown>;
      const ok =
        d.version === 1 &&
        typeof d.x === 'number' &&
        typeof d.y === 'number' &&
        (d.facing === -1 || d.facing === 1) &&
        typeof d.jumps === 'number' &&
        typeof d.falls === 'number' &&
        typeof d.elapsedSeconds === 'number';
      return ok ? (d as unknown as SaveData) : null;
    } catch {
      return null;
    }
  }

  public clearLegacy(): void {
    try {
      window.localStorage.removeItem(SAVE_KEY_V1);
    } catch {
      // ignore
    }
  }

  public save(data: SaveDataV2): void {
    try {
      window.localStorage.setItem(this.key, JSON.stringify(data));
    } catch {
      // Quota: retry without the replay (the run simply stops being leaderboard-eligible)
      try {
        window.localStorage.setItem(this.key, JSON.stringify({ ...data, replay: '', replayValid: false }));
      } catch {
        // Ignore storage quota or private-mode errors silently
      }
    }
  }

  public clear(): void {
    try {
      window.localStorage.removeItem(this.key);
      if (!this.slot) window.localStorage.removeItem(SAVE_KEY_V1);
    } catch {
      // Ignore storage errors silently
    }
  }

  private isValidV2(value: unknown): value is SaveDataV2 {
    if (typeof value !== 'object' || value === null) return false;
    const d = value as Record<string, unknown>;
    const sim = d.sim as Record<string, unknown> | undefined;
    const p = sim?.player as Record<string, unknown> | undefined;
    return (
      d.version === 2 &&
      typeof d.towerHash === 'string' &&
      typeof d.preset === 'string' &&
      typeof sim === 'object' &&
      typeof p === 'object' &&
      typeof sim?.tiles === 'object' &&
      sim?.tiles !== null &&
      typeof p?.x === 'number' &&
      Number.isFinite(p.x) &&
      typeof p?.y === 'number' &&
      Number.isFinite(p.y)
    );
  }
}
