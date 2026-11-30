import { GAME_CONFIG } from '../config/constants';

export class SceneryRenderer {
  public render(
    ctx: CanvasRenderingContext2D,
    floorNumber: number,
    time: number
  ): void {
    const W = GAME_CONFIG.VIRTUAL_WIDTH;
    const H = GAME_CONFIG.VIRTUAL_HEIGHT;

    switch (floorNumber) {
      case 1:
        this.drawDungeon(ctx, W, H, time);
        break;
      case 2:
        this.drawCavern(ctx, W, H, time);
        break;
      case 3:
        this.drawFrostRidge(ctx, W, H, time);
        break;
      case 4:
        this.drawStormPass(ctx, W, H, time);
        break;
      default:
        this.drawStarlitSummit(ctx, W, H, time);
        break;
    }
  }

  private drawDungeon(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#14121d');
    bg.addColorStop(1, '#231f30');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Stone cathedral arches
    for (let x = 44; x < w - 44; x += 96) {
      ctx.fillStyle = '#1b1826';
      ctx.beginPath();
      ctx.roundRect(x, 66, 52, 240, [26, 26, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Flickering wall torches with warm radial glow
    const pulse = Math.sin(time * 12) * 2.5 + Math.cos(time * 19) * 1.5;
    for (const tx of [96, 384]) {
      const glow = ctx.createRadialGradient(tx + 2, 204, 2, tx + 2, 204, 54 + pulse);
      glow.addColorStop(0, 'rgba(246, 173, 85, 0.34)');
      glow.addColorStop(0.5, 'rgba(221, 107, 32, 0.12)');
      glow.addColorStop(1, 'rgba(221, 107, 32, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx + 2, 204, 58, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#744210';
      ctx.fillRect(tx, 210, 4, 15);

      ctx.fillStyle = '#ed8936';
      ctx.beginPath();
      ctx.ellipse(tx + 2, 204 - pulse * 0.2, 3.6, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fefcbf';
      ctx.beginPath();
      ctx.ellipse(tx + 2, 205 - pulse * 0.15, 1.7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawCavern(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f1b22');
    bg.addColorStop(1, '#1c313a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Distant stone pillars
    const pillarGrad = ctx.createLinearGradient(0, 0, 40, 0);
    pillarGrad.addColorStop(0, '#182a33');
    pillarGrad.addColorStop(1, '#243c47');
    ctx.fillStyle = pillarGrad;
    ctx.fillRect(62, 0, 30, h);
    ctx.fillRect(358, 0, 38, h);

    // Hanging moss vines with gentle sway
    ctx.strokeStyle = '#38a169';
    ctx.lineWidth = 2;
    for (const [vx, vh] of [
      [120, 52],
      [136, 32],
      [250, 62],
      [328, 40],
    ]) {
      const sway = Math.sin(time * 1.8 + vx) * 3;
      ctx.beginPath();
      ctx.moveTo(vx, 0);
      ctx.quadraticCurveTo(vx + sway, vh * 0.5, vx + sway * 1.4, vh);
      ctx.stroke();
    }

    // Glowing cavern fireflies
    for (let i = 0; i < 8; i++) {
      const fx = ((i * 67 + Math.sin(time + i) * 14) % (w - 48)) + 24;
      const fy = ((i * 43 + Math.cos(time * 0.8 + i) * 10) % (h - 48)) + 24;
      ctx.fillStyle = 'rgba(154, 230, 180, 0.55)';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawFrostRidge(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#102033');
    bg.addColorStop(1, '#234263');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Distant snowy peaks
    ctx.fillStyle = '#1c334a';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(115, 132);
    ctx.lineTo(235, h);
    ctx.lineTo(355, 112);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Snow caps
    ctx.fillStyle = 'rgba(235, 248, 255, 0.78)';
    ctx.beginPath();
    ctx.moveTo(91, 178);
    ctx.lineTo(115, 132);
    ctx.lineTo(140, 178);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(328, 162);
    ctx.lineTo(355, 112);
    ctx.lineTo(382, 162);
    ctx.closePath();
    ctx.fill();

    // Gently falling background snowflakes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (let i = 0; i < 24; i++) {
      const sx = (i * 59 + time * (10 + (i % 4) * 4)) % w;
      const sy = (i * 37 + time * (18 + (i % 3) * 6)) % h;
      ctx.beginPath();
      ctx.arc(sx, sy, 1 + (i % 2) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawStormPass(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#101422');
    bg.addColorStop(1, '#20283d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle distant sheet lightning flash every ~7 seconds
    const flashCycle = time % 7.3;
    if (flashCycle > 7.12) {
      ctx.fillStyle = 'rgba(190, 227, 248, 0.12)';
      ctx.fillRect(0, 0, w, h);
    }

    // Layered drifting storm clouds
    const drift = (time * 16) % (w + 150);
    for (const [cx, cy, cw] of [
      [30, 58, 125],
      [220, 128, 155],
      [370, 44, 110],
    ]) {
      const x = ((cx + drift) % (w + 150)) - 150;
      ctx.fillStyle = 'rgba(42, 52, 78, 0.72)';
      ctx.beginPath();
      ctx.roundRect(x, cy, cw, 22, 11);
      ctx.roundRect(x + 18, cy - 11, cw - 36, 16, 8);
      ctx.fill();
    }
  }

  private drawStarlitSummit(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b18');
    bg.addColorStop(0.6, '#101a35');
    bg.addColorStop(1, '#1a2847');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Moon halo
    const moonGlow = ctx.createRadialGradient(390, 72, 18, 390, 72, 78);
    moonGlow.addColorStop(0, 'rgba(254, 252, 191, 0.35)');
    moonGlow.addColorStop(1, 'rgba(254, 252, 191, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(390, 72, 78, 0, Math.PI * 2);
    ctx.fill();

    // Moon body
    ctx.fillStyle = '#fefcbf';
    ctx.beginPath();
    ctx.arc(390, 72, 24, 0, Math.PI * 2);
    ctx.fill();

    // Soft moon craters
    ctx.fillStyle = 'rgba(214, 198, 130, 0.45)';
    ctx.beginPath();
    ctx.arc(383, 66, 4.5, 0, Math.PI * 2);
    ctx.arc(398, 78, 3.2, 0, Math.PI * 2);
    ctx.arc(387, 81, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Twinkling starfield
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 89 + 23) % (w - 32)) + 16;
      const sy = ((i * 53 + 17) % (h - 60)) + 16;
      const alpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2.6 + i * 1.7));
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 5 === 0 ? 1.4 : 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}