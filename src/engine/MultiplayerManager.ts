import Peer, { type DataConnection } from 'peerjs';
import { GAME_CONFIG, PLAYER_PHYSICS } from '../config/constants';
import type { SpriteSheet } from './SpriteSheet';

const PEER_OPTIONS = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  },
};

export interface GhostPacket {
  type: 'state';
  id: string;
  name: string;
  x: number;
  y: number;
  facing: -1 | 1;
  frame: number;
  snowSink: number;
  floor: number;
  won: boolean;
}

interface RemoteGhost {
  id: string;
  name: string;
  renderX: number;
  renderY: number;
  targetX: number;
  targetY: number;
  facing: -1 | 1;
  frame: number;
  snowSink: number;
  floor: number;
  won: boolean;
  lastSeen: number;
}

export type ConnectionRole = 'offline' | 'host' | 'guest';

const SEND_INTERVAL = 0.05; // 20 updates/sec (smooth & lightweight)
const GHOST_TIMEOUT_MS = 6000;

export class MultiplayerManager {
  private peer: Peer | null = null;
  private connections = new Map<string, DataConnection>();
  private ghosts = new Map<string, RemoteGhost>();
  private sendAccumulator = 0;

  public role: ConnectionRole = 'offline';
  public roomCode = '';
  public playerName = 'Knight';
  public statusText = 'Offline';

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
    this.playerName = playerName.trim() || 'Knight';

    const code = `CROWN-${Math.floor(1000 + Math.random() * 9000)}`;
    this.roomCode = code;
    this.role = 'host';
    this.statusText = 'Creating room...';
    onStatus?.(this.statusText);

    return new Promise((resolve, reject) => {
      const peer = new Peer(code, PEER_OPTIONS);
      this.peer = peer;

      peer.on('open', (id) => {
        this.roomCode = id;
        this.statusText = `Hosting ${id}`;
        onStatus?.(this.statusText);
        resolve(id);
      });

      peer.on('connection', (conn) => {
        this.registerConnection(conn);
      });

      peer.on('error', (err) => {
        this.statusText = `Error: ${err.type}`;
        onStatus?.(this.statusText);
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
    this.playerName = playerName.trim() || 'Knight';
    const cleanCode = roomCode.trim().toUpperCase();

    this.roomCode = cleanCode;
    this.role = 'guest';
    this.statusText = `Joining ${cleanCode}...`;
    onStatus?.(this.statusText);

    return new Promise((resolve, reject) => {
      const peer = new Peer(PEER_OPTIONS);
      this.peer = peer;

      peer.on('open', () => {
        const conn = peer.connect(cleanCode, { reliable: true });
        this.registerConnection(conn);

        conn.on('open', () => {
          this.statusText = `Connected to ${cleanCode}`;
          onStatus?.(this.statusText);
          resolve();
        });

        conn.on('error', (err) => {
          this.statusText = 'Connection failed';
          onStatus?.(this.statusText);
          reject(err);
        });
      });

      peer.on('error', (err) => {
        this.statusText = `Could not join (${err.type})`;
        onStatus?.(this.statusText);
        reject(err);
      });
    });
  }

  public disconnect(): void {
    for (const conn of this.connections.values()) {
      conn.close();
    }
    this.connections.clear();
    this.ghosts.clear();
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
    this.role = 'offline';
    this.roomCode = '';
    this.statusText = 'Offline';
  }

  public update(
    dt: number,
    localState: Omit<GhostPacket, 'type' | 'id' | 'name'>
  ): void {
    if (!this.isConnected || !this.peer?.id) return;

    // Smoothly interpolate remote ghosts & prune timed-out peers
    const now = performance.now();
    const lerpFactor = Math.min(1, 18 * dt);

    for (const [id, ghost] of this.ghosts) {
      if (now - ghost.lastSeen > GHOST_TIMEOUT_MS) {
        this.ghosts.delete(id);
        continue;
      }
      const dx = ghost.targetX - ghost.renderX;
      const dy = ghost.targetY - ghost.renderY;
      // Snap immediately on teleports or resets (> 120px jump)
      if (Math.abs(dx) > 120 || Math.abs(dy) > 120) {
        ghost.renderX = ghost.targetX;
        ghost.renderY = ghost.targetY;
      } else {
        ghost.renderX += dx * lerpFactor;
        ghost.renderY += dy * lerpFactor;
      }
    }

    // Broadcast local state at 20Hz
    this.sendAccumulator += dt;
    if (this.sendAccumulator >= SEND_INTERVAL) {
      this.sendAccumulator = 0;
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
    cameraY: number
  ): void {
    if (this.ghosts.size === 0) return;

    const minY = cameraY - 32;
    const maxY = cameraY + GAME_CONFIG.VIRTUAL_HEIGHT + 32;

    for (const ghost of this.ghosts.values()) {
      if (ghost.renderY < minY || ghost.renderY > maxY) continue;

      const spriteX =
        ghost.renderX - (spriteSheet.frameWidth - PLAYER_PHYSICS.WIDTH) / 2;
      const spriteY =
        ghost.renderY + PLAYER_PHYSICS.HEIGHT - spriteSheet.frameHeight;

      ctx.save();
      ctx.globalAlpha = 0.62;
      spriteSheet.drawFrame(
        ctx,
        ghost.frame,
        spriteX,
        spriteY + ghost.snowSink,
        ghost.facing === -1
      );
      ctx.restore();

      // Floating name tag above ghost
      ctx.save();
      ctx.font = '8px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(13, 15, 20, 0.7)';
      const tagX = Math.round(ghost.renderX + PLAYER_PHYSICS.WIDTH / 2);
      const tagY = Math.round(ghost.renderY) - 6;
      const tagW = Math.max(28, ghost.name.length * 5 + 8);
      ctx.fillRect(tagX - tagW / 2, tagY - 8, tagW, 10);
      ctx.fillStyle = '#90cdf4';
      ctx.fillText(ghost.name, tagX, tagY);
      ctx.restore();
    }
  }

  public renderLeaderboard(
    ctx: CanvasRenderingContext2D,
    localFloor: number,
    localWon: boolean
  ): void {
    if (!this.isConnected) return;

    const entries = [
      { name: `${this.playerName} (You)`, floor: localFloor, won: localWon },
      ...Array.from(this.ghosts.values()).map((g) => ({
        name: g.name,
        floor: g.floor,
        won: g.won,
      })),
    ].sort((a, b) => Number(b.won) - Number(a.won) || b.floor - a.floor);

    const panelW = 132;
    const panelH = 22 + entries.length * 13;
    const x = GAME_CONFIG.VIRTUAL_WIDTH - panelW - 8;
    const y = 32;

    ctx.save();
    ctx.fillStyle = 'rgba(13, 15, 20, 0.72)';
    ctx.fillRect(x, y, panelW, panelH);

    ctx.font = '8px monospace';
    ctx.fillStyle = '#ecc94b';
    ctx.fillText(`ROOM: ${this.roomCode}`, x + 6, y + 12);

    entries.slice(0, 6).forEach((entry, i) => {
      const rowY = y + 25 + i * 13;
      ctx.fillStyle = entry.won ? '#68d391' : '#e2e8f0';
      const label = entry.name.slice(0, 12);
      const badge = entry.won ? 'WIN' : `F${entry.floor}`;
      ctx.fillText(`${i + 1}. ${label}`, x + 6, rowY);
      ctx.textAlign = 'right';
      ctx.fillText(badge, x + panelW - 6, rowY);
      ctx.textAlign = 'left';
    });

    ctx.restore();
  }

  private registerConnection(conn: DataConnection): void {
    const onReady = (): void => {
      this.connections.set(conn.peer, conn);
      console.log(`[MP] Peer connected: ${conn.peer}`);
    };

    if (conn.open) {
      onReady();
    } else {
      conn.on('open', onReady);
    }

    conn.on('data', (raw) => {
      if (!this.isGhostPacket(raw)) return;
      if (raw.id === this.peer?.id) return;

      this.upsertGhost(raw);

      if (this.role === 'host') {
        this.broadcast(raw, conn.peer);
      }
    });

    conn.on('close', () => {
      console.log(`[MP] Peer disconnected: ${conn.peer}`);
      this.connections.delete(conn.peer);
      this.ghosts.delete(conn.peer);
    });
  }

  private broadcast(packet: GhostPacket, excludePeerId?: string): void {
    for (const [peerId, conn] of this.connections) {
      if (peerId === excludePeerId || !conn.open) continue;
      conn.send(packet);
    }
  }

  private upsertGhost(p: GhostPacket): void {
    const existing = this.ghosts.get(p.id);
    if (existing) {
      existing.name = p.name;
      existing.targetX = p.x;
      existing.targetY = p.y;
      existing.facing = p.facing;
      existing.frame = p.frame;
      existing.snowSink = p.snowSink;
      existing.floor = p.floor;
      existing.won = p.won;
      existing.lastSeen = performance.now();
    } else {
      this.ghosts.set(p.id, {
        id: p.id,
        name: p.name,
        renderX: p.x,
        renderY: p.y,
        targetX: p.x,
        targetY: p.y,
        facing: p.facing,
        frame: p.frame,
        snowSink: p.snowSink,
        floor: p.floor,
        won: p.won,
        lastSeen: performance.now(),
      });
    }
  }

  private isGhostPacket(value: unknown): value is GhostPacket {
    if (typeof value !== 'object' || value === null) return false;
    const v = value as Record<string, unknown>;
    return (
      v.type === 'state' &&
      typeof v.id === 'string' &&
      typeof v.name === 'string' &&
      typeof v.x === 'number' &&
      typeof v.y === 'number'
    );
  }
}