import './style.css';
import { GAME_CONFIG } from './config/constants';
import { GameLoop } from './engine/GameLoop';
import { InputManager } from './engine/InputManager';
import { Player } from './game/Player';
import type { Rect } from './game/types';

const TEST_SOLIDS: readonly Rect[] = [
  // Room boundaries (16px thick walls and floor)
  { x: 0, y: 344, width: 480, height: 16 }, // Floor
  { x: 0, y: 0, width: 16, height: 360 }, // Left wall
  { x: 464, y: 0, width: 16, height: 360 }, // Right wall
  { x: 0, y: 0, width: 480, height: 16 }, // Ceiling

  // Graybox test platforms to climb and drop from
  { x: 80, y: 264, width: 112, height: 16 }, // Platform 1 (low-left)
  { x: 272, y: 192, width: 128, height: 16 }, // Platform 2 (mid-right)
  { x: 64, y: 112, width: 128, height: 16 }, // Platform 3 (high-left, drop to floor = splat!)
];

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
  const player = new Player(232, 320);

  const update = (dt: number): void => {
    input.update();
    player.update(dt, input, TEST_SOLIDS);
  };

  const render = (): void => {
    // Background
    ctx.fillStyle = '#1a1f2c';
    ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);

    // Platforms
    ctx.fillStyle = '#4a5568';
    for (const solid of TEST_SOLIDS) {
      ctx.fillRect(solid.x, solid.y, solid.width, solid.height);
    }

    // Player
    player.render(ctx);

    // Lightweight debug HUD
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '10px monospace';
    ctx.fillText(
      `STATE: ${player.state.toUpperCase()} | CHARGE: ${Math.round(player.chargeRatio * 100)}%`,
      24,
      30
    );
  };

  const loop = new GameLoop(update, render);
  loop.start();
}

bootstrap();