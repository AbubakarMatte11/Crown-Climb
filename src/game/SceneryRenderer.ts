import { GAME_CONFIG } from '../config/constants';

export class SceneryRenderer {
  /** When true, backgrounds are drawn static (time = 0). */
  public reducedMotion = false;

  public render(
    ctx: CanvasRenderingContext2D,
    floorNumber: number,
    rawTime: number
  ): void {
    const W = GAME_CONFIG.VIRTUAL_WIDTH;
    const H = GAME_CONFIG.VIRTUAL_HEIGHT;
    const time = this.reducedMotion ? 0 : rawTime;

    switch (floorNumber) {
      case 1:
        this.drawWreckedGalleon(ctx, W, H, time);
        break;
      case 2:
        this.drawFrozenBastion(ctx, W, H, time);
        break;
      case 3:
        this.drawSunkenTemple(ctx, W, H, time);
        break;
      case 4:
        this.drawClockworkTower(ctx, W, H, time);
        break;
      case 5:
        this.drawCliffsideVillage(ctx, W, H, time);
        break;
      case 6:
        this.drawStormBridge(ctx, W, H, time);
        break;
      case 7:
        this.drawSnowcapPass(ctx, W, H, time);
        break;
      case 8:
        this.drawBellCathedral(ctx, W, H, time);
        break;
      case 9:
        this.drawCrystalCaverns(ctx, W, H, time);
        break;
      default:
        this.drawSkyGardens(ctx, W, H, time);
        break;
    }
  }

  // ---------------------------------------------------------------------------
  // Shared helpers for the painted floors
  // ---------------------------------------------------------------------------

  /** Static layers cached per key (rendered once at 2x for crispness). */
  private layers = new Map<number, HTMLCanvasElement>();
  private glowSprites = new Map<string, HTMLCanvasElement>();
  private villageLights: number[] = [];

  private cachedLayer(
    ctx: CanvasRenderingContext2D,
    key: number,
    w: number,
    h: number,
    build: (g: CanvasRenderingContext2D) => void
  ): void {
    if (typeof document === 'undefined') {
      build(ctx);
      return;
    }
    let c = this.layers.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = w * 2;
      c.height = h * 2;
      const g = c.getContext('2d');
      if (!g) {
        build(ctx);
        return;
      }
      g.scale(2, 2);
      build(g);
      this.layers.set(key, c);
    }
    ctx.drawImage(c, 0, 0, w, h);
  }

  /** Soft radial glow using a cached sprite (no per-frame gradients). */
  private glow(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    rgb: string,
    alpha: number
  ): void {
    if (typeof document === 'undefined' || alpha <= 0) return;
    let s = this.glowSprites.get(rgb);
    if (!s) {
      s = document.createElement('canvas');
      s.width = s.height = 64;
      const sg = s.getContext('2d');
      if (!sg) return;
      const gr = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, `rgba(${rgb},1)`);
      gr.addColorStop(0.3, `rgba(${rgb},0.45)`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      sg.fillStyle = gr;
      sg.fillRect(0, 0, 64, 64);
      this.glowSprites.set(rgb, s);
    }
    const prev = g.globalAlpha;
    g.globalAlpha = prev * Math.min(1, alpha);
    g.drawImage(s, x - r, y - r, r * 2, r * 2);
    g.globalAlpha = prev;
  }

  private rng(seed: number): () => number {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  private poly(g: CanvasRenderingContext2D, pts: number[], fill: string): void {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath();
    g.fill();
  }

  private line(
    g: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    width: number
  ): void {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }

  private linGrad(
    g: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    stops: [number, string][]
  ): CanvasGradient {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    for (const [o, c] of stops) gr.addColorStop(o, c);
    return gr;
  }

  // ---------------------------------------------------------------------------
  // Floor 1 - Wrecked Galleon (dusk harbour)
  // ---------------------------------------------------------------------------

  private drawWreckedGalleon(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    this.cachedLayer(ctx, 1, w, h, (g) => this.buildGalleon(g, w, h));

    // Lighthouse beam sweeping over the bay
    const sweep = Math.cos(time * 0.7);
    ctx.fillStyle = `rgba(255, 228, 160, ${0.04 + 0.09 * Math.abs(sweep)})`;
    ctx.beginPath();
    ctx.moveTo(50, 94);
    ctx.lineTo(50 + sweep * 118, 84);
    ctx.lineTo(50 + sweep * 118, 104);
    ctx.closePath();
    ctx.fill();
    this.glow(ctx, 50, 94, 14 + Math.abs(sweep) * 6, '255,220,150', 0.8);

    // Wave glints on the sea band
    for (let i = 0; i < 28; i++) {
      const gx = (i * 97.3 + time * (4 + (i % 3) * 2)) % w;
      const gy = 236 + ((i * 37) % 64);
      if (gx > 360 && gx < 464) continue;
      if (gy > 254 && gx > 106) continue;
      const a = 0.12 + 0.45 * (0.5 + 0.5 * Math.sin(time * 2.2 + i * 1.9));
      ctx.fillStyle = `rgba(255, 205, 150, ${a})`;
      ctx.fillRect(gx, gy, 3 + (i % 4) * 2, 1);
    }

    // Tattered sails (in front of the masts, behind the yardarm tiles)
    this.sail(ctx, 116, 236, 208, 254, time, 0);
    this.sail(ctx, 132, 236, 128, 178, time, 1);
    this.sail(ctx, 344, 410, 92, 150, time, 2);
    this.sail(ctx, 308, 428, 176, 214, time, 3);

    // Torn flags at the mast heads
    this.flag(ctx, 184, 62, time, '#8e2430');
    this.flag(ctx, 376, 4, time + 1.3, '#7a1f2b');

    // Lanterns: stern + dock
    const flick = 0.85 + 0.15 * Math.sin(time * 9) * Math.cos(time * 5.3);
    this.glow(ctx, 452, 184, 30, '255,170,80', 0.75 * flick);
    ctx.fillStyle = '#1e110d';
    ctx.fillRect(448, 178, 9, 2);
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(449, 180, 7, 8);
    this.glow(ctx, 31, 241, 26, '255,170,80', 0.7 * flick);
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(28, 238, 6, 7);

    // Gulls
    ctx.strokeStyle = '#1b0f22';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const gx = ((time * (14 + i * 3) + i * 150) % 560) - 40;
      const gy = 38 + i * 24 + Math.sin(time * 1.5 + i * 2) * 6;
      const f = Math.sin(time * 7 + i * 1.3) * 3;
      ctx.moveTo(gx - 6, gy - f);
      ctx.quadraticCurveTo(gx - 3, gy - 2, gx, gy);
      ctx.quadraticCurveTo(gx + 3, gy - 2, gx + 6, gy - f);
    }
    ctx.stroke();
  }

  private buildGalleon(g: CanvasRenderingContext2D, w: number, h: number): void {
    // Dusk sky
    g.fillStyle = this.linGrad(g, 0, 0, 0, 232, [
      [0, '#120a24'],
      [0.35, '#2a173f'],
      [0.62, '#5e2a4d'],
      [0.85, '#b4544a'],
      [1, '#f2a055'],
    ]);
    g.fillRect(0, 0, w, 232);
    const r = this.rng(11);
    for (let i = 0; i < 45; i++) {
      g.fillStyle = `rgba(255, 236, 220, ${0.2 + r() * 0.5})`;
      g.fillRect(Math.floor(r() * w), Math.floor(r() * 110), 1, 1);
    }

    // Setting sun
    this.glow(g, 318, 228, 150, '255,170,90', 0.55);
    g.fillStyle = '#ffd890';
    g.beginPath();
    g.arc(318, 232, 24, Math.PI, 0);
    g.fill();

    // Cloud streaks with warm undersides
    const clouds = [
      [60, 70, 120, 7],
      [250, 50, 160, 6],
      [400, 96, 140, 8],
      [150, 140, 180, 6],
      [330, 168, 190, 5],
      [40, 192, 140, 4],
    ];
    for (const [cx, cy, cw, ch] of clouds) {
      g.fillStyle = 'rgba(58, 24, 58, 0.6)';
      g.beginPath();
      g.ellipse(cx, cy, cw / 2, ch, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 150, 110, 0.22)';
      g.beginPath();
      g.ellipse(cx + 6, cy + ch * 0.6, cw / 2 - 10, 2, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Distant cliffs and headland with lighthouse
    this.poly(g, [352, 232, 376, 220, 404, 212, 432, 204, 456, 200, 480, 196, 480, 232], '#3b1d42');
    this.poly(g, [0, 140, 18, 132, 40, 128, 62, 132, 80, 146, 100, 170, 122, 198, 146, 224, 160, 232, 0, 232], '#24122f');
    g.strokeStyle = 'rgba(255, 150, 110, 0.16)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(62, 133);
    g.lineTo(80, 147);
    g.lineTo(100, 171);
    g.lineTo(122, 199);
    g.lineTo(146, 225);
    g.moveTo(30, 160);
    g.lineTo(52, 168);
    g.moveTo(70, 190);
    g.lineTo(96, 200);
    g.stroke();
    this.poly(g, [44, 130, 56, 130, 54, 100, 46, 100], '#1a0d24');
    g.fillStyle = 'rgba(255, 220, 200, 0.18)';
    g.fillRect(46, 108, 8, 3);
    g.fillRect(45, 118, 10, 3);
    g.fillStyle = '#1a0d24';
    g.fillRect(43, 98, 14, 3);
    g.fillStyle = '#ffe2a0';
    g.fillRect(46, 90, 8, 8);
    this.poly(g, [44, 90, 56, 90, 50, 82], '#1a0d24');

    // Calm sea
    g.fillStyle = this.linGrad(g, 0, 232, 0, h, [
      [0, '#6a3350'],
      [0.3, '#33203f'],
      [1, '#110b1f'],
    ]);
    g.fillRect(0, 232, w, h - 232);
    for (let y = 234; y < 300; y += 3) {
      const k = (y - 234) / 66;
      g.fillStyle = `rgba(255, 196, 120, ${0.4 * (1 - k)})`;
      const ww = 34 * (1 - k * 0.6) + (y % 2) * 6;
      g.fillRect(318 - ww / 2 + Math.sin(y) * 4, y, ww, 1);
    }
    g.fillStyle = 'rgba(255, 210, 150, 0.55)';
    g.fillRect(0, 231, w, 1);

    // Dock (left)
    g.fillStyle = '#2e1c1f';
    g.fillRect(14, 292, 120, 6);
    g.fillStyle = 'rgba(255, 170, 110, 0.35)';
    g.fillRect(14, 292, 120, 1);
    g.fillStyle = 'rgba(0, 0, 0, 0.35)';
    for (let x = 18; x < 134; x += 9) g.fillRect(x, 293, 1, 5);
    g.fillStyle = '#1e1216';
    for (const px of [18, 44, 70, 96, 122]) g.fillRect(px, 298, 6, 38);
    this.line(g, 24, 304, 44, 330, 'rgba(30, 18, 22, 0.9)', 2);
    this.line(g, 50, 304, 70, 330, 'rgba(30, 18, 22, 0.9)', 2);
    // Barrel and rope coil on the dock
    g.fillStyle = '#3a2420';
    g.fillRect(98, 276, 14, 16);
    g.fillStyle = '#1e1216';
    g.fillRect(98, 280, 14, 1.5);
    g.fillRect(98, 287, 14, 1.5);
    g.strokeStyle = '#5a3e2c';
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(62, 289, 7, 3, 0, 0, Math.PI * 2);
    g.ellipse(62, 288, 4, 2, 0, 0, Math.PI * 2);
    g.stroke();
    // Lamp post
    g.fillStyle = '#1d1216';
    g.fillRect(30, 244, 3, 48);
    g.fillRect(26, 236, 10, 2);
    g.fillRect(26, 236, 1.5, 10);
    g.fillRect(34.5, 236, 1.5, 10);

    // Rigging (behind the masts)
    const rope = 'rgba(30, 16, 24, 0.85)';
    this.line(g, 184, 98, 38, 226, rope, 1);
    this.line(g, 184, 98, 376, 60, rope, 1);
    this.line(g, 376, 30, 458, 208, rope, 1);
    this.line(g, 184, 112, 116, 196, rope, 1);
    this.line(g, 184, 112, 238, 196, rope, 1);
    const shroud = (tx: number, ty: number, bx: number[], by: number) => {
      for (const x of bx) this.line(g, tx, ty, x, by, rope, 1);
      for (let t = 0.3; t < 0.95; t += 0.08) {
        const ax = tx + (bx[0] - tx) * t;
        const bxx = tx + (bx[bx.length - 1] - tx) * t;
        this.line(g, ax, ty + (by - ty) * t, bxx, ty + (by - ty) * t, 'rgba(30, 16, 24, 0.55)', 0.8);
      }
    };
    shroud(184, 104, [134, 146, 158], 262);
    shroud(184, 104, [214, 226, 238], 262);
    shroud(376, 86, [398, 410, 422], 212);
    shroud(376, 86, [330, 342, 354], 262);

    // Bowsprit
    this.line(g, 130, 262, 38, 226, '#24140f', 5);
    this.line(g, 96, 249, 92, 268, '#24140f', 2);
    this.line(g, 92, 268, 130, 272, 'rgba(30, 16, 24, 0.85)', 1);

    // Hull silhouette (tiles cover the core; edges peek out)
    this.poly(
      g,
      [108, 256, 126, 264, 368, 264, 368, 214, 456, 206, 462, 238, 458, 300, 450, 336, 138, 336, 130, 312, 118, 284],
      '#2a1814'
    );
    for (let y = 270; y < 336; y += 7) this.line(g, 110, y, 462, y, 'rgba(70, 40, 30, 0.5)', 1);
    g.strokeStyle = 'rgba(255, 170, 100, 0.5)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(108, 256);
    g.lineTo(126, 264);
    g.lineTo(368, 264);
    g.moveTo(368, 214);
    g.lineTo(456, 206);
    g.stroke();
    this.line(g, 462, 238, 458, 300, 'rgba(255, 150, 90, 0.3)', 1);
    this.poly(g, [102, 248, 112, 251, 114, 262, 105, 262], '#3a2018');

    // Railings
    g.fillStyle = '#24140f';
    g.fillRect(128, 254, 240, 2);
    for (let x = 130; x < 368; x += 8) g.fillRect(x, 256, 1.5, 8);
    g.fillRect(368, 196, 90, 2);
    for (let x = 370; x < 456; x += 8) g.fillRect(x, 198, 1.5, 10);
    // Stern castle with lit windows
    this.poly(g, [436, 206, 460, 206, 464, 184, 440, 188], '#2a1814');
    g.fillStyle = '#ffcf7a';
    g.fillRect(446, 193, 3, 5);
    g.fillRect(453, 192, 3, 5);
    g.fillStyle = '#24140f';
    g.fillRect(451, 168, 2, 12);

    // Main mast
    g.fillStyle = this.linGrad(g, 177, 0, 191, 0, [
      [0, '#1e110d'],
      [0.45, '#5c3a26'],
      [1, '#1e110d'],
    ]);
    g.fillRect(177, 92, 14, 180);
    g.fillStyle = '#120a08';
    for (const y of [140, 172, 222, 246]) g.fillRect(176, y, 16, 3);
    g.fillStyle = '#1e110d';
    g.fillRect(174, 88, 20, 6);

    // Mizzen mast
    g.fillStyle = this.linGrad(g, 369, 0, 383, 0, [
      [0, '#1e110d'],
      [0.45, '#5c3a26'],
      [1, '#1e110d'],
    ]);
    g.fillRect(369, 24, 14, 200);
    g.fillStyle = '#120a08';
    for (const y of [36, 120, 196]) g.fillRect(368, y, 16, 3);
    g.fillStyle = '#1e110d';
    g.fillRect(366, 20, 20, 5);
    // Mizzen topsail yard
    g.fillStyle = '#2a1814';
    g.fillRect(334, 86, 86, 4);
    g.fillStyle = 'rgba(255, 170, 100, 0.4)';
    g.fillRect(334, 86, 86, 1);
    // Crow's nest basket under the row-3 ledge
    this.poly(g, [338, 64, 430, 64, 420, 84, 348, 84], '#33201a');
    g.fillStyle = 'rgba(0, 0, 0, 0.4)';
    for (let x = 342; x < 426; x += 6) g.fillRect(x, 66, 1, 17);
    g.fillStyle = '#4a2e22';
    g.fillRect(336, 64, 96, 4);
    g.fillStyle = 'rgba(255, 170, 100, 0.35)';
    g.fillRect(336, 67, 96, 1);
    g.fillStyle = '#24140f';
    g.fillRect(346, 82, 76, 2);
  }

  private sail(
    g: CanvasRenderingContext2D,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    time: number,
    seed: number
  ): void {
    const b = Math.sin(time * 1.2 + seed * 1.7) * 2.5;
    const jag = [0, 6, 2, 9, 3, 12, 1, 7, 4, 10, 2, 5];
    const n = 12;
    const sc = (y1 - y0) / 50;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y0);
    g.quadraticCurveTo(x1 + 4 + b, (y0 + y1) / 2, x1 - 2 + b * 0.6, y1);
    for (let i = n; i >= 0; i--) {
      const x = x0 + ((x1 - x0) * i) / n + b * 0.6;
      const j = i % 2 === 1 ? jag[(i + seed * 3) % jag.length] * sc : 0;
      g.lineTo(x, y1 - j + Math.sin(time * 2 + i + seed) * 0.8);
    }
    g.quadraticCurveTo(x0 - 4 + b, (y0 + y1) / 2, x0, y0);
    g.closePath();
    g.fillStyle = '#d9c7a1';
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = 'rgba(255, 200, 140, 0.3)';
    g.fillRect(x0 - 8, y0, x1 - x0 + 16, 5);
    g.fillStyle = 'rgba(90, 50, 60, 0.3)';
    g.fillRect(x0 - 8, y0 + (y1 - y0) * 0.62, x1 - x0 + 16, y1 - y0);
    g.fillStyle = 'rgba(60, 30, 50, 0.25)';
    g.fillRect(x0 - 8, y0, 12 + b, y1 - y0 + 4);
    g.fillStyle = 'rgba(120, 90, 70, 0.35)';
    for (let x = x0 + 14; x < x1; x += 14) g.fillRect(x, y0, 1, y1 - y0);
    // A rip
    const rx = x0 + (x1 - x0) * (0.3 + 0.15 * seed);
    this.poly(g, [rx, y0 + 10, rx + 8, y0 + 16, rx + 3, y0 + 26, rx - 2, y0 + 18], 'rgba(40, 20, 40, 0.7)');
    g.restore();
  }

  private flag(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    time: number,
    color: string
  ): void {
    g.fillStyle = '#2a1812';
    g.fillRect(px - 1, py, 2, 30);
    const L = 30;
    const wave = (i: number) => Math.sin(time * 4 - i * 0.9) * (i * 0.5);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(px + 1, py + 1);
    for (let i = 1; i <= 6; i++) g.lineTo(px + 1 + (L * i) / 6, py + 1 + wave(i));
    const ex = px + 1 + L;
    const ey = py + 1 + wave(6);
    g.lineTo(ex - 5, ey + 3);
    g.lineTo(ex - 1, ey + 6);
    g.lineTo(ex - 6, ey + 9);
    for (let i = 5; i >= 0; i--) g.lineTo(px + 1 + (L * i) / 6, py + 11 + wave(i));
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(0, 0, 0, 0.3)';
    g.fillRect(px + 12, py + 4 + wave(2), 3, 3);
  }

  // ---------------------------------------------------------------------------
  // Floor 2 - Frozen Bastion
  // ---------------------------------------------------------------------------

  private drawFrozenBastion(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    this.cachedLayer(ctx, 2, w, h, (g) => this.buildBastion(g, w, h));

    this.glow(ctx, 240, 70, 90, '150,200,255', 0.22 + 0.08 * Math.sin(time * 0.8));
    this.cage(ctx, 340, 120, 40, 70, time, 0, true);
    this.cage(ctx, 90, 70, 32, 48, time, 2.1, false);

    // Slow falling snow
    for (let i = 0; i < 60; i++) {
      const x = (i * 53.7 + Math.sin(time * 0.6 + i) * 10 + time * 6 + w) % w;
      const y = (i * 31.3 + time * (14 + (i % 5) * 4)) % h;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(235, 245, 255, 0.75)' : 'rgba(200, 225, 255, 0.45)';
      const s = i % 3 === 0 ? 2 : 1;
      ctx.fillRect(x, y, s, s);
    }
  }

  private buildBastion(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = this.linGrad(g, 0, 0, 0, h, [
      [0, '#071021'],
      [0.5, '#0e2040'],
      [1, '#0a172c'],
    ]);
    g.fillRect(0, 0, w, h);

    // Brick texture
    const r = this.rng(22);
    g.lineWidth = 1;
    for (let row = 0, y = 0; y < h; row++, y += 14) {
      const off = row % 2 ? 0 : -16;
      for (let x = off; x < w; x += 32) {
        const v = r();
        if (v < 0.25) {
          g.fillStyle = 'rgba(140, 180, 240, 0.05)';
          g.fillRect(x + 1, y + 1, 30, 12);
        } else if (v > 0.85) {
          g.fillStyle = 'rgba(0, 0, 0, 0.18)';
          g.fillRect(x + 1, y + 1, 30, 12);
        }
        g.strokeStyle = 'rgba(150, 190, 240, 0.08)';
        g.strokeRect(x + 0.5, y + 0.5, 32, 14);
      }
    }

    // Frost glow
    this.glow(g, 240, 200, 240, '120,190,255', 0.16);

    // High arched window with a light shaft
    this.poly(g, [212, 70, 268, 70, 372, 352, 228, 352], 'rgba(150, 200, 255, 0.05)');
    g.fillStyle = this.linGrad(g, 0, 24, 0, 112, [
      [0, '#4a78a8'],
      [1, '#162a48'],
    ]);
    g.beginPath();
    g.moveTo(212, 112);
    g.lineTo(212, 52);
    g.arc(240, 52, 28, Math.PI, 0);
    g.lineTo(268, 112);
    g.closePath();
    g.fill();
    g.strokeStyle = '#0a1424';
    g.lineWidth = 4;
    g.stroke();
    this.line(g, 240, 24, 240, 112, 'rgba(10, 20, 35, 0.9)', 3);
    this.line(g, 212, 72, 268, 72, 'rgba(10, 20, 35, 0.9)', 3);
    this.line(g, 212, 92, 268, 92, 'rgba(10, 20, 35, 0.9)', 3);
    g.fillStyle = 'rgba(220, 240, 255, 0.35)';
    g.fillRect(214, 104, 52, 8);

    // Stone pillars
    for (const px of [136, 344]) {
      g.fillStyle = '#0a1528';
      g.fillRect(px, 0, 20, h);
      g.fillStyle = 'rgba(140, 190, 255, 0.12)';
      g.fillRect(px, 0, 2, h);
      g.fillStyle = '#0c1a30';
      g.fillRect(px - 4, 0, 28, 10);
      g.fillStyle = 'rgba(220, 240, 255, 0.25)';
      g.fillRect(px - 4, 10, 28, 2);
    }

    // Iron girders echoing the diagonal slope
    const girder = (x1: number, y1: number, x2: number, y2: number) => {
      this.line(g, x1, y1, x2, y2, '#0d131d', 12);
      this.line(g, x1 - 4, y1 - 4, x2 - 4, y2 - 4, 'rgba(150, 190, 240, 0.16)', 1);
      const len = Math.hypot(x2 - x1, y2 - y1);
      g.fillStyle = 'rgba(170, 200, 240, 0.25)';
      for (let d = 10; d < len; d += 18) {
        const t = d / len;
        g.fillRect(x1 + (x2 - x1) * t - 1, y1 + (y2 - y1) * t - 1, 2, 2);
      }
    };
    girder(20, 360, 320, 60);
    girder(220, 370, 500, 90);
    girder(250, 20, 480, 250);
    g.fillStyle = '#0c121b';
    g.fillRect(0, 134, w, 8);
    g.fillStyle = 'rgba(170, 200, 240, 0.2)';
    for (let x = 6; x < w; x += 16) g.fillRect(x, 137, 2, 2);

    // Frozen banners
    for (const bx of [176, 280]) {
      g.fillStyle = '#1a1a22';
      g.fillRect(bx - 4, 10, 32, 3);
      this.poly(g, [bx, 13, bx + 24, 13, bx + 24, 92, bx + 12, 82, bx, 92], '#4a1a32');
      g.strokeStyle = 'rgba(200, 160, 90, 0.35)';
      g.lineWidth = 1;
      g.strokeRect(bx + 3, 17, 18, 60);
      this.poly(g, [bx + 6, 46, bx + 9, 38, bx + 12, 44, bx + 15, 38, bx + 18, 46], 'rgba(210, 170, 90, 0.55)');
      g.fillStyle = 'rgba(210, 235, 255, 0.35)';
      g.fillRect(bx, 13, 24, 6);
      g.fillStyle = 'rgba(200, 230, 255, 0.14)';
      g.fillRect(bx + 7, 19, 1, 60);
      g.fillRect(bx + 16, 19, 1, 58);
      this.poly(g, [bx - 1, 92, bx + 2, 92, bx + 0.5, 100], 'rgba(190, 225, 255, 0.6)');
      this.poly(g, [bx + 22, 92, bx + 25, 92, bx + 23.5, 102], 'rgba(190, 225, 255, 0.6)');
    }

    // Icicles along the top edge
    g.fillStyle = 'rgba(220, 240, 255, 0.3)';
    g.fillRect(0, 0, w, 4);
    let x = 8;
    while (x < w - 8) {
      const len = 5 + r() * 20;
      const wd = 3 + r() * 4;
      this.poly(g, [x, 0, x + wd, 0, x + wd / 2, len], 'rgba(190, 225, 255, 0.55)');
      g.fillStyle = 'rgba(255, 255, 255, 0.5)';
      g.fillRect(x + 1, 2, 1, len * 0.5);
      x += wd + 2 + r() * 8;
    }

    // Frost mist on the floor
    g.fillStyle = this.linGrad(g, 0, 280, 0, h, [
      [0, 'rgba(180, 220, 255, 0)'],
      [1, 'rgba(180, 220, 255, 0.16)'],
    ]);
    g.fillRect(0, 280, w, h - 280);
  }

  private cage(
    g: CanvasRenderingContext2D,
    px: number,
    top: number,
    cw: number,
    ch: number,
    time: number,
    phase: number,
    skull: boolean
  ): void {
    g.save();
    g.translate(px, 0);
    g.rotate(Math.sin(time * 0.9 + phase) * 0.04);
    g.strokeStyle = '#3a4458';
    g.lineWidth = 1.5;
    for (let y = 0, k = 0; y < top; y += 6, k++) {
      g.beginPath();
      if (k % 2 === 0) g.ellipse(0, y + 3, 1.6, 3, 0, 0, Math.PI * 2);
      else {
        g.moveTo(0, y);
        g.lineTo(0, y + 6);
      }
      g.stroke();
    }
    const x0 = -cw / 2;
    g.fillStyle = 'rgba(5, 10, 20, 0.55)';
    g.fillRect(x0, top + 6, cw, ch - 6);
    if (skull) {
      g.fillStyle = 'rgba(160, 175, 200, 0.45)';
      g.beginPath();
      g.arc(4, top + ch - 10, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(5, 10, 20, 0.8)';
      g.fillRect(1, top + ch - 11, 2, 2);
      g.fillRect(5, top + ch - 11, 2, 2);
    }
    g.strokeStyle = '#2c3446';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(0, top + 8, cw / 2, 8, 0, Math.PI, Math.PI * 2);
    for (let i = 0; i <= 5; i++) {
      const x = x0 + (cw * i) / 5;
      g.moveTo(x, top + 8);
      g.lineTo(x, top + ch);
    }
    g.stroke();
    this.line(g, x0 - 1, top + ch, x0 + cw + 1, top + ch, '#2c3446', 3);
    this.line(g, x0, top + ch * 0.55, x0 + cw, top + ch * 0.55, '#2c3446', 2);
    g.fillStyle = 'rgba(220, 240, 255, 0.5)';
    g.beginPath();
    g.ellipse(0, top + 1, cw * 0.3, 2, 0, 0, Math.PI * 2);
    g.fill();
    for (const ix of [x0 + 4, -2, cw / 2 - 6]) {
      this.poly(g, [ix, top + ch + 1, ix + 3, top + ch + 1, ix + 1.5, top + ch + 7], 'rgba(190, 225, 255, 0.6)');
    }
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Floor 3 - Sunken Temple
  // ---------------------------------------------------------------------------

  private drawSunkenTemple(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    this.cachedLayer(ctx, 3, w, h, (g) => this.buildTemple(g, w, h));

    // Light shafts from above
    const shafts = [80, 190, 300, 400];
    for (let i = 0; i < shafts.length; i++) {
      const x = shafts[i];
      const a = 0.04 + 0.025 * Math.sin(time * 0.6 + i * 1.7);
      this.poly(ctx, [x, 0, x + 26, 0, x + 140, h, x + 70, h], `rgba(160, 255, 220, ${a})`);
    }

    // Stairs / shrine glow
    const pulse = 0.35 + 0.25 * Math.sin(time * 1.5);
    ctx.fillStyle = `rgba(90, 255, 200, ${pulse * 0.7})`;
    ctx.fillRect(212, 282, 32, 2);
    ctx.fillRect(244, 234, 32, 2);
    ctx.fillRect(348, 234, 32, 2);
    ctx.fillRect(380, 282, 32, 2);
    ctx.fillRect(276, 182, 72, 2);
    this.glow(ctx, 312, 180, 34, '90,255,200', pulse);

    // Glowing runes on the walls
    const runes = [
      [70, 112], [70, 150], [70, 188], [70, 226], [112, 270],
      [150, 230], [252, 74], [440, 96], [420, 176], [204, 258],
    ];
    ctx.lineWidth = 1.2;
    for (let i = 0; i < runes.length; i++) {
      const [rx, ry] = runes[i];
      const a = 0.2 + 0.5 * (0.5 + 0.5 * Math.sin(time * 1.3 + i * 0.9));
      this.glow(ctx, rx + 4, ry + 5, 12, '110,255,210', a * 0.4);
      ctx.strokeStyle = `rgba(130, 255, 215, ${a})`;
      const r = this.rng(50 + i);
      ctx.beginPath();
      for (let s = 0; s < 3; s++) {
        ctx.moveTo(rx + Math.floor(r() * 3) * 4, ry + Math.floor(r() * 3) * 5);
        ctx.lineTo(rx + Math.floor(r() * 3) * 4, ry + Math.floor(r() * 3) * 5);
      }
      ctx.stroke();
    }

    // Drifting motes
    ctx.fillStyle = 'rgba(170, 255, 220, 0.35)';
    for (let i = 0; i < 22; i++) {
      const x = (i * 71.3 + Math.sin(time * 0.5 + i) * 8 + w) % w;
      const y = h - ((time * 8 + i * 41) % (h + 10));
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  private buildTemple(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = this.linGrad(g, 0, 0, 0, h, [
      [0, '#03191a'],
      [0.45, '#0b3a34'],
      [1, '#051f1c'],
    ]);
    g.fillRect(0, 0, w, h);

    // Big stone blocks
    const r = this.rng(33);
    g.lineWidth = 1;
    for (let row = 0, y = 0; y < h; row++, y += 24) {
      const off = row % 2 ? 0 : -24;
      for (let x = off; x < w; x += 48) {
        if (r() < 0.3) {
          g.fillStyle = 'rgba(100, 200, 170, 0.04)';
          g.fillRect(x + 1, y + 1, 46, 22);
        }
        g.strokeStyle = 'rgba(0, 0, 0, 0.22)';
        g.strokeRect(x + 0.5, y + 0.5, 48, 24);
      }
    }

    // Giant faded face relief
    this.poly(g, [92, 70, 244, 70, 226, 32, 110, 32], 'rgba(18, 72, 62, 0.75)');
    g.fillStyle = 'rgba(18, 72, 62, 0.75)';
    g.fillRect(124, 14, 88, 20);
    g.fillStyle = 'rgba(16, 64, 56, 0.7)';
    g.beginPath();
    g.ellipse(168, 120, 70, 86, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(120, 230, 190, 0.1)';
    g.lineWidth = 2;
    g.stroke();
    g.strokeStyle = 'rgba(2, 20, 18, 0.8)';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(140, 108, 16, 6, 0, 0, Math.PI);
    g.moveTo(212, 108);
    g.ellipse(196, 108, 16, 6, 0, 0, Math.PI);
    g.moveTo(122, 92);
    g.lineTo(156, 88);
    g.moveTo(180, 88);
    g.lineTo(214, 92);
    g.moveTo(144, 168);
    g.quadraticCurveTo(168, 176, 192, 168);
    g.stroke();
    this.poly(g, [162, 112, 174, 112, 182, 150, 154, 150], 'rgba(10, 50, 44, 0.85)');
    g.strokeStyle = 'rgba(2, 20, 18, 0.6)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(100, 124, 10, 0, Math.PI * 2);
    g.moveTo(246, 124);
    g.arc(236, 124, 10, 0, Math.PI * 2);
    g.stroke();
    // Cracks and moss
    g.strokeStyle = 'rgba(0, 10, 10, 0.6)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(200, 36);
    g.lineTo(208, 70);
    g.lineTo(202, 96);
    g.lineTo(218, 128);
    g.lineTo(226, 158);
    g.moveTo(120, 150);
    g.lineTo(132, 176);
    g.stroke();
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(60, 150, 80, ${0.2 + r() * 0.25})`;
      g.fillRect(100 + r() * 140, 20 + r() * 70 * r(), 2, 2);
    }

    // Carved columns
    for (const cx of [28, 380]) {
      g.fillStyle = '#0c3530';
      g.fillRect(cx, 24, 24, h - 24);
      g.fillStyle = 'rgba(0, 0, 0, 0.25)';
      for (let fx = cx + 4; fx < cx + 24; fx += 5) g.fillRect(fx, 26, 1, h - 26);
      g.fillStyle = 'rgba(140, 240, 200, 0.1)';
      g.fillRect(cx, 24, 2, h - 24);
      g.fillStyle = '#104038';
      g.fillRect(cx - 5, 12, 34, 12);
      g.fillRect(cx - 5, h - 44, 34, 12);
    }

    // Ziggurat back silhouette + shrine
    this.poly(
      g,
      [212, 336, 212, 282, 244, 282, 244, 234, 276, 234, 276, 182, 348, 182, 348, 234, 380, 234, 380, 282, 412, 282, 412, 336],
      '#0a2c27'
    );
    g.fillStyle = 'rgba(120, 230, 190, 0.1)';
    g.fillRect(212, 290, 200, 1);
    g.fillRect(244, 242, 136, 1);
    g.fillStyle = '#0c3530';
    g.fillRect(282, 144, 60, 40);
    this.poly(g, [274, 146, 350, 146, 312, 114], '#0e3a33');
    g.fillStyle = 'rgba(120, 230, 190, 0.12)';
    g.fillRect(282, 146, 60, 2);
    g.fillStyle = '#020f0e';
    g.beginPath();
    g.moveTo(300, 184);
    g.lineTo(300, 166);
    g.arc(312, 166, 12, Math.PI, 0);
    g.lineTo(324, 184);
    g.closePath();
    g.fill();

    // Broken column top above the col-27 tile + fallen chunk
    this.poly(g, [430, 162, 450, 162, 450, 150, 445, 142, 441, 152, 436, 138, 430, 148], '#0f3c35');
    g.fillStyle = 'rgba(140, 240, 200, 0.12)';
    g.fillRect(430, 140, 2, 22);
    g.fillStyle = '#0f3c35';
    g.fillRect(450, 324, 12, 12);
    g.fillStyle = 'rgba(0, 0, 0, 0.3)';
    g.fillRect(450, 333, 12, 3);

    // Hanging vines
    for (let i = 0; i < 11; i++) {
      const vx = 10 + r() * (w - 20);
      const len = 30 + r() * 120;
      const ex = vx + (r() - 0.5) * 30;
      g.strokeStyle = '#1c5a35';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(vx, 0);
      g.quadraticCurveTo(vx + (r() - 0.5) * 24, len * 0.5, ex, len);
      g.stroke();
      g.fillStyle = '#2f7d47';
      for (let t = 0.12; t < 1; t += 0.14) {
        const lx = vx + (ex - vx) * t;
        const side = Math.round(t * 7) % 2 ? 3 : -3;
        g.beginPath();
        g.ellipse(lx + side, len * t, 3, 1.6, side > 0 ? 0.5 : -0.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Floor 4 - Clockwork Tower
  // ---------------------------------------------------------------------------

  private drawClockworkTower(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    this.cachedLayer(ctx, 4, w, h, (g) => this.buildClockwork(g, w, h));

    // Furnace glow from below
    this.glow(ctx, 240, 360, 180, '255,120,40', 0.2 + 0.05 * Math.sin(time * 3));

    // Clock hands
    const hr = -Math.PI / 2 + time * 0.03 + 1.2;
    const mn = -Math.PI / 2 + time * 0.36;
    this.line(ctx, 408, 70, 408 + Math.cos(hr) * 48, 70 + Math.sin(hr) * 48, '#c9a050', 5);
    this.line(ctx, 408, 70, 408 + Math.cos(mn) * 72, 70 + Math.sin(mn) * 72, '#d8b060', 3);
    ctx.fillStyle = '#e2c070';
    ctx.beginPath();
    ctx.arc(408, 70, 6, 0, Math.PI * 2);
    ctx.fill();

    // Gears: hubs behind the gear-arm ledges
    const spin = time * 0.4;
    this.cog(ctx, 300, 30, 44, 10, time * 0.15, '#3a2812', '#1c130a');
    this.cog(ctx, 96, 252, 62, 18, (-spin * 46) / 62, '#5e4019', '#22170b');
    this.cog(ctx, 176, 176, 46, 14, spin, '#7a5423', '#2e1f0e');
    this.cog(ctx, 184, 96, 34, 10, (-spin * 46) / 34 + 0.3, '#8f6529', '#2e1f0e');
    this.cog(ctx, 328, 306, 26, 9, time * 0.9, '#7a5423', '#2e1f0e');

    // Chains
    this.chain(ctx, 288, 0, 112, time);
    this.chain(ctx, 60, 64, 136, -time);

    // Pistons
    const p = Math.sin(time * 2.2);
    ctx.fillStyle = '#b0a080';
    ctx.fillRect(394, 214, 8, 16 + p * 10);
    ctx.fillStyle = '#6b4a22';
    ctx.fillRect(388, 230 + p * 10, 20, 6);
    const q = Math.cos(time * 2.2);
    ctx.fillStyle = '#b0a080';
    ctx.fillRect(239, 32, 8, 14 + q * 8);
    ctx.fillStyle = '#6b4a22';
    ctx.fillRect(234, 46 + q * 8, 18, 5);

    // Gauge needle
    const na = -2.4 + 0.5 * Math.sin(time * 1.7) + 0.2 * Math.sin(time * 5.1);
    this.line(ctx, 100, 262, 100 + Math.cos(na) * 7, 262 + Math.sin(na) * 7, '#8a1e1e', 1.5);

    // Steam puffs from valves
    const valves = [
      [72, 134],
      [44, 258],
      [452, 118],
      [400, 284],
    ];
    for (let v = 0; v < valves.length; v++) {
      const [vx, vy] = valves[v];
      for (let k = 0; k < 4; k++) {
        const age = (time * 0.6 + k * 0.25 + v * 0.13) % 1;
        ctx.fillStyle = `rgba(230, 225, 215, ${(1 - age) * 0.22})`;
        ctx.beginPath();
        ctx.arc(vx + Math.sin(age * 6 + v) * 4 + age * 6, vy - age * 44, 3 + age * 11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private buildClockwork(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = this.linGrad(g, 0, 0, 0, h, [
      [0, '#100a06'],
      [0.5, '#23170c'],
      [1, '#140d07'],
    ]);
    g.fillRect(0, 0, w, h);

    // Riveted panels
    g.lineWidth = 1;
    for (let y = 0; y < h; y += 44) {
      for (let x = 0; x < w; x += 60) {
        g.strokeStyle = 'rgba(0, 0, 0, 0.4)';
        g.strokeRect(x + 0.5, y + 0.5, 60, 44);
        g.fillStyle = 'rgba(255, 190, 110, 0.05)';
        g.fillRect(x + 1, y + 1, 58, 1);
        g.fillStyle = 'rgba(230, 170, 90, 0.2)';
        g.fillRect(x + 3, y + 3, 2, 2);
        g.fillRect(x + 55, y + 3, 2, 2);
        g.fillRect(x + 3, y + 39, 2, 2);
        g.fillRect(x + 55, y + 39, 2, 2);
      }
    }

    // Big clock face (top right, partly off-screen)
    g.fillStyle = '#24180c';
    g.beginPath();
    g.arc(408, 70, 100, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#7a5426';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(408, 70, 96, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#4a3216';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(408, 70, 84, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(184, 138, 68, 0.7)';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const major = i % 5 === 0;
      const inner = major ? 68 : 78;
      g.lineWidth = major ? 4 : 1;
      g.beginPath();
      g.moveTo(408 + Math.cos(a) * inner, 70 + Math.sin(a) * inner);
      g.lineTo(408 + Math.cos(a) * 82, 70 + Math.sin(a) * 82);
      g.stroke();
    }
    g.fillStyle = 'rgba(255, 220, 160, 0.05)';
    g.beginPath();
    g.ellipse(380, 40, 50, 30, -0.6, 0, Math.PI * 2);
    g.fill();

    // Pipes
    const pipeV = (x: number, y0: number, y1: number, pw: number) => {
      g.fillStyle = '#5e3c1a';
      g.fillRect(x, y0, pw, y1 - y0);
      g.fillStyle = 'rgba(200, 140, 70, 0.5)';
      g.fillRect(x + 2, y0, 2, y1 - y0);
      g.fillStyle = '#2c1a0b';
      g.fillRect(x + pw - 2, y0, 2, y1 - y0);
      g.fillStyle = '#7a5426';
      for (let y = y0 + 20; y < y1; y += 64) g.fillRect(x - 2, y, pw + 4, 5);
    };
    const pipeH = (y: number, x0: number, x1: number, pw: number) => {
      g.fillStyle = '#5e3c1a';
      g.fillRect(x0, y, x1 - x0, pw);
      g.fillStyle = 'rgba(200, 140, 70, 0.5)';
      g.fillRect(x0, y + 2, x1 - x0, 2);
      g.fillStyle = '#2c1a0b';
      g.fillRect(x0, y + pw - 2, x1 - x0, 2);
      g.fillStyle = '#7a5426';
      for (let x = x0 + 20; x < x1; x += 64) g.fillRect(x, y - 2, 5, pw + 4);
    };
    pipeV(448, 0, 336, 10);
    pipeH(290, 352, 458, 10);
    pipeV(40, 224, 336, 10);
    pipeH(140, 16, 130, 9);
    // Valve wheel
    g.strokeStyle = '#8a6028';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(72, 144, 7, 0, Math.PI * 2);
    g.moveTo(65, 144);
    g.lineTo(79, 144);
    g.moveTo(72, 137);
    g.lineTo(72, 151);
    g.stroke();
    // Pressure gauge
    g.fillStyle = '#6b4a22';
    g.beginPath();
    g.arc(100, 262, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#d8c7a0';
    g.beginPath();
    g.arc(100, 262, 9, 0, Math.PI * 2);
    g.fill();
    this.line(g, 100, 273, 100, 300, '#5e3c1a', 4);

    // Drive shaft extensions + couplings
    g.fillStyle = '#3a2a16';
    g.fillRect(324, 128, 8, 48);
    g.fillRect(324, 272, 8, 64);
    g.fillStyle = 'rgba(220, 170, 90, 0.3)';
    g.fillRect(325, 128, 1, 48);
    g.fillRect(325, 272, 1, 64);
    g.fillStyle = '#6b4a22';
    g.fillRect(320, 168, 16, 6);
    g.fillRect(320, 272, 16, 6);

    // Piston housings
    g.fillStyle = '#3a2814';
    g.fillRect(384, 176, 28, 38);
    g.fillRect(232, 0, 22, 32);
    g.fillStyle = '#6b4a22';
    g.fillRect(382, 180, 32, 4);
    g.fillRect(382, 206, 32, 4);
    g.fillRect(230, 24, 26, 4);
  }

  private cog(
    g: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    pitch: number,
    teeth: number,
    ang: number,
    main: string,
    dark: string
  ): void {
    const outer = pitch + 5;
    const root = pitch - 3;
    const step = (Math.PI * 2) / teeth;
    g.fillStyle = main;
    g.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a = ang + i * step;
      const pts: [number, number][] = [
        [root, a - step * 0.3],
        [outer, a - step * 0.16],
        [outer, a + step * 0.16],
        [root, a + step * 0.3],
      ];
      for (const [rr, aa] of pts) {
        const x = cx + Math.cos(aa) * rr;
        const y = cy + Math.sin(aa) * rr;
        if (i === 0 && rr === root && aa === a - step * 0.3) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
    }
    g.closePath();
    g.fill();
    g.fillStyle = dark;
    g.beginPath();
    g.arc(cx, cy, pitch - 9, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = main;
    g.lineWidth = Math.max(4, pitch * 0.16);
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = ang + (i * Math.PI) / 3;
      g.moveTo(cx + Math.cos(a) * (pitch - 9), cy + Math.sin(a) * (pitch - 9));
      g.lineTo(cx - Math.cos(a) * (pitch - 9), cy - Math.sin(a) * (pitch - 9));
    }
    g.stroke();
    g.fillStyle = main;
    g.beginPath();
    g.arc(cx, cy, pitch * 0.26, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(230, 190, 110, 0.5)';
    g.beginPath();
    g.arc(cx, cy, pitch * 0.12, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255, 220, 150, 0.22)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(cx, cy, root - 1, Math.PI, Math.PI * 1.5);
    g.stroke();
  }

  private chain(g: CanvasRenderingContext2D, x: number, y0: number, y1: number, time: number): void {
    const off = ((time * 14) % 16 + 16) % 16;
    g.strokeStyle = '#6a5232';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let y = y0 - 16 + off, k = 0; y < y1; y += 8, k++) {
      if (y < y0) continue;
      if (k % 2 === 0) {
        g.moveTo(x + 2, y + 4);
        g.ellipse(x, y + 4, 2, 4, 0, 0, Math.PI * 2);
      } else {
        g.moveTo(x, y);
        g.lineTo(x, y + 8);
      }
    }
    g.stroke();
  }

  // ---------------------------------------------------------------------------
  // Floor 5 - Cliffside Village (evening)
  // ---------------------------------------------------------------------------

  private drawCliffsideVillage(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    this.cachedLayer(ctx, 5, w, h, (g) => this.buildVillage(g, w, h));

    // Distant village lights twinkle
    const vl = this.villageLights;
    for (let i = 0; i < vl.length; i += 2) {
      const a = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(time * 2 + i * 3.1));
      ctx.fillStyle = `rgba(255, 210, 130, ${a})`;
      ctx.fillRect(vl[i], vl[i + 1], 2, 2);
    }

    // Chimney smoke drifting with the wind
    for (const [cx, cy] of [
      [221, 234],
      [165, 98],
    ]) {
      for (let k = 0; k < 5; k++) {
        const age = (time * 0.35 + k / 5) % 1;
        ctx.fillStyle = `rgba(200, 200, 220, ${(1 - age) * 0.16})`;
        ctx.beginPath();
        ctx.arc(cx + age * 30, cy - age * 36, 3 + age * 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Swinging bell in the belfry
    ctx.save();
    ctx.translate(296, 48);
    ctx.rotate(Math.sin(time * 1.1) * 0.12);
    ctx.fillStyle = '#3b2a22';
    ctx.fillRect(-7, 0, 14, 4);
    ctx.fillStyle = '#b0883a';
    ctx.beginPath();
    ctx.moveTo(-4, 4);
    ctx.quadraticCurveTo(-6, 14, -11, 23);
    ctx.lineTo(11, 23);
    ctx.quadraticCurveTo(6, 14, 4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 230, 160, 0.45)';
    ctx.fillRect(-4, 7, 2, 12);
    ctx.fillStyle = '#6b4a22';
    ctx.beginPath();
    ctx.arc(0, 25, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Lanterns
    const flick = 0.85 + 0.15 * Math.sin(time * 8.3) * Math.cos(time * 4.7);
    for (const [lx, ly] of [
      [118, 304],
      [140, 198],
      [296, 292],
    ]) {
      this.glow(ctx, lx, ly, 30, '255,180,90', 0.6 * flick);
      ctx.fillStyle = '#2a1a12';
      ctx.fillRect(lx - 3, ly - 6, 6, 2);
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(lx - 2, ly - 4, 4, 6);
    }

    // Laundry line on the balcony
    const sag = 10 + Math.sin(time * 1.3) * 1.5;
    ctx.strokeStyle = 'rgba(220, 210, 190, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(276, 184);
    ctx.quadraticCurveTo(312, 184 + sag * 2, 348, 184);
    ctx.stroke();
    const clothes: [number, number, number, string][] = [
      [0.16, 9, 11, '#c9c2b0'],
      [0.33, 12, 15, '#a94a4a'],
      [0.5, 8, 10, '#5a7ab0'],
      [0.67, 13, 13, '#d8cc90'],
      [0.84, 8, 12, '#7a9a6a'],
    ];
    for (let i = 0; i < clothes.length; i++) {
      const [t, cw, ch, col] = clothes[i];
      const x = 276 + 72 * t;
      const y = 184 + 2 * t * (1 - t) * sag * 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(time * 2 + i * 1.3) * 0.15);
      ctx.fillStyle = col;
      ctx.fillRect(-cw / 2, 0, cw, ch);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(-cw / 2, ch - 3, cw, 3);
      ctx.restore();
    }

    // Fireflies
    for (let i = 0; i < 14; i++) {
      const fx = 40 + ((i * 67) % 400) + Math.sin(time * 0.6 + i * 2.1) * 18;
      const fy = 236 + ((i * 29) % 90) + Math.cos(time * 0.8 + i) * 10;
      const a = 0.25 + 0.75 * Math.max(0, Math.sin(time * 2 + i * 1.7));
      this.glow(ctx, fx, fy, 6, '200,255,120', a * 0.6);
      ctx.fillStyle = `rgba(234, 255, 176, ${a})`;
      ctx.fillRect(fx, fy, 1, 1);
    }

    // Wind-blown leaves
    for (let i = 0; i < 8; i++) {
      const lx = ((time * (20 + i * 3) + i * 61) % 520) - 20;
      const ly = 40 + ((i * 37) % 260) + Math.sin(time * 1.1 + i) * 16;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(time * 3 + i);
      ctx.fillStyle = i % 2 ? '#c0642a' : '#d8a040';
      ctx.fillRect(-2, -1, 4, 2);
      ctx.restore();
    }
  }

  private buildVillage(g: CanvasRenderingContext2D, w: number, h: number): void {
    // Evening sky
    g.fillStyle = this.linGrad(g, 0, 0, 0, 240, [
      [0, '#0c1030'],
      [0.4, '#222a5a'],
      [0.75, '#5a4476'],
      [1, '#c4786a'],
    ]);
    g.fillRect(0, 0, w, 240);
    g.fillStyle = '#1a2040';
    g.fillRect(0, 240, w, h - 240);
    const r = this.rng(55);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(255, 245, 230, ${0.2 + r() * 0.5})`;
      g.fillRect(Math.floor(r() * w), Math.floor(r() * 120), 1, 1);
    }
    // Moon
    this.glow(g, 110, 50, 44, '230,220,190', 0.35);
    g.fillStyle = '#efe3c0';
    g.beginPath();
    g.arc(110, 50, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(20, 24, 60, 0.85)';
    g.beginPath();
    g.arc(115, 47, 10, 0, Math.PI * 2);
    g.fill();

    // Far + near hills
    const hill = (base: number, amp: number, freq: number, ph: number, col: string) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 20) g.lineTo(x, base + Math.sin(x * freq + ph) * amp);
      g.lineTo(w, h);
      g.closePath();
      g.fill();
    };
    hill(188, 12, 0.02, 0, '#2b2f5c');
    hill(224, 10, 0.03, 1, '#1c2148');
    // Village houses on the near hills
    this.villageLights = [];
    for (let i = 0; i < 12; i++) {
      const hx = 96 + i * 22 + Math.floor(r() * 8);
      const by = 224 + Math.sin(hx * 0.03 + 1) * 10;
      g.fillStyle = '#151a3a';
      g.fillRect(hx, by - 8, 8, 9);
      this.poly(g, [hx - 1, by - 8, hx + 9, by - 8, hx + 4, by - 13], '#151a3a');
      g.fillStyle = '#ffcf7a';
      g.fillRect(hx + 3, by - 5, 2, 2);
      this.villageLights.push(hx + 3, by - 5);
    }

    // Cold blue cliff faces
    const cliff = (pts: number[]) => {
      this.poly(g, pts, '#26365a');
      g.save();
      g.clip();
      for (let i = 0; i < 70; i++) {
        const x = r() * w;
        const y = r() * h;
        const len = 8 + r() * 22;
        this.line(g, x, y, x + len, y + (r() - 0.5) * 4, i % 2 ? 'rgba(120, 150, 200, 0.18)' : 'rgba(10, 16, 36, 0.35)', 1.5);
      }
      g.restore();
    };
    cliff([0, 0, 74, 0, 64, 50, 86, 104, 70, 160, 92, 214, 74, 270, 96, 336, 0, 336]);
    cliff([380, 0, 368, 46, 382, 92, 360, 150, 384, 206, 366, 262, 390, 336, 480, 336, 480, 0]);
    g.strokeStyle = 'rgba(150, 180, 230, 0.25)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(74, 0);
    g.lineTo(64, 50);
    g.lineTo(86, 104);
    g.lineTo(70, 160);
    g.lineTo(92, 214);
    g.moveTo(380, 0);
    g.lineTo(368, 46);
    g.lineTo(382, 92);
    g.lineTo(360, 150);
    g.stroke();

    // Grassy ground bank
    this.poly(g, [0, 326, 120, 320, 260, 324, 400, 318, 480, 324, 480, 352, 0, 352], '#1b2a2a');
    g.fillStyle = '#26402e';
    for (let x = 4; x < w; x += 7) g.fillRect(x, 318 + Math.sin(x) * 3, 1, 5);

    // Bell tower body (column tile is col 18)
    g.fillStyle = '#3a4668';
    g.fillRect(278, 96, 36, 240);
    g.strokeStyle = 'rgba(10, 16, 36, 0.4)';
    g.lineWidth = 1;
    for (let y = 100; y < 336; y += 10) {
      g.beginPath();
      g.moveTo(278, y);
      g.lineTo(314, y);
      g.stroke();
    }
    g.fillStyle = 'rgba(150, 180, 230, 0.2)';
    g.fillRect(278, 96, 2, 240);
    g.fillStyle = '#20140e';
    g.beginPath();
    g.moveTo(289, 336);
    g.lineTo(289, 312);
    g.arc(296, 312, 7, Math.PI, 0);
    g.lineTo(303, 336);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255, 200, 120, 0.6)';
    g.fillRect(295, 314, 1, 22);
    g.fillStyle = '#ffcf7a';
    g.fillRect(293, 250, 6, 10);
    // Belfry above the top ledge
    g.fillStyle = '#141a30';
    g.fillRect(280, 44, 32, 36);
    g.fillStyle = '#3a4668';
    g.fillRect(274, 44, 6, 36);
    g.fillRect(312, 44, 6, 36);
    g.fillRect(274, 40, 44, 6);
    this.poly(g, [268, 42, 324, 42, 296, 8], '#4a2a30');
    g.strokeStyle = 'rgba(20, 8, 12, 0.5)';
    for (let y = 16; y < 42; y += 5) {
      const hw = ((y - 8) / 34) * 28;
      g.beginPath();
      g.moveTo(296 - hw, y);
      g.lineTo(296 + hw, y);
      g.stroke();
    }
    g.fillStyle = '#b0883a';
    g.fillRect(295, 0, 2, 9);

    // Balcony brackets + laundry posts
    this.line(g, 352, 224, 314, 258, '#3b2a22', 3);
    this.line(g, 332, 224, 314, 242, '#3b2a22', 3);
    g.fillStyle = '#3b2a22';
    g.fillRect(275, 180, 3, 28);
    g.fillRect(346, 180, 3, 28);

    // Houses: gables, chimneys, annexes painted around the tile blocks
    const gable = (y: number, apex: number) => {
      this.poly(g, [130, y, 254, y, 192, apex], '#5a2a2c');
      g.strokeStyle = 'rgba(30, 10, 14, 0.5)';
      g.lineWidth = 1;
      for (let sy = apex + 6; sy < y; sy += 6) {
        const hw = ((sy - apex) / (y - apex)) * 62;
        g.beginPath();
        g.moveTo(192 - hw, sy);
        g.lineTo(192 + hw, sy);
        g.stroke();
      }
      this.line(g, 130, y, 192, apex, 'rgba(170, 190, 240, 0.3)', 1.5);
      this.line(g, 192, apex, 254, y, 'rgba(255, 170, 120, 0.25)', 1.5);
    };
    // Cottage
    g.fillStyle = '#3c3442';
    g.fillRect(216, 238, 10, 26);
    g.fillRect(214, 236, 14, 4);
    gable(284, 232);
    // Porch (left) with door
    g.fillStyle = '#6b5848';
    g.fillRect(118, 300, 26, 36);
    this.poly(g, [112, 302, 146, 288, 146, 296, 112, 308], '#4a2428');
    g.fillStyle = '#2a1a12';
    g.fillRect(124, 312, 13, 24);
    g.fillStyle = 'rgba(255, 200, 120, 0.7)';
    g.fillRect(136, 312, 1, 24);
    // Shed (right) with window
    g.fillStyle = '#5e4c40';
    g.fillRect(240, 298, 26, 38);
    this.poly(g, [238, 300, 270, 306, 270, 299, 238, 291], '#4a2428');
    g.strokeStyle = '#2e2018';
    g.lineWidth = 2;
    g.strokeRect(241, 300, 24, 35);
    // Upper house
    g.fillStyle = '#3c3442';
    g.fillRect(160, 100, 10, 26);
    g.fillRect(158, 98, 14, 4);
    gable(140, 94);
    g.fillStyle = '#6b5848';
    g.fillRect(240, 150, 20, 36);
    this.poly(g, [238, 150, 262, 150, 262, 146, 238, 140], '#4a2428');
    g.fillStyle = '#4a2e22';
    g.fillRect(128, 184, 16, 6);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 ? '#e0607a' : '#f0a0c0';
      g.fillRect(129 + i * 3, 181, 2, 3);
    }
    // Timber stilts into the cliff
    this.line(g, 152, 210, 86, 252, '#3b2a22', 4);
    this.line(g, 152, 206, 152, 236, '#3b2a22', 4);
    this.line(g, 228, 206, 228, 234, '#3b2a22', 4);

    // Lit windows with warm glow
    const win = (x: number, y: number, ww: number, wh: number) => {
      this.glow(g, x + ww / 2, y + wh / 2, 24, '255,180,90', 0.45);
      g.fillStyle = '#ffcf7a';
      g.fillRect(x, y, ww, wh);
      g.fillStyle = '#4a2a1c';
      g.fillRect(x + ww / 2 - 0.5, y, 1, wh);
      g.fillRect(x, y + wh / 2 - 0.5, ww, 1);
    };
    win(186, 256, 12, 12);
    win(186, 116, 12, 12);
    win(246, 308, 12, 10);
    win(244, 156, 12, 22);
    this.glow(g, 296, 255, 14, '255,180,90', 0.4);
  }

  // ---------------------------------------------------------------------------
  // Floor 6 - Storm Bridge
  // ---------------------------------------------------------------------------

  private drawStormBridge(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    this.cachedLayer(ctx, 6, w, h, (g) => this.buildStormSky(g, w, h));

    // Lightning timing (never at time = 0, so reduced motion stays calm)
    const period = 6.5;
    const ph = time % period;
    let flash = 0;
    if (time > 0) {
      if (ph > 5.5 && ph < 5.62) flash = 1;
      else if (ph >= 5.62 && ph < 5.7) flash = 0.3;
      else if (ph >= 5.7 && ph < 5.78) flash = 0.8;
      else if (ph >= 5.78 && ph < 6.2) flash = ((6.2 - ph) / 0.42) * 0.5;
    }

    // Churning clouds
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 110 + time * (6 + i * 2)) % 640) - 80;
      const cy = 30 + ((i * 37) % 110);
      ctx.fillStyle = 'rgba(14, 18, 28, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(110, 120, 150, ${0.06 + flash * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(cx + 8, cy - 8, 50, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lightning bolt
    if (flash > 0) {
      const r = this.rng(Math.floor(time / period) * 7 + 3);
      const pts: number[] = [];
      let x = 150 + r() * 280;
      let y = 0;
      pts.push(x, y);
      while (y < 210) {
        y += 10 + r() * 16;
        x += (r() - 0.5) * 28;
        pts.push(x, y);
      }
      const trace = (width: number, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(pts[0], pts[1]);
        for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
        ctx.moveTo(pts[6], pts[7]);
        ctx.lineTo(pts[6] + 18, pts[7] + 16);
        ctx.lineTo(pts[6] + 26, pts[7] + 34);
        ctx.stroke();
      };
      trace(6, `rgba(150, 180, 255, ${0.3 * flash})`);
      trace(1.8, `rgba(240, 245, 255, ${Math.min(1, flash + 0.2)})`);
    }

    // Waves
    ctx.strokeStyle = 'rgba(140, 160, 190, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const x = ((i * 61 + time * (10 + (i % 3) * 4)) % 520) - 20;
      const y = 270 + ((i * 13) % 60);
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 7, y - 3, x + 14, y);
    }
    ctx.stroke();

    // Watchtower + pier (static foreground)
    this.cachedLayer(ctx, 60, w, h, (g) => this.buildStormFore(g));

    // Broken rope bridge
    const s = Math.sin(time * 1.4) * 3;
    this.bridgeSpan(ctx, 100, 60, 170, 116 + s, 236, 104 + s * 0.7, 18, 1);
    this.bridgeSpan(ctx, 480, 86, 420, 128 + s, 376, 112 + s * 0.7, 14, 2);
    this.dangle(ctx, 236, 104 + s * 0.7, 48, Math.sin(time * 1.8) * 0.18);
    this.dangle(ctx, 376, 112 + s * 0.7, 64, Math.sin(time * 1.6 + 1) * 0.16);

    // Window + pier lamp
    const flick = 0.8 + 0.2 * Math.sin(time * 7) * Math.cos(time * 3.1);
    this.glow(ctx, 64, 26, 28, '255,190,90', 0.6 * flick);
    this.glow(ctx, 296, 232, 22, '255,190,90', 0.55 * flick);
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(294, 230, 4, 5);

    // Heavy slanted rain
    ctx.strokeStyle = 'rgba(170, 190, 225, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const sp = 380 + (i % 7) * 30;
      const y = ((i * 53.3 + time * sp) % (h + 30)) - 20;
      let x = (i * 97.1 - time * sp * 0.35) % (w + 60);
      if (x < 0) x += w + 60;
      x -= 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 14);
    }
    ctx.stroke();

    // Abyss mist
    for (let i = 0; i < 5; i++) {
      const mx = ((i * 120 + time * (8 + i * 2)) % 600) - 60;
      ctx.fillStyle = 'rgba(150, 170, 200, 0.07)';
      ctx.beginPath();
      ctx.ellipse(mx, 340 + (i % 2) * 6, 80, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (flash > 0) {
      ctx.fillStyle = `rgba(200, 215, 255, ${flash * 0.28})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private buildStormSky(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = this.linGrad(g, 0, 0, 0, 270, [
      [0, '#06080e'],
      [0.5, '#121826'],
      [1, '#20283a'],
    ]);
    g.fillRect(0, 0, w, 270);
    const r = this.rng(66);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(30, 36, 52, 0.6)';
      g.beginPath();
      g.ellipse(r() * w, r() * 130, 30 + r() * 60, 10 + r() * 20, 0, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 20; i++) {
      g.fillStyle = 'rgba(90, 100, 130, 0.12)';
      g.beginPath();
      g.ellipse(r() * w, r() * 120, 20 + r() * 40, 4 + r() * 6, 0, 0, Math.PI * 2);
      g.fill();
    }
    const range = (base: number, amp: number, freq: number, ph: number, jit: number, col: string) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, 270);
      for (let x = 0; x <= w; x += 24) {
        g.lineTo(x, base - Math.abs(Math.sin(x * freq + ph)) * amp - r() * jit);
      }
      g.lineTo(w, 270);
      g.closePath();
      g.fill();
    };
    range(196, 50, 0.013, 0, 14, '#1a2030');
    range(236, 34, 0.02, 2, 10, '#11161f');
    g.fillStyle = this.linGrad(g, 0, 258, 0, h, [
      [0, '#0e1624'],
      [1, '#04070c'],
    ]);
    g.fillRect(0, 258, w, h - 258);
  }

  private buildStormFore(g: CanvasRenderingContext2D): void {
    // Watchtower body around the tile column (cols 2-5)
    g.fillStyle = '#2b2f3a';
    g.fillRect(26, 40, 76, 296);
    g.lineWidth = 1;
    for (let row = 0, y = 40; y < 336; row++, y += 12) {
      g.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      g.strokeRect(row % 2 ? 26.5 : 30.5, y + 0.5, 72, 12);
    }
    g.fillStyle = 'rgba(0, 0, 0, 0.3)';
    g.fillRect(26, 40, 6, 296);
    g.fillStyle = 'rgba(150, 170, 210, 0.1)';
    g.fillRect(100, 40, 2, 296);
    // Merlons + watch room
    g.fillStyle = '#2b2f3a';
    g.fillRect(26, 32, 10, 16);
    g.fillRect(92, 32, 10, 16);
    g.fillStyle = '#30343f';
    g.fillRect(40, 10, 48, 38);
    this.poly(g, [34, 12, 94, 12, 64, -18], '#1d2029');
    g.fillStyle = '#ffcf6a';
    g.beginPath();
    g.moveTo(58, 36);
    g.lineTo(58, 22);
    g.arc(64, 22, 6, Math.PI, 0);
    g.lineTo(70, 36);
    g.closePath();
    g.fill();
    g.fillStyle = '#2a1a12';
    g.fillRect(63.5, 16, 1, 20);
    g.fillRect(58, 28, 12, 1);
    // Bridge anchor
    g.strokeStyle = '#5a5e68';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(101, 54, 3, 0, Math.PI * 2);
    g.arc(101, 64, 3, 0, Math.PI * 2);
    g.stroke();

    // Pier pilings + lamp post (pier tiles cols 15-17)
    g.fillStyle = '#2a2018';
    g.fillRect(234, 256, 6, 80);
    g.fillRect(288, 256, 6, 80);
    g.fillStyle = 'rgba(200, 170, 120, 0.15)';
    g.fillRect(234, 256, 1, 80);
    g.fillStyle = '#2a2018';
    g.fillRect(289, 226, 3, 46);
    g.fillRect(289, 226, 9, 2);
    g.strokeStyle = 'rgba(200, 210, 230, 0.25)';
    g.lineWidth = 1;
    g.beginPath();
    for (const x of [222, 300, 318]) {
      g.moveTo(x, 300);
      g.lineTo(x + 12, 298);
    }
    g.stroke();
  }

  private bridgeSpan(
    g: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    n: number,
    seed: number
  ): void {
    const pts: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      pts.push(u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1);
    }
    g.strokeStyle = 'rgba(90, 70, 50, 0.8)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < pts.length; i += 4) {
      g.moveTo(pts[i], pts[i + 1] - 12);
      g.lineTo(pts[i], pts[i + 1]);
    }
    g.stroke();
    g.strokeStyle = '#5a4632';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(pts[0], pts[1] - 12);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1] - 12);
    g.stroke();
    g.strokeStyle = '#4a3a2a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.stroke();
    for (let i = 2, k = 0; i < pts.length; i += 2, k++) {
      if ((k * 7 + seed * 3) % 5 === 0) continue;
      g.fillStyle = '#6b5236';
      g.fillRect(pts[i] - 2.5, pts[i + 1] - 1, 5, 3);
      g.fillStyle = 'rgba(0, 0, 0, 0.4)';
      g.fillRect(pts[i] - 2.5, pts[i + 1] + 2, 5, 1);
    }
  }

  private dangle(g: CanvasRenderingContext2D, x: number, y: number, len: number, a: number): void {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.strokeStyle = '#5a4632';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -12);
    g.quadraticCurveTo(-4, len * 0.4, -3, len - 10);
    g.moveTo(0, 0);
    g.quadraticCurveTo(3, len * 0.5, 2, len);
    g.stroke();
    g.fillStyle = '#6b5236';
    g.save();
    g.translate(0, len * 0.3);
    g.rotate(0.3);
    g.fillRect(-5, 0, 9, 3);
    g.restore();
    g.save();
    g.translate(1, len * 0.6);
    g.rotate(-0.5);
    g.fillRect(-4, 0, 8, 3);
    g.restore();
    g.fillRect(1, len - 2, 3, 9);
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Shared helpers for floors 7-10
  // ---------------------------------------------------------------------------

  private cathedralCandles: number[] = [];
  private crystalGlows: number[] = [];

  /** Filled polygon with streaky strata clipped inside it. */
  private rockFace(
    g: CanvasRenderingContext2D,
    pts: number[],
    fill: string,
    r: () => number,
    light = 'rgba(190, 205, 235, 0.14)',
    dark = 'rgba(8, 10, 20, 0.35)',
    n = 40
  ): void {
    this.poly(g, pts, fill);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) {
      x0 = Math.min(x0, pts[i]);
      x1 = Math.max(x1, pts[i]);
      y0 = Math.min(y0, pts[i + 1]);
      y1 = Math.max(y1, pts[i + 1]);
    }
    g.save();
    g.clip();
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0);
      const y = y0 + r() * (y1 - y0);
      const len = 5 + r() * 18;
      this.line(g, x, y, x + len, y + (r() - 0.5) * 5, i % 2 ? light : dark, 1.5);
    }
    g.restore();
  }

  /** Downward icicles along a span. */
  private icicles(
    g: CanvasRenderingContext2D,
    x0: number,
    x1: number,
    y: number,
    maxLen: number,
    r: () => number
  ): void {
    for (let x = x0; x < x1; x += 4 + r() * 5) {
      const len = 3 + r() * maxLen;
      this.poly(g, [x - 1.6, y, x + 1.6, y, x, y + len], 'rgba(214, 236, 248, 0.9)');
      g.fillStyle = 'rgba(255, 255, 255, 0.8)';
      g.fillRect(x - 1, y, 1, len * 0.6);
    }
  }

  // ---------------------------------------------------------------------------
  // Floor 7 - Snowcap Pass (blizzard at a grey-blue dawn)
  // ---------------------------------------------------------------------------

  private drawSnowcapPass(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    this.cachedLayer(ctx, 7, w, h, (g) => this.buildSnowcap(g, w, h));

    // Spindrift tearing off the high peak
    for (let k = 0; k < 7; k++) {
      const age = (time * 0.5 + k / 7) % 1;
      ctx.fillStyle = `rgba(238, 243, 250, ${((1 - age) * 0.22).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(300 + age * 120, 72 + age * 18, 5 + age * 26, 2 + age * 6, 0.12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fog banks racing through the pass
    ctx.fillStyle = 'rgba(214, 224, 240, 0.08)';
    for (let i = 0; i < 4; i++) {
      const fx = ((i * 170 + time * (34 + i * 10)) % 700) - 110;
      ctx.beginPath();
      ctx.ellipse(fx, 130 + i * 56, 120, 14 + (i % 2) * 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Prayer flags snapping in the wind
    this.prayerFlags(ctx, 98, 78, 240, 104, 22, 12, time, 0);
    this.prayerFlags(ctx, 306, 106, 370, 66, 12, 7, time, 2);
    this.prayerFlags(ctx, 354, 216, 404, 192, 10, 5, time, 4);
    this.prayerFlags(ctx, 98, 200, 146, 172, 12, 5, time, 1);

    // Blizzard: fast horizontal streaks + tumbling flakes
    ctx.strokeStyle = 'rgba(236, 242, 255, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 64; i++) {
      const sp = 300 + (i % 5) * 70;
      const x = ((i * 89.7 + time * sp) % (w + 80)) - 20;
      const y = (i * 47.3 + time * 26) % h;
      const len = 8 + (i % 4) * 6;
      ctx.moveTo(x, y);
      ctx.lineTo(x - len, y - len * 0.1);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = 0; i < 44; i++) {
      const sp = 150 + (i % 6) * 34;
      const x = ((i * 71.3 + time * sp) % (w + 20)) - 10;
      const y = (i * 37.9 + time * (34 + (i % 3) * 14) + 8 + Math.sin(time * 3 + i) * 5) % (h + 8);
      const s = i % 3 === 0 ? 2 : 1;
      ctx.fillRect(x, y, s, s);
    }
  }

  private prayerFlags(
    g: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    sag: number,
    n: number,
    time: number,
    seed: number
  ): void {
    const cols = ['#3d6fc4', '#f2f0e6', '#c8423a', '#3e9a5a', '#e8c040'];
    const sway = Math.sin(time * 1.9 + seed) * 2;
    const cx = (x0 + x1) / 2 + sway * 2;
    const cy = Math.max(y0, y1) + sag + sway;
    g.strokeStyle = '#2a2420';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx, cy, x1, y1);
    g.stroke();
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const u = 1 - t;
      const px = u * u * x0 + 2 * u * t * cx + t * t * x1;
      const py = u * u * y0 + 2 * u * t * cy + t * t * y1;
      const flap = Math.sin(time * 11 + i * 1.7 + seed);
      const dx = 5 + flap * 2.5;
      const dy = 6 - Math.abs(flap) * 2;
      g.fillStyle = cols[(i + seed) % cols.length];
      g.beginPath();
      g.moveTo(px - 2.5, py);
      g.lineTo(px + 2.5, py);
      g.lineTo(px + 2.5 + dx, py + dy);
      g.lineTo(px - 2.5 + dx, py + dy + flap);
      g.closePath();
      g.fill();
    }
  }

  /** Jagged mountain range: each peak gets ridges, a ragged snow cap and a shaded east face. */
  private peaks(
    g: CanvasRenderingContext2D,
    list: number[][],
    base: number,
    body: string,
    snow: string,
    r: () => number
  ): void {
    for (const [x, top, hw] of list) {
      const ht = base - top;
      this.poly(
        g,
        [
          x - hw, base,
          x - hw * 0.62, top + ht * (0.42 + r() * 0.1),
          x - hw * 0.4, top + ht * (0.34 + r() * 0.08),
          x - hw * 0.16, top + ht * 0.1,
          x, top,
          x + hw * 0.12, top + ht * 0.14,
          x + hw * 0.3, top + ht * (0.24 + r() * 0.06),
          x + hw * 0.5, top + ht * (0.4 + r() * 0.1),
          x + hw, base,
        ],
        body
      );
      g.save();
      g.clip();
      const sy = top + ht * 0.36;
      const cap = [x + hw, top - 2, x - hw, top - 2];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        cap.push(x - hw + t * hw * 2, sy + (k % 2 ? -ht * 0.07 : ht * 0.05) + r() * 5 - Math.abs(t - 0.5) * ht * 0.12);
      }
      this.poly(g, cap, snow);
      // Gullies and ribs
      for (let k = 0; k < 4; k++) {
        const gx = x + (r() - 0.5) * hw * 0.5;
        this.line(g, gx, top + ht * 0.2, gx + (r() - 0.5) * hw * 1.2, base, 'rgba(20, 26, 44, 0.3)', 1);
        this.line(g, gx - 2, top + ht * 0.3, gx - 4 + (r() - 0.5) * 10, top + ht * 0.6, 'rgba(240, 244, 250, 0.3)', 1);
      }
      this.poly(g, [x, top, x + hw + 4, base, x + hw * 0.05, base], 'rgba(24, 32, 56, 0.3)');
      g.restore();
      // Dawn rim light on the west ridge
      this.line(g, x - hw * 0.16, top + ht * 0.1, x, top, 'rgba(255, 228, 210, 0.55)', 1);
    }
  }

  private buildSnowcap(g: CanvasRenderingContext2D, w: number, h: number): void {
    // Grey-blue dawn
    g.fillStyle = this.linGrad(g, 0, 0, 0, 270, [
      [0, '#253048'],
      [0.45, '#53627e'],
      [0.8, '#a2adc2'],
      [1, '#e2c9bc'],
    ]);
    g.fillRect(0, 0, w, h);
    this.glow(g, 200, 240, 170, '255,206,176', 0.4);
    this.glow(g, 200, 244, 60, '255,236,214', 0.45);
    const r = this.rng(77);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = `rgba(206, 214, 232, ${(0.05 + r() * 0.08).toFixed(3)})`;
      g.beginPath();
      g.ellipse(r() * w, 20 + r() * 150, 40 + r() * 80, 2 + r() * 5, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Three jagged ranges sinking into the blizzard haze
    const haze = (y0: number, y1: number, a: number) => {
      g.fillStyle = this.linGrad(g, 0, y0, 0, y1, [
        [0, 'rgba(200, 210, 228, 0)'],
        [1, `rgba(200, 210, 228, ${a})`],
      ]);
      g.fillRect(0, y0, w, y1 - y0);
    };
    this.peaks(g, [[50, 130, 90], [170, 100, 84], [300, 70, 120], [430, 112, 96]], 280, '#8b97b0', '#e8eef6', r);
    haze(140, 290, 0.55);
    this.peaks(g, [[10, 176, 74], [130, 150, 84], [250, 168, 90], [372, 146, 84], [476, 176, 64]], 310, '#5d6984', '#ccd5e3', r);
    haze(200, 320, 0.4);
    this.peaks(g, [[120, 226, 96], [250, 238, 80], [350, 214, 90]], 336, '#3d4659', '#b6c1d3', r);
    haze(250, 336, 0.25);

    // Left cliff wall with a frozen waterfall
    this.rockFace(g, [0, 0, 94, 0, 84, 38, 102, 80, 84, 134, 100, 192, 78, 252, 94, 302, 86, 336, 0, 336], '#30384a', r);
    this.poly(g, [26, 12, 78, 12, 76, 336, 24, 336], '#1b2230');
    const ice = ['#9ccbe2', '#c4e4f2', '#86b6d2', '#dff2fa'];
    for (let i = 0; i < 10; i++) {
      const top = 16 + r() * 14;
      g.fillStyle = ice[i % 4];
      g.fillRect(27 + i * 5, top, 5.5, 336 - top);
    }
    for (let y = 40; y < 336; y += 12 + r() * 10) {
      g.fillStyle = 'rgba(255, 255, 255, 0.28)';
      g.beginPath();
      g.ellipse(52 + (r() - 0.5) * 10, y, 18 + r() * 8, 3, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(40, 80, 120, 0.22)';
      g.fillRect(28, y + 3, 48, 1);
    }
    for (const gx of [34, 47, 61, 70]) {
      const gy = 40 + r() * 200;
      g.fillStyle = 'rgba(255, 255, 255, 0.6)';
      g.fillRect(gx, gy, 1, 30 + r() * 40);
    }
    this.glow(g, 52, 200, 50, '170,220,255', 0.18);
    this.icicles(g, 24, 80, 10, 14, r);
    g.strokeStyle = '#e6edf6';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(84, 38);
    g.lineTo(102, 80);
    g.moveTo(84, 134);
    g.lineTo(100, 192);
    g.moveTo(78, 252);
    g.lineTo(94, 302);
    g.stroke();

    // Right mountain mass + overhang (cliff tiles cols 26-29, overhang row 9)
    this.rockFace(
      g,
      [384, 146, 420, 126, 446, 110, 480, 98, 480, 336, 396, 336, 402, 282, 396, 238, 410, 206, 400, 188, 388, 176],
      '#353e52',
      r
    );
    this.rockFace(g, [316, 158, 392, 150, 404, 170, 388, 184, 364, 192, 342, 186, 326, 174], '#3a4358', r);
    g.strokeStyle = '#e6edf6';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(384, 146);
    g.lineTo(420, 126);
    g.lineTo(446, 110);
    g.lineTo(480, 98);
    g.stroke();
    for (let x = 322; x < 398; x += 5 + r() * 4) {
      const yU = 172 + 16 * Math.sin(((x - 316) / 88) * Math.PI);
      this.poly(g, [x - 1.6, yU - 2, x + 1.6, yU - 2, x, yU + 4 + r() * 11], 'rgba(214, 236, 248, 0.9)');
    }

    // Rock beneath the ledges
    this.rockFace(g, [366, 62, 434, 62, 428, 78, 410, 96, 394, 90, 376, 76], '#3a4356', r);
    this.icicles(g, 372, 428, 74, 9, r);
    this.rockFace(g, [238, 110, 306, 110, 300, 124, 284, 138, 266, 132, 250, 122], '#3a4356', r);
    this.icicles(g, 244, 300, 118, 8, r);
    this.rockFace(g, [286, 222, 354, 222, 348, 236, 330, 250, 308, 244, 294, 234], '#3a4356', r);
    this.icicles(g, 292, 348, 232, 8, r);

    // Wooden scaffold under the row-10 planks
    const wood = '#5a4232';
    const woodD = '#3a2a1e';
    const posts = [149, 175, 201];
    for (let b = 0; b < 2; b++) {
      const x0 = posts[b];
      const x1 = posts[b + 1];
      for (const [y0, y1] of [
        [178, 236],
        [240, 296],
        [300, 336],
      ]) {
        this.line(g, x0, y0, x1, y1, wood, 2);
        this.line(g, x1, y0, x0, y1, woodD, 2);
      }
    }
    for (const px of posts) {
      g.fillStyle = woodD;
      g.fillRect(px - 2, 176, 5, 160);
      g.fillStyle = wood;
      g.fillRect(px - 2, 176, 3, 160);
      g.fillStyle = 'rgba(230, 238, 248, 0.5)';
      g.fillRect(px - 2, 176, 1, 160);
    }
    for (const by of [236, 296]) {
      g.fillStyle = woodD;
      g.fillRect(144, by, 64, 4);
      g.fillStyle = wood;
      g.fillRect(144, by, 64, 2);
      g.fillStyle = '#e8eef6';
      g.fillRect(144, by - 2, 64, 2);
      g.fillStyle = '#241a12';
      for (const px of posts) g.fillRect(px - 3, by - 1, 7, 6);
    }

    // Snowy boulder under the row-17 outcrop + drifts on the floor
    this.rockFace(g, [182, 336, 186, 308, 196, 288, 252, 288, 262, 304, 270, 336], '#3e4759', r);
    for (let i = 0; i < 8; i++) {
      const sx = 190 + r() * 70;
      this.line(g, sx, 292 + r() * 36, sx + 6 + r() * 8, 290 + r() * 36, 'rgba(232, 238, 248, 0.45)', 1.5);
    }
    this.poly(g, [112, 336, 112, 330, 150, 324, 200, 330, 260, 322, 330, 328, 400, 324, 400, 336], '#cdd6e4');
    g.fillStyle = 'rgba(90, 110, 150, 0.25)';
    g.fillRect(112, 334, 288, 2);

    // Rope anchors
    g.fillStyle = '#2a2018';
    for (const [ax, ay] of [
      [96, 74],
      [96, 196],
      [404, 188],
      [370, 62],
    ]) {
      g.fillRect(ax - 1, ay, 3, 8);
    }
  }

  // ---------------------------------------------------------------------------
  // Floor 8 - Bell Cathedral (candle gold vs deep purple stone)
  // ---------------------------------------------------------------------------

  private drawBellCathedral(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    this.cachedLayer(ctx, 8, w, h, (g) => this.buildCathedral(g, w, h));

    // Coloured light beams from the rose window (gently breathing)
    const breathe = 0.75 + 0.25 * Math.sin(time * 0.45);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const beams: [number, number, string][] = [
      [196, 238, '255,110,130'],
      [212, 286, '255,205,110'],
      [228, 334, '120,160,255'],
      [244, 382, '130,235,170'],
    ];
    for (const [tx, bx, rgb] of beams) {
      ctx.fillStyle = `rgba(${rgb}, ${(0.065 * breathe).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(tx - 6, 70);
      ctx.lineTo(tx + 10, 64);
      ctx.lineTo(bx + 36, 336);
      ctx.lineTo(bx - 8, 336);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    this.glow(ctx, 224, 80, 70, '255,200,140', 0.18 + 0.08 * breathe);

    // Great bronze bell swaying under the vault
    const swing = Math.sin(time * 0.9) * 0.16;
    ctx.save();
    ctx.translate(318, 6);
    ctx.rotate(swing);
    ctx.fillStyle = '#3a2418';
    ctx.fillRect(-14, -2, 28, 7);
    ctx.fillStyle = '#7a5a2a';
    ctx.fillRect(-14, -2, 28, 1);
    ctx.fillStyle = '#8a5e2a';
    ctx.beginPath();
    ctx.moveTo(-8, 5);
    ctx.quadraticCurveTo(-11, 10, -11, 22);
    ctx.quadraticCurveTo(-12, 38, -22, 46);
    ctx.lineTo(22, 46);
    ctx.quadraticCurveTo(12, 38, 11, 22);
    ctx.quadraticCurveTo(11, 10, 8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(40, 18, 8, 0.4)';
    ctx.beginPath();
    ctx.moveTo(3, 5);
    ctx.lineTo(8, 5);
    ctx.quadraticCurveTo(11, 10, 11, 22);
    ctx.quadraticCurveTo(12, 38, 22, 46);
    ctx.lineTo(8, 46);
    ctx.quadraticCurveTo(5, 30, 3, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 226, 160, 0.55)';
    ctx.fillRect(-7, 10, 2, 26);
    ctx.fillStyle = '#c99a48';
    ctx.fillRect(-11, 20, 22, 2);
    ctx.fillRect(-19, 40, 38, 2);
    ctx.fillStyle = '#4a2e14';
    ctx.beginPath();
    ctx.ellipse(0, 46, 22, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a180a';
    ctx.beginPath();
    ctx.arc(-swing * 30, 48, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Candle flames (chandeliers, altar, niche)
    const cs = this.cathedralCandles;
    for (let i = 0; i < cs.length; i += 2) {
      const f = 0.8 + 0.2 * Math.sin(time * 9 + i * 1.7) * Math.cos(time * 5.3 + i);
      this.glow(ctx, cs[i], cs[i + 1] - 3, 12, '255,190,100', 0.55 * f);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillRect(cs[i] - 1, cs[i + 1] - 3 - f * 2, 2, 2 + f * 2);
    }
    const flick = 0.85 + 0.15 * Math.sin(time * 6.1);
    this.glow(ctx, 288, 234, 56, '255,180,100', 0.28 * flick);
    this.glow(ctx, 368, 170, 52, '255,180,100', 0.28 * flick);
    this.glow(ctx, 184, 250, 60, '255,190,110', 0.25 * flick);

    // Dust motes drifting through the light
    for (let i = 0; i < 28; i++) {
      const x = ((i * 83.1 + time * (3 + (i % 4))) % w) + Math.sin(time * 0.7 + i) * 6;
      const y = h - ((i * 57.7 + time * (4 + (i % 3) * 2)) % h);
      const a = 0.15 + 0.4 * (0.5 + 0.5 * Math.sin(time * 1.3 + i * 2.3));
      ctx.fillStyle = `rgba(255, 226, 170, ${a.toFixed(3)})`;
      const s = i % 5 === 0 ? 2 : 1;
      ctx.fillRect(x, y, s, s);
    }
  }

  private buildCathedral(g: CanvasRenderingContext2D, w: number, h: number): void {
    this.cathedralCandles = [];
    g.fillStyle = this.linGrad(g, 0, 0, 0, h, [
      [0, '#100818'],
      [0.45, '#221634'],
      [1, '#1a1028'],
    ]);
    g.fillRect(0, 0, w, h);
    const r = this.rng(88);

    // Masonry courses
    for (let i = 0; i < 70; i++) {
      const row = Math.floor(r() * 25);
      g.fillStyle = `rgba(150, 120, 190, ${(0.03 + r() * 0.05).toFixed(3)})`;
      g.fillRect(Math.floor(r() * 18) * 28 + (row % 2 ? 0 : 14), 6 + row * 14, 28, 14);
    }
    g.strokeStyle = 'rgba(8, 4, 14, 0.35)';
    g.lineWidth = 1;
    g.beginPath();
    for (let row = 0, y = 6; y < h; row++, y += 14) {
      g.moveTo(0, y + 0.5);
      g.lineTo(w, y + 0.5);
      for (let x = row % 2 ? 0 : 14; x < w; x += 28) {
        g.moveTo(x + 0.5, y);
        g.lineTo(x + 0.5, y + 14);
      }
    }
    g.stroke();
    g.fillStyle = this.linGrad(g, 0, 200, 0, h, [
      [0, 'rgba(255, 170, 80, 0)'],
      [1, 'rgba(255, 170, 80, 0.14)'],
    ]);
    g.fillRect(0, 200, w, h - 200);

    // Receding nave arches framing the rose window
    const arch = (x0: number, x1: number, ys: number, top: number, col: string, lw: number) => {
      const xm = (x0 + x1) / 2;
      const ctl = top + (ys - top) * 0.25;
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(x0, h);
      g.lineTo(x0, ys);
      g.quadraticCurveTo(x0 + 4, ctl, xm, top);
      g.quadraticCurveTo(x1 - 4, ctl, x1, ys);
      g.lineTo(x1, h);
      g.stroke();
      g.strokeStyle = 'rgba(242, 200, 107, 0.16)';
      g.lineWidth = 1;
      g.stroke();
    };
    arch(20, 428, 168, -44, '#1e1430', 12);
    arch(58, 390, 176, -10, '#281c3c', 8);
    arch(96, 352, 184, 22, '#33264a', 6);

    // Lancet windows flanking the rose
    for (const lx of [134, 314]) {
      g.beginPath();
      g.moveTo(lx - 9, 212);
      g.lineTo(lx - 9, 140);
      g.quadraticCurveTo(lx - 9, 128, lx, 120);
      g.quadraticCurveTo(lx + 9, 128, lx + 9, 140);
      g.lineTo(lx + 9, 212);
      g.closePath();
      g.fillStyle = '#1c2350';
      g.fill();
      g.strokeStyle = '#3a2d50';
      g.lineWidth = 3;
      g.stroke();
      for (let k = 0; k < 10; k++) {
        g.fillStyle = ['rgba(120,140,255,0.3)', 'rgba(220,90,120,0.25)', 'rgba(240,200,110,0.25)'][k % 3];
        g.fillRect(lx - 7 + (k % 2) * 7, 136 + Math.floor(k / 2) * 14, 6, 12);
      }
      g.fillStyle = 'rgba(10, 8, 20, 0.7)';
      g.fillRect(lx - 0.5, 124, 1, 88);
    }

    // Rose window
    const rx = 224;
    const ry = 80;
    g.fillStyle = '#2e2242';
    g.beginPath();
    g.arc(rx, ry, 50, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3c2e54';
    g.beginPath();
    g.arc(rx, ry, 47, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#140c24';
    g.beginPath();
    g.arc(rx, ry, 43, 0, Math.PI * 2);
    g.fill();
    this.glow(g, rx, ry, 90, '255,190,120', 0.25);
    const glass = ['#c4304a', '#2f62c8', '#e0a832', '#2f62c8', '#3e9a64', '#8a3ab8'];
    for (let k = 0; k < 12; k++) {
      const a0 = (k / 12) * Math.PI * 2 + 0.04;
      const a1 = ((k + 1) / 12) * Math.PI * 2 - 0.04;
      g.fillStyle = glass[k % 6];
      g.beginPath();
      g.arc(rx, ry, 40, a0, a1);
      g.arc(rx, ry, 15, a1, a0, true);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255, 240, 210, 0.22)';
      g.beginPath();
      g.arc(rx, ry, 31, a0 + 0.08, a1 - 0.08);
      g.arc(rx, ry, 21, a1 - 0.08, a0 + 0.08, true);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = '#2a1e3a';
    g.lineWidth = 2;
    g.beginPath();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.moveTo(rx + Math.cos(a) * 15, ry + Math.sin(a) * 15);
      g.lineTo(rx + Math.cos(a) * 43, ry + Math.sin(a) * 43);
    }
    g.moveTo(rx + 29, ry);
    g.arc(rx, ry, 29, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 12; k++) {
      const a = ((k + 0.5) / 12) * Math.PI * 2;
      g.fillStyle = 'rgba(242, 210, 122, 0.75)';
      g.beginPath();
      g.arc(rx + Math.cos(a) * 40, ry + Math.sin(a) * 40, 3.5, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#f4cf6a';
    g.beginPath();
    g.arc(rx, ry, 13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#c4304a';
    g.beginPath();
    g.arc(rx, ry, 6, 0, Math.PI * 2);
    g.fill();
    // Carved corbel under the window ledge
    this.poly(g, [192, 126, 256, 126, 244, 138, 236, 150, 212, 150, 204, 138], '#2e2242');
    this.line(g, 194, 127, 254, 127, '#c9a95a', 1);

    // Pools of coloured light on the floor
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const [px, rgb] of [
      [252, '255,110,130'],
      [300, '255,205,110'],
      [348, '120,160,255'],
      [396, '130,235,170'],
    ] as [number, string][]) {
      g.fillStyle = `rgba(${rgb}, 0.12)`;
      g.beginPath();
      g.ellipse(px, 332, 26, 5, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // Ceiling beam for the bell
    g.fillStyle = '#2a1a12';
    g.fillRect(286, 0, 64, 4);
    g.fillStyle = '#4a3020';
    g.fillRect(286, 3, 64, 1);

    // Organ: case below the exit loft, pipes rising above it
    const pipe = (x: number, top: number, bottom: number, pw: number) => {
      g.fillStyle = this.linGrad(g, x, 0, x + pw, 0, [
        [0, '#6e5a40'],
        [0.35, '#f0dca8'],
        [0.7, '#b89858'],
        [1, '#4a3a28'],
      ]);
      g.fillRect(x, top, pw, bottom - top);
      g.fillStyle = '#2a1c12';
      g.fillRect(x - 0.5, top, pw + 1, 1.5);
      g.fillRect(x + 1, bottom - 12, pw - 2, 3);
      this.poly(g, [x + 1, bottom - 9, x + pw - 1, bottom - 9, x + pw / 2, bottom - 5], '#4a3a28');
    };
    this.glow(g, 72, 30, 60, '255,200,120', 0.22);
    for (let i = 0; i < 13; i++) pipe(33 + i * 6, 4 + Math.abs(i - 6) * 3.5, 48, 5);
    g.fillStyle = '#2e1a12';
    g.fillRect(30, 62, 84, 46);
    g.fillStyle = '#4a2c1a';
    g.fillRect(32, 64, 80, 3);
    for (let i = 0; i < 10; i++) pipe(36 + i * 7.6, 72 + Math.abs(i - 4.5) * 2, 102, 4);
    g.strokeStyle = '#c9a95a';
    g.lineWidth = 1;
    g.strokeRect(31.5, 63.5, 81, 43);
    this.poly(g, [30, 108, 114, 108, 96, 124, 48, 124], '#24140e');
    this.line(g, 32, 109, 112, 109, 'rgba(201, 169, 90, 0.6)', 1);

    // Left buttress (cols 1-3) with a votive niche
    g.fillStyle = '#2a1f3a';
    g.fillRect(16, 130, 48, 206);
    g.strokeStyle = 'rgba(8, 4, 14, 0.45)';
    g.lineWidth = 1;
    for (let row = 0, y = 132; y < 336; row++, y += 12) {
      g.strokeRect(row % 2 ? 16.5 : 28.5, y + 0.5, 24, 12);
    }
    g.fillStyle = '#322646';
    g.fillRect(12, 296, 56, 40);
    g.fillRect(14, 222, 52, 6);
    this.poly(g, [12, 132, 68, 132, 64, 124, 40, 104, 16, 118], '#352a4a');
    this.poly(g, [36, 106, 44, 106, 40, 80], '#3a2e52');
    g.fillStyle = '#c9a95a';
    g.fillRect(39, 77, 2, 4);
    g.fillStyle = 'rgba(0, 0, 0, 0.3)';
    g.fillRect(16, 130, 4, 206);
    g.fillStyle = 'rgba(242, 200, 107, 0.2)';
    g.fillRect(62, 130, 2, 206);
    g.fillStyle = '#140c1e';
    g.beginPath();
    g.moveTo(30, 214);
    g.lineTo(30, 170);
    g.quadraticCurveTo(30, 158, 40, 152);
    g.quadraticCurveTo(50, 158, 50, 170);
    g.lineTo(50, 214);
    g.closePath();
    g.fill();
    g.fillStyle = '#3a2e48';
    g.beginPath();
    g.arc(40, 170, 4, 0, Math.PI * 2);
    g.fill();
    this.poly(g, [33, 212, 47, 212, 44, 176, 36, 176], '#3a2e48');
    g.fillStyle = '#efe4cc';
    g.fillRect(38, 206, 4, 6);
    this.cathedralCandles.push(40, 206);

    // Right buttress (tiles cols 27-29 rows 6-16): pinnacle above, plinth below
    this.poly(g, [432, 98, 464, 98, 448, 54], '#30243f');
    for (let k = 0; k < 4; k++) {
      const t = 0.2 + k * 0.2;
      this.poly(g, [432 + 16 * t, 98 - 44 * t, 428 + 16 * t, 94 - 44 * t, 434 + 16 * t, 92 - 44 * t], '#4a3a62');
      this.poly(g, [464 - 16 * t, 98 - 44 * t, 468 - 16 * t, 94 - 44 * t, 462 - 16 * t, 92 - 44 * t], '#4a3a62');
    }
    g.fillStyle = '#c9a95a';
    g.beginPath();
    g.arc(448, 53, 2.5, 0, Math.PI * 2);
    g.fill();
    this.line(g, 433, 98, 448, 56, 'rgba(242, 200, 107, 0.2)', 1);
    g.fillStyle = '#2a1f3a';
    g.fillRect(428, 272, 52, 64);
    g.fillStyle = '#322646';
    g.fillRect(424, 300, 56, 36);
    g.fillStyle = 'rgba(242, 200, 107, 0.2)';
    g.fillRect(428, 272, 2, 64);

    // Chandeliers whose rims are the 2-tile platforms
    this.chandelier(g, 288, 224, 196);
    this.chandelier(g, 368, 160, 132);

    // Altar: reredos, cloth, candlesticks
    const reredos = (inset: number) => {
      g.beginPath();
      g.moveTo(148 + inset, 288);
      g.lineTo(148 + inset, 226);
      g.quadraticCurveTo(150 + inset, 204 + inset, 184, 190 + inset * 1.5);
      g.quadraticCurveTo(218 - inset, 204 + inset, 220 - inset, 226);
      g.lineTo(220 - inset, 288);
      g.closePath();
    };
    for (const wx of [132, 220]) {
      g.fillStyle = '#24162a';
      g.fillRect(wx, 244, 16, 44);
      this.poly(g, [wx, 244, wx + 16, 244, wx + 8, 232], '#24162a');
      g.strokeStyle = 'rgba(201, 169, 90, 0.7)';
      g.lineWidth = 1;
      g.strokeRect(wx + 3.5, 250.5, 9, 30);
    }
    reredos(0);
    g.fillStyle = '#2a1a2e';
    g.fill();
    g.strokeStyle = '#c9a24a';
    g.lineWidth = 2;
    g.stroke();
    reredos(6);
    g.fillStyle = '#5a1626';
    g.fill();
    this.glow(g, 184, 240, 44, '255,200,110', 0.35);
    g.strokeStyle = 'rgba(242, 200, 107, 0.65)';
    g.lineWidth = 1;
    g.beginPath();
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const len = k % 2 ? 18 : 27;
      g.moveTo(184 + Math.cos(a) * 9, 240 + Math.sin(a) * 9);
      g.lineTo(184 + Math.cos(a) * len, 240 + Math.sin(a) * len);
    }
    g.stroke();
    g.fillStyle = '#f2c86b';
    g.beginPath();
    g.arc(184, 240, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#efe6d2';
    g.fillRect(140, 285, 88, 3);
    g.fillRect(140, 285, 5, 30);
    g.fillRect(223, 285, 5, 30);
    g.fillStyle = '#c9a24a';
    g.fillRect(140, 313, 5, 2);
    g.fillRect(223, 313, 5, 2);
    for (const cx of [124, 244]) {
      g.fillStyle = '#8a6a30';
      g.fillRect(cx - 1.5, 262, 3, 66);
      this.poly(g, [cx - 7, 336, cx + 7, 336, cx + 2, 326, cx - 2, 326], '#8a6a30');
      g.fillRect(cx - 4, 260, 8, 2);
      g.fillStyle = 'rgba(255, 226, 160, 0.5)';
      g.fillRect(cx - 1.5, 262, 1, 64);
      g.fillStyle = '#efe4cc';
      g.fillRect(cx - 2, 248, 4, 12);
      this.cathedralCandles.push(cx, 248);
    }

    // Pews (back row first)
    const pew = (x: number, y: number, pw: number, back: boolean) => {
      g.fillStyle = back ? '#2a1a12' : '#3e2618';
      g.fillRect(x, y, pw, 4);
      g.fillRect(x, y + 12, pw, 3);
      g.fillRect(x, y - 2, 4, 338 - y);
      g.fillRect(x + pw - 4, y - 2, 4, 338 - y);
      g.fillStyle = back ? 'rgba(242, 200, 107, 0.12)' : 'rgba(242, 200, 107, 0.28)';
      g.fillRect(x, y, pw, 1);
      g.fillRect(x, y - 2, 4, 1);
      g.fillRect(x + pw - 4, y - 2, 4, 1);
    };
    pew(256, 302, 104, true);
    pew(74, 302, 42, true);
    pew(262, 316, 98, false);
    pew(76, 316, 40, false);
  }

  private chandelier(g: CanvasRenderingContext2D, cx: number, rimY: number, hookY: number): void {
    // Chain from the vault
    g.strokeStyle = '#7a5c2a';
    g.lineWidth = 1;
    for (let y = 0; y < hookY; y += 7) {
      g.strokeRect(cx - 1.5, y + 0.5, 3, 4);
      g.fillStyle = '#b08a40';
      g.fillRect(cx - 0.5, y + 4.5, 1, 2.5);
    }
    g.fillStyle = '#d8a848';
    g.beginPath();
    g.arc(cx, hookY, 3, 0, Math.PI * 2);
    g.fill();
    const rx = 34;
    const ry = 7;
    const ringY = rimY + 10;
    g.strokeStyle = 'rgba(176, 138, 64, 0.85)';
    g.beginPath();
    for (const dx of [-rx, -rx * 0.4, rx * 0.4, rx]) {
      g.moveTo(cx, hookY);
      g.lineTo(cx + dx, ringY + (Math.abs(dx) < rx ? ry * 0.7 : 0));
    }
    g.stroke();
    // Bowl + finial under the rim
    g.fillStyle = '#7a5a26';
    g.beginPath();
    g.moveTo(cx - 17, rimY + 14);
    g.quadraticCurveTo(cx, rimY + 36, cx + 17, rimY + 14);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255, 220, 150, 0.6)';
    g.beginPath();
    g.moveTo(cx - 13, rimY + 17);
    g.quadraticCurveTo(cx - 6, rimY + 26, cx, rimY + 26);
    g.stroke();
    g.fillStyle = '#d8a848';
    g.beginPath();
    g.arc(cx, rimY + 27, 3, 0, Math.PI * 2);
    g.fill();
    g.fillRect(cx - 0.5, rimY + 30, 1, 6);
    g.beginPath();
    g.arc(cx, rimY + 38, 2, 0, Math.PI * 2);
    g.fill();
    // Candle ring
    g.strokeStyle = '#5a4020';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(cx, ringY, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#d8a848';
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(cx, ringY - 1, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      const x = cx + Math.cos(a) * rx;
      const y = ringY + Math.sin(a) * ry;
      g.fillStyle = '#5a4020';
      g.fillRect(x - 2.5, y - 1, 5, 2);
      g.fillStyle = '#efe4cc';
      g.fillRect(x - 1.5, y - 8, 3, 7);
      g.fillStyle = 'rgba(120, 90, 60, 0.4)';
      g.fillRect(x + 0.5, y - 8, 1, 7);
      this.cathedralCandles.push(x, y - 8);
    }
  }

  // ---------------------------------------------------------------------------
  // Floor 9 - Crystal Caverns (violet dark, cyan/magenta crystals)
  // ---------------------------------------------------------------------------

  private drawCrystalCaverns(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    this.cachedLayer(ctx, 9, w, h, (g) => this.buildCaverns(g, w, h));

    // Crystal clusters pulse with light
    const cg = this.crystalGlows;
    for (let i = 0; i < cg.length; i += 4) {
      const p = 0.5 + 0.5 * Math.sin(time * 1.6 + i * 0.9);
      this.glow(ctx, cg[i], cg[i + 1], cg[i + 2], cg[i + 3] ? '255,120,240' : '110,240,255', 0.12 + 0.22 * p);
    }
    const m = 0.5 + 0.5 * Math.sin(time * 0.8);
    this.glow(ctx, 168, 306, 42, '90,255,210', 0.2 + 0.15 * m);
    this.glow(ctx, 36, 214, 36, '255,120,240', 0.12 + 0.1 * (1 - m));
    this.glow(ctx, 436, 240, 34, '110,240,255', 0.12 + 0.1 * m);

    // Underground pool shimmer
    for (let i = 0; i < 12; i++) {
      const x = 216 + ((i * 37 + time * (6 + (i % 3) * 3)) % 118);
      const y = 323 + ((i * 5) % 11);
      const a = 0.15 + 0.3 * (0.5 + 0.5 * Math.sin(time * 2.4 + i * 1.3));
      ctx.fillStyle = i % 2 ? `rgba(126, 242, 255, ${a.toFixed(3)})` : `rgba(255, 150, 240, ${a.toFixed(3)})`;
      ctx.fillRect(x, y, 4 + (i % 3) * 3, 1);
    }

    // Drips from stalactite tips
    if (time > 0) {
      for (const [dx, dy, ph] of [
        [96, 96, 0],
        [311, 214, 0.7],
      ]) {
        const t = (time * 0.5 + ph) % 1.4;
        const y = dy + t * t * 220;
        if (y < 330) {
          ctx.fillStyle = 'rgba(160, 240, 255, 0.7)';
          ctx.fillRect(dx - 0.5, y, 1, 3);
        }
      }
    }

    // Drifting spores
    for (let i = 0; i < 26; i++) {
      const sp = 6 + (i % 4) * 3;
      const y = h - ((i * 61.7 + time * sp) % (h + 10));
      const x = ((i * 97.3) % w) + Math.sin(time * 0.7 + i * 1.9) * 10;
      const a = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(time * 2 + i * 2.7));
      const rgb = i % 3 === 0 ? '255,140,240' : i % 3 === 1 ? '120,240,255' : '170,255,170';
      this.glow(ctx, x, y, 5, rgb, a * 0.6);
      ctx.fillStyle = `rgba(${rgb}, ${a.toFixed(3)})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  /** One prism-shaped crystal shard; ang 0 points up, PI points down. */
  private shard(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    ang: number,
    len: number,
    wd: number,
    dark: string,
    main: string,
    light: string
  ): void {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    const hw = wd / 2;
    this.poly(g, [-hw, 0, -hw, -len * 0.78, 0, -len, hw, -len * 0.78, hw, 0], dark);
    this.poly(g, [-hw, 0, -hw, -len * 0.78, 0, -len, 0, 0], main);
    this.poly(g, [-hw * 0.6, -len * 0.1, -hw * 0.6, -len * 0.7, -hw * 0.15, -len * 0.84], light);
    g.restore();
  }

  private crystalCluster(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    s: number,
    magenta: boolean,
    down: boolean,
    r: () => number
  ): void {
    const dark = magenta ? '#5c1868' : '#0f5470';
    const main = magenta ? '#b03cc0' : '#22a6cc';
    const light = magenta ? '#ffb4f6' : '#b4f6ff';
    const dir = down ? 1 : -1;
    this.glow(g, x, y + dir * 12 * s, 34 * s, magenta ? '255,110,240' : '100,235,255', 0.35);
    for (const i of [0, 4, 1, 3, 2]) {
      const ang = (i - 2) * 0.32 + (r() - 0.5) * 0.2 + (down ? Math.PI : 0);
      const len = (14 + r() * 22) * s * (i === 2 ? 1.4 : 1);
      this.shard(g, x + (i - 2) * 3 * s, y, ang, len, (5 + r() * 4) * s, dark, main, light);
    }
    this.crystalGlows.push(x, y + dir * 10 * s, 26 * s, magenta ? 1 : 0);
  }

  private mushroom(
    g: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    topY: number,
    capRx: number,
    capRy: number,
    cap: string,
    rim: string,
    stalk: string,
    rgb: string
  ): void {
    const sw = capRx * 0.3;
    const sh = baseY - topY;
    g.fillStyle = stalk;
    g.beginPath();
    g.moveTo(x - sw * 1.5, baseY);
    g.quadraticCurveTo(x - sw, baseY - sh * 0.3, x - sw * 0.8, topY);
    g.lineTo(x + sw * 0.8, topY);
    g.quadraticCurveTo(x + sw, baseY - sh * 0.3, x + sw * 1.5, baseY);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(40, 10, 60, 0.3)';
    g.fillRect(x + sw * 0.25, topY, sw * 0.55, sh);
    g.fillStyle = 'rgba(255, 255, 255, 0.25)';
    g.fillRect(x - sw * 0.55, topY + 2, 1.5, sh - 4);
    g.fillStyle = rim;
    for (let k = 0; k < 4; k++) g.fillRect(x - sw * 0.4 + ((k * 7) % (sw * 1.2)), topY + 6 + k * (sh / 5), 1.5, 1.5);
    g.fillStyle = 'rgba(30, 10, 50, 0.85)';
    g.beginPath();
    g.ellipse(x, topY + 1, capRx * 0.9, capRy * 0.45, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = cap;
    g.beginPath();
    g.ellipse(x, topY, capRx, capRy, 0, Math.PI, 0);
    g.closePath();
    g.fill();
    g.fillStyle = rim;
    g.beginPath();
    g.ellipse(x, topY, capRx, 1.6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.arc(x - capRx * 0.6 + k * capRx * 0.3, topY - capRy * (0.35 + (k % 2) * 0.25), 1 + (k % 2), 0, Math.PI * 2);
      g.fill();
    }
    this.glow(g, x, topY + 6, capRx * 1.4, rgb, 0.3);
  }

  private buildCaverns(g: CanvasRenderingContext2D, w: number, h: number): void {
    this.crystalGlows = [];
    g.fillStyle = this.linGrad(g, 0, 0, 0, h, [
      [0, '#090412'],
      [0.5, '#160b28'],
      [1, '#0d0619'],
    ]);
    g.fillRect(0, 0, w, h);
    const r = this.rng(99);
    this.glow(g, 300, 240, 160, '90,200,255', 0.16);
    this.glow(g, 90, 150, 130, '220,90,255', 0.16);
    this.glow(g, 420, 90, 110, '120,90,255', 0.14);

    // Huge dim crystals far back
    const far = (x: number, ang: number, len: number, wd: number) =>
      this.shard(g, x, 340, ang, len, wd, 'rgba(40, 24, 80, 0.6)', 'rgba(90, 60, 150, 0.45)', 'rgba(170, 140, 240, 0.2)');
    far(150, -0.15, 170, 30);
    far(270, 0.05, 210, 36);
    far(330, 0.22, 140, 26);
    far(410, -0.1, 120, 22);

    // Cavern side walls
    const lightV = 'rgba(160, 120, 230, 0.1)';
    const darkV = 'rgba(0, 0, 0, 0.3)';
    this.rockFace(g, [0, 0, 70, 0, 46, 70, 74, 150, 34, 230, 62, 300, 40, 336, 0, 336], '#1c1130', r, lightV, darkV);
    this.rockFace(g, [480, 0, 416, 0, 440, 80, 408, 170, 446, 250, 426, 336, 480, 336], '#1c1130', r, lightV, darkV);

    // Ceiling and stalactites (open shaft above cols 23-26)
    g.fillStyle = '#1a102a';
    g.beginPath();
    g.moveTo(0, 0);
    for (let x = 0; x <= w; x += 16) g.lineTo(x, x >= 360 && x <= 440 ? 0 : 6 + r() * 8);
    g.lineTo(w, 0);
    g.closePath();
    g.fill();
    for (let x = 10; x < 470; x += 14 + r() * 14) {
      if (x > 352 && x < 444) continue;
      const len = 10 + r() * 34;
      const wd = 4 + r() * 6;
      this.poly(g, [x - wd, 0, x + wd, 0, x + (r() - 0.5) * 3, len], '#231636');
      this.line(g, x - wd * 0.5, 2, x, len - 2, 'rgba(160, 120, 230, 0.18)', 1);
    }
    // Glow-worm threads
    for (const [tx, len] of [
      [180, 60],
      [196, 88],
      [338, 52],
      [176, 40],
    ]) {
      this.line(g, tx, 8, tx, 8 + len, 'rgba(170, 255, 230, 0.18)', 1);
      this.glow(g, tx, 8 + len, 5, '150,255,220', 0.6);
    }

    // Stalactite mass (tiles rows 2-3 cols 5-7)
    this.rockFace(g, [70, 0, 140, 0, 136, 18, 132, 34, 76, 34, 70, 16], '#2a1c40', r, lightV, darkV, 20);
    for (const [sx, len] of [
      [84, 22],
      [96, 34],
      [110, 18],
      [122, 30],
    ]) {
      this.poly(g, [sx - 6, 62, sx + 6, 62, sx, 62 + len], '#2a1c40');
      this.line(g, sx - 3, 64, sx, 60 + len, 'rgba(180, 140, 255, 0.25)', 1);
    }
    this.crystalCluster(g, 136, 30, 0.45, true, false, r);

    // Rock and crystals under the stone ledges
    this.rockFace(g, [366, 62, 450, 62, 440, 76, 420, 86, 396, 80, 376, 72], '#2a1c40', r, lightV, darkV, 16);
    this.crystalCluster(g, 420, 74, 0.5, false, true, r);
    this.rockFace(g, [94, 110, 162, 110, 154, 124, 132, 136, 110, 128, 100, 120], '#2a1c40', r, lightV, darkV, 16);
    this.crystalCluster(g, 128, 122, 0.6, true, true, r);

    // Crystal ledges: spikes hanging beneath
    this.crystalCluster(g, 248, 96, 0.75, true, true, r);
    this.poly(g, [304, 174, 320, 174, 316, 194, 311, 214], '#2a1c40');
    this.crystalCluster(g, 262, 176, 0.9, false, true, r);
    this.crystalCluster(g, 290, 176, 0.55, false, true, r);

    // Background giant mushrooms
    this.mushroom(g, 36, 336, 214, 32, 14, '#9a3ab8', '#ffb0f4', '#6a5490', '255,120,240');
    this.mushroom(g, 436, 336, 240, 28, 12, '#2a8ab0', '#a8f4ff', '#56689a', '110,240,255');
    this.mushroom(g, 132, 336, 318, 9, 5, '#c04ac8', '#ffb0f4', '#8a78b0', '255,120,240');
    this.mushroom(g, 420, 336, 318, 9, 5, '#30c0c8', '#a8fff0', '#8a78b0', '110,240,255');
    this.mushroom(g, 448, 336, 326, 6, 3, '#c04ac8', '#ffb0f4', '#8a78b0', '255,120,240');

    // Wall and floor crystal clusters
    this.crystalCluster(g, 40, 260, 0.6, false, false, r);
    this.crystalCluster(g, 452, 200, 0.6, true, false, r);
    this.crystalCluster(g, 200, 336, 1.0, false, false, r);
    this.crystalCluster(g, 344, 336, 0.6, true, false, r);
    this.crystalCluster(g, 228, 336, 0.5, true, false, r);

    // Underground pool with reflections
    g.fillStyle = this.linGrad(g, 0, 318, 0, 336, [
      [0, '#1c2a4a'],
      [1, '#0c0a1e'],
    ]);
    g.beginPath();
    g.ellipse(276, 337, 70, 17, 0, Math.PI, 0);
    g.closePath();
    g.fill();
    for (const [fx, rgb] of [
      [214, '110,240,255'],
      [240, '255,140,240'],
      [262, '110,240,255'],
      [300, '110,240,255'],
      [330, '255,140,240'],
    ] as [number, string][]) {
      g.fillStyle = `rgba(${rgb}, 0.18)`;
      g.fillRect(fx, 324, 2, 12);
      g.fillRect(fx - 2, 330, 6, 1);
    }
    g.strokeStyle = 'rgba(126, 242, 255, 0.4)';
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(276, 337, 70, 17, 0, Math.PI * 1.05, Math.PI * 1.95);
    g.stroke();

    // Stalagmite around the col-23 pillar
    this.rockFace(
      g,
      [350, 336, 358, 302, 364, 272, 369, 248, 375, 230, 381, 248, 388, 274, 394, 304, 402, 336],
      '#2a1c40',
      r,
      lightV,
      darkV,
      24
    );
    this.crystalCluster(g, 400, 336, 0.55, false, false, r);

    // Mushroom stalk under the bouncy cap (slime tiles row 18 cols 9-11)
    this.mushroom(g, 168, 336, 302, 30, 10, '#2ec8b0', '#a8fff0', '#cfc0ea', '90,255,210');
  }

  // ---------------------------------------------------------------------------
  // Floor 10 - Sky Gardens (golden hour above the clouds)
  // ---------------------------------------------------------------------------

  private drawSkyGardens(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    this.cachedLayer(ctx, 10, w, h, (g) => this.buildSkyGardens(g, w, h));

    // Slow cloud wisps
    ctx.fillStyle = 'rgba(255, 240, 230, 0.16)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 140 + time * (5 + i * 2)) % 640) - 80;
      ctx.beginPath();
      ctx.ellipse(cx, 150 + i * 34, 60, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Waterfalls pouring off the islands
    this.fallStreaks(ctx, 141, 282, 334, time);
    this.fallStreaks(ctx, 370, 116, 300, time);
    const mist = 0.5 + 0.5 * Math.sin(time * 2.2);
    this.glow(ctx, 141, 334, 12 + mist * 3, '255,255,255', 0.5);

    // Glint sliding across the glass bridge
    const gx = 150 + ((time * 40) % 200);
    if (gx < 204) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.moveTo(gx, 147);
      ctx.lineTo(gx + 4, 147);
      ctx.lineTo(gx - 2, 159);
      ctx.lineTo(gx - 6, 159);
      ctx.closePath();
      ctx.fill();
    }

    // Pollen rising from the giant flower
    for (let i = 0; i < 6; i++) {
      const age = (time * 0.25 + i / 6) % 1;
      const px = 56 + Math.sin(time * 1.3 + i * 2) * 14;
      const py = 222 - age * 60;
      this.glow(ctx, px, py, 5, '255,230,140', (1 - age) * 0.8);
    }

    // Birds gliding across the golden sky
    ctx.strokeStyle = '#5a4a6a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const bx = ((time * (12 + i * 3) + i * 140) % 560) - 40;
      const by = 92 + i * 28 + Math.sin(time * 1.2 + i * 2) * 6;
      const f = Math.sin(time * 6 + i * 1.3) * 3;
      ctx.moveTo(bx - 5, by - f);
      ctx.quadraticCurveTo(bx - 2.5, by - 2, bx, by);
      ctx.quadraticCurveTo(bx + 2.5, by - 2, bx + 5, by - f);
    }
    ctx.stroke();

    // Drifting petals
    for (let i = 0; i < 16; i++) {
      const sp = 30 + (i % 5) * 12;
      const x = ((i * 67.3 + time * sp) % (w + 40)) - 20;
      const y = ((i * 41.9 + time * (10 + (i % 3) * 5)) % (h - 20)) + Math.sin(time * 1.4 + i) * 8;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 2 + i);
      ctx.fillStyle = i % 3 ? '#f7a8c8' : '#fff0f6';
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.5, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private fallStreaks(ctx: CanvasRenderingContext2D, x: number, y0: number, y1: number, time: number): void {
    const len = y1 - y0;
    for (let i = 0; i < 10; i++) {
      const y = y0 + ((i * 29.3 + time * 110) % len);
      const a = 1 - (y - y0) / len;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.2 + 0.5 * a).toFixed(3)})`;
      ctx.fillRect(x - 2 + (i % 4), y, 1, 7);
    }
  }

  /** Rocky underside of a floating island, with soil lip, grass fringe and hanging roots. */
  private islandUnder(
    g: CanvasRenderingContext2D,
    x0: number,
    x1: number,
    y: number,
    depth: number,
    r: () => number
  ): void {
    const cx = (x0 + x1) / 2;
    const hw = (x1 - x0) / 2;
    this.rockFace(
      g,
      [
        x0 - 3, y,
        x1 + 3, y,
        x1 - hw * 0.15, y + depth * 0.35,
        x1 - hw * 0.45, y + depth * 0.7,
        cx + 2, y + depth,
        x0 + hw * 0.4, y + depth * 0.62,
        x0 + hw * 0.12, y + depth * 0.3,
      ],
      '#8c6f5a',
      r,
      'rgba(255, 220, 170, 0.25)',
      'rgba(60, 40, 30, 0.3)',
      24
    );
    g.fillStyle = '#6a4a34';
    g.fillRect(x0 - 3, y - 2, x1 - x0 + 6, 5);
    for (let x = x0 - 2; x < x1 + 2; x += 3) {
      this.poly(g, [x, y + 2, x + 3, y + 2, x + 1.5, y + 4 + r() * 4], '#5cae44');
    }
    g.strokeStyle = '#5a3e2a';
    g.lineWidth = 1;
    g.beginPath();
    for (let k = 0; k < 7; k++) {
      const rx = x0 + hw * 0.3 + r() * hw * 1.3;
      const ry = y + depth * 0.3 + r() * depth * 0.4;
      const len = 8 + r() * 18;
      g.moveTo(rx, ry);
      g.quadraticCurveTo(rx + (r() - 0.5) * 8, ry + len * 0.5, rx + (r() - 0.5) * 4, ry + len);
    }
    g.stroke();
    for (let k = 0; k < 3; k++) {
      const vx = x0 + 4 + r() * hw * 2 - 8;
      const len = 10 + r() * 14;
      this.line(g, vx, y + 2, vx + 1, y + len, '#4e9a40', 1);
      g.fillStyle = '#f7a8c8';
      g.fillRect(vx, y + len * 0.5, 2, 2);
      g.fillRect(vx + 1, y + len - 1, 2, 2);
    }
  }

  private buildSkyGardens(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = this.linGrad(g, 0, 0, 0, h, [
      [0, '#4d6cb6'],
      [0.32, '#8da2d8'],
      [0.6, '#eab4b0'],
      [0.78, '#ffcf98'],
      [1, '#ffe4b4'],
    ]);
    g.fillRect(0, 0, w, h);
    const r = this.rng(1010);

    // Low golden sun with soft rays
    this.glow(g, 392, 244, 190, '255,214,150', 0.55);
    this.glow(g, 392, 244, 50, '255,244,210', 0.9);
    g.fillStyle = '#fff4d0';
    g.beginPath();
    g.arc(392, 244, 16, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 7; k++) {
      const a = Math.PI + 0.25 + k * 0.28;
      g.fillStyle = 'rgba(255, 220, 160, 0.045)';
      g.beginPath();
      g.moveTo(392, 244);
      g.lineTo(392 + Math.cos(a - 0.05) * 520, 244 + Math.sin(a - 0.05) * 520);
      g.lineTo(392 + Math.cos(a + 0.05) * 520, 244 + Math.sin(a + 0.05) * 520);
      g.closePath();
      g.fill();
    }
    g.restore();
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(255, 222, 222, ${(0.12 + r() * 0.13).toFixed(3)})`;
      g.beginPath();
      g.ellipse(r() * w, 24 + r() * 180, 40 + r() * 60, 3 + r() * 3, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Distant floating islands
    const distant = (cx: number, y: number, hw: number, depth: number) => {
      this.poly(g, [cx - hw, y, cx + hw, y, cx + hw * 0.4, y + depth * 0.6, cx, y + depth, cx - hw * 0.5, y + depth * 0.5], 'rgba(150, 120, 160, 0.55)');
      g.fillStyle = 'rgba(120, 160, 130, 0.6)';
      g.beginPath();
      g.ellipse(cx, y, hw + 1, 3, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(cx - hw * 0.3, y - 5, hw * 0.28, 0, Math.PI * 2);
      g.arc(cx + hw * 0.2, y - 4, hw * 0.22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.35)';
      g.fillRect(cx + hw * 0.6, y, 1, depth * 1.6);
    };
    distant(98, 112, 26, 22);
    distant(436, 186, 20, 16);
    distant(262, 214, 16, 12);

    // Sea of clouds
    const puffRow = (y: number, rmin: number, rmax: number, col: string, shadow: string) => {
      for (let x = -20; x < w + 30; x += 18 + r() * 16) {
        const rr = rmin + r() * (rmax - rmin);
        g.fillStyle = shadow;
        g.beginPath();
        g.arc(x + 2, y + 4, rr, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = col;
        g.beginPath();
        g.arc(x, y, rr, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255, 244, 210, 0.45)';
        g.beginPath();
        g.arc(x + rr * 0.2, y - rr * 0.45, rr * 0.45, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = col;
      g.fillRect(0, y, w, h - y);
    };
    puffRow(254, 16, 30, '#f6c6b6', 'rgba(190, 140, 170, 0.4)');
    puffRow(280, 18, 32, '#fcd9c0', 'rgba(200, 150, 160, 0.35)');
    puffRow(308, 20, 34, '#fff0dc', 'rgba(210, 170, 170, 0.3)');

    // Terrace balustrade and flowering bushes on the floor
    g.fillStyle = '#f4efe4';
    g.fillRect(236, 318, 124, 3);
    g.fillRect(236, 333, 124, 3);
    for (let x = 240; x < 358; x += 8) {
      g.fillStyle = '#e4dccb';
      g.fillRect(x, 321, 3, 12);
      g.beginPath();
      g.ellipse(x + 1.5, 327, 2.5, 3, 0, 0, Math.PI * 2);
      g.fill();
    }
    const bush = (bx: number, bw: number) => {
      for (let k = 0; k < 5; k++) {
        g.fillStyle = k % 2 ? '#4e9a40' : '#5cae44';
        g.beginPath();
        g.arc(bx + (k / 4) * bw, 330 - (k % 2) * 4, 7 + (k % 3) * 2, 0, Math.PI * 2);
        g.fill();
      }
      for (let k = 0; k < 8; k++) {
        g.fillStyle = k % 2 ? '#fff0f6' : '#f28ab0';
        g.fillRect(bx - 4 + r() * (bw + 8), 320 + r() * 12, 2, 2);
      }
    };
    bush(92, 30);
    bush(442, 16);

    // Giant flower: stem, leaves, petals behind the flower pad (row 14 cols 2-4)
    g.strokeStyle = '#3e8a3a';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(64, 336);
    g.bezierCurveTo(76, 300, 44, 280, 56, 240);
    g.stroke();
    g.strokeStyle = '#7cc85a';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(61, 336);
    g.bezierCurveTo(73, 300, 41, 280, 53, 242);
    g.stroke();
    const leaf = (x: number, y: number, rot: number, len: number) => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.fillStyle = '#4e9a40';
      g.beginPath();
      g.ellipse(len / 2, 0, len / 2, len / 6, 0, 0, Math.PI * 2);
      g.fill();
      this.line(g, 0, 0, len, 0, '#2e6a2a', 1);
      g.restore();
    };
    leaf(64, 304, -0.5, 30);
    leaf(56, 276, Math.PI + 0.5, 24);
    this.glow(g, 56, 226, 46, '255,220,150', 0.35);
    const petals = (n: number, len: number, rot: number, col: string, vein: string) => {
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + rot;
        const l = Math.sin(a) < 0 ? len : len * 0.75;
        g.save();
        g.translate(56 + Math.cos(a) * l * 0.62, 230 + Math.sin(a) * l * 0.5);
        g.rotate(a);
        g.fillStyle = col;
        g.beginPath();
        g.ellipse(0, 0, l * 0.55, 8, 0, 0, Math.PI * 2);
        g.fill();
        this.line(g, -l * 0.4, 0, l * 0.45, 0, vein, 1);
        g.restore();
      }
    };
    petals(10, 38, 0.3, '#c85a8c', 'rgba(255, 200, 220, 0.4)');
    petals(10, 32, 0, '#ee7fae', 'rgba(255, 220, 235, 0.7)');
    for (const sx of [40, 56, 72]) this.poly(g, [sx - 5, 239, sx + 5, 239, sx, 250], '#3e8a3a');

    // Floating island A (row 17) with a waterfall spilling off its left edge
    this.islandUnder(g, 144, 224, 288, 30, r);
    g.fillStyle = 'rgba(220, 240, 255, 0.5)';
    g.fillRect(139, 282, 5, 54);
    g.fillStyle = 'rgba(255, 255, 255, 0.55)';
    g.beginPath();
    g.ellipse(141, 334, 9, 3, 0, 0, Math.PI * 2);
    g.fill();

    // Floating island B (row 7) with a long waterfall and a blossom tree
    this.islandUnder(g, 304, 368, 128, 60, r);
    g.fillStyle = this.linGrad(g, 0, 116, 0, 300, [
      [0, 'rgba(220, 240, 255, 0.6)'],
      [1, 'rgba(220, 240, 255, 0)'],
    ]);
    g.fillRect(368, 116, 5, 184);
    g.fillStyle = '#6a4a34';
    g.fillRect(350, 84, 4, 28);
    this.line(g, 352, 96, 342, 86, '#6a4a34', 2);
    for (const [tx, ty, tr, col] of [
      [342, 82, 10, '#4e9a40'],
      [362, 82, 10, '#4e9a40'],
      [352, 74, 14, '#5cae44'],
      [358, 70, 7, '#8ad46a'],
    ] as [number, number, number, string][]) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(tx, ty, tr, 0, Math.PI * 2);
      g.fill();
    }
    for (let k = 0; k < 12; k++) {
      g.fillStyle = k % 3 ? '#f7a8c8' : '#fff0f6';
      g.fillRect(336 + r() * 32, 62 + r() * 28, 2, 2);
    }

    // Glass bridge railing (row 10 cols 9-12)
    g.fillStyle = 'rgba(210, 240, 255, 0.24)';
    g.fillRect(144, 146, 64, 14);
    g.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    g.lineWidth = 1;
    g.beginPath();
    for (const px of [150, 166, 182, 198]) {
      g.moveTo(px, 158);
      g.lineTo(px + 6, 149);
    }
    g.stroke();
    g.fillStyle = '#e4dccb';
    for (const px of [144, 160, 176, 192, 206]) g.fillRect(px, 146, 2, 14);
    g.fillStyle = '#d8b860';
    g.fillRect(143, 144, 66, 2);
    g.fillStyle = 'rgba(200, 235, 255, 0.16)';
    g.beginPath();
    g.moveTo(146, 176);
    g.quadraticCurveTo(176, 198, 206, 176);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(230, 248, 255, 0.6)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(146, 176);
    g.quadraticCurveTo(176, 198, 206, 176);
    g.stroke();
    for (const lx of [145, 207]) {
      this.glow(g, lx, 140, 10, '200,240,255', 0.8);
      g.fillStyle = '#ffffff';
      g.fillRect(lx - 1, 139, 2, 2);
    }

    // Marble base beneath the crown pedestal
    this.poly(g, [190, 78, 290, 78, 282, 86, 266, 90, 254, 104, 240, 110, 226, 104, 214, 90, 198, 86], '#e4dccb');
    this.poly(g, [240, 78, 290, 78, 282, 86, 266, 90, 254, 104, 240, 110], 'rgba(150, 120, 90, 0.22)');
    this.line(g, 196, 85, 284, 85, '#d8b860', 1);
    for (const vx of [204, 230, 258, 276]) {
      const len = 10 + r() * 14;
      this.line(g, vx, 84, vx + 1, 84 + len, '#4e9a40', 1);
      g.fillStyle = '#f28ab0';
      g.fillRect(vx, 84 + len - 1, 2, 2);
    }

    // Gazebo around the crown (crown spot x 228-252, y 44-64 stays clear)
    this.glow(g, 240, 48, 46, '255,232,170', 0.35);
    const column = (cx: number, wd: number, col: string) => {
      g.fillStyle = col;
      g.fillRect(cx - wd / 2, 37, wd, 27);
      g.fillRect(cx - wd / 2 - 2, 34, wd + 4, 3);
      g.fillRect(cx - wd / 2 - 1, 62, wd + 2, 2);
      g.fillStyle = 'rgba(120, 100, 80, 0.25)';
      g.fillRect(cx - 1, 37, 1, 25);
      g.fillRect(cx + wd / 2 - 1.5, 37, 1.5, 25);
      g.strokeStyle = '#5aa648';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(cx, 34);
      for (let y = 36; y <= 62; y += 3) g.lineTo(cx + Math.sin(y * 0.45) * wd * 0.6, y);
      g.stroke();
      g.fillStyle = '#f28ab0';
      g.fillRect(cx + 1, 42, 2, 2);
      g.fillRect(cx - 3, 54, 2, 2);
    };
    column(214, 5, '#ddd3bf');
    column(266, 5, '#ddd3bf');
    column(199, 8, '#f4efe4');
    column(281, 8, '#f4efe4');
    g.fillStyle = '#f4efe4';
    g.fillRect(188, 26, 104, 8);
    g.fillStyle = '#cfc4ad';
    g.fillRect(188, 32, 104, 2);
    g.fillStyle = '#d8b860';
    g.fillRect(188, 28, 104, 1);
    g.fillStyle = '#f7f3ea';
    g.beginPath();
    g.ellipse(240, 26, 44, 10, 0, Math.PI, 0);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(150, 120, 90, 0.2)';
    g.beginPath();
    g.ellipse(240, 26, 44, 10, 0, Math.PI * 1.5, 0);
    g.lineTo(240, 26);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(216, 184, 96, 0.6)';
    g.lineWidth = 1;
    g.beginPath();
    for (let k = -3; k <= 3; k++) {
      g.moveTo(240, 16);
      g.quadraticCurveTo(240 + k * 10, 18, 240 + k * 14, 26);
    }
    g.stroke();
  }
}
