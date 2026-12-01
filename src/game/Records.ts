/** Personal bests per run category (e.g. preset + mirror + tower) and lifetime totals. */

export interface RunRecord {
  bestTicks: number | null;
  bestJumps: number | null;
  bestFalls: number | null;
  bestSplits: number[];
  bestRelics: number;
  wins: number;
}

interface Lifetime {
  jumps: number;
  falls: number;
  ticks: number;
  wins: number;
}

interface RecordsData {
  runs: Record<string, RunRecord>;
  lifetime: Lifetime;
}

const STORAGE_KEY = 'crown_climb_records_v1';
const TICKS_PER_SECOND = 60;

function emptyRecord(): RunRecord {
  return { bestTicks: null, bestJumps: null, bestFalls: null, bestSplits: [], bestRelics: 0, wins: 0 };
}

function nonNegInt(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
}

function sanitizeRecord(v: unknown): RunRecord {
  const r = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const splits = Array.isArray(r.bestSplits)
    ? r.bestSplits.map(nonNegInt).filter((n): n is number => n !== null).slice(0, 64)
    : [];
  return {
    bestTicks: nonNegInt(r.bestTicks),
    bestJumps: nonNegInt(r.bestJumps),
    bestFalls: nonNegInt(r.bestFalls),
    bestSplits: splits,
    bestRelics: nonNegInt(r.bestRelics) ?? 0,
    wins: nonNegInt(r.wins) ?? 0,
  };
}

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export class Records {
  private data: RecordsData;

  constructor() {
    this.data = Records.load();
  }

  private static load(): RecordsData {
    const fresh: RecordsData = { runs: {}, lifetime: { jumps: 0, falls: 0, ticks: 0, wins: 0 } };
    try {
      const raw = storage()?.getItem(STORAGE_KEY);
      if (!raw) return fresh;
      const parsed = JSON.parse(raw) as Partial<RecordsData>;
      if (parsed.runs && typeof parsed.runs === 'object') {
        for (const [k, v] of Object.entries(parsed.runs)) fresh.runs[k] = sanitizeRecord(v);
      }
      const lt = (parsed.lifetime ?? {}) as Partial<Lifetime>;
      fresh.lifetime = {
        jumps: nonNegInt(lt.jumps) ?? 0,
        falls: nonNegInt(lt.falls) ?? 0,
        ticks: nonNegInt(lt.ticks) ?? 0,
        wins: nonNegInt(lt.wins) ?? 0,
      };
      return fresh;
    } catch {
      return fresh;
    }
  }

  private save(): void {
    try {
      storage()?.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      /* ignore */
    }
  }

  public get(key: string): RunRecord {
    const r = this.data.runs[key];
    return r ? { ...r, bestSplits: [...r.bestSplits] } : emptyRecord();
  }

  /** Ticks ahead (negative) / behind (positive) the best split for reaching `floor` (1-based). */
  public splitDelta(key: string, floor: number, ticks: number): number | null {
    const best = this.data.runs[key]?.bestSplits[floor - 1];
    return typeof best === 'number' ? ticks - best : null;
  }

  public finishRun(
    key: string,
    r: { ticks: number; jumps: number; falls: number; splits: number[]; relics: number },
  ): { improved: boolean; deltaTicks: number | null } {
    const rec = this.data.runs[key] ?? emptyRecord();
    const prev = rec.bestTicks;
    const deltaTicks = prev === null ? null : r.ticks - prev;
    const improved = prev === null || r.ticks < prev;
    if (improved) {
      rec.bestTicks = Math.max(0, Math.floor(r.ticks));
      rec.bestSplits = r.splits.filter((n) => Number.isFinite(n)).map((n) => Math.floor(n));
    }
    rec.bestJumps = rec.bestJumps === null ? r.jumps : Math.min(rec.bestJumps, r.jumps);
    rec.bestFalls = rec.bestFalls === null ? r.falls : Math.min(rec.bestFalls, r.falls);
    rec.bestRelics = Math.max(rec.bestRelics, r.relics);
    rec.wins += 1;
    this.data.runs[key] = rec;
    this.data.lifetime.wins += 1;
    this.save();
    return { improved, deltaTicks };
  }

  public hasAnyWin(): boolean {
    return this.data.lifetime.wins > 0 || Object.values(this.data.runs).some((r) => r.wins > 0);
  }

  public lifetime(): { jumps: number; falls: number; ticks: number; wins: number } {
    return { ...this.data.lifetime };
  }

  public addLifetime(d: { jumps?: number; falls?: number; ticks?: number }): void {
    const lt = this.data.lifetime;
    lt.jumps += Math.max(0, Math.floor(d.jumps ?? 0));
    lt.falls += Math.max(0, Math.floor(d.falls ?? 0));
    lt.ticks += Math.max(0, Math.floor(d.ticks ?? 0));
    this.save();
  }
}

/** mm:ss.t at 60 ticks/s */
export function formatTicks(ticks: number): string {
  const t = Math.max(0, Math.floor(Number.isFinite(ticks) ? ticks : 0));
  const tenths = Math.floor(t / (TICKS_PER_SECOND / 10));
  const totalSeconds = Math.floor(tenths / 10);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths % 10}`;
}

/** +m:ss.t / -m:ss.t */
export function formatDelta(ticks: number): string {
  const t = Number.isFinite(ticks) ? ticks : 0;
  const sign = t < 0 ? '-' : '+';
  const tenths = Math.floor(Math.abs(t) / (TICKS_PER_SECOND / 10));
  const totalSeconds = Math.floor(tenths / 10);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${sign}${m}:${String(s).padStart(2, '0')}.${tenths % 10}`;
}
