// GET /api/replay?id=<id> -> stored replay JSON or 404
import { getStore } from '@netlify/blobs';

const ID_RE = /^[a-f0-9]{6,32}$/i;

const json = (body: unknown, status = 200, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });

export default async (req: Request): Promise<Response> => {
  try {
    if (req.method !== 'GET') return json({ error: 'method not allowed' }, 405, { Allow: 'GET' });
    const id = new URL(req.url).searchParams.get('id') ?? '';
    if (!ID_RE.test(id)) return json({ error: 'bad id' }, 400);

    const store = getStore('crown-climb');
    const replay: unknown = await store.get(`replay:${id}`, { type: 'json' });
    if (!replay || typeof replay !== 'object') return json({ error: 'not found' }, 404);
    // A replay never changes once stored (it may be deleted when evicted, so keep caching modest).
    return json(replay, 200, { 'Cache-Control': 'public, max-age=3600' });
  } catch (err) {
    console.error('replay function error', err);
    return json({ error: 'server error' }, 500);
  }
};

export const config = { path: '/api/replay' };
