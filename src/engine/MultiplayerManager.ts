import Peer, { type DataConnection } from 'peerjs';
import { GAME_CONFIG, PLAYER_PHYSICS } from '../config/constants';
import type { SpriteSheet } from './SpriteSheet';

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

const ICE_ENDPOINT = `${import.meta.env.VITE_API_BASE ?? ''}/api/ice-servers`;
const ICE_FETCH_TIMEOUT_MS = 2500;
const ICE_CACHE_MS = 30 * 60 * 1000;

/** When the endpoint is missing (e.g. plain `npm run dev`) don't retry it on every host/join. */
const ICE_FAILURE_CACHE_MS = 60 * 1000;

let iceCache: { servers: RTCIceServer[]; at: number; ttl: number } | null = null;

const isIceServer = (s: unknown): s is RTCIceServer => {
  if (typeof s !== 'object' || s === null) return false;
  const urls = (s as RTCIceServer).urls;
  return typeof urls === 'string' || (Array.isArray(urls) && urls.length > 0 && urls.every((u) => typeof u === 'string'));
};

/** Fetch TURN/STUN servers from the backend; falls back to public STUN. Never throws. */
async function loadIceServers(): Promise<RTCIceServer[]> {
  if (iceCache && Date.now() - iceCache.at < iceCache.ttl) return iceCache.servers;
  const fallback = (): RTCIceServer[] => {
    iceCache = { servers: DEFAULT_ICE_SERVERS, at: Date.now(), ttl: ICE_FAILURE_CACHE_MS };
    return DEFAULT_ICE_SERVERS;
  };
  if (typeof fetch !== 'function' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return DEFAULT_ICE_SERVERS;
  }
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), ICE_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(ICE_ENDPOINT, { signal: ctrl.signal, cache: 'no-store' });
    // Vite dev serves index.html for unknown paths: treat anything that isn't JSON as "no endpoint".
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return fallback();
    const body = (await res.json()) as { iceServers?: unknown } | null;
    const list: unknown[] = Array.isArray(body?.iceServers) ? body.iceServers : [];
    const valid = list.filter(isIceServer).slice(0, 8);
    if (valid.length === 0) return fallback();
    // Keep public STUN as a cheap first candidate alongside TURN.
    const servers = [...DEFAULT_ICE_SERVERS.slice(0, 1), ...valid];
    iceCache = { servers, at: Date.now(), ttl: ICE_CACHE_MS };
    return servers;
  } catch {
    return fallback();
  } finally {
    window.clearTimeout(timer);
  }
}

export interface GhostPacket {
  type: 'state';
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: -1 | 1;
  frame: number;
  chargeRatio: number;
  snowSink: number;
  floor: number;
  won: boolean;
  winTime: number | null;
}

interface HelloPacket {
  type: 'hello';
  id: string;
  name: string;
  towerHash: string;
  preset: string;
  mirror: boolean;
  cheated: boolean;
}
interface PingPacket { type: 'ping'; t: number }
interface PongPacket { type: 'pong'; t: number; hostNowMs: number }
interface LeavePacket { type: 'leave'; id: string }
interface RacePacket {
  type: 'race';
  raceId: string;
  startAtHostMs: number;
  preset: string;
  mirror: boolean;
}
interface FinishPacket { type: 'finish'; raceId: string }
interface ResultEntry { id: string; name: string; finishMs: number }
interface ResultsPacket { type: 'results'; raceId: string; entries: ResultEntry[] }
interface EmotePacket { type: 'emote'; id: string; emote: string }
/** Host -> would-be guest when the room has no free slot (sent right before closing). */
interface FullPacket { type: 'full' }

type NetPacket =
  | FullPacket
  | GhostPacket
  | HelloPacket
  | PingPacket
  | PongPacket
  | LeavePacket
  | RacePacket
  | FinishPacket
  | ResultsPacket
  | EmotePacket;

interface RemoteGhost {
  id: string;
  name: string;
  color: string;
  renderX: number;
  renderY: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  facing: -1 | 1;
  frame: number;
  chargeRatio: number;
  snowSink: number;
  floor: number;
  won: boolean;
  winTime: number | null;
  lastSeen: number;
}

interface PeerInfo {
  name: string;
  towerHash: string;
  preset: string;
  mirror: boolean;
  cheated: boolean;
}

interface ActiveRace {
  raceId: string;
  startAtHostMs: number;
  startAtLocalMs: number;
  preset: string;
  mirror: boolean;
}

export type ConnectionRole = 'offline' | 'host' | 'guest';
export type RaceState = 'none' | 'countdown' | 'running' | 'finished';

export const EMOTES = ['👋', '😂', '😱', '👑'] as const;

const ACTIVE_SEND_INTERVAL = 0.05; // 20Hz while moving
const IDLE_HEARTBEAT_INTERVAL = 0.5; // 2Hz heartbeat while stationary
const GHOST_TIMEOUT_MS = 6500;
const JOIN_TIMEOUT_MS = 12000;
/** Creating a room (signalling server registration) must finish within this time. */
const HOST_OPEN_TIMEOUT_MS = 15000;
/** A guest connection that never opens is dropped after this (frees its slot). */
const PENDING_CONN_TIMEOUT_MS = 15000;
/** Guests ping the host this often (timer-driven, so it works while the game loop is paused). */
const KEEPALIVE_INTERVAL_MS = 2000;
/** Guest gives up on a silent host after this. */
const HOST_SILENCE_TIMEOUT_MS = 15000;
/** Host drops a silent guest after this. */
const GUEST_SILENCE_TIMEOUT_MS = 20000;
/** Signalling-server reconnect attempts (existing peer links keep working meanwhile). */
const MAX_SIGNAL_RECONNECTS = 5;
/** Per-guest cap on relayed packets per second (flood protection). */
const MAX_GUEST_PACKETS_PER_SEC = 60;
const MAX_CLOCK_SAMPLES = 16;
const MAX_GUESTS = 8;
const HOST_ID_RETRIES = 3;
const CLOCK_SAMPLES = 5;
const EMOTE_DURATION_MS = 2500;
const EMOTE_COOLDOWN_MS = 600;
const ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const COORD_LIMIT = 1_000_000;
const VEL_LIMIT = 100_000;

const RIVAL_COLORS = ['#90cdf4', '#f687b3', '#fbd38d', '#b794f4', '#81e6d9', '#feb2b2'];

function colorForId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return RIVAL_COLORS[Math.abs(hash) % RIVAL_COLORS.length];
}

function randomRoomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = 'CROWN-';
  for (const b of bytes) out += ROOM_ALPHABET[b % ROOM_ALPHABET.length];
  return out;
}

function randomId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Knight';
  const clean = raw.trim().replace(/[^\w\s-]/g, '').replace(/\s+/g, ' ').slice(0, 12).trim();
  return clean || 'Knight';
}

function formatRaceTime(ms: number): string {
  const totalTenths = Math.max(0, Math.floor(ms / 100));
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

// ---- validation helpers ----
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isFin = (v: unknown, min = -Infinity, max = Infinity): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const isInt = (v: unknown, min: number, max: number): v is number =>
  isFin(v, min, max) && Number.isInteger(v);
const isStr = (v: unknown, maxLen: number): v is string => typeof v === 'string' && v.length <= maxLen;
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

export class MultiplayerManager {
  private peer: Peer | null = null;
  private connections = new Map<string, DataConnection>();
  private ghosts = new Map<string, RemoteGhost>();
  private peerInfo = new Map<string, PeerInfo>();
  private emotes = new Map<string, { emote: string; until: number }>();
  private localEmote: { emote: string; until: number } | null = null;
  private lastEmoteAt = 0;
  private sendAccumulator = 0;
  private lastSentSig = '';
  private session = 0;
  private clockSamples: { rtt: number; offset: number }[] = [];
  private race: ActiveRace | null = null;
  private raceResults = new Map<string, ResultEntry>();
  private localFinishMs: number | null = null;
  /** True when the current race's start time was converted before any clock sample arrived. */
  private raceNeedsClockFix = false;
  /** Connections accepted by the host that have not opened yet (they still hold a slot). */
  private pendingConns = new Set<DataConnection>();
  /** Last time (Date.now()) any packet arrived, per remote peer id. */
  private lastHeard = new Map<string, number>();
  private packetBudget = new Map<string, { windowStart: number; count: number }>();
  private keepaliveTimer: number | null = null;
  private signalReconnects = 0;
  private reconnectTimer: number | null = null;
  /** Rejects in-flight hostRoom/joinRoom promises when the session is torn down. */
  private pendingCancels = new Set<() => void>();

  public role: ConnectionRole = 'offline';
  public roomCode = '';
  public playerName = 'Knight';
  public statusText = 'Offline';

  /** Set by main before hosting/joining; sent to peers in a `hello` packet. */
  public localInfo = { towerHash: '', preset: 'crown', mirror: false, cheated: false };
  /** Estimated (host Date.now() - local Date.now()) in ms. 0 for host/offline. */
  public hostClockOffsetMs = 0;
  public raceState: RaceState = 'none';

  /** Wind clock offset; null = fall back to the local sim clock. */
  public onWindClockOffset?: (offsetMs: number | null) => void;
  public onStatusChange?: (status: string, connected: boolean) => void;
  /** startAtLocalMs is on the local Date.now() timeline. */
  public onRaceStart?: (info: {
    raceId: string;
    startAtLocalMs: number;
    preset: string;
    mirror: boolean;
  }) => void;

  public get isConnected(): boolean {
    return this.role !== 'offline';
  }

  public get peerCount(): number {
    return this.ghosts.size;
  }

  private get selfId(): string {
    return this.peer?.id ?? '';
  }

  // ------------------------------------------------------------------ hosting

  /**
   * Creates a room and resolves with its code. Rejects (never hangs) on failure, timeout,
   * or when disconnect()/another host/join call supersedes it — callers must `.catch()`.
   */
  public async hostRoom(playerName: string, onStatus?: (msg: string) => void): Promise<string> {
    this.disconnect();
    const session = this.session;
    this.playerName = sanitizeName(playerName);
    this.role = 'host';
    this.setStatus('Creating room...', onStatus);

    const iceServers = await loadIceServers();
    if (session !== this.session) throw new Error('Cancelled');

    let lastErr: unknown = null;
    for (let attempt = 0; attempt <= HOST_ID_RETRIES; attempt++) {
      const code = randomRoomCode();
      this.roomCode = code;
      try {
        const id = await this.openHostPeer(code, iceServers, session, onStatus);
        this.startKeepalive(session);
        return id;
      } catch (err) {
        lastErr = err;
        if (session !== this.session) throw err;
        const type = (err as { type?: string })?.type;
        if (type === 'unavailable-id' && attempt < HOST_ID_RETRIES) continue;
        break;
      }
    }

    // Hosting failed before 'open': reset fully to offline.
    const type = (lastErr as { type?: string })?.type ?? (lastErr as Error)?.message ?? 'unknown';
    this.disconnect();
    this.setStatus(`Could not host (${type})`, onStatus);
    throw lastErr instanceof Error ? lastErr : new Error(String(type));
  }

  private openHostPeer(
    code: string,
    iceServers: RTCIceServer[],
    session: number,
    onStatus?: (msg: string) => void
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      let settled = false;
      let opened = false;
      let timer = 0;
      const peer = new Peer(code, { config: { iceServers } });
      this.peer = peer;

      const fail = (err: unknown): void => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        this.pendingCancels.delete(cancel);
        if (this.peer === peer) this.peer = null;
        try {
          peer.destroy();
        } catch {
          // ignore
        }
        reject(err);
      };
      const cancel = (): void => fail(new Error('Cancelled'));
      this.pendingCancels.add(cancel);
      timer = window.setTimeout(() => fail(new Error('timeout')), HOST_OPEN_TIMEOUT_MS);

      peer.on('open', (id) => {
        if (session !== this.session) return;
        this.signalReconnects = 0;
        if (opened) {
          this.setStatus(`Hosting ${id} · ${this.connections.size} joined`, onStatus);
          return;
        }
        opened = true;
        settled = true;
        window.clearTimeout(timer);
        this.pendingCancels.delete(cancel);
        this.roomCode = id;
        this.setStatus(`Hosting ${id}`, onStatus);
        resolve(id);
      });

      peer.on('connection', (conn) => {
        if (session !== this.session) {
          this.closeQuietly(conn);
          return;
        }
        if (this.connections.size + this.pendingConns.size >= MAX_GUESTS) {
          conn.on('open', () => {
            this.safeSend(conn, { type: 'full' });
            window.setTimeout(() => this.closeQuietly(conn), 400);
          });
          window.setTimeout(() => this.closeQuietly(conn), PENDING_CONN_TIMEOUT_MS);
          return;
        }
        this.registerConnection(conn, session);
      });

      peer.on('disconnected', () => this.scheduleSignalReconnect(peer, session));

      peer.on('error', (err) => {
        if (session !== this.session) return;
        if (!opened) {
          fail(err);
          return;
        }
        this.setStatus(`Host error: ${err.type}`, onStatus);
      });
    });
  }

  // ------------------------------------------------------------------ joining

  /**
   * Joins a room. Rejects (never hangs) on failure, timeout, or when disconnect()/another
   * host/join call supersedes it — callers must `.catch()`.
   */
  public async joinRoom(
    roomCode: string,
    playerName: string,
    onStatus?: (msg: string) => void
  ): Promise<void> {
    this.disconnect();
    const session = this.session;
    this.playerName = sanitizeName(playerName);
    let cleanCode = String(roomCode ?? '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32);
    if (!cleanCode.startsWith('CROWN-')) cleanCode = `CROWN-${cleanCode}`;

    this.roomCode = cleanCode;
    this.role = 'guest';
    this.setStatus(`Joining ${cleanCode}...`, onStatus);

    const iceServers = await loadIceServers();
    if (session !== this.session) throw new Error('Cancelled');

    return new Promise((resolve, reject) => {
      let settled = false;

      const finishOk = (): void => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        this.pendingCancels.delete(cancel);
        this.startKeepalive(session);
        resolve();
      };

      const finishErr = (msg: string, err: unknown): void => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        this.pendingCancels.delete(cancel);
        // Only tear down if this join still owns the manager (a newer session must survive).
        if (session === this.session) {
          this.disconnect();
          this.setStatus(msg, onStatus);
        }
        reject(err);
      };

      const cancel = (): void => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        this.pendingCancels.delete(cancel);
        reject(new Error('Cancelled'));
      };
      this.pendingCancels.add(cancel);

      const timer = window.setTimeout(
        () => finishErr(`Timed out joining ${cleanCode}`, new Error('Join timeout')),
        JOIN_TIMEOUT_MS
      );

      let peer: Peer;
      try {
        peer = new Peer({ config: { iceServers } });
      } catch (err) {
        finishErr('Multiplayer is not supported in this browser', err);
        return;
      }
      this.peer = peer;

      let connecting = false;
      peer.on('open', () => {
        if (session !== this.session) return;
        this.signalReconnects = 0;
        if (connecting) return; // signalling reconnect; the data link is already up
        connecting = true;
        const conn = peer.connect(cleanCode, { reliable: true });
        if (!conn) {
          finishErr('Could not connect', new Error('connect failed'));
          return;
        }
        this.registerConnection(conn, session);

        conn.on('open', () => {
          if (session !== this.session) return;
          this.setStatus(`Connected to ${cleanCode}`, onStatus);
          finishOk();
        });

        conn.on('error', (err) => finishErr('Connection failed', err));
      });

      peer.on('disconnected', () => this.scheduleSignalReconnect(peer, session));

      peer.on('error', (err) => {
        if (session !== this.session) return;
        if (!settled) {
          const msg = err.type === 'peer-unavailable' ? `Room ${cleanCode} not found` : `Could not join (${err.type})`;
          finishErr(msg, err);
        } else {
          this.setStatus(`Network error: ${err.type}`);
        }
      });
    });
  }

  /** Re-registers with the signalling server (with backoff); peer links stay up meanwhile. */
  private scheduleSignalReconnect(peer: Peer, session: number): void {
    if (session !== this.session || this.peer !== peer || peer.destroyed || this.reconnectTimer !== null) return;
    if (this.signalReconnects >= MAX_SIGNAL_RECONNECTS) return;
    const delay = 1000 * 2 ** this.signalReconnects;
    this.signalReconnects++;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (session !== this.session || peer.destroyed || !peer.disconnected) return;
      try {
        peer.reconnect();
      } catch {
        // ignore; the next 'disconnected' event schedules another try
      }
    }, delay);
  }

  /** Timer-driven liveness: guests ping the host; both sides drop links that went silent. */
  private startKeepalive(session: number): void {
    this.stopKeepalive();
    this.keepaliveTimer = window.setInterval(() => {
      if (session !== this.session) {
        this.stopKeepalive();
        return;
      }
      const now = Date.now();
      if (this.role === 'guest') {
        const hostConn = this.connections.get(this.roomCode);
        const last = this.lastHeard.get(this.roomCode) ?? now;
        if (!hostConn || now - last > HOST_SILENCE_TIMEOUT_MS) {
          this.disconnect();
          this.setStatus('Lost connection to the host.');
          return;
        }
        this.sendPing(hostConn);
      } else if (this.role === 'host') {
        for (const [id, conn] of this.connections) {
          const last = this.lastHeard.get(id) ?? now;
          if (now - last > GUEST_SILENCE_TIMEOUT_MS) {
            this.closeQuietly(conn);
            this.dropGuest(id);
          }
        }
      }
    }, KEEPALIVE_INTERVAL_MS);
  }

  private stopKeepalive(): void {
    if (this.keepaliveTimer !== null) {
      window.clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
  }

  private closeQuietly(conn: DataConnection): void {
    try {
      conn.close();
    } catch {
      // Ignore
    }
  }

  public disconnect(): void {
    this.session++;
    // Settle any in-flight host/join promise first (they reject with 'Cancelled').
    for (const cancel of Array.from(this.pendingCancels)) cancel();
    this.pendingCancels.clear();
    this.stopKeepalive();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.signalReconnects = 0;
    for (const conn of this.connections.values()) this.closeQuietly(conn);
    for (const conn of this.pendingConns) this.closeQuietly(conn);
    this.connections.clear();
    this.pendingConns.clear();
    this.lastHeard.clear();
    this.packetBudget.clear();
    this.ghosts.clear();
    this.peerInfo.clear();
    this.emotes.clear();
    this.localEmote = null;
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore
      }
      this.peer = null;
    }
    this.role = 'offline';
    this.roomCode = '';
    this.lastSentSig = '';
    this.clockSamples = [];
    this.hostClockOffsetMs = 0;
    this.race = null;
    this.raceState = 'none';
    this.raceResults.clear();
    this.localFinishMs = null;
    this.raceNeedsClockFix = false;
    this.statusText = 'Offline';
    this.onWindClockOffset?.(null);
    this.onStatusChange?.(this.statusText, false);
  }

  // ------------------------------------------------------------------ races

  /** Host only: schedule a synchronized race start `countdownMs` from now. */
  public startRace(countdownMs = 3000): void {
    if (this.role !== 'host' || !this.peer?.open) return;
    const packet: RacePacket = {
      type: 'race',
      raceId: randomId(),
      startAtHostMs: Date.now() + Math.max(0, Math.min(30000, countdownMs)),
      preset: this.localInfo.preset,
      mirror: this.localInfo.mirror,
    };
    this.broadcast(packet);
    this.beginRace(packet);
  }

  /** ms since race start on the shared clock (negative during countdown, 0 if no race). */
  public raceElapsedMs(): number {
    if (!this.race) return 0;
    if (this.raceState === 'finished' && this.localFinishMs !== null) return this.localFinishMs;
    return Date.now() - this.race.startAtLocalMs;
  }

  /** Report that the local player reached the summit in the current race. */
  public reportFinish(): void {
    const race = this.race;
    if (!race || this.raceState === 'finished' || this.raceState === 'none') return;
    if (Date.now() < race.startAtLocalMs) return; // can't finish before the gun
    this.localFinishMs = Date.now() - race.startAtLocalMs;
    this.raceState = 'finished';
    if (this.role === 'host') {
      this.recordFinish(this.selfId, this.playerName, race);
    } else if (this.role === 'guest') {
      const pkt: FinishPacket = { type: 'finish', raceId: race.raceId };
      this.sendToHost(pkt);
    }
  }

  private beginRace(p: RacePacket): void {
    const startAtLocalMs = p.startAtHostMs - this.hostClockOffsetMs;
    this.race = {
      raceId: p.raceId,
      startAtHostMs: p.startAtHostMs,
      startAtLocalMs,
      preset: p.preset,
      mirror: p.mirror,
    };
    this.raceResults.clear();
    this.localFinishMs = null;
    // A guest that joined mid-countdown may get the race before its first clock sample.
    this.raceNeedsClockFix = this.role === 'guest' && this.clockSamples.length === 0;
    this.raceState = Date.now() < startAtLocalMs ? 'countdown' : 'running';
    this.onWindClockOffset?.(null);
    this.onRaceStart?.({ raceId: p.raceId, startAtLocalMs, preset: p.preset, mirror: p.mirror });
  }

  private recordFinish(id: string, name: string, race: ActiveRace): void {
    if (this.raceResults.has(id)) return;
    const finishMs = Date.now() - race.startAtHostMs;
    if (finishMs < 0) return;
    this.raceResults.set(id, { id, name: sanitizeName(name), finishMs });
    const entries = Array.from(this.raceResults.values()).sort((a, b) => a.finishMs - b.finishMs);
    const pkt: ResultsPacket = { type: 'results', raceId: race.raceId, entries };
    this.broadcast(pkt);
  }

  // ------------------------------------------------------------------ emotes

  public sendEmote(emote: string): void {
    if (!(EMOTES as readonly string[]).includes(emote)) return;
    const now = performance.now();
    if (now - this.lastEmoteAt < EMOTE_COOLDOWN_MS) return;
    this.lastEmoteAt = now;
    this.localEmote = { emote, until: now + EMOTE_DURATION_MS };
    if (this.isConnected && this.selfId) {
      const pkt: EmotePacket = { type: 'emote', id: this.selfId, emote };
      this.broadcast(pkt);
    }
  }

  /** Draw the local player's active emote centred at (x, y) in the current transform. */
  public renderLocalEmote(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    if (!this.localEmote) return;
    const now = performance.now();
    if (now >= this.localEmote.until) {
      this.localEmote = null;
      return;
    }
    this.drawEmote(ctx, this.localEmote.emote, x, y, this.localEmote.until - now);
  }

  private drawEmote(
    ctx: CanvasRenderingContext2D,
    emote: string,
    x: number,
    y: number,
    remainingMs: number
  ): void {
    const age = EMOTE_DURATION_MS - remainingMs;
    const rise = Math.min(6, age / 60);
    const fade = remainingMs < 400 ? remainingMs / 400 : 1;
    const pop = age < 150 ? 0.6 + (age / 150) * 0.4 : 1;
    ctx.save();
    ctx.globalAlpha *= fade;
    ctx.font = `${Math.round(14 * pop)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(emote, x, y - rise);
    ctx.restore();
  }

  // ------------------------------------------------------------------ per-frame

  public update(dt: number, localState: Omit<GhostPacket, 'type' | 'id' | 'name'>): void {
    if (this.race && this.raceState === 'countdown' && Date.now() >= this.race.startAtLocalMs) {
      this.raceState = 'running';
    }
    if (!this.isConnected || !this.peer?.id) return;

    const now = performance.now();
    const lerpFactor = Math.min(1, 18 * dt);

    for (const [id, ghost] of this.ghosts) {
      if (now - ghost.lastSeen > GHOST_TIMEOUT_MS) {
        this.ghosts.delete(id);
        continue;
      }

      // Gentle velocity prediction capped to 80ms so mid-air arcs look silky smooth
      const ageSec = Math.min(0.08, (now - ghost.lastSeen) / 1000);
      const predictedX = ghost.targetX + ghost.vx * ageSec * 0.45;
      const predictedY = ghost.targetY + ghost.vy * ageSec * 0.45;

      const dx = predictedX - ghost.renderX;
      const dy = predictedY - ghost.renderY;

      if (Math.abs(dx) > 130 || Math.abs(dy) > 130) {
        ghost.renderX = ghost.targetX;
        ghost.renderY = ghost.targetY;
      } else {
        ghost.renderX += dx * lerpFactor;
        ghost.renderY += dy * lerpFactor;
      }
    }

    for (const [id, e] of this.emotes) {
      if (now >= e.until) this.emotes.delete(id);
    }

    // Adaptive packet throttling: 20Hz when moving/charging, 2Hz when idle
    this.sendAccumulator += dt;
    const sig = `${Math.round(localState.x)}:${Math.round(localState.y)}:${localState.frame}:${Math.round(localState.chargeRatio * 20)}:${localState.won}`;
    const changed = sig !== this.lastSentSig;
    const requiredInterval = changed ? ACTIVE_SEND_INTERVAL : IDLE_HEARTBEAT_INTERVAL;

    if (this.sendAccumulator >= requiredInterval) {
      this.sendAccumulator = 0;
      this.lastSentSig = sig;
      const packet: GhostPacket = {
        type: 'state',
        id: this.peer.id,
        name: this.playerName,
        x: localState.x,
        y: localState.y,
        vx: localState.vx,
        vy: localState.vy,
        facing: localState.facing === -1 ? -1 : 1,
        frame: Math.max(0, Math.min(7, Math.round(localState.frame) || 0)),
        chargeRatio: Math.max(0, Math.min(1, localState.chargeRatio || 0)),
        snowSink: Math.max(0, Math.min(12, localState.snowSink || 0)),
        floor: Math.max(1, Math.min(999, Math.round(localState.floor) || 1)),
        won: Boolean(localState.won),
        winTime: localState.winTime,
      };
      this.broadcast(packet);
    }
  }

  // ------------------------------------------------------------------ rendering

  public renderGhosts(
    ctx: CanvasRenderingContext2D,
    spriteSheet: SpriteSheet,
    cameraY: number,
    localFloor: number,
    alpha = 1
  ): void {
    if (this.ghosts.size === 0) return;

    const minY = cameraY - 32;
    const maxY = cameraY + GAME_CONFIG.VIRTUAL_HEIGHT + 32;
    const now = performance.now();

    for (const ghost of this.ghosts.values()) {
      // Off-screen indicator for rivals 1 floor above or below
      if (ghost.renderY < minY || ghost.renderY > maxY) {
        if (Math.abs(ghost.floor - localFloor) === 1) {
          this.drawOffscreenIndicator(ctx, ghost, cameraY, ghost.floor > localFloor);
        }
        continue;
      }

      const spriteX = ghost.renderX - (spriteSheet.frameWidth - PLAYER_PHYSICS.WIDTH) / 2;
      const spriteY = ghost.renderY + PLAYER_PHYSICS.HEIGHT - spriteSheet.frameHeight;

      ctx.save();
      ctx.globalAlpha = 0.68 * alpha;
      spriteSheet.drawFrame(ctx, ghost.frame, spriteX, spriteY + ghost.snowSink, ghost.facing === -1);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = alpha;

      // Rival jump charge indicator
      if (ghost.chargeRatio > 0.02) {
        const bx = ghost.renderX - 1;
        const by = ghost.renderY - 5 + ghost.snowSink;
        ctx.fillStyle = 'rgba(10, 14, 22, 0.7)';
        ctx.fillRect(bx, by, 18, 2.5);
        ctx.fillStyle = ghost.color;
        ctx.fillRect(bx, by, 18 * ghost.chargeRatio, 2.5);
      }

      // Crisp pill name tag above ghost
      ctx.font = '700 8px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cheated = this.peerInfo.get(ghost.id)?.cheated ? '⚠ ' : '';
      const label = `${ghost.won ? '👑 ' : ''}${cheated}${ghost.name}`;
      const textW = ctx.measureText(label).width;
      const tagW = Math.max(28, textW + 8);
      const tagX = ghost.renderX + PLAYER_PHYSICS.WIDTH / 2;
      const tagY = ghost.renderY - 12;

      ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
      ctx.beginPath();
      ctx.roundRect(tagX - tagW / 2, tagY - 6, tagW, 11, 3.5);
      ctx.fill();
      ctx.strokeStyle = ghost.color;
      ctx.lineWidth = 0.7;
      ctx.stroke();

      ctx.fillStyle = ghost.color;
      ctx.fillText(label, tagX, tagY);

      const emote = this.emotes.get(ghost.id);
      if (emote && now < emote.until) {
        this.drawEmote(ctx, emote.emote, tagX, tagY - 7, emote.until - now);
      }
      ctx.restore();
    }
  }

  private drawOffscreenIndicator(
    ctx: CanvasRenderingContext2D,
    ghost: RemoteGhost,
    cameraY: number,
    isAbove: boolean
  ): void {
    const x = Math.max(28, Math.min(GAME_CONFIG.VIRTUAL_WIDTH - 28, ghost.renderX + 8));
    const y = isAbove ? cameraY + 32 : cameraY + GAME_CONFIG.VIRTUAL_HEIGHT - 12;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x - 22, y - 6, 44, 12, 4);
    ctx.fill();
    ctx.fillStyle = ghost.color;
    ctx.font = '700 7.5px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${isAbove ? '▲' : '▼'} ${ghost.name.slice(0, 6)}`, x, y);
    ctx.restore();
  }

  public renderLeaderboard(
    ctx: CanvasRenderingContext2D,
    localFloor: number,
    localWon: boolean,
    localWinTime: number | null
  ): void {
    if (!this.isConnected) return;

    const selfId = this.selfId;
    const raceRan = this.race !== null;
    const raceTime = (id: string): number | null => this.raceResults.get(id)?.finishMs ?? null;

    const entries = [
      {
        name: `${this.playerName} (You)`,
        floor: localFloor,
        won: localWon,
        winTime: localWinTime,
        // Host-stamped time once results arrive; local estimate until then.
        raceMs: raceRan ? (raceTime(selfId) ?? this.localFinishMs) : null,
        cheated: this.localInfo.cheated,
        color: '#68d391',
      },
      ...Array.from(this.ghosts.values()).map((g) => ({
        name: g.name,
        floor: g.floor,
        won: g.won,
        winTime: g.winTime,
        raceMs: raceRan ? raceTime(g.id) : null,
        cheated: Boolean(this.peerInfo.get(g.id)?.cheated),
        color: g.color,
      })),
    ].sort((a, b) => {
      if (raceRan) {
        const af = a.raceMs !== null;
        const bf = b.raceMs !== null;
        if (af !== bf) return Number(bf) - Number(af);
        if (af && bf) return (a.raceMs as number) - (b.raceMs as number);
        return b.floor - a.floor;
      }
      if (a.won !== b.won) return Number(b.won) - Number(a.won);
      if (a.won && b.won && a.winTime !== null && b.winTime !== null) {
        return a.winTime - b.winTime;
      }
      return b.floor - a.floor;
    });

    const visible = entries.slice(0, 6);
    const panelW = 136;
    const panelH = 22 + visible.length * 13;
    const x = GAME_CONFIG.VIRTUAL_WIDTH - panelW - 8;
    const y = 30;

    ctx.save();
    ctx.fillStyle = 'rgba(11, 15, 24, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y, panelW, panelH, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.fillStyle = '#f6d55c';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const header =
      this.raceState === 'countdown'
        ? `RACE IN ${Math.max(0, Math.ceil(-this.raceElapsedMs() / 1000))}`
        : this.raceState === 'running'
          ? `RACE ${formatRaceTime(this.raceElapsedMs())}`
          : `ROOM ${this.roomCode}`;
    ctx.fillText(header, x + 7, y + 10);

    visible.forEach((entry, i) => {
      const rowY = y + 23 + i * 13;
      ctx.fillStyle = entry.color;
      ctx.font = '600 8px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'left';
      const warn = entry.cheated ? '⚠' : '';
      ctx.fillText(`${i + 1}. ${warn}${entry.name.slice(0, 12)}`, x + 7, rowY);

      ctx.textAlign = 'right';
      let badge: string;
      if (entry.raceMs !== null) {
        ctx.fillStyle = '#f6d55c';
        badge = formatRaceTime(entry.raceMs);
      } else {
        ctx.fillStyle = entry.won && !raceRan ? '#f6d55c' : '#e2e8f0';
        badge =
          entry.won && !raceRan
            ? entry.winTime !== null
              ? `${Math.floor(entry.winTime)}s`
              : 'WIN'
            : `F${entry.floor}`;
      }
      ctx.fillText(badge, x + panelW - 7, rowY);
    });

    ctx.restore();
  }

  // ------------------------------------------------------------------ networking

  private setStatus(msg: string, cb?: (m: string) => void): void {
    this.statusText = msg;
    cb?.(msg);
    this.onStatusChange?.(msg, this.isConnected);
  }

  private helloPacket(): HelloPacket {
    return {
      type: 'hello',
      id: this.selfId,
      name: this.playerName,
      towerHash: String(this.localInfo.towerHash).slice(0, 128),
      preset: String(this.localInfo.preset).slice(0, 16),
      mirror: Boolean(this.localInfo.mirror),
      cheated: Boolean(this.localInfo.cheated),
    };
  }

  private registerConnection(conn: DataConnection, session: number): void {
    const isHostConn = (): boolean => this.role === 'guest' && conn.peer === this.roomCode;
    const asHost = this.role === 'host';
    let opened = false;

    if (asHost) {
      this.pendingConns.add(conn);
      // A guest whose link never opens must not hold a slot forever.
      window.setTimeout(() => {
        if (!opened && this.pendingConns.delete(conn)) this.closeQuietly(conn);
      }, PENDING_CONN_TIMEOUT_MS);
    }

    const onReady = (): void => {
      if (opened || session !== this.session) return;
      opened = true;
      this.pendingConns.delete(conn);
      const previous = this.connections.get(conn.peer);
      if (previous && previous !== conn) this.closeQuietly(previous);
      this.connections.set(conn.peer, conn);
      this.lastHeard.set(conn.peer, Date.now());
      this.safeSend(conn, this.helloPacket());
      if (this.role === 'host') {
        this.setStatus(`Hosting ${this.roomCode} · ${this.connections.size} joined`);
        // Tell the newcomer about everyone already here, and any race in progress.
        for (const [id, info] of this.peerInfo) {
          if (id === conn.peer) continue;
          this.safeSend(conn, { type: 'hello', id, ...info });
        }
        if (this.race && this.raceState !== 'none') {
          this.safeSend(conn, {
            type: 'race',
            raceId: this.race.raceId,
            startAtHostMs: this.race.startAtHostMs,
            preset: this.race.preset,
            mirror: this.race.mirror,
          });
          if (this.raceResults.size > 0) {
            this.safeSend(conn, {
              type: 'results',
              raceId: this.race.raceId,
              entries: Array.from(this.raceResults.values()),
            });
          }
        }
      } else if (isHostConn()) {
        this.clockSamples = [];
        this.sendPing(conn);
      }
    };

    if (conn.open) onReady();
    else conn.on('open', onReady);

    conn.on('data', (raw) => {
      if (session !== this.session || this.connections.get(conn.peer) !== conn) return;
      this.lastHeard.set(conn.peer, Date.now());
      try {
        if (this.role === 'host') {
          if (!this.withinBudget(conn.peer)) return;
          this.handleFromGuest(conn, raw);
        } else if (isHostConn()) {
          this.handleFromHost(conn, raw);
        }
      } catch {
        // A malformed packet must never take the game loop down.
      }
    });

    const onGone = (): void => {
      this.pendingConns.delete(conn);
      if (session !== this.session) return;
      // Ignore a stale link that was already replaced or dropped.
      if (this.connections.get(conn.peer) !== conn) return;
      if (this.role === 'host') {
        this.dropGuest(conn.peer);
      } else if (isHostConn()) {
        this.disconnect();
        this.setStatus('Host closed the room.');
      }
    };

    conn.on('close', onGone);
    conn.on('error', () => {
      if (session !== this.session) return;
      this.closeQuietly(conn);
      onGone();
    });
  }

  /** Host: forget a guest and tell everyone else. */
  private dropGuest(id: string): void {
    this.connections.delete(id);
    this.lastHeard.delete(id);
    this.packetBudget.delete(id);
    this.ghosts.delete(id);
    this.peerInfo.delete(id);
    this.emotes.delete(id);
    const leave: LeavePacket = { type: 'leave', id };
    this.broadcast(leave);
    this.setStatus(`Hosting ${this.roomCode} · ${this.connections.size} joined`);
  }

  /** Host-side flood guard: at most MAX_GUEST_PACKETS_PER_SEC packets per guest per second. */
  private withinBudget(id: string): boolean {
    const now = Date.now();
    const b = this.packetBudget.get(id);
    if (!b || now - b.windowStart >= 1000) {
      this.packetBudget.set(id, { windowStart: now, count: 1 });
      return true;
    }
    b.count++;
    return b.count <= MAX_GUEST_PACKETS_PER_SEC;
  }
  private handleFromGuest(conn: DataConnection, raw: unknown): void {
    if (!isObj(raw)) return;
    const guestId = conn.peer;
    switch (raw.type) {
      case 'state': {
        const p = this.parseState(raw);
        if (!p) return;
        p.id = guestId; // bind identity to the connection
        this.upsertGhost(p);
        this.broadcast(p, guestId);
        return;
      }
      case 'hello': {
        const info = this.parseHello(raw);
        if (!info) return;
        const prev = this.peerInfo.get(guestId);
        this.peerInfo.set(guestId, info);
        this.broadcast({ type: 'hello', id: guestId, ...info }, guestId);
        if (!prev) {
          this.setStatus(`${info.name} joined ${this.roomCode}`);
        }
        if (
          info.towerHash !== this.localInfo.towerHash ||
          info.preset !== this.localInfo.preset ||
          info.mirror !== this.localInfo.mirror
        ) {
          this.setStatus(`${info.name}: Different tower/physics — ghosts may not line up`);
        }
        return;
      }
      case 'ping': {
        if (!isFin(raw.t)) return;
        this.safeSend(conn, { type: 'pong', t: raw.t, hostNowMs: Date.now() });
        return;
      }
      case 'finish': {
        const race = this.race;
        if (!race || raw.raceId !== race.raceId) return;
        const name = this.peerInfo.get(guestId)?.name ?? this.ghosts.get(guestId)?.name ?? 'Knight';
        this.recordFinish(guestId, name, race);
        return;
      }
      case 'emote': {
        if (!isStr(raw.emote, 8) || !(EMOTES as readonly string[]).includes(raw.emote)) return;
        this.showRemoteEmote(guestId, raw.emote);
        this.broadcast({ type: 'emote', id: guestId, emote: raw.emote }, guestId);
        return;
      }
      default:
        return;
    }
  }

  private handleFromHost(conn: DataConnection, raw: unknown): void {
    if (!isObj(raw)) return;
    const self = this.selfId;
    switch (raw.type) {
      case 'full': {
        this.disconnect();
        this.setStatus(`Room is full (${MAX_GUESTS + 1} players max).`);
        return;
      }
      case 'state': {
        const p = this.parseState(raw);
        if (!p || p.id === self) return;
        if (!this.ghosts.has(p.id) && this.ghosts.size > MAX_GUESTS) return;
        this.upsertGhost(p);
        return;
      }
      case 'hello': {
        const info = this.parseHello(raw);
        if (!info || !isStr(raw.id, 64) || raw.id === self) return;
        if (!this.peerInfo.has(raw.id) && this.peerInfo.size > MAX_GUESTS) return;
        this.peerInfo.set(raw.id, info);
        if (
          raw.id === conn.peer &&
          (info.towerHash !== this.localInfo.towerHash || info.preset !== this.localInfo.preset)
        ) {
          this.setStatus('Different tower/physics — ghosts may not line up');
        }
        return;
      }
      case 'pong': {
        if (!isFin(raw.t) || !isFin(raw.hostNowMs)) return;
        const rtt = performance.now() - raw.t;
        if (rtt < 0 || rtt > 30000) return;
        const offset = raw.hostNowMs + rtt / 2 - Date.now();
        this.clockSamples.push({ rtt, offset });
        if (this.clockSamples.length > MAX_CLOCK_SAMPLES) this.clockSamples.shift();
        const best = this.clockSamples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
        const prevOffset = this.hostClockOffsetMs;
        const first = this.clockSamples.length === 1;
        this.hostClockOffsetMs = best.offset;
        // Only re-sync consumers when the estimate actually moved (keepalive pongs arrive every 2 s).
        if (first || Math.abs(best.offset - prevOffset) > 3) {
          if (this.raceState === 'none') this.onWindClockOffset?.(best.offset);
          // Keep the countdown on the host's timeline as the estimate improves.
          if (this.race && (this.raceState === 'countdown' || this.raceNeedsClockFix)) {
            this.race.startAtLocalMs = this.race.startAtHostMs - best.offset;
            if (this.raceState === 'countdown' && Date.now() >= this.race.startAtLocalMs) this.raceState = 'running';
          }
        }
        this.raceNeedsClockFix = false;
        if (this.clockSamples.length < CLOCK_SAMPLES) {
          const session = this.session;
          window.setTimeout(() => {
            if (session === this.session) this.sendPing(conn);
          }, 120);
        }
        return;
      }
      case 'leave': {
        if (!isStr(raw.id, 64)) return;
        this.ghosts.delete(raw.id);
        this.peerInfo.delete(raw.id);
        this.emotes.delete(raw.id);
        return;
      }
      case 'race': {
        if (
          !isStr(raw.raceId, 32) ||
          !isFin(raw.startAtHostMs, 0) ||
          !isStr(raw.preset, 16) ||
          !isBool(raw.mirror)
        ) {
          return;
        }
        if (this.race?.raceId === raw.raceId) return;
        this.beginRace({
          type: 'race',
          raceId: raw.raceId,
          startAtHostMs: raw.startAtHostMs,
          preset: raw.preset,
          mirror: raw.mirror,
        });
        return;
      }
      case 'results': {
        if (!this.race || raw.raceId !== this.race.raceId || !Array.isArray(raw.entries)) return;
        if (raw.entries.length > MAX_GUESTS + 1) return;
        const next = new Map<string, ResultEntry>();
        for (const e of raw.entries as unknown[]) {
          if (!isObj(e) || !isStr(e.id, 64) || !isStr(e.name, 32) || !isFin(e.finishMs, 0, 86_400_000)) {
            return;
          }
          next.set(e.id, { id: e.id, name: sanitizeName(e.name), finishMs: e.finishMs });
        }
        this.raceResults = next;
        const mine = next.get(self);
        if (mine) this.localFinishMs = mine.finishMs;
        return;
      }
      case 'emote': {
        if (!isStr(raw.id, 64) || raw.id === self) return;
        if (!isStr(raw.emote, 8) || !(EMOTES as readonly string[]).includes(raw.emote)) return;
        this.showRemoteEmote(raw.id, raw.emote);
        return;
      }
      default:
        return;
    }
  }

  private parseState(v: Record<string, unknown>): GhostPacket | null {
    if (
      !isStr(v.id, 64) ||
      !isStr(v.name, 64) ||
      !isFin(v.x, -COORD_LIMIT, COORD_LIMIT) ||
      !isFin(v.y, -COORD_LIMIT, COORD_LIMIT) ||
      !isFin(v.vx, -VEL_LIMIT, VEL_LIMIT) ||
      !isFin(v.vy, -VEL_LIMIT, VEL_LIMIT) ||
      (v.facing !== 1 && v.facing !== -1) ||
      !isInt(v.frame, 0, 7) ||
      !isFin(v.chargeRatio, 0, 1) ||
      !isFin(v.snowSink, 0, 12) ||
      !isInt(v.floor, 1, 999) ||
      !isBool(v.won) ||
      !(v.winTime === null || isFin(v.winTime, 0, 1e7))
    ) {
      return null;
    }
    return {
      type: 'state',
      id: v.id,
      name: sanitizeName(v.name),
      x: v.x,
      y: v.y,
      vx: v.vx,
      vy: v.vy,
      facing: v.facing,
      frame: v.frame,
      chargeRatio: v.chargeRatio,
      snowSink: v.snowSink,
      floor: v.floor,
      won: v.won,
      winTime: v.winTime as number | null,
    };
  }

  private parseHello(v: Record<string, unknown>): PeerInfo | null {
    if (
      !isStr(v.name, 64) ||
      !isStr(v.towerHash, 128) ||
      !isStr(v.preset, 16) ||
      !isBool(v.mirror) ||
      !isBool(v.cheated)
    ) {
      return null;
    }
    return {
      name: sanitizeName(v.name),
      towerHash: v.towerHash,
      preset: v.preset,
      mirror: v.mirror,
      cheated: v.cheated,
    };
  }

  private showRemoteEmote(id: string, emote: string): void {
    this.emotes.set(id, { emote, until: performance.now() + EMOTE_DURATION_MS });
  }

  private sendPing(conn: DataConnection): void {
    this.safeSend(conn, { type: 'ping', t: performance.now() });
  }

  private sendToHost(packet: NetPacket): void {
    const conn = this.connections.get(this.roomCode);
    if (conn) this.safeSend(conn, packet);
  }

  private safeSend(conn: DataConnection, packet: NetPacket): void {
    if (!conn.open) return;
    try {
      conn.send(packet);
    } catch {
      // Ignore transient send failures
    }
  }

  private broadcast(packet: NetPacket, excludePeerId?: string): void {
    for (const [peerId, conn] of this.connections) {
      if (peerId === excludePeerId) continue;
      this.safeSend(conn, packet);
    }
  }

  private upsertGhost(p: GhostPacket): void {
    const existing = this.ghosts.get(p.id);
    const now = performance.now();
    if (existing) {
      existing.name = p.name;
      existing.targetX = p.x;
      existing.targetY = p.y;
      existing.vx = p.vx;
      existing.vy = p.vy;
      existing.facing = p.facing;
      existing.frame = p.frame;
      existing.chargeRatio = p.chargeRatio;
      existing.snowSink = p.snowSink;
      existing.floor = p.floor;
      existing.won = p.won;
      existing.winTime = p.winTime;
      existing.lastSeen = now;
    } else {
      this.ghosts.set(p.id, {
        id: p.id,
        name: p.name,
        color: colorForId(p.id),
        renderX: p.x,
        renderY: p.y,
        targetX: p.x,
        targetY: p.y,
        vx: p.vx,
        vy: p.vy,
        facing: p.facing,
        frame: p.frame,
        chargeRatio: p.chargeRatio,
        snowSink: p.snowSink,
        floor: p.floor,
        won: p.won,
        winTime: p.winTime,
        lastSeen: now,
      });
    }
  }
}
