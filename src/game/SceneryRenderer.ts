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
        this.drawCavern(ctx, W, H);
        break;
      case 3:
        this.drawFrostRidge(ctx, W, H);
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
    ctx.fillStyle = '#1b1924';
    ctx.fillRect(0, 0, w, h);

    // Subtle stone brick arches
    ctx.fillStyle = '#262333';
    for (let x = 48; x < w - 48; x += 96) {
      ctx.fillRect(x, 80, 48, 220);
      ctx.fillRect(x + 8, 64, 32, 16);
    }

    // Flickering wall torches
    const flicker = Math.sin(time * 14) > 0 ? 1 : 0;
    for (const tx of [96, 384]) {
      ctx.fillStyle = '#744210';
      ctx.fillRect(tx, 210, 4, 14);
      ctx.fillStyle = '#ed8936';
      ctx.fillRect(tx - 1, 202 - flicker, 6, 8);
      ctx.fillStyle = '#fefcbf';
      ctx.fillRect(tx + 1, 204 - flicker, 2, 4);
    }
  }

  private drawCavern(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#162229';
    ctx.fillRect(0, 0, w, h);

    // Background stone pillars
    ctx.fillStyle = '#1f313b';
    ctx.fillRect(64, 0, 28, h);
    ctx.fillRect(360, 0, 36, h);

    // Hanging moss vines
    ctx.fillStyle = '#2f855a';
    for (const [vx, vh] of [
      [120, 48],
      [132, 30],
      [250, 56],
      [330, 36],
    ]) {
      ctx.fillRect(vx, 0, 3, vh);
    }
  }

  private drawFrostRidge(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number
  ): void {
    ctx.fillStyle = '#1a2a3a';
    ctx.fillRect(0, 0, w, h);

    // Distant snowy mountain peaks
    ctx.fillStyle = '#243b53';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(120, 140);
    ctx.lineTo(240, h);
    ctx.lineTo(350, 120);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Snow caps
    ctx.fillStyle = '#cbd5e0';
    ctx.beginPath();
    ctx.moveTo(96, 182);
    ctx.lineTo(120, 140);
    ctx.lineTo(144, 182);
    ctx.closePath();
    ctx.fill();
  }

  private drawStormPass(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    ctx.fillStyle = '#171c2b';
    ctx.fillRect(0, 0, w, h);

    // Drifting dark storm clouds
    ctx.fillStyle = '#252d44';
    const drift = Math.floor(time * 12) % (w + 120);
    for (const [cx, cy, cw] of [
      [40, 60, 110],
      [240, 130, 140],
      [380, 45, 95],
    ]) {
      const x = ((cx + drift) % (w + 120)) - 120;
      ctx.fillRect(x, cy, cw, 22);
      ctx.fillRect(x + 16, cy - 10, cw - 32, 12);
    }
  }

  private drawStarlitSummit(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    ctx.fillStyle = '#0b1021';
    ctx.fillRect(0, 0, w, h);

    // Glowing moon
    ctx.fillStyle = '#fefcbf';
    ctx.beginPath();
    ctx.arc(390, 72, 24, 0, Math.PI * 2);
    ctx.fill();

    // Twinkling stars
    for (let i = 0; i < 28; i++) {
      const sx = (i * 89 + 23) % (w - 32) + 16;
      const sy = (i * 53 + 17) % (h - 60) + 16;
      const bright = Math.sin(time * 3 + i) > 0.2;
      ctx.fillStyle = bright ? '#ffffff' : '#4a5568';
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
}