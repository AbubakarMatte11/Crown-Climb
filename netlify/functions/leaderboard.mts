// GET  /api/leaderboard?board=<key> -> { entries: Entry[] } (top 50 by ticks)
// POST /api/leaderboard  body: Submission -> server-side replay verification -> store
import { getStore } from '@netlify/blobs';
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

const STORE = 'crown-climb';
const MAX_ENTRIES = 50;
const MAX_BODY_BYTES = 600 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 6;
const BOARD_KEY_RE = /^[A-Za-z0-9:_.\-]{1,128}$/;

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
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

// Best-effort per-instance rate limit (instances are short-lived; this only blunts bursts).
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > RATE_MAX;
}

function isEntryList(v: unknown): v is Entry[] {
  return Array.isArray(v);
}

async function handleGet(req: Request): Promise<Response> {
  const board = new URL(req.url).searchParams.get('board') ?? '';
  if (!BOARD_KEY_RE.test(board)) return json({ error: 'bad board key' }, 400);
  const store = getStore(STORE);
  const data: unknown = await store.get(`board:${board}`, { type: 'json' });
  const entries = isEntryList(data) ? data.slice(0, MAX_ENTRIES) : [];
  return json({ entries });
}

function isSubmissionShape(v: unknown): v is Submission {
  if (typeof v !== 'object' || v === null) return false;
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

async function handlePost(req: Request, ip: string): Promise<Response> {
  if (rateLimited(ip)) return json({ ok: false, reason: 'rate limited' }, 429);

  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MAX_BODY_BYTES) return json({ ok: false, reason: 'payload too large' }, 413);
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return json({ ok: false, reason: 'payload too large' }, 413);

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ ok: false, reason: 'invalid json' }, 400);
  }
  if (!isSubmissionShape(body)) return json({ ok: false, reason: 'malformed submission' }, 400);

  const sub: Submission = { ...body, name: sanitizeName(body.name) };

  let result: ReturnType<typeof verifySubmission>;
  try {
    result = verifySubmission(sub);
  } catch (err) {
    return json({ ok: false, reason: `verification error: ${(err as Error)?.message ?? 'unknown'}` }, 400);
  }
  if (!result.ok) return json({ ok: false, reason: result.reason }, 400);
  if (!BOARD_KEY_RE.test(result.boardKey)) return json({ ok: false, reason: 'bad board key' }, 400);

  const id = newId();
  const entry: Entry = {
    id,
    name: sub.name,
    ticks: result.ticks,
    jumps: result.jumps,
    falls: result.falls,
    relics: result.relics,
    date: new Date().toISOString(),
  };

  const store = getStore(STORE);
  const boardKey = `board:${result.boardKey}`;

  // Optimistic concurrency: retry if another submission raced us.
  let rank = 0;
  let evicted: Entry[] = [];
  let saved = false;
  for (let attempt = 0; attempt < 5 && !saved; attempt++) {
    const current = await store.getWithMetadata(boardKey, { type: 'json', consistency: 'strong' });
    const existing: Entry[] = current && isEntryList(current.data) ? current.data : [];
    const merged = [...existing, entry].sort((a, b) => a.ticks - b.ticks || a.date.localeCompare(b.date));
    rank = merged.findIndex((e) => e.id === id) + 1;
    const kept = merged.slice(0, MAX_ENTRIES);
    evicted = merged.slice(MAX_ENTRIES);
    if (rank > MAX_ENTRIES) break; // didn't make the board; nothing to write

    const write = current?.etag
      ? await store.setJSON(boardKey, kept, { onlyIfMatch: current.etag })
      : await store.setJSON(boardKey, kept, { onlyIfNew: true });
    saved = write.modified;
  }

  if (saved) {
    await store.setJSON(`replay:${id}`, {
      inputs: sub.inputs,
      tower: sub.tower,
      preset: sub.preset,
      mirror: sub.mirror,
      ticks: result.ticks,
      name: sub.name,
    });
    await Promise.all(
      evicted.filter((e) => e.id !== id).map((e) => store.delete(`replay:${e.id}`).catch(() => undefined))
    );
  } else if (rank <= MAX_ENTRIES) {
    return json({ ok: false, reason: 'busy, try again' }, 503);
  }

  return json({ ok: true, rank, id: saved ? id : undefined, boardKey: result.boardKey });
}

export default async (req: Request, context?: { ip?: string }): Promise<Response> => {
  try {
    if (req.method === 'GET') return await handleGet(req);
    if (req.method === 'POST') {
      const ip = context?.ip ?? req.headers.get('x-nf-client-connection-ip') ?? 'unknown';
      return await handlePost(req, ip);
    }
    return json({ error: 'method not allowed' }, 405);
  } catch (err) {
    return json({ ok: false, reason: `server error: ${(err as Error)?.message ?? 'unknown'}` }, 500);
  }
};

export const config = { path: '/api/leaderboard' };
