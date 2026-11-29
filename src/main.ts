import './style.css';
import { GAME_CONFIG } from './config/constants';
import { GameLoop } from './engine/GameLoop';
import { InputManager } from './engine/InputManager';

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

  // Temporary Phase 2 test block (replaced by Player class in Phase 3)
  const box = {
    x: GAME_CONFIG.VIRTUAL_WIDTH / 2 - 8,
    y: GAME_CONFIG.VIRTUAL_HEIGHT / 2 - 12,
    width: 16,
    height: 24,
    speed: 120, // pixels per second
    flashTimer: 0,
  };

  const update = (dt: number): void => {
    input.update();

    if (input.isDown('left')) {
      box.x -= box.speed * dt;
    }
    if (input.isDown('right')) {
      box.x += box.speed * dt;
    }

    // Keep inside screen bounds
    box.x = Math.max(0, Math.min(GAME_CONFIG.VIRTUAL_WIDTH - box.width, box.x));

    if (input.wasJustPressed('jump')) {
      console.log('Jump charge started');
    }
    if (input.wasJustReleased('jump')) {
      console.log('Jump released!');
      box.flashTimer = 0.2;
    }

    if (box.flashTimer > 0) {
      box.flashTimer = Math.max(0, box.flashTimer - dt);
    }
  };

  const render = (): void => {
    ctx.fillStyle = '#1a1f2c';
    ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);

    if (box.flashTimer > 0) {
      ctx.fillStyle = '#68d391'; // green flash on release
    } else if (input.isDown('jump')) {
      ctx.fillStyle = '#f6ad55'; // amber while holding jump
    } else {
      ctx.fillStyle = '#4fd1c5'; // default teal
    }

    ctx.fillRect(Math.round(box.x), Math.round(box.y), box.width, box.height);
  };

  const loop = new GameLoop(update, render);
  loop.start();
}

bootstrap();