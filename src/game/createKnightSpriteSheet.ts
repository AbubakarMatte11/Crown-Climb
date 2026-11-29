import { SpriteSheet } from '../engine/SpriteSheet';

/**
 * Generates an 8-frame 24x24 horizontal spritesheet in memory:
 * 0: idle | 1: walkA | 2: walkB | 3: charge
 * 4: jump | 5: fall  | 6: bounce | 7: splat
 */
export function createKnightSpriteSheet(): SpriteSheet {
  const frameSize = 24;
  const frameCount = 8;
  const canvas = document.createElement('canvas');
  canvas.width = frameSize * frameCount;
  canvas.height = frameSize;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Fatal: Unable to create offscreen spritesheet context.');
  }

  const drawKnight = (
    frame: number,
    yOffset: number,
    legSpread: number,
    squat = false,
    armsUp = false,
    dizzy = false
  ): void => {
    const ox = frame * frameSize;

    // Red cape behind body
    ctx.fillStyle = '#c53030';
    ctx.fillRect(ox + 4, yOffset + (squat ? 11 : 9), 5, squat ? 8 : 10);

    // Gold crown
    ctx.fillStyle = '#ecc94b';
    ctx.fillRect(ox + 8, yOffset + 1, 8, 2);
    ctx.fillRect(ox + 8, yOffset, 2, 2);
    ctx.fillRect(ox + 11, yOffset, 2, 2);
    ctx.fillRect(ox + 14, yOffset, 2, 2);

    // Steel helmet
    ctx.fillStyle = '#cbd5e0';
    ctx.fillRect(ox + 7, yOffset + 3, 10, 7);

    // Dark visor slit (right-facing)
    ctx.fillStyle = dizzy ? '#fc8181' : '#1a202c';
    ctx.fillRect(ox + 11, yOffset + 5, 6, 3);

    // Blue tunic body
    ctx.fillStyle = '#3182ce';
    const bodyHeight = squat ? 6 : 8;
    ctx.fillRect(ox + 8, yOffset + 10, 8, bodyHeight);

    // Raised arms when jumping or bouncing
    if (armsUp) {
      ctx.fillStyle = '#cbd5e0';
      ctx.fillRect(ox + 15, yOffset + 6, 3, 5);
    }

    // Boots / legs
    ctx.fillStyle = '#2d3748';
    const legY = yOffset + 10 + bodyHeight;
    ctx.fillRect(ox + 8 - legSpread, legY, 3, 24 - legY);
    ctx.fillRect(ox + 13 + legSpread, legY, 3, 24 - legY);
  };

  // Frame 0: Idle
  drawKnight(0, 2, 0);
  // Frame 1: Walk A
  drawKnight(1, 1, 2);
  // Frame 2: Walk B
  drawKnight(2, 2, 0);
  // Frame 3: Charge squat
  drawKnight(3, 6, 1, true);
  // Frame 4: Jump rising
  drawKnight(4, 1, 1, false, true);
  // Frame 5: Falling
  drawKnight(5, 2, 2, false, true);
  // Frame 6: Wall bounce (dizzy visor)
  drawKnight(6, 2, 1, false, true, true);

  // Frame 7: Splat (flat pancake faceplant)
  const ox = 7 * frameSize;
  ctx.fillStyle = '#c53030';
  ctx.fillRect(ox + 2, 17, 10, 4);
  ctx.fillStyle = '#3182ce';
  ctx.fillRect(ox + 6, 18, 12, 4);
  ctx.fillStyle = '#cbd5e0';
  ctx.fillRect(ox + 14, 16, 8, 6);
  ctx.fillStyle = '#ecc94b';
  ctx.fillRect(ox + 20, 15, 2, 5);
  ctx.fillStyle = '#2d3748';
  ctx.fillRect(ox + 2, 20, 4, 4);

  return new SpriteSheet(canvas, frameSize, frameSize);
}