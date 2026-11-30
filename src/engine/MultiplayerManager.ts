import Peer, { type DataConnection } from 'peerjs';
import { GAME_CONFIG, PLAYER_PHYSICS } from '../config/constants';
import type { SpriteSheet } from './SpriteSheet';

const PEER_OPTIONS = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ],
  },
};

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

interface WindSyncPacket {
  type: 'clock';
  hostNowMs: number;
}

type NetPacket = GhostPacket | WindSyncPacket;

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

export type ConnectionRole = 'offline' | 'host' | 'guest';

const ACTIVE_SEND_INTERVAL = 0.05; // 20Hz while moving
const IDLE_HEARTBEAT_INTERVAL = 0.5; // 2Hz heartbeat while stationary
const GHOST_TIMEOUT_MS = 6500;
const JOIN_TIMEOUT_MS = 12000;

const RIVAL_COLORS = [
  '#90cdf4',
  '#f687b3',
  '#fbd38d',
  '#b794f4',
  '#81e6d9',
  '#feb2b2',
];

function colorForId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return RIVAL_COLORS[Math.abs(hash) % RIVAL_COLORS.length];
}

export class MultiplayerManager {
  private peer: Peer | null = null;
  private connections = new Map<string, DataConnection>();
  private ghosts = new Map<string, RemoteGhost>();
  private sendAccumulator = 0;
  private lastSentSig = '';

  public role: ConnectionRole = 'offline';
  public roomCode = '';
  public playerName = 'Knight';
  public statusText = 'Offline';

  public onWindClockOffset?: (offsetMs: number) => void;
  public onStatusChange?: (status: string, connected: boolean) => void;

  public get isConnected(): boolean {
    return this.role !== 'offline';
  }

  public get peerCount(): number {
    return this.ghosts.size;
  }

  public hostRoom(
    playerName: string,
    onStatus?: (msg: string) => void
  ): Promise<string> {
    this.disconnect();
    this.playerName = this.sanitizeName(playerName);

    const code = `CROWN-${Math.floor(1000 + Math.random() * 9000)}`;
    this.roomCode = code;
    this.role = 'host';
    this.setStatus('Creating room...', onStatus);

    return new Promise((resolve, reject) => {
      const peer = new Peer(code, PEER_OPTIONS);
      this.peer = peer;

      peer.on('open', (id) => {
        this.roomCode = id;
        this.setStatus(`Hosting ${id}`, onStatus);
        resolve(id);
      });

      peer.on('connection', (conn) => {
        this.registerConnection(conn);
      });

      peer.on('disconnected', () => {
        if (!peer.destroyed) peer.reconnect();
      });

      peer.on('error', (err) => {
        this.setStatus(`Host error: ${err.type}`, onStatus);
        reject(err);
      });
    });
  }

  public joinRoom(
    roomCode: string,
    playerName: string,
    onStatus?: (msg: string) => void
  ): Promise<void> {
    this.disconnect();
    this.playerName = this.sanitizeName(playerName);
    const cleanCode = roomCode.trim().toUpperCase();

    this.roomCode = cleanCode;
    this.role = 'guest';
    this.setStatus(`Joining ${cleanCode}...`, onStatus);

    return new Promise((resolve, reject) => {
      let settled = false;
      const peer = new Peer(PEER_OPTIONS);
      this.peer = peer;

      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        this.disconnect();
        this.setStatus(`Timed out joining ${cleanCode}`, onStatus);
        reject(new Error('Join timeout'));
      }, JOIN_TIMEOUT_MS);

      const finishOk = (): void => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve();
      };

      const finishErr = (msg: string, err: unknown): void => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        this.disconnect();
        this.setStatus(msg, onStatus);
        reject(err);
      };

      peer.on('open', () => {
        const conn = peer.connect(cleanCode, { reliable: true });
        this.registerConnection(conn);

        conn.on('open', () => {
          this.setStatus(`Connected to ${cleanCode}`, onStatus);
          finishOk();
        });

        conn.on('error', (err) => {
          finishErr('Connection failed', err);
        });
      });

      peer.on('disconnected', () => {
        if (!peer.destroyed) peer.reconnect();
      });

      peer.on('error', (err) => {
        finishErr(`Could not join (${err.type})`, err);
      });
    });
  }

  public disconnect(): void {
    for (const conn of this.connections.values()) {
      try {
        conn.close();
      } catch {
        // Ignore
      }
    }
    this.connections.clear();
    this.ghosts.clear();
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
    this.role = 'offline';
    this.roomCode = '';
    this.lastSentSig = '';
    this.statusText = 'Offline';
    this.onWindClockOffset?.(0);
    this.onStatusChange?.(this.statusText, false);
  }

  public update(
    dt: number,
    localState: Omit<GhostPacket, 'type' | 'id' | 'name'>
  ): void {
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

    // Adaptive packet throttling: 20Hz when moving/charging, 2Hz when idle
    this.sendAccumulator += dt;
    const sig = `${Math.round(localState.x)}:${Math.round(localState.y)}:${localState.frame}:${Math.round(localState.chargeRatio * 20)}:${localState.won}`;
    const changed = sig !== this.lastSentSig;
    const requiredInterval = changed
      ? ACTIVE_SEND_INTERVAL
      : IDLE_HEARTBEAT_INTERVAL;

    if (this.sendAccumulator >= requiredInterval) {
      this.sendAccumulator = 0;
      this.lastSentSig = sig;
      const packet: GhostPacket = {
        type: 'state',
        id: this.peer.id,
        name: this.playerName,
        ...localState,
      };
      this.broadcast(packet);
    }
  }

  public renderGhosts(
    ctx: CanvasRenderingContext2D,
    spriteSheet: SpriteSheet,
    cameraY: number,
    localFloor: number
  ): void {
    if (this.ghosts.size === 0) return;

    const minY = cameraY - 32;
    const maxY = cameraY + GAME_CONFIG.VIRTUAL_HEIGHT + 32;

    for (const ghost of this.ghosts.values()) {
      // Off-screen indicator for rivals 1 floor above or below
      if (ghost.renderY < minY || ghost.renderY > maxY) {
        if (Math.abs(ghost.floor - localFloor) === 1) {
          this.drawOffscreenIndicator(ctx, ghost, cameraY, ghost.floor > localFloor);
        }
        continue;
      }

      const spriteX =
        ghost.renderX - (spriteSheet.frameWidth - PLAYER_PHYSICS.WIDTH) / 2;
      const spriteY =
        ghost.renderY + PLAYER_PHYSICS.HEIGHT - spriteSheet.frameHeight;

      ctx.save();
      ctx.globalAlpha = 0.68;
      spriteSheet.drawFrame(
        ctx,
        ghost.frame,
        spriteX,
        spriteY + ghost.snowSink,
        ghost.facing === -1
      );
      ctx.restore();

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
      ctx.save();
      ctx.font = '700 8px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = ghost.won ? `👑 ${ghost.name}` : ghost.name;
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

    const entries = [
      {
        name: `${this.playerName} (You)`,
        floor: localFloor,
        won: localWon,
        winTime: localWinTime,
        color: '#68d391',
      },
      ...Array.from(this.ghosts.values()).map((g) => ({
        name: g.name,
        floor: g.floor,
        won: g.won,
        winTime: g.winTime,
        color: g.color,
      })),
    ].sort((a, b) => {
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
    ctx.fillText(`ROOM ${this.roomCode}`, x + 7, y + 10);

    visible.forEach((entry, i) => {
      const rowY = y + 23 + i * 13;
      ctx.fillStyle = entry.color;
      ctx.font = '600 8px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}. ${entry.name.slice(0, 12)}`, x + 7, rowY);

      ctx.textAlign = 'right';
      ctx.fillStyle = entry.won ? '#f6d55c' : '#e2e8f0';
      const badge = entry.won
        ? entry.winTime !== null
          ? `${Math.floor(entry.winTime)}s`
          : 'WIN'
        : `F${entry.floor}`;
      ctx.fillText(badge, x + panelW - 7, rowY);
    });

    ctx.restore();
  }

  private setStatus(msg: string, cb?: (m: string) => void): void {
    this.statusText = msg;
    cb?.(msg);
    this.onStatusChange?.(msg, this.isConnected);
  }

  private sanitizeName(raw: string): string {
    const clean = raw.trim().replace(/[^\w\s-]/g, '').slice(0, 12);
    return clean || 'Knight';
  }

  private registerConnection(conn: DataConnection): void {
    const onReady = (): void => {
      this.connections.set(conn.peer, conn);
      // Host sends its epoch clock so all guests feel identical wind gusts
      if (this.role === 'host') {
        const sync: WindSyncPacket = { type: 'clock', hostNowMs: Date.now() };
        conn.send(sync);
      }
    };

    if (conn.open) {
      onReady();
    } else {
      conn.on('open', onReady);
    }

    conn.on('data', (raw) => {
      if (this.isClockPacket(raw) && this.role === 'guest') {
        this.onWindClockOffset?.(raw.hostNowMs - Date.now());
        return;
      }

      if (!this.isGhostPacket(raw)) return;
      if (raw.id === this.peer?.id) return;

      this.upsertGhost(raw);

      if (this.role === 'host') {
        this.broadcast(raw, conn.peer);
      }
    });

    conn.on('close', () => {
      this.connections.delete(conn.peer);
      this.ghosts.delete(conn.peer);
      if (this.role === 'guest') {
        this.disconnect();
        this.setStatus('Host closed the room.');
      }
    });
  }

  private broadcast(packet: NetPacket, excludePeerId?: string): void {
    for (const [peerId, conn] of this.connections) {
      if (peerId === excludePeerId || !conn.open) continue;
      conn.send(packet);
    }
  }

  private upsertGhost(p: GhostPacket): void {
    const existing = this.ghosts.get(p.id);
    if (existing) {
      existing.name = this.sanitizeName(p.name);
      existing.targetX = p.x;
      existing.targetY = p.y;
      existing.vx = Number.isFinite(p.vx) ? p.vx : 0;
      existing.vy = Number.isFinite(p.vy) ? p.vy : 0;
      existing.facing = p.facing === -1 ? -1 : 1;
      existing.frame = p.frame;
      existing.chargeRatio = Math.max(0, Math.min(1, p.chargeRatio || 0));
      existing.snowSink = p.snowSink || 0;
      existing.floor = p.floor;
      existing.won = Boolean(p.won);
      existing.winTime = typeof p.winTime === 'number' ? p.winTime : null;
      existing.lastSeen = performance.now();
    } else {
      this.ghosts.set(p.id, {
        id: p.id,
        name: this.sanitizeName(p.name),
        color: colorForId(p.id),
        renderX: p.x,
        renderY: p.y,
        targetX: p.x,
        targetY: p.y,
        vx: Number.isFinite(p.vx) ? p.vx : 0,
        vy: Number.isFinite(p.vy) ? p.vy : 0,
        facing: p.facing === -1 ? -1 : 1,
        frame: p.frame,
        chargeRatio: Math.max(0, Math.min(1, p.chargeRatio || 0)),
        snowSink: p.snowSink || 0,
        floor: p.floor,
        won: Boolean(p.won),
        winTime: typeof p.winTime === 'number' ? p.winTime : null,
        lastSeen: performance.now(),
      });
    }
  }

  private isClockPacket(value: unknown): value is WindSyncPacket {
    if (typeof value !== 'object' || value === null) return false;
    const v = value as Record<string, unknown>;
    return v.type === 'clock' && typeof v.hostNowMs === 'number';
  }

  private isGhostPacket(value: unknown): value is GhostPacket {
    if (typeof value !== 'object' || value === null) return false;
    const v = value as Record<string, unknown>;
    return (
      v.type === 'state' &&
      typeof v.id === 'string' &&
      typeof v.name === 'string' &&
      typeof v.x === 'number' &&
      Number.isFinite(v.x) &&
      typeof v.y === 'number' &&
      Number.isFinite(v.y)
    );
  }
}