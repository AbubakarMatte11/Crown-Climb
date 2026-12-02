// GET  /api/leaderboard?board=<key> -> { entries: Entry[] } (top 50 by ticks)
// POST /api/leaderboard  body: Submission -> server-side replay verification -> store
//
// Same-origin API (the site and the function share a host), so no CORS headers.
// Storage: Netlify Blobs store "crown-climb"
//   board:<boardKey>  -> StoredEntry[] (sorted, max 50, written with conditional etag writes)
//   replay:<id>       -> stored replay for ghost racing (deleted when evicted from the board)
import { getStore } from '@netlify/blobs';
import { boardKey, validateTowerDef } from '../../src/game/TowerDef';
import { verifySubmission, type Submission } from '../../src/game/verify';

interface Entry {
  id: string;
  name: string;
  ticks: number;
  jumps: number;
  falls: number;
  relics: number;
  date: string;
}

/** Board rows as stored; `h` (input hash) is server-only and stripped from GET responses. */
interface StoredEntry extends Entry {
  h?: string;
}

const STORE = 'crown-climb';
const MAX_ENTRIES = 50;
const MAX_BODY_BYTES = 600 * 1024;
/** Server-side cap on replay length so verification stays well inside the function timeout. */
const MAX_TICKS = 60 * 60 * 60 * 4; // 4 hours at 60 Hz
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 6;
const WRITE_ATTEMPTS = 6;
const BOARD_KEY_RE = /^[A-Za-z0-9:_.\-]{1,128}$/;

const json = (body: unknown, status = 200, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });

const sanitizeName = (raw: unknown): string => {
  if (typeof raw !== 'string') return 'Knight';
  const clean = raw.trim().replace(/[^\w\s-]/g, '').replace(/\s+/g, ' ').slice(0, 12).trim();
  return clean || 'Knight';
};

const newId = (): string => {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Best-effort per-instance rate limit (instances are short-lived; this only blunts bursts).
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  return list.length > RATE_MAX;
}

function isEntry(v: unknown): v is StoredEntry {
  if (typeof v !== 'object' || v === null) return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.name === 'string' &&
    typeof e.ticks === 'number' &&
    Number.isFinite(e.ticks) &&
    typeof e.date === 'string'
  );
}

const readEntries = (data: unknown): StoredEntry[] => (Array.isArray(data) ? data.filter(isEntry) : []);

const publicEntry = (e: StoredEntry): Entry => ({
  id: e.id,
  name: e.name,
  ticks: e.ticks,
  jumps: Number(e.jumps) || 0,
  falls: Number(e.falls) || 0,
  relics: Number(e.relics) || 0,
  date: e.date,
});

const byTime = (a: StoredEntry, b: StoredEntry): number => a.ticks - b.ticks || a.date.localeCompare(b.date);

async function handleGet(req: Request): Promise<Response> {
  const board = new URL(req.url).searchParams.get('board') ?? '';
  if (!BOARD_KEY_RE.test(board)) return json({ error: 'bad board key' }, 400);
  const store = getStore(STORE);
  const data: unknown = await store.get(`board:${board}`, { type: 'json' });
  const entries = readEntries(data).slice(0, MAX_ENTRIES).map(publicEntry);
  return json({ entries });
}

function isSubmissionShape(v: unknown): v is Submission {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.name === 'string' &&
    typeof s.tower === 'object' &&
    s.tower !== null &&
    (s.preset === 'crown' || s.preset === 'classic') &&
    typeof s.mirror === 'boolean' &&
    typeof s.inputs === 'string' &&
    typeof s.ticks === 'number' &&
    Number.isInteger(s.ticks) &&
    s.ticks > 0
  );
}

/** Reads the body with a hard byte cap (does not trust Content-Length alone). */
async function readBodyCapped(req: Request, max: number): Promise<string | null> {
  if (!req.body) return '';
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) {
    all.set(c, off);
    off += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

async function handlePost(req: Request, ip: string): Promise<Response> {
  if (rateLimited(ip)) return json({ ok: false, reason: 'Too many submissions, wait a minute' }, 429, { 'Retry-After': '60' });

  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MAX_BODY_BYTES) return json({ ok: false, reason: 'payload too large' }, 413);
  const text = await readBodyCapped(req, MAX_BODY_BYTES);
  if (text === null) return json({ ok: false, reason: 'payload too large' }, 413);

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ ok: false, reason: 'invalid json' }, 400);
  }
  if (!isSubmissionShape(body)) return json({ ok: false, reason: 'malformed submission' }, 400);
  if (body.ticks > MAX_TICKS) return json({ ok: false, reason: 'Run too long for the leaderboard' }, 400);

  const sub: Submission = {
    name: sanitizeName(body.name),
    tower: body.tower,
    preset: body.preset,
    mirror: body.mirror,
    inputs: body.inputs,
    ticks: body.ticks,
  };

  const store = getStore(STORE);

  // Cheap pre-check before the CPU-heavy replay: skip runs that can't enter a full board.
  const tower = validateTowerDef(sub.tower);
  if (!tower) return json({ ok: false, reason: 'bad tower' }, 400);
  const claimedKey = boardKey(tower, sub.preset, sub.mirror);
  if (BOARD_KEY_RE.test(claimedKey)) {
    const peek = readEntries(await store.get(`board:${claimedKey}`, { type: 'json' }));
    if (peek.length >= MAX_ENTRIES && sub.ticks >= Math.max(...peek.map((e) => e.ticks))) {
      return json({ ok: false, reason: `Not fast enough for the top ${MAX_ENTRIES}` }, 200);
    }
  }

  let result: ReturnType<typeof verifySubmission>;
  try {
    result = verifySubmission(sub);
  } catch (err) {
    console.error('verifySubmission threw', err);
    return json({ ok: false, reason: 'verification error' }, 400);
  }
  if (!result.ok) return json({ ok: false, reason: result.reason }, 400);
  if (!BOARD_KEY_RE.test(result.boardKey)) return json({ ok: false, reason: 'bad board key' }, 400);

  const id = newId();
  // One row per chosen name; the default name is shared by many players, so it is not merged.
  const nameKey = sub.name.toLowerCase() === 'knight' ? null : sub.name.toLowerCase();
  const sameName = (e: StoredEntry): boolean => nameKey !== null && e.name.toLowerCase() === nameKey;
  const entry: StoredEntry = {
    id,
    name: sub.name,
    ticks: result.ticks,
    jumps: result.jumps,
    falls: result.falls,
    relics: result.relics,
    date: new Date().toISOString(),
    h: await sha256Hex(sub.inputs),
  };

  const boardBlobKey = `board:${result.boardKey}`;
  const replayKey = `replay:${id}`;
  let replayWritten = false;

  // Optimistic concurrency: re-read and retry if another submission raced us.
  for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt++) {
    const current = await store.getWithMetadata(boardBlobKey, { type: 'json', consistency: 'strong' });
    const existing = readEntries(current?.data);

    // Identical inputs are the same run (e.g. a re-submitted or copied replay).
    if (existing.some((e) => e.h === entry.h)) {
      if (replayWritten) await store.delete(replayKey).catch(() => undefined);
      return json({ ok: false, reason: 'This run is already on the leaderboard' }, 409);
    }

    // One row per name: keep only that name's best time.
    const mine = existing.find(sameName);
    if (mine && mine.ticks <= entry.ticks) {
      if (replayWritten) await store.delete(replayKey).catch(() => undefined);
      const sorted = [...existing].sort(byTime);
      return json({
        ok: true,
        improved: false,
        rank: sorted.findIndex((e) => e.id === mine.id) + 1,
        boardKey: result.boardKey,
      });
    }

    const others = existing.filter((e) => !sameName(e));
    const merged = [...others, entry].sort(byTime);
    const rank = merged.findIndex((e) => e.id === id) + 1;
    if (rank > MAX_ENTRIES) {
      if (replayWritten) await store.delete(replayKey).catch(() => undefined);
      return json({ ok: false, reason: `Not fast enough for the top ${MAX_ENTRIES}` }, 200);
    }
    const kept = merged.slice(0, MAX_ENTRIES);
    const evicted = [...merged.slice(MAX_ENTRIES), ...(mine ? [mine] : [])];

    // Store the replay first so a board row never points at a missing replay.
    if (!replayWritten) {
      await store.setJSON(replayKey, {
        inputs: sub.inputs,
        tower: sub.tower,
        preset: sub.preset,
        mirror: sub.mirror,
        ticks: result.ticks,
        name: sub.name,
      });
      replayWritten = true;
    }

    const write = current?.etag
      ? await store.setJSON(boardBlobKey, kept, { onlyIfMatch: current.etag })
      : await store.setJSON(boardBlobKey, kept, { onlyIfNew: true });
    if (write.modified) {
      await Promise.all(evicted.map((e) => store.delete(`replay:${e.id}`).catch(() => undefined)));
      return json({ ok: true, improved: true, rank, id, boardKey: result.boardKey });
    }
    // Lost the race: back off a little with jitter, then retry against the new board.
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 120 * (attempt + 1)));
  }

  if (replayWritten) await store.delete(replayKey).catch(() => undefined);
  return json({ ok: false, reason: 'Leaderboard busy, try again' }, 503, { 'Retry-After': '2' });
}

interface FnContext {
  ip?: string;
}

export default async (req: Request, context?: FnContext): Promise<Response> => {
  try {
    if (req.method === 'GET') return await handleGet(req);
    if (req.method === 'POST') {
      const ip = context?.ip || req.headers.get('x-nf-client-connection-ip') || 'unknown';
      return await handlePost(req, ip);
    }
    return json({ error: 'method not allowed' }, 405, { Allow: 'GET, POST' });
  } catch (err) {
    console.error('leaderboard function error', err);
    return json({ ok: false, reason: 'server error' }, 500);
  }
};

export const config = { path: '/api/leaderboard' };
