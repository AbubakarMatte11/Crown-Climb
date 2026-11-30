import { GAME_CONFIG } from '../config/constants';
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
};

const TILE_TO_CHAR: Record<TileType, string> = {
  [TILE.EMPTY]: '.',
  [TILE.SOLID]: '#',
  [TILE.SLOPE_RIGHT]: '/',
  [TILE.SLOPE_LEFT]: '\\',
  [TILE.ICE]: 'I',
  [TILE.SNOW]: 'S',
};

function isSolidTile(tile: TileType): boolean {
  return tile === TILE.SOLID || tile === TILE.ICE || tile === TILE.SNOW;
}

export class TileMap {
  public readonly cols: number;
  public rows: number;
  public totalScreens: number;
  private grid: TileType[][];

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
    this.grid = asciiRows.map((rowStr, rowIndex) => {
      if (rowStr.length !== this.cols) {
        throw new Error(
          `TileMap row ${rowIndex} has length ${rowStr.length}, expected ${this.cols}.`
        );
      }
      return Array.from(rowStr, (ch) => CHAR_TO_TILE[ch] ?? TILE.EMPTY);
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
      return false; // Protect outer tower boundary walls
    }
    const next = CHAR_TO_TILE[ch] ?? TILE.EMPTY;
    if (this.grid[row][col] === next) return false;
    this.grid[row][col] = next;
    return true;
  }

  /** Prepends a new 22-row floor to the top of the tower and opens the old ceiling */
  public addTopFloor(): void {
    const rowsPerScreen = GAME_CONFIG.VIRTUAL_HEIGHT / GAME_CONFIG.TILE_SIZE;

    // Open a center passage in the previous roof so you can climb into the new floor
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
        // Summit pedestal
        for (let c = 12; c <= 17; c++) row[c] = TILE.SOLID;
      } else if (r === 10) {
        for (let c = 5; c <= 10; c++) row[c] = TILE.SOLID;
        for (let c = 19; c <= 24; c++) row[c] = TILE.SOLID;
      } else if (r === 16) {
        for (let c = 11; c <= 18; c++) row[c] = TILE.SOLID;
      } else if (r === rowsPerScreen - 1) {
        for (let c = 0; c < 6; c++) row[c] = TILE.SOLID;
        for (let c = this.cols - 6; c < this.cols; c++) row[c] = TILE.SOLID;
      }
      newRows.push(row);
    }

    this.grid = [...newRows, ...this.grid];
    this.rows = this.grid.length;
    this.totalScreens = this.rows / rowsPerScreen;
  }

  /** Removes the topmost floor (down to minimum 1 screen) */
  public removeTopFloor(): boolean {
    if (this.totalScreens <= 1) return false;
    const rowsPerScreen = GAME_CONFIG.VIRTUAL_HEIGHT / GAME_CONFIG.TILE_SIZE;
    this.grid = this.grid.slice(rowsPerScreen);
    this.grid[0].fill(TILE.SOLID); // Seal new roof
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

  public render(ctx: CanvasRenderingContext2D, cameraY: number): void {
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
          const hasTop = this.hasNeighbor(col, row - 1);
          const hasBottom = this.hasNeighbor(col, row + 1);
          const hasLeft = this.hasNeighbor(col - 1, row);
          const hasRight = this.hasNeighbor(col + 1, row);

          const r = tile === TILE.ICE ? 2.5 : 2;
          const radii: [number, number, number, number] = [
            !hasTop && !hasLeft ? r : 0,
            !hasTop && !hasRight ? r : 0,
            !hasBottom && !hasRight ? r : 0,
            !hasBottom && !hasLeft ? r : 0,
          ];

          this.drawDetailedSolid(
            ctx,
            x,
            y,
            T,
            col,
            row,
            tile,
            radii,
            hasTop,
            hasBottom
          );
        } else if (tile === TILE.SLOPE_RIGHT || tile === TILE.SLOPE_LEFT) {
          this.drawSmoothSlope(ctx, x, y, T, tile);
        }
      }
    }
  }

  private hasNeighbor(col: number, row: number): boolean {
    const tile = this.getTile(col, row);
    return (
      isSolidTile(tile) ||
      tile === TILE.SLOPE_RIGHT ||
      tile === TILE.SLOPE_LEFT
    );
  }

  private drawDetailedSolid(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    col: number,
    row: number,
    tile: TileType,
    radii: [number, number, number, number],
    hasTop: boolean,
    hasBottom: boolean
  ): void {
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

    // Subtle stone masonry brick lines & bevels for realistic texture
    if (tile === TILE.SOLID) {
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

      // Subtle light stone fleck
      if (hash === 1 || hash === 5) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(x + 3, y + 3, 4, 2);
      }
    }

    // Diagonal crystalline glint inside ice blocks
    if (tile === TILE.ICE) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + size - 3);
      ctx.lineTo(x + size - 5, y + 3);
      ctx.stroke();
    }

    // Exposed top surface cap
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

    // Underside occlusion shadow on exposed bottoms
    if (!hasBottom) {
      ctx.fillStyle = 'rgba(8, 10, 16, 0.45)';
      ctx.beginPath();
      ctx.roundRect(x, y + size - 2.6, size, 2.6, [0, 0, radii[2], radii[3]]);
      ctx.fill();
    }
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

    // Crisp rim highlight on sloped surface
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