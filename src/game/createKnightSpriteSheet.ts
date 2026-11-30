import { SpriteSheet } from '../engine/SpriteSheet';

/**
 * Generates an 8-frame 4x-HD (96x96 source -> 24x24 logical) spritesheet:
 * 0: idle | 1: walkA | 2: walkB | 3: charge
 * 4: jump | 5: fall  | 6: bounce | 7: splat
 */
export function createKnightSpriteSheet(): SpriteSheet {
  const logicalSize = 24;
  const scale = 4;
  const frameCount = 8;

  const canvas = document.createElement('canvas');
  canvas.width = logicalSize * scale * frameCount;
  canvas.height = logicalSize * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Fatal: Unable to create offscreen spritesheet context.');
  }

  ctx.scale(scale, scale);

  const drawKnight = (
    frame: number,
    yOffset: number,
    legSpread: number,
    squat = false,
    armsUp = false,
    dizzy = false,
    capeBillow = 0
  ): void => {
    const ox = frame * logicalSize;
    ctx.save();
    ctx.translate(ox, 0);

    const bodyH = squat ? 5.8 : 7.6;
    const bodyY = yOffset + 9.8;
    const legY = bodyY + bodyH - 0.4;

    // 1. Flowing crimson cape with shading
    const capeGrad = ctx.createLinearGradient(3, bodyY, 10, bodyY + 11);
    capeGrad.addColorStop(0, '#e53e3e');
    capeGrad.addColorStop(1, '#742a2a');
    ctx.fillStyle = capeGrad;
    ctx.beginPath();
    ctx.moveTo(8.5, bodyY + 0.5);
    ctx.quadraticCurveTo(
      3.5 - capeBillow,
      bodyY + 4,
      3.2 - capeBillow,
      squat ? 20.5 : 21.2
    );
    ctx.lineTo(9.5, squat ? 20 : 20.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 10, 12, 0.55)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // 2. Boots / Armored legs
    const drawBoot = (bx: number): void => {
      const bootH = Math.max(2.6, 23.6 - legY);
      const bootGrad = ctx.createLinearGradient(bx, legY, bx + 3.4, legY);
      bootGrad.addColorStop(0, '#4a5568');
      bootGrad.addColorStop(0.5, '#2d3748');
      bootGrad.addColorStop(1, '#1a202c');
      ctx.fillStyle = bootGrad;
      ctx.beginPath();
      ctx.roundRect(bx, legY, 3.4, bootH, [0.8, 0.8, 1.2, 0.8]);
      ctx.fill();
      // Boot sole highlight
      ctx.fillStyle = '#718096';
      ctx.fillRect(bx + 0.6, legY + 0.6, 1, bootH - 1.4);
    };
    drawBoot(7.6 - legSpread);
    drawBoot(12.6 + legSpread);

    // 3. Royal blue armored tunic & leather belt
    const tunicGrad = ctx.createLinearGradient(7.5, bodyY, 16.5, bodyY + bodyH);
    tunicGrad.addColorStop(0, '#4299e1');
    tunicGrad.addColorStop(0.6, '#2b6cb0');
    tunicGrad.addColorStop(1, '#1a365d');
    ctx.fillStyle = tunicGrad;
    ctx.beginPath();
    ctx.roundRect(7.6, bodyY, 8.8, bodyH, 1.8);
    ctx.fill();
    ctx.strokeStyle = '#1a202c';
    ctx.lineWidth = 0.55;
    ctx.stroke();

    // Belt + gold buckle
    ctx.fillStyle = '#4a2c15';
    ctx.fillRect(7.7, bodyY + bodyH - 2.3, 8.6, 1.5);
    ctx.fillStyle = '#f6d55c';
    ctx.fillRect(11.3, bodyY + bodyH - 2.4, 2, 1.7);

    // Shoulder pauldron
    const pauldronGrad = ctx.createRadialGradient(9.2, bodyY + 1.2, 0.3, 9.2, bodyY + 1.5, 2.8);
    pauldronGrad.addColorStop(0, '#f7fafc');
    pauldronGrad.addColorStop(1, '#718096');
    ctx.fillStyle = pauldronGrad;
    ctx.beginPath();
    ctx.arc(9.4, bodyY + 1.5, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Raised gauntlet arm when jumping/bouncing
    if (armsUp) {
      const armGrad = ctx.createLinearGradient(14.5, yOffset + 5, 18.5, yOffset + 11);
      armGrad.addColorStop(0, '#edf2f7');
      armGrad.addColorStop(1, '#718096');
      ctx.fillStyle = armGrad;
      ctx.beginPath();
      ctx.roundRect(14.8, yOffset + 5.2, 3.2, 5.4, 1.3);
      ctx.fill();
      ctx.strokeStyle = '#1a202c';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }

    // 4. Steel knight helmet with metallic sheen
    const helmGrad = ctx.createLinearGradient(6.8, yOffset + 2.5, 17.5, yOffset + 10.5);
    helmGrad.addColorStop(0, '#f7fafc');
    helmGrad.addColorStop(0.4, '#cbd5e0');
    helmGrad.addColorStop(0.85, '#718096');
    helmGrad.addColorStop(1, '#4a5568');
    ctx.fillStyle = helmGrad;
    ctx.beginPath();
    ctx.roundRect(6.8, yOffset + 2.8, 10.6, 7.6, [2.6, 2.6, 1.8, 1.8]);
    ctx.fill();
    ctx.strokeStyle = '#1a202c';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    // Specular shine on helmet top
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.roundRect(8.0, yOffset + 3.5, 5.2, 1.2, 0.6);
    ctx.fill();

    // Visor slit
    ctx.fillStyle = '#0d1117';
    ctx.beginPath();
    ctx.roundRect(11.0, yOffset + 5.2, 6.2, 2.7, 0.8);
    ctx.fill();

    // Eyes / Dizzy glow inside visor
    if (dizzy) {
      ctx.fillStyle = '#fc8181';
      ctx.beginPath();
      ctx.arc(13.2, yOffset + 6.5, 0.9, 0, Math.PI * 2);
      ctx.arc(15.6, yOffset + 6.5, 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#90cdf4';
      ctx.fillRect(12.6, yOffset + 6.1, 1.2, 0.9);
      ctx.fillRect(15.1, yOffset + 6.1, 1.2, 0.9);
    }

    // 5. Gold Crown with ruby centerpiece
    const crownGrad = ctx.createLinearGradient(8, yOffset, 16, yOffset + 3.2);
    crownGrad.addColorStop(0, '#fefcbf');
    crownGrad.addColorStop(0.5, '#ecc94b');
    crownGrad.addColorStop(1, '#b7791f');
    ctx.fillStyle = crownGrad;
    ctx.beginPath();
    ctx.moveTo(8.0, yOffset + 3.1);
    ctx.lineTo(8.0, yOffset + 0.5);
    ctx.lineTo(10.2, yOffset + 1.9);
    ctx.lineTo(12.0, yOffset + 0.1);
    ctx.lineTo(13.8, yOffset + 1.9);
    ctx.lineTo(16.0, yOffset + 0.5);
    ctx.lineTo(16.0, yOffset + 3.1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#744210';
    ctx.lineWidth = 0.45;
    ctx.stroke();

    // Ruby gem
    ctx.fillStyle = '#e53e3e';
    ctx.beginPath();
    ctx.arc(12.0, yOffset + 2.2, 0.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // Frame 0: Idle
  drawKnight(0, 1.8, 0, false, false, false, 0);
  // Frame 1: Walk A
  drawKnight(1, 1.0, 2.0, false, false, false, 1.2);
  // Frame 2: Walk B
  drawKnight(2, 1.8, 0.4, false, false, false, 0.5);
  // Frame 3: Charge squat
  drawKnight(3, 5.4, 1.2, true, false, false, 0.6);
  // Frame 4: Jump rising
  drawKnight(4, 0.8, 1.0, false, true, false, 1.8);
  // Frame 5: Falling
  drawKnight(5, 1.6, 2.0, false, true, false, 2.2);
  // Frame 6: Wall bounce (dizzy)
  drawKnight(6, 1.6, 1.2, false, true, true, 1.6);

  // Frame 7: Splat (detailed flat faceplant + impact stars)
  ctx.save();
  ctx.translate(7 * logicalSize, 0);
  // Cape spread
  ctx.fillStyle = '#c53030';
  ctx.beginPath();
  ctx.roundRect(1.5, 17.5, 10, 4.2, 2);
  ctx.fill();
  // Tunic
  ctx.fillStyle = '#2b6cb0';
  ctx.beginPath();
  ctx.roundRect(6, 18.2, 11.5, 4.2, 2);
  ctx.fill();
  // Boots sticking out
  ctx.fillStyle = '#2d3748';
  ctx.beginPath();
  ctx.roundRect(1.2, 19.6, 4.6, 3.6, 1.2);
  ctx.fill();
  // Helmet pancake
  const flatHelm = ctx.createLinearGradient(14, 16, 22, 22);
  flatHelm.addColorStop(0, '#edf2f7');
  flatHelm.addColorStop(1, '#718096');
  ctx.fillStyle = flatHelm;
  ctx.beginPath();
  ctx.roundRect(13.8, 16.2, 8.2, 6.2, 2.2);
  ctx.fill();
  ctx.strokeStyle = '#1a202c';
  ctx.lineWidth = 0.5;
  ctx.stroke();
  // Crooked crown
  ctx.fillStyle = '#ecc94b';
  ctx.beginPath();
  ctx.roundRect(20.4, 15.2, 2.2, 5.2, 0.8);
  ctx.fill();
  // Dizzy stars above helmet
  ctx.fillStyle = '#fefcbf';
  ctx.beginPath();
  ctx.arc(16.5, 13.5, 1.1, 0, Math.PI * 2);
  ctx.arc(20.5, 12.2, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return new SpriteSheet(canvas, logicalSize, logicalSize, scale);
}