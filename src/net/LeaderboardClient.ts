import type { Submission } from '../game/verify';

export interface Entry {
  id: string;
  name: string;
  ticks: number;
  jumps: number;
  falls: number;
  relics: number;
  date: string;
}

export interface SubmitResult {
  ok: boolean;
  rank?: number;
  id?: string;
  boardKey?: string;
  reason?: string;
}

export interface ReplayData {
  inputs: string;
  ticks: number;
  name: string;
}

const API_BASE: string = import.meta.env.VITE_API_BASE ?? '';

async function request(path: string, init: RequestInit, timeoutMs: number): Promise<Response | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(`${API_BASE}${path}`, { ...init, signal: ctrl.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function readJson(res: Response | null): Promise<unknown> {
  if (!res) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function isEntry(v: unknown): v is Entry {
  if (typeof v !== 'object' || v === null) return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.name === 'string' &&
    typeof e.ticks === 'number' &&
    Number.isFinite(e.ticks)
  );
}

/** Top entries for a board, or null when offline / server unavailable. */
export async function fetchBoard(boardKey: string): Promise<Entry[] | null> {
  const res = await request(
    `/api/leaderboard?board=${encodeURIComponent(boardKey)}`,
    { method: 'GET', cache: 'no-store' },
    6000
  );
  if (!res || !res.ok) return null;
  const body = (await readJson(res)) as { entries?: unknown } | null;
  if (!body || !Array.isArray(body.entries)) return null;
  return body.entries.filter(isEntry).map((e) => ({
    id: e.id,
    name: e.name,
    ticks: e.ticks,
    jumps: typeof e.jumps === 'number' ? e.jumps : 0,
    falls: typeof e.falls === 'number' ? e.falls : 0,
    relics: typeof e.relics === 'number' ? e.relics : 0,
    date: typeof e.date === 'string' ? e.date : '',
  }));
}

/** Submit a run for server-side verification. Never throws. */
export async function submitRun(sub: Submission): Promise<SubmitResult> {
  let payload: string;
  try {
    payload = JSON.stringify(sub);
  } catch {
    return { ok: false, reason: 'Could not encode run' };
  }
  // Verification replays the whole run server-side, so allow a generous timeout.
  const res = await request(
    '/api/leaderboard',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload },
    20000
  );
  if (!res) return { ok: false, reason: 'Offline — could not reach leaderboard' };
  const body = (await readJson(res)) as Record<string, unknown> | null;
  if (!body) return { ok: false, reason: `Server error (${res.status})` };
  if (body.ok === true) {
    return {
      ok: true,
      rank: typeof body.rank === 'number' ? body.rank : undefined,
      id: typeof body.id === 'string' ? body.id : undefined,
      boardKey: typeof body.boardKey === 'string' ? body.boardKey : undefined,
    };
  }
  return { ok: false, reason: typeof body.reason === 'string' ? body.reason : `Rejected (${res.status})` };
}

/** Fetch a stored replay's inputs for ghost racing, or null. */
export async function fetchReplay(id: string): Promise<ReplayData | null> {
  const res = await request(`/api/replay?id=${encodeURIComponent(id)}`, { method: 'GET' }, 8000);
  if (!res || !res.ok) return null;
  const body = (await readJson(res)) as Record<string, unknown> | null;
  if (!body || typeof body.inputs !== 'string' || typeof body.ticks !== 'number') return null;
  return {
    inputs: body.inputs,
    ticks: body.ticks,
    name: typeof body.name === 'string' ? body.name : 'Ghost',
  };
}
