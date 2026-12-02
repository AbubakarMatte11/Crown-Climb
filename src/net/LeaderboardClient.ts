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
  /** Replay id; only present when this run was stored (a new best for that name) */
  id?: string;
  boardKey?: string;
  /** false when the name already had an equal or faster run on the board */
  improved?: boolean;
  reason?: string;
}

export interface ReplayData {
  inputs: string;
  ticks: number;
  name: string;
}

const API_BASE: string = import.meta.env.VITE_API_BASE ?? '';
const MAX_ENTRIES = 50;
const REPLAY_ID_RE = /^[a-f0-9]{6,32}$/i;

interface JsonResponse {
  status: number;
  ok: boolean;
  body: unknown;
}

const isOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

/**
 * fetch + JSON parse under one timeout (the body read is covered too). Never throws:
 * returns null when offline, on network errors and timeouts; `body` is null for non-JSON responses.
 */
async function requestJson(path: string, init: RequestInit, timeoutMs: number): Promise<JsonResponse | null> {
  if (isOffline()) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, { ...init, signal: ctrl.signal });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    return { status: res.status, ok: res.ok, body };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

function isEntry(v: unknown): v is Entry {
  return (
    isObj(v) &&
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    typeof v.ticks === 'number' &&
    Number.isFinite(v.ticks) &&
    v.ticks > 0
  );
}

/** Top entries for a board, or null when offline / server unavailable. Never throws. */
export async function fetchBoard(boardKey: string): Promise<Entry[] | null> {
  try {
    const res = await requestJson(
      `/api/leaderboard?board=${encodeURIComponent(boardKey)}`,
      { method: 'GET', cache: 'no-store' },
      6000
    );
    if (!res || !res.ok || !isObj(res.body) || !Array.isArray(res.body.entries)) return null;
    return res.body.entries
      .filter(isEntry)
      .slice(0, MAX_ENTRIES)
      .map((e) => ({
        id: e.id.slice(0, 64),
        // Rendered with textContent only, but keep it short and printable anyway.
        name: e.name.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 24) || 'Knight',
        ticks: e.ticks,
        jumps: num(e.jumps),
        falls: num(e.falls),
        relics: num(e.relics),
        date: typeof e.date === 'string' ? e.date.slice(0, 40) : '',
      }));
  } catch {
    return null;
  }
}

/** Submit a run for server-side verification. Never throws. */
export async function submitRun(sub: Submission): Promise<SubmitResult> {
  try {
    if (isOffline()) return { ok: false, reason: 'Offline — could not reach leaderboard' };
    const payload = JSON.stringify(sub);
    // Verification replays the whole run server-side, so allow a generous timeout.
    const res = await requestJson(
      '/api/leaderboard',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload },
      25000
    );
    if (!res) return { ok: false, reason: 'Offline — could not reach leaderboard' };
    const body = isObj(res.body) ? res.body : null;
    if (!body) return { ok: false, reason: `Leaderboard unavailable (${res.status})` };
    if (body.ok === true) {
      return {
        ok: true,
        rank: typeof body.rank === 'number' && body.rank > 0 ? body.rank : undefined,
        id: typeof body.id === 'string' ? body.id : undefined,
        boardKey: typeof body.boardKey === 'string' ? body.boardKey : undefined,
        improved: typeof body.improved === 'boolean' ? body.improved : undefined,
      };
    }
    const reason = typeof body.reason === 'string' ? body.reason.slice(0, 120) : `Rejected (${res.status})`;
    return { ok: false, reason };
  } catch {
    return { ok: false, reason: 'Could not submit run' };
  }
}

/** Fetch a stored replay's inputs for ghost racing, or null. Never throws. */
export async function fetchReplay(id: string): Promise<ReplayData | null> {
  try {
    if (!REPLAY_ID_RE.test(id)) return null;
    const res = await requestJson(`/api/replay?id=${encodeURIComponent(id)}`, { method: 'GET' }, 8000);
    if (!res || !res.ok || !isObj(res.body)) return null;
    const body = res.body;
    if (typeof body.inputs !== 'string' || typeof body.ticks !== 'number' || !Number.isFinite(body.ticks)) return null;
    return {
      inputs: body.inputs,
      ticks: body.ticks,
      name: typeof body.name === 'string' ? body.name.slice(0, 24) : 'Ghost',
    };
  } catch {
    return null;
  }
}
