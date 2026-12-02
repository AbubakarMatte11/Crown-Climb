import { BLOCK_PHYSICS, GAME_CONFIG } from '../config/constants';
import { devConfig } from '../config/devConfig';
import {
  TILE,
  type FloorTheme,
  type Rect,
  type SlopeTile,
  type SolidTile,
  type TileType,
} from './types';

export const CHAR_TO_TILE: Readonly<Record<string, TileType>> = {
  '.': TILE.EMPTY,
  '#': TILE.SOLID,
  '/': TILE.SLOPE_RIGHT,
  '\\': TILE.SLOPE_LEFT,
  I: TILE.ICE,
  S: TILE.SNOW,
  D: TILE.DECOY,
  H: TILE.HIDDEN,
  // Portals were removed from the game: legacy 'W' tiles load as empty air
  W: TILE.EMPTY,
  B: TILE.SPRING,
  '=': TILE.ONEWAY,
  C: TILE.CRUMBLE,
  G: TILE.GEAR_A,
  g: TILE.GEAR_B,
  '<': TILE.BELT_LEFT,
  '>': TILE.BELT_RIGHT,
  '^': TILE.UPDRAFT,
  R: TILE.RELIC,
};

export const TILE_TO_CHAR: Readonly<Record<TileType, string>> = {
  [TILE.EMPTY]: '.',
  [TILE.SOLID]: '#',
  [TILE.SLOPE_RIGHT]: '/',
  [TILE.SLOPE_LEFT]: '\\',
  [TILE.ICE]: 'I',
  [TILE.SNOW]: 'S',
  [TILE.DECOY]: 'D',
  [TILE.HIDDEN]: 'H',
  [TILE.WARP]: 'W',
  [TILE.SPRING]: 'B',
  [TILE.ONEWAY]: '=',
  [TILE.CRUMBLE]: 'C',
  [TILE.GEAR_A]: 'G',
  [TILE.GEAR_B]: 'g',
  [TILE.BELT_LEFT]: '<',
  [TILE.BELT_RIGHT]: '>',
  [TILE.UPDRAFT]: '^',
  [TILE.RELIC]: 'R',
};

interface ThemePalette {
  light: string;
  mid: string;
  dark: string;
  seam: string;
  rim: string;
  side: string;
  detail: string;
  slopeTop: string;
  slopeBottom: string;
}

/** Block skins per floor theme (stone uses the original renderer) */
const THEME_PALETTES: Readonly<Record<FloorTheme, ThemePalette>> = {
  stone: { light: '#5f6c82', mid: '#556175', dark: '#313948', seam: 'rgba(13,16,24,0.32)', rim: 'rgba(235,242,255,0.3)', side: 'rgba(0,0,0,0.2)', detail: '#94a3b8', slopeTop: '#64748b', slopeBottom: '#334155' },
  wood: { light: '#9a6a3c', mid: '#875b31', dark: '#4e3219', seam: 'rgba(40,22,8,0.6)', rim: '#f1c98a', side: 'rgba(30,16,6,0.5)', detail: '#d9c29a', slopeTop: '#9a6a3c', slopeBottom: '#4e3219' },
  frost: { light: '#7d9cbd', mid: '#6a89aa', dark: '#2b405c', seam: 'rgba(15,30,50,0.45)', rim: '#e4f6ff', side: 'rgba(190,230,255,0.35)', detail: '#bfe6ff', slopeTop: '#9fc4e2', slopeBottom: '#3a5878' },
  temple: { light: '#bfa577', mid: '#aa925f', dark: '#665233', seam: 'rgba(60,44,20,0.45)', rim: '#7dc46a', side: 'rgba(40,30,10,0.35)', detail: '#4f9a4a', slopeTop: '#bfa577', slopeBottom: '#665233' },
  brass: { light: '#c99a4a', mid: '#a97c33', dark: '#5c3d12', seam: 'rgba(50,30,6,0.55)', rim: '#ffe3a3', side: 'rgba(40,24,4,0.5)', detail: '#f3d38a', slopeTop: '#c99a4a', slopeBottom: '#5c3d12' },
  village: { light: '#a07045', mid: '#8a5d36', dark: '#4f331b', seam: 'rgba(40,22,8,0.55)', rim: '#ffd9a0', side: 'rgba(30,16,6,0.45)', detail: '#e8cfa4', slopeTop: '#c0573b', slopeBottom: '#6a2617' },
  alpine: { light: '#8b939e', mid: '#767e8a', dark: '#3a404a', seam: 'rgba(20,24,30,0.45)', rim: '#ffffff', side: 'rgba(220,235,255,0.3)', detail: '#c9d6e3', slopeTop: '#9aa3ae', slopeBottom: '#3a404a' },
  cathedral: { light: '#5b5170', mid: '#4b4260', dark: '#231d33', seam: 'rgba(12,8,20,0.5)', rim: '#f2c86b', side: 'rgba(242,200,107,0.25)', detail: '#c9a95a', slopeTop: '#6a5f82', slopeBottom: '#231d33' },
  crystal: { light: '#4a3a66', mid: '#3c2f56', dark: '#1a1229', seam: 'rgba(8,4,16,0.5)', rim: '#7ef2ff', side: 'rgba(126,242,255,0.25)', detail: '#b48cff', slopeTop: '#5a4880', slopeBottom: '#1a1229' },
  garden: { light: '#e9e2d0', mid: '#d6cdb6', dark: '#9c907a', seam: 'rgba(90,80,60,0.35)', rim: '#7ccf5a', side: 'rgba(60,50,30,0.25)', detail: '#4f9a3e', slopeTop: '#e9e2d0', slopeBottom: '#9c907a' },
  storm: { light: '#5e6a7c', mid: '#4f5a6b', dark: '#232832', seam: 'rgba(10,12,18,0.5)', rim: '#b9d0e6', side: 'rgba(0,0,0,0.3)', detail: '#8fa4bb', slopeTop: '#6f7c90', slopeBottom: '#2b313c' },
};

export const ROWS_PER_SCREEN = GAME_CONFIG.VIRTUAL_HEIGHT / GAME_CONFIG.TILE_SIZE;
export const COLS = GAME_CONFIG.VIRTUAL_WIDTH / GAME_CONFIG.TILE_SIZE;

/** Tiles that are always solid blocks (no state) */
function isStaticSolid(tile: TileType): boolean {
  return (
    tile === TILE.SOLID ||
    tile === TILE.ICE ||
    tile === TILE.SNOW ||
    tile === TILE.SPRING ||
    tile === TILE.BELT_LEFT ||
    tile === TILE.BELT_RIGHT
  );
}

/** Tiles drawn once into the per-screen cache (everything else animates) */
function isCachedTile(tile: TileType): boolean {
  return (
    isStaticSolid(tile) ||
    tile === TILE.SLOPE_LEFT ||
    tile === TILE.SLOPE_RIGHT ||
    tile === TILE.ONEWAY
  );
}

export interface TileEffectEvents {
  decoyTriggered: boolean;
  secretDiscovered: boolean;
  warpTile: { col: number; row: number; floorNumber: number } | null;
  relicPicked: string | null;
  crumbleTriggered: boolean;
}

/** Movement context so one-way ledges and slope sides resolve correctly */
export interface CollisionQuery {
  axis: 'x' | 'y';
  vx: number;
  vy: number;
  prevX: number;
  prevY: number;
  width: number;
  height: number;
}

interface CrumbleState {
  timer: number;
  collapsed: boolean;
}

export interface TileDynamicState {
  simTime: number;
  crumbles: [string, number, boolean][];
  relics: string[];
}

export class TileMap {
  public readonly cols: number;
  public rows: number;
  public totalScreens: number;
  private grid: TileType[][];

  /** Simulation clock (drives gear blocks); advanced only by the fixed-step sim */
  public simTime = 0;

  /** Maps "col,row" -> remaining crumble/ghost timer in seconds (visual only) */
  private decoyTimers = new Map<string, number>();
  /** Tracks which hidden wall clusters have already played the discovery chime */
  private discoveredHidden = new Set<string>();
  private crumbles = new Map<string, CrumbleState>();
  /** Gear tiles that would be solid but stay open until the player stops overlapping them */
  private gearSuppressed = new Set<string>();
  private relicsCollected = new Set<string>();
  private springAnim = new Map<string, number>();

  /** Current player center for smooth hidden-wall reveal */
  private playerCenterX = -9999;
  private playerCenterY = -9999;

  /** Rendering options */
  public highContrast = false;
  /** Tile skin per screen index (top screen = 0); set from the tower floor metadata */
  public floorThemes: (FloorTheme | undefined)[] = [];
  public reducedMotion = false;
  private screenCache = new Map<number, { canvas: HTMLCanvasElement; scale: number; hc: boolean }>();

  constructor(asciiRows: readonly string[]) {
    this.cols = COLS;
    this.rows = 0;
    this.totalScreens = 0;
    this.grid = [];
    this.loadFromAscii(asciiRows);
  }

  public loadFromAscii(asciiRows: readonly string[]): void {
    if (asciiRows.length === 0 || asciiRows.length % ROWS_PER_SCREEN !== 0) {
      throw new Error(
        `TileMap row count (${asciiRows.length}) must be a multiple of ${ROWS_PER_SCREEN}.`
      );
    }

    this.rows = asciiRows.length;
    this.totalScreens = this.rows / ROWS_PER_SCREEN;
    this.grid = asciiRows.map((rowStr, rowIndex) => {
      let normalized = rowStr;
      if (normalized.length !== this.cols) {
        if (typeof console !== 'undefined') {
          console.warn(
            `[TileMap] Row ${rowIndex} had length ${normalized.length}, auto-adjusted to ${this.cols}.`
          );
        }
        normalized =
          normalized.length < this.cols
            ? normalized.padEnd(this.cols, '#')
            : normalized.slice(0, this.cols);
      }
      return Array.from(normalized, (ch) => CHAR_TO_TILE[ch] ?? TILE.EMPTY);
    });
    this.resetDynamicState();
    this.invalidateCache();
  }

  /** Clears crumbles, relics, gear clock, decoy visuals — called for a fresh run */
  public resetDynamicState(): void {
    this.simTime = 0;
    this.decoyTimers.clear();
    this.discoveredHidden.clear();
    this.crumbles.clear();
    this.gearSuppressed.clear();
    this.relicsCollected.clear();
    this.springAnim.clear();
  }

  public getDynamicState(): TileDynamicState {
    return {
      simTime: this.simTime,
      crumbles: Array.from(this.crumbles.entries()).map(([k, s]) => [k, s.timer, s.collapsed]),
      relics: Array.from(this.relicsCollected),
    };
  }

  public setDynamicState(state: Partial<TileDynamicState>): void {
    this.simTime = typeof state.simTime === 'number' && Number.isFinite(state.simTime) ? state.simTime : 0;
    this.crumbles.clear();
    for (const entry of state.crumbles ?? []) {
      if (Array.isArray(entry) && typeof entry[0] === 'string') {
        this.crumbles.set(entry[0], { timer: Number(entry[1]) || 0, collapsed: Boolean(entry[2]) });
      }
    }
    this.relicsCollected = new Set((state.relics ?? []).filter((k) => typeof k === 'string'));
    this.gearSuppressed.clear();
  }

  public getTile(col: number, row: number): TileType {
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) {
      return TILE.SOLID;
    }
    return this.grid[row][col];
  }

  public getCharAt(col: number, row: number): string {
    return TILE_TO_CHAR[this.getTile(col, row)];
  }

  public setTileByChar(col: number, row: number, ch: string): boolean {
    if (col <= 0 || col >= this.cols - 1 || row <= 0 || row >= this.rows - 1) {
      return false;
    }
    const next = CHAR_TO_TILE[ch] ?? TILE.EMPTY;
    if (this.grid[row][col] === next) return false;
    this.grid[row][col] = next;
    this.invalidateCache(Math.floor(row / ROWS_PER_SCREEN));
    // Neighbouring screens share edge styling
    this.invalidateCache(Math.floor((row - 1) / ROWS_PER_SCREEN));
    this.invalidateCache(Math.floor((row + 1) / ROWS_PER_SCREEN));
    return true;
  }

  public addTopFloor(): void {
    for (let col = 6; col < this.cols - 6; col++) {
      this.grid[0][col] = TILE.EMPTY;
    }

    const newRows: TileType[][] = [];
    for (let r = 0; r < ROWS_PER_SCREEN; r++) {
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
      } else if (r === ROWS_PER_SCREEN - 1) {
        for (let c = 0; c < 5; c++) row[c] = TILE.SOLID;
        for (let c = this.cols - 5; c < this.cols; c++) row[c] = TILE.SOLID;
      }
      newRows.push(row);
    }

    this.grid = [...newRows, ...this.grid];
    this.rows = this.grid.length;
    this.totalScreens = this.rows / ROWS_PER_SCREEN;
    this.resetDynamicState();
    this.invalidateCache();
  }

  public removeTopFloor(): boolean {
    if (this.totalScreens <= 1) return false;
    this.grid = this.grid.slice(ROWS_PER_SCREEN);
    this.grid[0].fill(TILE.SOLID);
    this.rows = this.grid.length;
    this.totalScreens = this.rows / ROWS_PER_SCREEN;
    this.resetDynamicState();
    this.invalidateCache();
    return true;
  }

  public exportAscii(): string[] {
    return this.grid.map((row) => row.map((t) => TILE_TO_CHAR[t]).join(''));
  }

  public exportTypeScript(): string {
    const lines: string[] = [
      'export const TEST_TOWER_ASCII: readonly string[] = [',
    ];
    this.exportAscii().forEach((rowStr, idx) => {
      if (idx % ROWS_PER_SCREEN === 0) {
        const screenIdx = idx / ROWS_PER_SCREEN;
        const floorNum = this.totalScreens - screenIdx;
        lines.push(`  // === SCREEN ${screenIdx} (Floor ${floorNum}) ===`);
      }
      const escaped = rowStr.replace(/\\/g, '\\\\');
      lines.push(`  '${escaped}',`);
    });
    lines.push('];');
    return lines.join('\n');
  }

  public get relicTotal(): number {
    let n = 0;
    for (const row of this.grid) for (const t of row) if (t === TILE.RELIC) n++;
    return n;
  }

  public get relicCount(): number {
    return this.relicsCollected.size;
  }

  public isRelicCollected(col: number, row: number): boolean {
    return this.relicsCollected.has(`${col},${row}`);
  }

  // ---------------------------------------------------------------------------
  // Stateful solidity
  // ---------------------------------------------------------------------------

  public get gearPhaseA(): boolean {
    return Math.floor(this.simTime / BLOCK_PHYSICS.GEAR_HALF_PERIOD) % 2 === 0;
  }

  private gearWantsSolid(tile: TileType): boolean {
    if (tile === TILE.GEAR_A) return this.gearPhaseA;
    if (tile === TILE.GEAR_B) return !this.gearPhaseA;
    return false;
  }

  /** Whether a tile currently blocks movement like a full block */
  public isSolidAt(col: number, row: number): boolean {
    const tile = this.getTile(col, row);
    if (isStaticSolid(tile)) return true;
    if (tile === TILE.CRUMBLE) {
      const s = this.crumbles.get(`${col},${row}`);
      return !s || !s.collapsed;
    }
    if (tile === TILE.GEAR_A || tile === TILE.GEAR_B) {
      return this.gearWantsSolid(tile) && !this.gearSuppressed.has(`${col},${row}`);
    }
    return false;
  }

  /**
   * Advances time-based blocks. Gear blocks that switch on while the player overlaps
   * them stay open until the player leaves (no crushing).
   */
  public advance(dt: number, playerBounds: Rect): void {
    this.simTime += dt;

    for (const [key, state] of this.crumbles) {
      state.timer -= dt;
      if (state.timer > 0) continue;
      if (!state.collapsed) {
        state.collapsed = true;
        state.timer = BLOCK_PHYSICS.CRUMBLE_RESPAWN;
      } else {
        const [c, r] = key.split(',').map(Number);
        if (!this.overlapsTile(playerBounds, c, r)) this.crumbles.delete(key);
        else state.timer = 0;
      }
    }

    for (const [key, t] of this.springAnim) {
      const next = t - dt;
      if (next <= 0) this.springAnim.delete(key);
      else this.springAnim.set(key, next);
    }

    // Gear suppression bookkeeping
    for (const key of this.gearSuppressed) {
      const [c, r] = key.split(',').map(Number);
      const tile = this.getTile(c, r);
      if (!this.gearWantsSolid(tile) || !this.overlapsTile(playerBounds, c, r)) {
        this.gearSuppressed.delete(key);
      }
    }
    this.forEachCell(playerBounds, 0, (c, r) => {
      const tile = this.getTile(c, r);
      if ((tile === TILE.GEAR_A || tile === TILE.GEAR_B) && this.gearWantsSolid(tile)) {
        if (this.overlapsTile(playerBounds, c, r)) this.gearSuppressed.add(`${c},${r}`);
      }
    });
  }

  private overlapsTile(b: Rect, col: number, row: number): boolean {
    const T = GAME_CONFIG.TILE_SIZE;
    return b.x < (col + 1) * T && b.x + b.width > col * T && b.y < (row + 1) * T && b.y + b.height > row * T;
  }

  private forEachCell(bounds: Rect, padBottom: number, fn: (col: number, row: number) => void): void {
    const T = GAME_CONFIG.TILE_SIZE;
    const minCol = Math.floor(bounds.x / T);
    const maxCol = Math.floor((bounds.x + bounds.width - 0.001) / T);
    const minRow = Math.floor(bounds.y / T);
    const maxRow = Math.floor((bounds.y + bounds.height + padBottom - 0.001) / T);
    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) fn(col, row);
    }
  }

  /** Spring moss visual squash */
  public pokeSpring(col: number, row: number): void {
    this.springAnim.set(`${col},${row}`, 0.25);
  }

  /** Starts the crumble timer for a whole horizontal run of crumble tiles */
  public triggerCrumble(col: number, row: number): boolean {
    const key = `${col},${row}`;
    if (this.crumbles.has(key) || this.getTile(col, row) !== TILE.CRUMBLE) return false;
    let left = col;
    while (this.getTile(left - 1, row) === TILE.CRUMBLE) left--;
    let right = col;
    while (this.getTile(right + 1, row) === TILE.CRUMBLE) right++;
    for (let c = left; c <= right; c++) {
      const k = `${c},${row}`;
      if (!this.crumbles.has(k)) {
        this.crumbles.set(k, { timer: BLOCK_PHYSICS.CRUMBLE_DELAY, collapsed: false });
      }
    }
    return true;
  }

  /** Updates decoys, hidden walls, warps, relics and crumble triggers from the player's position */
  public updateEffects(dt: number, playerBounds: Rect, standing = false): TileEffectEvents {
    const T = GAME_CONFIG.TILE_SIZE;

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
    let relicPicked: string | null = null;
    let crumbleTriggered = false;

    this.forEachCell(playerBounds, 0, (col, row) => {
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
        const screenIdx = Math.floor(row / ROWS_PER_SCREEN);
        const clusterKey = `${screenIdx}:${col}`;
        if (!this.discoveredHidden.has(clusterKey)) {
          this.discoveredHidden.add(clusterKey);
          secretDiscovered = true;
        }
      } else if (tile === TILE.WARP && !warpTile) {
        const screenIdx = Math.floor(row / ROWS_PER_SCREEN);
        warpTile = { col, row, floorNumber: this.totalScreens - screenIdx };
      } else if (tile === TILE.RELIC) {
        const key = `${col},${row}`;
        if (!this.relicsCollected.has(key)) {
          this.relicsCollected.add(key);
          relicPicked = key;
        }
      }
    });

    if (standing) {
      const feetRow = Math.floor((playerBounds.y + playerBounds.height + 0.5) / T);
      const minCol = Math.floor(playerBounds.x / T);
      const maxCol = Math.floor((playerBounds.x + playerBounds.width - 0.001) / T);
      for (let col = minCol; col <= maxCol; col++) {
        if (this.getTile(col, feetRow) === TILE.CRUMBLE && this.isSolidAt(col, feetRow)) {
          if (this.triggerCrumble(col, feetRow)) crumbleTriggered = true;
        }
      }
    }

    return { decoyTriggered, secretDiscovered, warpTile, relicPicked, crumbleTriggered };
  }

  /** True while the bounds overlap an updraft column */
  public get updraftActive(): boolean {
    return this.simTime % BLOCK_PHYSICS.UPDRAFT_CYCLE < BLOCK_PHYSICS.UPDRAFT_ON;
  }

  public isInUpdraft(bounds: Rect): boolean {
    if (!this.updraftActive) return false;
    let found = false;
    this.forEachCell(bounds, 0, (c, r) => {
      if (this.getTile(c, r) === TILE.UPDRAFT) found = true;
    });
    return found;
  }

  /**
   * Returns blocking rects near the bounds. With a query, one-way ledges block only
   * from above, and slope tiles block from their flat sides (vertical wall and underside).
   */
  public getSolidRectsNear(bounds: Rect, q?: CollisionQuery): SolidTile[] {
    const T = GAME_CONFIG.TILE_SIZE;
    const solids: SolidTile[] = [];
    this.forEachCell(bounds, 0, (col, row) => {
      const tile = this.getTile(col, row);
      const x = col * T;
      const y = row * T;
      if (this.isSolidAt(col, row)) {
        solids.push({ x, y, width: T, height: T, tile, col, row });
        return;
      }
      if (!q) return;
      if (tile === TILE.ONEWAY) {
        if (q.axis === 'y' && q.vy > 0 && q.prevY + q.height <= y + 0.01) {
          solids.push({ x, y, width: T, height: T, tile, col, row });
        }
        return;
      }
      if (tile === TILE.SLOPE_RIGHT || tile === TILE.SLOPE_LEFT) {
        if (q.axis === 'y') {
          if (q.vy < 0 && q.prevY >= y + T - 0.01) {
            solids.push({ x, y, width: T, height: T, tile, col, row });
          }
          return;
        }
        const feetBelowTop = q.prevY + q.height > y + 4;
        if (!feetBelowTop) return;
        if (tile === TILE.SLOPE_RIGHT && q.vx < 0 && q.prevX >= x + T - 0.01) {
          solids.push({ x, y, width: T, height: T, tile, col, row });
        } else if (tile === TILE.SLOPE_LEFT && q.vx > 0 && q.prevX + q.width <= x + 0.01) {
          solids.push({ x, y, width: T, height: T, tile, col, row });
        }
      }
    });
    return solids;
  }

  public getSlopeTilesNear(bounds: Rect): SlopeTile[] {
    const T = GAME_CONFIG.TILE_SIZE;
    const slopes: SlopeTile[] = [];
    this.forEachCell(bounds, 14, (col, row) => {
      const tile = this.getTile(col, row);
      if (tile === TILE.SLOPE_RIGHT || tile === TILE.SLOPE_LEFT) {
        slopes.push({ x: col * T, y: row * T, size: T, type: tile });
      }
    });
    return slopes;
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  public invalidateCache(screenIdx?: number): void {
    if (screenIdx === undefined) this.screenCache.clear();
    else this.screenCache.delete(screenIdx);
  }

  /**
   * @param deviceScale canvas pixels per logical pixel (CSS scale x DPR); used to size the
   *   cached static-tile layer so it stays crisp.
   */
  public render(ctx: CanvasRenderingContext2D, cameraY: number, time = 0, deviceScale = 1): void {
    const T = GAME_CONFIG.TILE_SIZE;
    const H = GAME_CONFIG.VIRTUAL_HEIGHT;
    const firstScreen = Math.max(0, Math.floor(cameraY / H));
    const lastScreen = Math.min(this.totalScreens - 1, Math.floor((cameraY + H - 1) / H));

    for (let s = firstScreen; s <= lastScreen; s++) {
      const layer = this.getScreenLayer(s, deviceScale);
      if (layer) {
        ctx.drawImage(layer, 0, s * H, GAME_CONFIG.VIRTUAL_WIDTH, H);
      } else {
        // No DOM (should not happen in the browser) -> draw directly
        for (let row = s * ROWS_PER_SCREEN; row < (s + 1) * ROWS_PER_SCREEN; row++) {
          for (let col = 0; col < this.cols; col++) this.drawStaticTile(ctx, col, row);
        }
      }
    }

    const startRow = Math.max(0, Math.floor(cameraY / T));
    const endRow = Math.min(this.rows - 1, Math.floor((cameraY + H - 1) / T));
    for (let row = startRow; row <= endRow; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = this.grid[row][col];
        if (tile === TILE.EMPTY || isCachedTile(tile)) {
          if (tile === TILE.SPRING && this.springAnim.has(`${col},${row}`)) {
            this.drawSpringBounce(ctx, col * T, row * T, T, this.springAnim.get(`${col},${row}`) ?? 0);
          }
          continue;
        }
        const x = col * T;
        const y = row * T;
        switch (tile) {
          case TILE.DECOY:
            this.drawDecoy(ctx, x, y, T, col, row, time);
            break;
          case TILE.HIDDEN:
            this.drawHiddenWall(ctx, x, y, T, col, row);
            break;
          case TILE.WARP:
            this.drawWarpPortal(ctx, x, y, T, time);
            break;
          case TILE.CRUMBLE:
            this.drawCrumble(ctx, x, y, T, col, row, time);
            break;
          case TILE.GEAR_A:
          case TILE.GEAR_B:
            this.drawGear(ctx, x, y, T, col, row, tile, time);
            break;
          case TILE.BELT_LEFT:
          case TILE.BELT_RIGHT:
            break;
          case TILE.UPDRAFT:
            this.drawUpdraft(ctx, x, y, T, col, row, time);
            break;
          case TILE.RELIC:
            if (!this.relicsCollected.has(`${col},${row}`)) this.drawRelic(ctx, x, y, T, col, time);
            break;
        }
      }
    }

    // Belts animate on top of their cached base
    for (let row = startRow; row <= endRow; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = this.grid[row][col];
        if (tile === TILE.BELT_LEFT || tile === TILE.BELT_RIGHT) {
          this.drawBeltChevrons(ctx, col * T, row * T, T, tile === TILE.BELT_LEFT ? -1 : 1, time);
        }
      }
    }
  }

  private getScreenLayer(screenIdx: number, deviceScale: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const scale = Math.max(1, Math.min(6, Math.round(deviceScale * 4) / 4));
    const cached = this.screenCache.get(screenIdx);
    if (cached && cached.scale === scale && cached.hc === this.highContrast) return cached.canvas;

    const canvas = cached?.canvas ?? document.createElement('canvas');
    canvas.width = Math.ceil(GAME_CONFIG.VIRTUAL_WIDTH * scale);
    canvas.height = Math.ceil(GAME_CONFIG.VIRTUAL_HEIGHT * scale);
    const lctx = canvas.getContext('2d');
    if (!lctx) return null;
    lctx.setTransform(scale, 0, 0, scale, 0, -screenIdx * GAME_CONFIG.VIRTUAL_HEIGHT * scale);
    lctx.clearRect(0, screenIdx * GAME_CONFIG.VIRTUAL_HEIGHT, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);
    lctx.imageSmoothingEnabled = true;
    for (let row = screenIdx * ROWS_PER_SCREEN; row < (screenIdx + 1) * ROWS_PER_SCREEN; row++) {
      for (let col = 0; col < this.cols; col++) {
        this.drawStaticTile(lctx, col, row);
        // Openings in a floor's bottom row are drawn as dark pits so drops read clearly
        if (row % ROWS_PER_SCREEN === ROWS_PER_SCREEN - 1 && this.grid[row][col] === TILE.EMPTY) {
          const T = GAME_CONFIG.TILE_SIZE;
          const pit = lctx.createLinearGradient(0, row * T, 0, row * T + T);
          pit.addColorStop(0, 'rgba(6, 8, 14, 0.35)');
          pit.addColorStop(1, 'rgba(6, 8, 14, 0.92)');
          lctx.fillStyle = pit;
          lctx.fillRect(col * T, row * T, T, T);
        }
      }
    }
    this.screenCache.set(screenIdx, { canvas, scale, hc: this.highContrast });
    // Keep the cache small (current screen and its neighbours)
    if (this.screenCache.size > 4) {
      for (const key of this.screenCache.keys()) {
        if (Math.abs(key - screenIdx) > 1) this.screenCache.delete(key);
        if (this.screenCache.size <= 3) break;
      }
    }
    return canvas;
  }

  private drawStaticTile(ctx: CanvasRenderingContext2D, col: number, row: number): void {
    const tile = this.grid[row]?.[col];
    if (tile === undefined || !isCachedTile(tile)) return;
    const T = GAME_CONFIG.TILE_SIZE;
    const x = col * T;
    const y = row * T;
    if (tile === TILE.SLOPE_LEFT || tile === TILE.SLOPE_RIGHT) {
      this.drawSmoothSlope(ctx, x, y, T, tile);
    } else if (tile === TILE.ONEWAY) {
      this.drawOneWay(ctx, x, y, T, col, row);
    } else {
      this.drawBlock(ctx, x, y, T, col, row, tile, 1);
    }
  }

  private hasVisualNeighbor(col: number, row: number): boolean {
    const tile = this.getTile(col, row);
    return (
      isStaticSolid(tile) ||
      tile === TILE.DECOY ||
      tile === TILE.HIDDEN ||
      tile === TILE.CRUMBLE ||
      tile === TILE.SLOPE_RIGHT ||
      tile === TILE.SLOPE_LEFT
    );
  }

  private themeAt(row: number): FloorTheme {
    return this.floorThemes[Math.floor(row / ROWS_PER_SCREEN)] ?? 'stone';
  }

  /**
   * Themed solid blocks: each floor's blocks look like part of its scenery, with a bright
   * rim on exposed top edges so platforms read clearly against the background.
   */
  private drawThemedBlock(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    s: number,
    col: number,
    row: number,
    theme: FloorTheme,
    n: { hasTop: boolean; hasBottom: boolean; hasLeft: boolean; hasRight: boolean },
    alpha: number
  ): void {
    const P = THEME_PALETTES[theme];
    const hash = (col * 37 + row * 17) & 7;
    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;

    const grad = ctx.createLinearGradient(x, y, x, y + s);
    grad.addColorStop(0, hash < 4 ? P.light : P.mid);
    grad.addColorStop(1, P.dark);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, s, s);

    ctx.strokeStyle = P.seam;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    if (theme === 'wood' || theme === 'village') {
      // planks with nail heads
      for (const py of [5.5, 11]) {
        ctx.moveTo(x, y + py);
        ctx.lineTo(x + s, y + py);
      }
      const jx = x + ((col * 7 + row * 3) % 3) * 5 + 3;
      ctx.moveTo(jx, y);
      ctx.lineTo(jx, y + 5.5);
      ctx.stroke();
      ctx.fillStyle = P.detail;
      ctx.fillRect(x + 2, y + 2, 1.2, 1.2);
      ctx.fillRect(x + s - 3.2, y + 7.5, 1.2, 1.2);
    } else if (theme === 'brass') {
      ctx.moveTo(x, y + s / 2);
      ctx.lineTo(x + s, y + s / 2);
      ctx.stroke();
      ctx.fillStyle = P.detail;
      for (const [rx, ry] of [[3, 3], [s - 4, 3], [3, s - 4], [s - 4, s - 4]]) {
        ctx.beginPath();
        ctx.arc(x + rx + 0.5, y + ry + 0.5, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // masonry (frost, temple, storm)
      ctx.moveTo(x, y + s * 0.5);
      ctx.lineTo(x + s, y + s * 0.5);
      const midX = row % 2 === 0 ? x + s * 0.5 : x + s * 0.25;
      ctx.moveTo(midX, y);
      ctx.lineTo(midX, y + s * 0.5);
      const lowX = row % 2 === 0 ? x + s * 0.2 : x + s * 0.75;
      ctx.moveTo(lowX, y + s * 0.5);
      ctx.lineTo(lowX, y + s);
      ctx.stroke();
      if (theme === 'temple' && hash === 3) {
        ctx.strokeStyle = P.detail;
        ctx.beginPath();
        ctx.arc(x + s / 2, y + s * 0.72, 2.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Exposed edges: bright rim on top, dark shade below, soft sides
    if (!n.hasTop) {
      ctx.fillStyle = P.rim;
      ctx.fillRect(x, y, s, theme === 'frost' ? 3 : 2);
      if (theme === 'temple' || theme === 'garden') {
        // moss drips / grass tufts
        ctx.fillStyle = P.detail;
        ctx.fillRect(x + ((col * 5) % 9) + 1, y + 2, 2, 2 + (hash % 3));
      }
      if (theme === 'storm') {
        ctx.fillStyle = 'rgba(200, 225, 255, 0.35)';
        ctx.fillRect(x + (hash % 4) * 3, y + 2, 4, 1);
      }
    }
    if (!n.hasLeft) {
      ctx.fillStyle = P.side;
      ctx.fillRect(x, y, 1.2, s);
    }
    if (!n.hasRight) {
      ctx.fillStyle = P.side;
      ctx.fillRect(x + s - 1.2, y, 1.2, s);
    }
    if (!n.hasBottom) {
      ctx.fillStyle = 'rgba(5, 6, 12, 0.5)';
      ctx.fillRect(x, y + s - 2.4, s, 2.4);
      if (theme === 'frost') {
        // icicles
        ctx.fillStyle = 'rgba(214, 240, 255, 0.85)';
        const len = 4 + (hash % 3) * 2;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + s);
        ctx.lineTo(x + 4, y + s + len);
        ctx.lineTo(x + 6, y + s);
        ctx.moveTo(x + 9, y + s);
        ctx.lineTo(x + 11, y + s + len * 0.6);
        ctx.lineTo(x + 13, y + s);
        ctx.fill();
      }
    }
    ctx.restore();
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

    const theme = this.themeAt(row);
    if (tile === TILE.SOLID && theme !== 'stone') {
      this.drawThemedBlock(ctx, x, y, size, col, row, theme, { hasTop, hasBottom, hasLeft, hasRight }, alpha);
      return;
    }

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
    const hc = this.highContrast;

    if (tile === TILE.ICE) {
      grad.addColorStop(0, '#bee3f8');
      grad.addColorStop(0.45, '#63b3ed');
      grad.addColorStop(1, '#2b6cb0');
    } else if (tile === TILE.SNOW) {
      grad.addColorStop(0, '#94a3b8');
      grad.addColorStop(1, '#475569');
    } else if (tile === TILE.SPRING) {
      grad.addColorStop(0, '#68d391');
      grad.addColorStop(0.5, '#2f855a');
      grad.addColorStop(1, '#1c4532');
    } else if (tile === TILE.CRUMBLE) {
      grad.addColorStop(0, '#d6bc8b');
      grad.addColorStop(1, '#8b6b3e');
    } else if (tile === TILE.BELT_LEFT || tile === TILE.BELT_RIGHT) {
      grad.addColorStop(0, '#4a5568');
      grad.addColorStop(1, '#1a202c');
    } else {
      const tint = hc
        ? '#8a99b4'
        : hash < 3
          ? '#5f6c82'
          : hash < 6
            ? '#556175'
            : '#4e5a6d';
      grad.addColorStop(0, tint);
      grad.addColorStop(1, hc ? '#4a5568' : '#313948');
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

    if (tile === TILE.SPRING) {
      // Coiled moss rings
      ctx.strokeStyle = 'rgba(240, 255, 244, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x + size / 2, y + size * 0.62, size * 0.32, 2.2, 0, 0, Math.PI * 2);
      ctx.moveTo(x + size * 0.82, y + size * 0.82);
      ctx.ellipse(x + size / 2, y + size * 0.82, size * 0.32, 2.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (tile === TILE.CRUMBLE) {
      ctx.strokeStyle = 'rgba(60, 40, 20, 0.6)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + 2);
      ctx.lineTo(x + 7, y + 7);
      ctx.lineTo(x + 5, y + 12);
      ctx.moveTo(x + 7, y + 7);
      ctx.lineTo(x + 12, y + 9);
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
      } else if (tile === TILE.SPRING) {
        ctx.fillStyle = '#9ae6b4';
        ctx.beginPath();
        ctx.roundRect(x, y, size, 4, [radii[0] + 1, radii[1] + 1, 0, 0]);
        ctx.fill();
      } else {
        ctx.fillStyle = hc ? 'rgba(255, 255, 255, 0.75)' : 'rgba(235, 242, 255, 0.28)';
        ctx.beginPath();
        ctx.roundRect(x, y, size, hc ? 2.6 : 2.2, [radii[0], radii[1], 0, 0]);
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
    const pulse = this.reducedMotion ? 1 : 0.82 + 0.18 * Math.sin(time * 4.5);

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
    const P = THEME_PALETTES[this.themeAt(Math.floor(y / GAME_CONFIG.TILE_SIZE))];
    grad.addColorStop(0, this.highContrast ? '#94a3b8' : P.slopeTop);
    grad.addColorStop(1, P.slopeBottom);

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

  private drawOneWay(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    col: number,
    row: number
  ): void {
    ctx.save();
    const grad = ctx.createLinearGradient(x, y, x, y + 6);
    grad.addColorStop(0, '#d69e2e');
    grad.addColorStop(1, '#7b4a12');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, size, 5);
    ctx.fillStyle = 'rgba(255, 240, 200, 0.45)';
    ctx.fillRect(x, y, size, 1);
    ctx.strokeStyle = 'rgba(40, 24, 8, 0.55)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    const seam = (col + row) % 2 === 0 ? x + size * 0.5 : x + size * 0.15;
    ctx.moveTo(seam, y);
    ctx.lineTo(seam, y + 5);
    ctx.stroke();
    // Little support brackets
    if (this.getTile(col - 1, row) !== TILE.ONEWAY) {
      ctx.fillStyle = 'rgba(123, 74, 18, 0.7)';
      ctx.fillRect(x + 2, y + 5, 2, 4);
    }
    if (this.getTile(col + 1, row) !== TILE.ONEWAY) {
      ctx.fillStyle = 'rgba(123, 74, 18, 0.7)';
      ctx.fillRect(x + size - 4, y + 5, 2, 4);
    }
    ctx.restore();
  }

  private drawSpringBounce(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number): void {
    const k = t / 0.25;
    ctx.save();
    ctx.fillStyle = `rgba(198, 246, 213, ${(0.55 * k).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x + size / 2, y + 1, size * (0.5 + (1 - k) * 0.4), 2 + k * 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawCrumble(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    col: number,
    row: number,
    time: number
  ): void {
    const state = this.crumbles.get(`${col},${row}`);
    if (state?.collapsed) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = '#d6bc8b';
      ctx.setLineDash([2, 2]);
      ctx.lineWidth = 0.8;
      ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
      ctx.restore();
      return;
    }
    let shakeX = 0;
    if (state && !this.reducedMotion) {
      shakeX = Math.sin(time * 70 + col) * (1.2 - state.timer / BLOCK_PHYSICS.CRUMBLE_DELAY) * 1.2;
    }
    this.drawBlock(ctx, x + shakeX, y, size, col, row, TILE.CRUMBLE, 1);
    if (state) {
      ctx.save();
      ctx.fillStyle = 'rgba(139, 107, 62, 0.8)';
      const fall = (1 - state.timer / BLOCK_PHYSICS.CRUMBLE_DELAY) * 6;
      ctx.fillRect(x + 4, y + size + fall, 2, 2);
      ctx.fillRect(x + 10, y + size + fall * 1.3, 2, 2);
      ctx.restore();
    }
  }

  private drawGear(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    col: number,
    row: number,
    tile: TileType,
    time: number
  ): void {
    const solid = this.isSolidAt(col, row);
    const base = tile === TILE.GEAR_A ? '#d69e2e' : '#c05621';
    const dark = tile === TILE.GEAR_A ? '#744210' : '#652b19';
    ctx.save();
    if (solid) {
      const grad = ctx.createLinearGradient(x, y, x, y + size);
      grad.addColorStop(0, base);
      grad.addColorStop(1, dark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 0.5, y + 0.5, size - 1, size - 1, 2);
      ctx.fill();
      // Cog emblem
      const cx = x + size / 2;
      const cy = y + size / 2;
      const rot = this.reducedMotion ? 0 : time * (tile === TILE.GEAR_A ? 1.5 : -1.5);
      ctx.strokeStyle = 'rgba(255, 245, 220, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
      for (let i = 0; i < 6; i++) {
        const a = rot + (i / 6) * Math.PI * 2;
        ctx.moveTo(cx + Math.cos(a) * 3.6, cy + Math.sin(a) * 3.6);
        ctx.lineTo(cx + Math.cos(a) * 5.6, cy + Math.sin(a) * 5.6);
      }
      ctx.stroke();
    } else {
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = base;
      ctx.setLineDash([2, 2]);
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
      ctx.setLineDash([]);
      // Warn just before switching on
      const half = BLOCK_PHYSICS.GEAR_HALF_PERIOD;
      const untilSwitch = half - (this.simTime % half);
      if (untilSwitch < 0.6) {
        ctx.globalAlpha = 0.35 + 0.35 * Math.sin(time * 30);
        ctx.fillStyle = base;
        ctx.fillRect(x + 3, y + 3, size - 6, size - 6);
      }
    }
    ctx.restore();
  }

  private drawBeltChevrons(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    dir: -1 | 1,
    time: number
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, size, 5);
    ctx.clip();
    ctx.strokeStyle = '#f6e05e';
    ctx.lineWidth = 1.2;
    const shift = this.reducedMotion ? 0 : ((time * BLOCK_PHYSICS.BELT_SPEED * 0.4) % 8) * dir;
    for (let i = -1; i < 4; i++) {
      const cx = x + i * 8 + shift;
      ctx.beginPath();
      ctx.moveTo(cx - 2 * dir, y + 0.8);
      ctx.lineTo(cx + 1.5 * dir, y + 2.5);
      ctx.lineTo(cx - 2 * dir, y + 4.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawUpdraft(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    col: number,
    row: number,
    time: number
  ): void {
    ctx.save();
    ctx.fillStyle = 'rgba(190, 227, 248, 0.07)';
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = 'rgba(226, 240, 255, 0.35)';
    ctx.lineWidth = 1;
    const t = this.reducedMotion ? 0 : time;
    for (let i = 0; i < 2; i++) {
      const phase = ((t * 40 + i * 8 + col * 5 + row * 3) % size);
      const yy = y + size - phase;
      const xx = x + 4 + i * 7;
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx, yy - 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRelic(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    col: number,
    time: number
  ): void {
    const bob = this.reducedMotion ? 0 : Math.sin(time * 2.6 + col) * 1.5;
    const cx = x + size / 2;
    const cy = y + size / 2 + bob;
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 11);
    glow.addColorStop(0, 'rgba(183, 148, 244, 0.6)');
    glow.addColorStop(1, 'rgba(183, 148, 244, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d6bcfa';
    ctx.strokeStyle = '#553c9a';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx + 4, cy);
    ctx.lineTo(cx, cy + 5);
    ctx.lineTo(cx - 4, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fillRect(cx - 1, cy - 3, 1.5, 2);
    ctx.restore();
  }
}
