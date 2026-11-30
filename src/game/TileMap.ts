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
  /** Draws only the 22 visible rows with neighbor-aware rounded edges & smooth shading */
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
          const hasTop = this.hasSolid(col, row - 1);
          const hasBottom = this.hasSolid(col, row + 1);
          const hasLeft = this.hasSolid(col - 1, row);
          const hasRight = this.hasSolid(col + 1, row);

          const r = tile === TILE.ICE ? 2.5 : 2;
          const radii: [number, number, number, number] = [
            !hasTop && !hasLeft ? r : 0, // top-left
            !hasTop && !hasRight ? r : 0, // top-right
            !hasBottom && !hasRight ? r : 0, // bottom-right
            !hasBottom && !hasLeft ? r : 0, // bottom-left
          ];

          this.drawRoundedSolid(ctx, x, y, T, tile, radii, hasTop, hasBottom);
        } else if (tile === TILE.SLOPE_RIGHT || tile === TILE.SLOPE_LEFT) {
          this.drawSmoothSlope(ctx, x, y, T, tile);
        }
      }
    }
  }

  private hasSolid(col: number, row: number): boolean {
    const tile = this.getTile(col, row);
    return isSolidTile(tile) || tile === TILE.SLOPE_RIGHT || tile === TILE.SLOPE_LEFT;
  }

  private drawRoundedSolid(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    tile: TileType,
    radii: [number, number, number, number],
    hasTop: boolean,
    hasBottom: boolean
  ): void {
    const grad = ctx.createLinearGradient(x, y, x, y + size);

    if (tile === TILE.ICE) {
      grad.addColorStop(0, '#90cdf4');
      grad.addColorStop(1, '#3182ce');
    } else if (tile === TILE.SNOW) {
      grad.addColorStop(0, '#a0aec0');
      grad.addColorStop(1, '#4a5568');
    } else {
      grad.addColorStop(0, '#5a667a');
      grad.addColorStop(1, '#363f4f');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, radii);
    ctx.fill();

    // Soft top surface bevel / cap only on exposed tops
    if (!hasTop) {
      if (tile === TILE.SNOW) {
        const snowGrad = ctx.createLinearGradient(x, y, x, y + 7);
        snowGrad.addColorStop(0, '#ffffff');
        snowGrad.addColorStop(1, '#cbd5e0');
        ctx.fillStyle = snowGrad;
        ctx.beginPath();
        ctx.roundRect(x, y, size, 10, [radii[0], radii[1], 1.5, 1.5]);
        ctx.fill();
      } else if (tile === TILE.ICE) {
        ctx.fillStyle = 'rgba(235, 248, 255, 0.75)';
        ctx.beginPath();
        ctx.roundRect(x, y, size, 3.5, [radii[0], radii[1], 0, 0]);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
        ctx.beginPath();
        ctx.roundRect(x, y, size, 2.5, [radii[0], radii[1], 0, 0]);
        ctx.fill();
      }
    }

    // Subtle underside shadow on exposed bottoms for depth
    if (!hasBottom) {
      ctx.fillStyle = 'rgba(13, 15, 20, 0.35)';
      ctx.beginPath();
      ctx.roundRect(x, y + size - 2.5, size, 2.5, [0, 0, radii[2], radii[3]]);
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
    grad.addColorStop(0, '#5a667a');
    grad.addColorStop(1, '#363f4f');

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

    // Smooth specular highlight along the sloped ramp edge
    ctx.strokeStyle = 'rgba(233, 216, 253, 0.55)';
    ctx.lineWidth = 1.5;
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