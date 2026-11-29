import './style.css'
import { GAME_CONFIG } from './config/constants'

function initCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}{
  const canvas = document.getElementById('game-canvas');
  if(!(canvas instanceof HTMLCanvasElement)){
    throw new Error('Fatal: #game-canvas element not found.')
  }

  canvas.width = GAME_CONFIG.VIRTUAL_WIDTH;
  canvas.height = GAME_CONFIG.VIRTUAL_HEIGHT;

  const ctx = canvas.getContext('2d');
  if(!ctx){
    throw new Error('Fatal: 2D rendering context unavailable.');
  }

  // Keep pixel art sharp when scaling or drawing sprites
  ctx.imageSmoothingEnabled = false;

  return { canvas, ctx };
}

function bootstrap(): void {
  const { ctx } = initCanvas();

  // Phase 1 sanity check: draw a centered 16x24 placeholder block
  ctx.fillStyle = '#1a1f2c';
  ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);

  ctx.fillStyle = '#4fd1c5';
  ctx.fillRect(
    GAME_CONFIG.VIRTUAL_WIDTH / 2 - 8,
    GAME_CONFIG.VIRTUAL_HEIGHT / 2 - 12,
    16,
    24
  );
}

bootstrap();