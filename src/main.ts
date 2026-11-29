import './style.css';
import { GAME_CONFIG } from './config/constants';
import { GameLoop } from './engine/GameLoop';
import { InputManager } from './engine/InputManager';
import { SaveManager } from './engine/SaveManager';
import { SoundManager } from './engine/SoundManager';
import { Camera } from './game/Camera';
import { rectsOverlap } from './game/collision';
import { createKnightSpriteSheet } from './game/createKnightSpriteSheet';
import { Player } from './game/Player';
import { TEST_TOWER_ASCII } from './game/testTower';
import { TileMap } from './game/TileMap';
import type { Rect } from './game/types';

type GameScreen = 'title' | 'playing' | 'victory';

// Golden crown sitting on Floor 3's top summit platform (row 4, cols 12-17)
const SUMMIT_GOAL: Rect = {
  x: 228,
  y: 44,
  width: 24,
  height: 20,
};

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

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

function drawSummitCrown(ctx: CanvasRenderingContext2D): void {
  const { x, y } = SUMMIT_GOAL;
  ctx.fillStyle = '#ecc94b';
  ctx.fillRect(x + 2, y + 10, 20, 8);
  ctx.fillRect(x + 2, y + 4, 4, 6);
  ctx.fillRect(x + 10, y + 2, 4, 8);
  ctx.fillRect(x + 18, y + 4, 4, 6);
  // Ruby gem
  ctx.fillStyle = '#e53e3e';
  ctx.fillRect(x + 10, y + 12, 4, 4);
}

function bootstrap(): void {
  const { ctx } = initCanvas();
  const input = new InputManager();
  const sound = new SoundManager();
  const saveManager = new SaveManager();
  const knightSheet = createKnightSpriteSheet();

  const tileMap = new TileMap(TEST_TOWER_ASCII);
  const camera = new Camera(tileMap.totalScreens);

  const spawnX = 232;
  const spawnY =
    tileMap.rows * GAME_CONFIG.TILE_SIZE - GAME_CONFIG.TILE_SIZE - 24;

  let screen: GameScreen = 'title';
  let elapsedSeconds = 0;

  const persistProgress = (): void => {
    saveManager.save({
      version: 1,
      x: player.x,
      y: player.y,
      facing: player.facing,
      jumps: player.jumps,
      falls: player.falls,
      elapsedSeconds,
    });
  };

  const player = new Player(
    spawnX,
    spawnY,
    knightSheet,
    sound,
    persistProgress
  );

  // Restore saved progress if available
  const saved = saveManager.load();
  if (saved) {
    player.x = saved.x;
    player.y = saved.y;
    player.facing = saved.facing;
    player.jumps = saved.jumps;
    player.falls = saved.falls;
    elapsedSeconds = saved.elapsedSeconds;
  }
  camera.follow(player.centerY);

  const resetRun = (): void => {
    saveManager.clear();
    player.reset(spawnX, spawnY);
    elapsedSeconds = 0;
    camera.follow(player.centerY);
    screen = 'playing';
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyM') {
      sound.toggleMute();
    } else if (e.code === 'KeyR' && screen !== 'title') {
      resetRun();
    }
  });

  const update = (dt: number): void => {
    input.update();

    if (screen === 'title') {
      if (input.wasJustPressed('jump')) {
        screen = 'playing';
      }
      return;
    }

    if (screen === 'victory') {
      return;
    }

    elapsedSeconds += dt;
    player.update(dt, input, tileMap);
    camera.follow(player.centerY);

    if (rectsOverlap(player.getBounds(), SUMMIT_GOAL)) {
      sound.play('victory');
      saveManager.clear();
      screen = 'victory';
    }
  };

  const render = (): void => {
    ctx.fillStyle = '#1a1f2c';
    ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);

    // Draw world behind every screen
    ctx.save();
    ctx.translate(0, -camera.y);
    tileMap.render(ctx, camera.y);
    drawSummitCrown(ctx);
    player.render(ctx);
    ctx.restore();

    if (screen === 'playing') {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '10px monospace';
      ctx.fillText(
        `FL ${camera.floorNumber}/${tileMap.totalScreens} | TIME ${formatTime(elapsedSeconds)} | JUMPS ${player.jumps} | FALLS ${player.falls}`,
        20,
        24
      );
      return;
    }

    // Semi-transparent overlay for Title and Victory screens
    ctx.fillStyle = 'rgba(13, 15, 20, 0.78)';
    ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);

    ctx.textAlign = 'center';
    const cx = GAME_CONFIG.VIRTUAL_WIDTH / 2;

    if (screen === 'title') {
      ctx.fillStyle = '#ecc94b';
      ctx.font = 'bold 28px monospace';
      ctx.fillText('CROWN CLIMB', cx, 120);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px monospace';
      ctx.fillText('A / D or Arrows: Move   |   SPACE: Hold to Jump', cx, 165);
      ctx.fillText('M: Mute Audio   |   R: Reset Run', cx, 185);

      ctx.fillStyle = '#68d391';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(
        saved ? 'PRESS SPACE TO CONTINUE' : 'PRESS SPACE TO START',
        cx,
        235
      );
    } else if (screen === 'victory') {
      ctx.fillStyle = '#ecc94b';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('SUMMIT REACHED!', cx, 115);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '13px monospace';
      ctx.fillText(`TIME:  ${formatTime(elapsedSeconds)}`, cx, 165);
      ctx.fillText(`JUMPS: ${player.jumps}`, cx, 188);
      ctx.fillText(`FALLS: ${player.falls}`, cx, 211);

      ctx.fillStyle = '#68d391';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('PRESS R TO PLAY AGAIN', cx, 260);
    }

    ctx.textAlign = 'left';
  };

  const loop = new GameLoop(update, render);
  loop.start();
}

bootstrap();