import './style.css';
import { GAME_CONFIG } from './config/constants';
import { GameLoop } from './engine/GameLoop';
import { InputManager } from './engine/InputManager';
import { Camera } from './game/Camera';
import { Player } from './game/Player';
import { TEST_TOWER_ASCII } from './game/testTower';
import { TileMap } from './game/TileMap';

function initCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Fatal: #game-canvas element not found.');
  }

  canvas.width = GAME_CONFIG.VIRTUAL_WIDTH;
  canvas.height = GAME_CONFIG.VIRTUAL_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Fatal: 2D rendering context unavailable.');
  }

  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function bootstrap(): void {
  const { ctx } = initCanvas();
  const input = new InputManager();
  const tileMap = new TileMap(TEST_TOWER_ASCII);
  const camera = new Camera(tileMap.totalScreens);

  // Spawn near the bottom floor of Screen 2 (Floor 1)
  const spawnX = 232;
  const spawnY =
    tileMap.rows * GAME_CONFIG.TILE_SIZE - GAME_CONFIG.TILE_SIZE - 24;
  const player = new Player(spawnX, spawnY);

  const update = (dt: number): void => {
    input.update();
    player.update(dt, input, tileMap);
    camera.follow(player.centerY);
  };

  const render = (): void => {
    ctx.fillStyle = '#1a1f2c';
    ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);

    // Apply screen-snapping camera transform for world space
    ctx.save();
    ctx.translate(0, -camera.y);
    tileMap.render(ctx, camera.y);
    player.render(ctx);
    ctx.restore();

    // Screen-space debug HUD (fixed to top-left of viewport)
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '10px monospace';
    ctx.fillText(
      `FLOOR: ${camera.floorNumber}/${tileMap.totalScreens} | STATE: ${player.state.toUpperCase()}`,
      24,
      28
    );
  };

  const loop = new GameLoop(update, render);
  loop.start();
}

bootstrap();