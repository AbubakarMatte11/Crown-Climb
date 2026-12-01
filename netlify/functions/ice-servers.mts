// GET /api/ice-servers -> { iceServers: RTCIceServer[] }
// Sources (first match wins):
//   1. CF_TURN_KEY_ID + CF_TURN_API_TOKEN  -> Cloudflare Realtime TURN short-lived credentials
//   2. TURN_URLS (comma list) [+ TURN_USERNAME / TURN_CREDENTIAL] -> static TURN
//   3. otherwise { iceServers: [] } (client falls back to public STUN)

interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

const env = (key: string): string => (globalThis as { Netlify?: { env: { get(k: string): string | undefined } } }).Netlify?.env.get(key) ?? (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env[key] ?? '';

async function cloudflareIce(keyId: string, token: string): Promise<IceServer[] | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: 86400 }),
        signal: ctrl.signal,
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { iceServers?: IceServer[] | IceServer };
    const list = Array.isArray(data.iceServers) ? data.iceServers : data.iceServers ? [data.iceServers] : [];
    return list;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET') return json({ error: 'method not allowed' }, 405);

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
};

export const config = { path: '/api/ice-servers' };
