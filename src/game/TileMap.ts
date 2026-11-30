import { GAME_CONFIG } from '../config/constants';
import { devConfig } from '../config/devConfig';
import {
  TILE,
  type Rect,
  type SlopeTile,
  type SolidTile,
  type TileType,
} from './types';

const CHAR_TO_TILE: Record<string, TileType> = {
  '.': TILE.EMPTY,
  '#': TILE.SOLID,
  '/': TILE.SLOPE_RIGHT,
  '\\': TILE.SLOPE_LEFT,
  I: TILE.ICE,
  S: TILE.SNOW,
  D: TILE.DECOY,
  H: TILE.HIDDEN,
  W: TILE.WARP,
};

const TILE_TO_CHAR: Record<TileType, string> = {
  [TILE.EMPTY]: '.',
  [TILE.SOLID]: '#',
  [TILE.SLOPE_RIGHT]: '/',
  [TILE.SLOPE_LEFT]: '\\',
  [TILE.ICE]: 'I',
  [TILE.SNOW]: 'S',
  [TILE.DECOY]: 'D',
  [TILE.HIDDEN]: 'H',
  [TILE.WARP]: 'W',
};

function isSolidTile(tile: TileType): boolean {
  return tile === TILE.SOLID || tile === TILE.ICE || tile === TILE.SNOW;
}

export interface TileEffectEvents {
  decoyTriggered: boolean;
  secretDiscovered: boolean;
  warpTile: { col: number; row: number; floorNumber: number } | null;
}

export class TileMap {
  public readonly cols: number;
  public rows: number;
  public totalScreens: number;
  private grid: TileType[][];

  /** Maps "col,row" -> remaining crumble/ghost timer in seconds */
  private decoyTimers = new Map<string, number>();
  /** Tracks which hidden wall clusters have already played the discovery chime */
  private discoveredHidden = new Set<string>();
  /** Current player center for smooth hidden-wall reveal */
  private playerCenterX = -9999;
  private playerCenterY = -9999;

  constructor(asciiRows: readonly string[]) {
    this.cols = GAME_CONFIG.VIRTUAL_WIDTH / GAME_CONFIG.TILE_SIZE;
    this.rows = 0;
    this.totalScreens = 0;
    this.grid = [];
    this.loadFromAscii(asciiRows);
  }

  public loadFromAscii(asciiRows: readonly string[]): void {
    const rowsPerScreen = GAME_CONFIG.VIRTUAL_HEIGHT / GAME_CONFIG.TILE_SIZE;
    if (asciiRows.length === 0 || asciiRows.length % rowsPerScreen !== 0) {
      throw new Error(
        `TileMap row count (${asciiRows.length}) must be a multiple of ${rowsPerScreen}.`
      );
    }

    this.rows = asciiRows.length;
    this.totalScreens = this.rows / rowsPerScreen;
    this.decoyTimers.clear();
    this.discoveredHidden.clear();
    this.grid = asciiRows.map((rowStr, rowIndex) => {
      let normalized = rowStr;
      if (normalized.length !== this.cols) {
        console.warn(
          `[TileMap] Row ${rowIndex} had length ${normalized.length}, auto-adjusted to ${this.cols}.`
        );
        normalized =
          normalized.length < this.cols
            ? normalized.padEnd(this.cols, '#')
            : normalized.slice(0, this.cols);
      }
      return Array.from(normalized, (ch) => CHAR_TO_TILE[ch] ?? TILE.EMPTY);
    });
  }

  public getTile(col: number, row: number): TileType {
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) {
      return TILE.SOLID;
    }
    return this.grid[row][col];
  }

  public setTileByChar(col: number, row: number, ch: string): boolean {
    if (col <= 0 || col >= this.cols - 1 || row <= 0 || row >= this.rows - 1) {
      return false;
    }
    const next = CHAR_TO_TILE[ch] ?? TILE.EMPTY;
    if (this.grid[row][col] === next) return false;
    this.grid[row][col] = next;
    return true;
  }

  public addTopFloor(): void {
    const rowsPerScreen = GAME_CONFIG.VIRTUAL_HEIGHT / GAME_CONFIG.TILE_SIZE;

    for (let col = 6; col < this.cols - 6; col++) {
      this.grid[0][col] = TILE.EMPTY;
    }

    const newRows: TileType[][] = [];
    for (let r = 0; r < rowsPerScreen; r++) {
      const row = new Array<TileType>(this.cols).fill(TILE.EMPTY);
      row[0] = TILE.SOLID;
      row[this.cols - 1] = TILE.SOLID;

      if (r === 0) {
        row.fill(TILE.SOLID);
      } else if (r === 4) {
        for (let c = 12; c <= 17; c++) row[c] = TILE.SOLID;
      } else if (r === 10) {
        for (let c = 6; c <= 10; c++) row[c] = TILE.ICE;
        for (let c = 18; c <= 22; c++) row[c] = TILE.SNOW;
      } else if (r === 16) {
        for (let c = 7; c <= 11; c++) row[c] = TILE.SOLID;
        for (let c = 13; c <= 16; c++) row[c] = TILE.DECOY;
      } else if (r === rowsPerScreen - 1) {
        for (let c = 0; c < 5; c++) row[c] = TILE.SOLID;
        for (let c = this.cols - 5; c < this.cols; c++) row[c] = TILE.SOLID;
      }
      newRows.push(row);
    }

    this.grid = [...newRows, ...this.grid];
    this.rows = this.grid.length;
    this.totalScreens = this.rows / rowsPerScreen;
  }

  public removeTopFloor(): boolean {
    if (this.totalScreens <= 1) return false;
    const rowsPerScreen = GAME_CONFIG.VIRTUAL_HEIGHT / GAME_CONFIG.TILE_SIZE;
    this.grid = this.grid.slice(rowsPerScreen);
    this.grid[0].fill(TILE.SOLID);
    this.rows = this.grid.length;
    this.totalScreens = this.rows / rowsPerScreen;
    return true;
  }

  public exportAscii(): string[] {
    return this.grid.map((row) => row.map((t) => TILE_TO_CHAR[t]).join(''));
  }

  public exportTypeScript(): string {
    const rowsPerScreen = GAME_CONFIG.VIRTUAL_HEIGHT / GAME_CONFIG.TILE_SIZE;
    const lines: string[] = [
      'export const TEST_TOWER_ASCII: readonly string[] = [',
    ];
    this.exportAscii().forEach((rowStr, idx) => {
      if (idx % rowsPerScreen === 0) {
        const screenIdx = idx / rowsPerScreen;
        const floorNum = this.totalScreens - screenIdx;
        lines.push(`  // === SCREEN ${screenIdx} (Floor ${floorNum}) ===`);
      }
      const escaped = rowStr.replace(/\\/g, '\\\\');
      lines.push(`  '${escaped}',`);
    });
    lines.push('];');
    return lines.join('\n');
  }

  /** Updates decoy timers and checks player interaction with decoys, hidden walls, and warps */
  public updateEffects(dt: number, playerBounds: Rect): TileEffectEvents {
    const T = GAME_CONFIG.TILE_SIZE;
    const rowsPerScreen = GAME_CONFIG.VIRTUAL_HEIGHT / T;

    this.playerCenterX = playerBounds.x + playerBounds.width / 2;
    this.playerCenterY = playerBounds.y + playerBounds.height / 2;

    for (const [key, remaining] of this.decoyTimers) {
      const next = remaining - dt;
      if (next <= 0) this.decoyTimers.delete(key);
      else this.decoyTimers.set(key, next);
    }

    let decoyTriggered = false;
    let secretDiscovered = false;
    let warpTile: TileEffectEvents['warpTile'] = null;

    const minCol = Math.floor(playerBounds.x / T);
    const maxCol = Math.floor((playerBounds.x + playerBounds.width - 0.001) / T);
    const minRow = Math.floor(playerBounds.y / T);
    const maxRow = Math.floor((playerBounds.y + playerBounds.height - 0.001) / T);

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const tile = this.getTile(col, row);
        if (tile === TILE.DECOY) {
          const key = `${col},${row}`;
          if (!this.decoyTimers.has(key)) {
            decoyTriggered = true;
            // Cascade crumble across adjacent horizontal decoy blocks
            for (let dc = -2; dc <= 2; dc++) {
              if (this.getTile(col + dc, row) === TILE.DECOY) {
                this.decoyTimers.set(`${col + dc},${row}`, 2.4);
              }
            }
          }
        } else if (tile === TILE.HIDDEN) {
          const screenIdx = Math.floor(row / rowsPerScreen);
          const clusterKey = `${screenIdx}:${col}`;
          if (!this.discoveredHidden.has(clusterKey)) {
            this.discoveredHidden.add(clusterKey);
            secretDiscovered = true;
          }
        } else if (tile === TILE.WARP && !warpTile) {
          const screenIdx = Math.floor(row / rowsPerScreen);
          warpTile = {
            col,
            row,
            floorNumber: this.totalScreens - screenIdx,
          };
        }
      }
    }

    return { decoyTriggered, secretDiscovered, warpTile };
  }

  public getSolidRectsNear(bounds: Rect): SolidTile[] {
    const T = GAME_CONFIG.TILE_SIZE;
    const minCol = Math.floor(bounds.x / T);
    const maxCol = Math.floor((bounds.x + bounds.width - 0.001) / T);
    const minRow = Math.floor(bounds.y / T);
    const maxRow = Math.floor((bounds.y + bounds.height - 0.001) / T);

    const solids: SolidTile[] = [];
    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const tile = this.getTile(col, row);
        if (isSolidTile(tile)) {
          solids.push({ x: col * T, y: row * T, width: T, height: T, tile });
        }
      }
    }
    return solids;
  }

  public getSlopeTilesNear(bounds: Rect): SlopeTile[] {
    const T = GAME_CONFIG.TILE_SIZE;
    const minCol = Math.floor(bounds.x / T);
    const maxCol = Math.floor((bounds.x + bounds.width - 0.001) / T);
    const minRow = Math.floor(bounds.y / T);
    const maxRow = Math.floor((bounds.y + bounds.height + 2) / T);

    const slopes: SlopeTile[] = [];
    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const tile = this.getTile(col, row);
        if (tile === TILE.SLOPE_RIGHT || tile === TILE.SLOPE_LEFT) {
          slopes.push({ x: col * T, y: row * T, size: T, type: tile });
        }
      }
    }
    return slopes;
  }

  public render(ctx: CanvasRenderingContext2D, cameraY: number, time = 0): void {
    const T = GAME_CONFIG.TILE_SIZE;
    const startRow = Math.max(0, Math.floor(cameraY / T));
    const endRow = Math.min(
      this.rows - 1,
      Math.floor((cameraY + GAME_CONFIG.VIRTUAL_HEIGHT - 1) / T)
    );

    for (let row = startRow; row <= endRow; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = this.grid[row][col];
        if (tile === TILE.EMPTY) continue;

        const x = col * T;
        const y = row * T;

        if (isSolidTile(tile)) {
          this.drawBlock(ctx, x, y, T, col, row, tile, 1);
        } else if (tile === TILE.DECOY) {
          this.drawDecoy(ctx, x, y, T, col, row, time);
        } else if (tile === TILE.HIDDEN) {
          this.drawHiddenWall(ctx, x, y, T, col, row);
        } else if (tile === TILE.WARP) {
          this.drawWarpPortal(ctx, x, y, T, time);
        } else if (tile === TILE.SLOPE_RIGHT || tile === TILE.SLOPE_LEFT) {
          this.drawSmoothSlope(ctx, x, y, T, tile);
        }
      }
    }
  }

  private hasVisualNeighbor(col: number, row: number): boolean {
    const tile = this.getTile(col, row);
    return (
      isSolidTile(tile) ||
      tile === TILE.DECOY ||
      tile === TILE.HIDDEN ||
      tile === TILE.SLOPE_RIGHT ||
      tile === TILE.SLOPE_LEFT
    );
  }

  private drawBlock(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    col: number,
    row: number,
    tile: TileType,
    alpha: number
  ): void {
    const hasTop = this.hasVisualNeighbor(col, row - 1);
    const hasBottom = this.hasVisualNeighbor(col, row + 1);
    const hasLeft = this.hasVisualNeighbor(col - 1, row);
    const hasRight = this.hasVisualNeighbor(col + 1, row);

    const r = tile === TILE.ICE ? 2.5 : 2;
    const radii: [number, number, number, number] = [
      !hasTop && !hasLeft ? r : 0,
      !hasTop && !hasRight ? r : 0,
      !hasBottom && !hasRight ? r : 0,
      !hasBottom && !hasLeft ? r : 0,
    ];

    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;

    const grad = ctx.createLinearGradient(x, y, x, y + size);
    const hash = (col * 37 + row * 17) & 7;

    if (tile === TILE.ICE) {
      grad.addColorStop(0, '#bee3f8');
      grad.addColorStop(0.45, '#63b3ed');
      grad.addColorStop(1, '#2b6cb0');
    } else if (tile === TILE.SNOW) {
      grad.addColorStop(0, '#94a3b8');
      grad.addColorStop(1, '#475569');
    } else {
      const tint = hash < 3 ? '#5f6c82' : hash < 6 ? '#556175' : '#4e5a6d';
      grad.addColorStop(0, tint);
      grad.addColorStop(1, '#313948');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, radii);
    ctx.fill();

    if (tile === TILE.SOLID || tile === TILE.DECOY || tile === TILE.HIDDEN) {
      ctx.strokeStyle = 'rgba(13, 16, 24, 0.32)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y + size * 0.5);
      ctx.lineTo(x + size, y + size * 0.5);
      const midX = row % 2 === 0 ? x + size * 0.5 : x + size * 0.25;
      ctx.moveTo(midX, y);
      ctx.lineTo(midX, y + size * 0.5);
      const lowX = row % 2 === 0 ? x + size * 0.2 : x + size * 0.75;
      ctx.moveTo(lowX, y + size * 0.5);
      ctx.lineTo(lowX, y + size);
      ctx.stroke();

      if (hash === 1 || hash === 5) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(x + 3, y + 3, 4, 2);
      }
    }

    if (tile === TILE.ICE) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + size - 3);
      ctx.lineTo(x + size - 5, y + 3);
      ctx.stroke();
    }

    if (!hasTop) {
      if (tile === TILE.SNOW) {
        const snowGrad = ctx.createLinearGradient(x, y, x, y + 9);
        snowGrad.addColorStop(0, '#ffffff');
        snowGrad.addColorStop(0.75, '#e2e8f0');
        snowGrad.addColorStop(1, '#cbd5e0');
        ctx.fillStyle = snowGrad;
        ctx.beginPath();
        ctx.roundRect(x, y, size, 9.5, [radii[0], radii[1], 2.5, 2.5]);
        ctx.fill();
      } else if (tile === TILE.ICE) {
        ctx.fillStyle = 'rgba(240, 250, 255, 0.85)';
        ctx.beginPath();
        ctx.roundRect(x, y, size, 3.2, [radii[0], radii[1], 0, 0]);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(235, 242, 255, 0.28)';
        ctx.beginPath();
        ctx.roundRect(x, y, size, 2.2, [radii[0], radii[1], 0, 0]);
        ctx.fill();
      }
    }

    if (!hasBottom) {
      ctx.fillStyle = 'rgba(8, 10, 16, 0.45)';
      ctx.beginPath();
      ctx.roundRect(x, y + size - 2.6, size, 2.6, [0, 0, radii[2], radii[3]]);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawDecoy(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    col: number,
    row: number,
    time: number
  ): void {
    const remaining = this.decoyTimers.get(`${col},${row}`) ?? 0;

    if (remaining > 0) {
      // Recently shattered: faint ghostly outline + falling stone crumbs
      const progress = 1 - remaining / 2.4;
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = '#f687b3';
      ctx.setLineDash([2, 2]);
      ctx.lineWidth = 0.9;
      ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
      ctx.setLineDash([]);

      if (progress < 0.35) {
        const drop = progress * 34;
        ctx.globalAlpha = Math.max(0, 0.85 - progress * 2.4);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x + 2, y + 4 + drop, 4, 3);
        ctx.fillRect(x + 9, y + 2 + drop * 1.25, 4, 3);
        ctx.fillRect(x + 5, y + 9 + drop * 0.9, 3, 3);
      }
      ctx.restore();
      return;
    }

    // Disguised as real stone, with a barely-noticeable hairline fissure & subtle shimmer
    this.drawBlock(ctx, x, y, size, col, row, TILE.DECOY, 0.94);

    ctx.save();
    ctx.strokeStyle = 'rgba(15, 20, 32, 0.55)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 2);
    ctx.lineTo(x + 7, y + 8);
    ctx.lineTo(x + 11, y + 13);
    ctx.stroke();

    // Very subtle occasional glint so observant players can spot decoys
    const shimmer = Math.sin(time * 2.4 + col * 0.9 + row * 0.5);
    if (shimmer > 0.88) {
      ctx.fillStyle = 'rgba(246, 173, 85, 0.22)';
      ctx.fillRect(x + 2, y + 1, size - 4, 2);
    }

    if (devConfig.cheats.showHitboxes || devConfig.editor.tileEditMode) {
      ctx.strokeStyle = '#f687b3';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    }
    ctx.restore();
  }

  private drawHiddenWall(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    col: number,
    row: number
  ): void {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const dist = Math.hypot(cx - this.playerCenterX, cy - this.playerCenterY);

    // Seamless masonry from afar; fades open smoothly when player steps close
    let alpha = 0.98;
    if (dist < 42) {
      alpha = Math.max(0.24, (dist - 12) / 30);
    }

    this.drawBlock(ctx, x, y, size, col, row, TILE.HIDDEN, alpha);

    // Tiny subtle warm mortar seam hint on the edge
    ctx.save();
    ctx.fillStyle = 'rgba(246, 213, 92, 0.14)';
    ctx.fillRect(x + 2, y + size - 2, size - 4, 1);

    if (devConfig.cheats.showHitboxes || devConfig.editor.tileEditMode) {
      ctx.strokeStyle = '#63b3ed';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    }
    ctx.restore();
  }

  private drawWarpPortal(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    time: number
  ): void {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const pulse = 0.82 + 0.18 * Math.sin(time * 4.5);

    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, size * 1.15);
    glow.addColorStop(0, `rgba(129, 230, 217, ${(0.85 * pulse).toFixed(2)})`);
    glow.addColorStop(0.55, `rgba(99, 179, 237, ${(0.4 * pulse).toFixed(2)})`);
    glow.addColorStop(1, 'rgba(99, 179, 237, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Glowing arcane archway
    ctx.fillStyle = '#0d1b2a';
    ctx.beginPath();
    ctx.roundRect(x + 2, y - 3, size - 4, size + 3, [6, 6, 1, 1]);
    ctx.fill();
    ctx.strokeStyle = '#f6d55c';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Swirling core
    ctx.strokeStyle = '#81e6d9';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.8 * pulse, time * 3, time * 3 + Math.PI * 1.35);
    ctx.stroke();

    ctx.fillStyle = '#fefcbf';
    ctx.beginPath();
    ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSmoothSlope(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    tile: typeof TILE.SLOPE_RIGHT | typeof TILE.SLOPE_LEFT
  ): void {
    const grad = ctx.createLinearGradient(x, y, x, y + size);
    grad.addColorStop(0, '#64748b');
    grad.addColorStop(1, '#334155');

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.fillStyle = grad;
    ctx.beginPath();
    if (tile === TILE.SLOPE_RIGHT) {
      ctx.moveTo(x, y + size);
      ctx.lineTo(x + size, y);
      ctx.lineTo(x + size, y + size);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x + size, y + size);
      ctx.lineTo(x, y + size);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (tile === TILE.SLOPE_RIGHT) {
      ctx.moveTo(x + 0.5, y + size - 0.5);
      ctx.lineTo(x + size - 0.5, y + 0.5);
    } else {
      ctx.moveTo(x + 0.5, y + 0.5);
      ctx.lineTo(x + size - 0.5, y + size - 0.5);
    }
    ctx.stroke();
    ctx.restore();
  }
}