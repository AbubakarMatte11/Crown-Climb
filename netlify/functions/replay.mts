// GET /api/replay?id=<id> -> stored replay JSON or 404
import { getStore } from '@netlify/blobs';

const json = (body: unknown, status = 200, cache = 'no-store'): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': cache },
  });

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET') return json({ error: 'method not allowed' }, 405);
  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!/^[a-z0-9]{6,32}$/i.test(id)) return json({ error: 'bad id' }, 400);

  const store = getStore('crown-climb');
  const replay = await store.get(`replay:${id}`, { type: 'json' });
  if (!replay) return json({ error: 'not found' }, 404);
  // Replays are immutable once stored.
  return json(replay, 200, 'public, max-age=3600');
};

export const config = { path: '/api/replay' };
