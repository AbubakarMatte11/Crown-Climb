// GET /api/ice-servers -> { iceServers: RTCIceServer[] }
// Sources (first match wins):
//   1. CF_TURN_KEY_ID + CF_TURN_API_TOKEN  -> Cloudflare Realtime TURN short-lived credentials
//   2. TURN_URLS (comma list) [+ TURN_USERNAME / TURN_CREDENTIAL] -> static TURN
//   3. otherwise { iceServers: [] } (client falls back to public STUN)
// The Cloudflare API token never leaves the function; only the generated short-lived TURN
// credentials are returned (that is what a browser needs to use the relay).

interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

interface FnContext {
  ip?: string;
}

const TURN_TTL_SECONDS = 6 * 60 * 60;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 20;

const json = (body: unknown, status = 200, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });

const env = (key: string): string => {
  const g = globalThis as {
    Netlify?: { env: { get(k: string): string | undefined } };
    process?: { env: Record<string, string | undefined> };
  };
  try {
    return g.Netlify?.env.get(key) ?? g.process?.env[key] ?? '';
  } catch {
    return '';
  }
};

// Best-effort per-instance limit so the endpoint can't be used to mint TURN credentials in bulk.
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  return list.length > RATE_MAX;
}

function isIceServer(v: unknown): v is IceServer {
  if (typeof v !== 'object' || v === null) return false;
  const urls = (v as IceServer).urls;
  return typeof urls === 'string' || (Array.isArray(urls) && urls.every((u) => typeof u === 'string'));
}

async function cloudflareIce(keyId: string, token: string): Promise<IceServer[] | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: TURN_TTL_SECONDS }),
        signal: ctrl.signal,
      }
    );
    if (!res.ok) {
      console.error(`Cloudflare TURN credential request failed: HTTP ${res.status}`);
      return null;
    }
    const data = (await res.json()) as { iceServers?: unknown };
    const raw = Array.isArray(data.iceServers) ? data.iceServers : data.iceServers ? [data.iceServers] : [];
    return raw.filter(isIceServer);
  } catch (err) {
    console.error('Cloudflare TURN credential request error', (err as Error)?.name ?? 'unknown');
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async (req: Request, context?: FnContext): Promise<Response> => {
  try {
    if (req.method !== 'GET') return json({ error: 'method not allowed' }, 405, { Allow: 'GET' });
    // Browsers on other sites can't borrow our relay (non-browser clients are covered by the rate limit).
    if (req.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'forbidden' }, 403);
    const ip = context?.ip || req.headers.get('x-nf-client-connection-ip') || 'unknown';
    if (rateLimited(ip)) return json({ iceServers: [] }, 429, { 'Retry-After': '60' });

    const cfKey = env('CF_TURN_KEY_ID');
    const cfToken = env('CF_TURN_API_TOKEN');
    if (cfKey && cfToken) {
      const servers = await cloudflareIce(cfKey, cfToken);
      if (servers && servers.length > 0) return json({ iceServers: servers });
    }

    const urls = env('TURN_URLS')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      const server: IceServer = { urls };
      const username = env('TURN_USERNAME');
      const credential = env('TURN_CREDENTIAL');
      if (username) server.username = username;
      if (credential) server.credential = credential;
      return json({ iceServers: [server] });
    }

    return json({ iceServers: [] });
  } catch (err) {
    console.error('ice-servers function error', err);
    return json({ iceServers: [] }, 500);
  }
};

export const config = { path: '/api/ice-servers' };
