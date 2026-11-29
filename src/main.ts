import './style.css';
import { GAME_CONFIG } from './config/constants';
import { GameLoop } from './engine/GameLoop';
import { InputManager } from './engine/InputManager';
import { SoundManager } from './engine/SoundManager';
import { Camera } from './game/Camera';
import { createKnightSpriteSheet } from './game/createKnightSpriteSheet';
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
  const sound = new SoundManager();
  const knightSheet = createKnightSpriteSheet();

  // Later, to use your own Aseprite/Piskel PNG, swap the line above with:
  // const knightSheet = await SpriteSheet.load('/assets/knight.png', 24, 24);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat) {
      sound.toggleMute();
    }
  });

  const tileMap = new TileMap(TEST_TOWER_ASCII);
  const camera = new Camera(tileMap.totalScreens);

  const spawnX = 232;
  const spawnY =
    tileMap.rows * GAME_CONFIG.TILE_SIZE - GAME_CONFIG.TILE_SIZE - 24;
  const player = new Player(spawnX, spawnY, knightSheet, sound);

  const update = (dt: number): void => {
    input.update();
    player.update(dt, input, tileMap);
    camera.follow(player.centerY);
  };

  const render = (): void => {
    ctx.fillStyle = '#1a1f2c';
    ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);

    ctx.save();
    ctx.translate(0, -camera.y);
    tileMap.render(ctx, camera.y);
    player.render(ctx);
    ctx.restore();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '10px monospace';
    ctx.fillText(
      `FLOOR: ${camera.floorNumber}/${tileMap.totalScreens} | STATE: ${player.state.toUpperCase()} | SFX [M]: ${sound.muted ? 'OFF' : 'ON'}`,
      24,
      28
    );
  };

  const loop = new GameLoop(update, render);
  loop.start();
}

bootstrap();