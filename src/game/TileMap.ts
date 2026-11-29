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

function isSolidTile(tile: TileType): boolean {
  return tile === TILE.SOLID || tile === TILE.ICE || tile === TILE.SNOW;
}

export class TileMap {
  public readonly cols: number;
  public readonly rows: number;
  public readonly totalScreens: number;
  private readonly grid: TileType[][];

  constructor(asciiRows: readonly string[]) {
    const expectedCols = GAME_CONFIG.VIRTUAL_WIDTH / GAME_CONFIG.TILE_SIZE;
    const rowsPerScreen = GAME_CONFIG.VIRTUAL_HEIGHT / GAME_CONFIG.TILE_SIZE;

    if (asciiRows.length === 0 || asciiRows.length % rowsPerScreen !== 0) {
      throw new Error(
        `TileMap row count (${asciiRows.length}) must be a multiple of ${rowsPerScreen}.`
      );
    }

    this.cols = expectedCols;
    this.rows = asciiRows.length;
    this.totalScreens = this.rows / rowsPerScreen;

    this.grid = asciiRows.map((rowStr, rowIndex) => {
      if (rowStr.length !== expectedCols) {
        throw new Error(
          `TileMap row ${rowIndex} has length ${rowStr.length}, expected ${expectedCols}.`
        );
      }
      return Array.from(rowStr, (ch) => CHAR_TO_TILE[ch] ?? TILE.EMPTY);
    });
  }

  public getTile(col: number, row: number): TileType {
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) {
      return TILE.SOLID; // Treat outside world bounds as solid walls
    }
    return this.grid[row][col];
  }

  /** Returns only SOLID tile rects overlapping the given bounding box */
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

  /** Returns SLOPE tiles near the player's lower body */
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

  /** Draws only the 22 rows visible in the current camera viewport */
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

        if (tile === TILE.SOLID) {
          ctx.fillStyle = '#4a5568';
          ctx.fillRect(x, y, T, T);
          // Subtle top edge highlight for readability
          ctx.fillStyle = '#718096';
          ctx.fillRect(x, y, T, 2);
        } else if (tile === TILE.SLOPE_RIGHT) {
          ctx.fillStyle = '#805ad5';
          ctx.beginPath();
          ctx.moveTo(x, y + T);
          ctx.lineTo(x + T, y);
          ctx.lineTo(x + T, y + T);
          ctx.closePath();
          ctx.fill();
        } else if (tile === TILE.SLOPE_LEFT) {
          ctx.fillStyle = '#805ad5';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + T, y + T);
          ctx.lineTo(x, y + T);
          ctx.closePath();
          ctx.fill();
        } else if (tile === TILE.ICE) {
          ctx.fillStyle = '#63b3ed';
          ctx.fillRect(x, y, T, T);
          ctx.fillStyle = '#ebf8ff'; // glossy ice sheen on top
          ctx.fillRect(x, y, T, 3);
        } else if (tile === TILE.SNOW) {
          ctx.fillStyle = '#718096';
          ctx.fillRect(x, y, T, T);
          ctx.fillStyle = '#f7fafc'; // thick snow cap
          ctx.fillRect(x, y, T, 5);
        } 
      }
    }
  }
}