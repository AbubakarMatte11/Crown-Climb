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
        this.drawTempestGallery(ctx, W, H, time);
        break;
      case 8:
        this.drawGlacialGale(ctx, W, H, time);
        break;
      case 9:
        this.drawAbyssalSpire(ctx, W, H, time);
        break;
      case 11:
        this.drawSpringmossTerrace(ctx, W, H, time);
        break;
      case 12:
        this.drawGearworksGallery(ctx, W, H, time);
        break;
      case 13:
        this.drawCrumblingCauseway(ctx, W, H, time);
        break;
      case 14:
        this.drawCrownsRest(ctx, W, H, time);
        break;
      default:
        this.drawCelestialSummit(ctx, W, H, time);
        break;
    }
  }

  // ---------------------------------------------------------------------------
  // Shared helpers for the painted floors (1-6)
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

  private drawGear(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    teeth: number,
    angle: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 6;

    ctx.beginPath();
    ctx.arc(0, 0, radius - 6, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(-3.5, -radius - 3, 7, 8);
      ctx.restore();
    }

    // Spokes
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -(radius - 8), Math.sin(a) * -(radius - 8));
      ctx.lineTo(Math.cos(a) * (radius - 8), Math.sin(a) * (radius - 8));
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTempestGallery(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0d1220');
    bg.addColorStop(1, '#1e273d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Periodic lightning flash & jagged bolt
    const cycle = time % 6.4;
    if (cycle > 6.22) {
      ctx.fillStyle = 'rgba(190, 227, 248, 0.16)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(235, 248, 255, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(310, 0);
      ctx.lineTo(295, 58);
      ctx.lineTo(318, 92);
      ctx.lineTo(292, 168);
      ctx.stroke();
    }

    // Rolling storm clouds
    const drift = (time * 22) % (w + 150);
    for (const [cx, cy, cw] of [
      [25, 52, 130],
      [215, 118, 160],
      [365, 38, 115],
    ]) {
      const x = ((cx + drift) % (w + 150)) - 150;
      ctx.fillStyle = 'rgba(35, 45, 70, 0.78)';
      ctx.beginPath();
      ctx.roundRect(x, cy, cw, 22, 11);
      ctx.roundRect(x + 18, cy - 11, cw - 36, 16, 8);
      ctx.fill();
    }

    // Slanted storm rain streaks
    ctx.strokeStyle = 'rgba(144, 205, 244, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 32; i++) {
      const rx = (i * 41 + time * 110) % (w + 40) - 20;
      const ry = (i * 29 + time * 260) % h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 14);
      ctx.stroke();
    }
  }

  private drawGlacialGale(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f2036');
    bg.addColorStop(0.55, '#1e3c5c');
    bg.addColorStop(1, '#2b4d6e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Distant jagged ice spires
    ctx.fillStyle = 'rgba(144, 205, 244, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(65, 160);
    ctx.lineTo(130, 240);
    ctx.lineTo(240, 115);
    ctx.lineTo(340, 220);
    ctx.lineTo(420, 145);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Fast swirling blizzard snow particles
    ctx.fillStyle = 'rgba(240, 249, 255, 0.65)';
    for (let i = 0; i < 46; i++) {
      const sx = (i * 43 + time * (75 + (i % 5) * 18)) % w;
      const sy = (i * 31 + time * (42 + (i % 3) * 14)) % h;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.1 + (i % 2) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawAbyssalSpire(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#140818');
    bg.addColorStop(0.55, '#2b0f26');
    bg.addColorStop(1, '#1a0c1d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Ominous crimson-gold solar eclipse
    const ex = 240;
    const ey = 104;
    const corona = ctx.createRadialGradient(ex, ey, 22, ex, ey, 90);
    corona.addColorStop(0, 'rgba(245, 101, 101, 0.55)');
    corona.addColorStop(0.45, 'rgba(229, 62, 62, 0.18)');
    corona.addColorStop(1, 'rgba(155, 44, 44, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(ex, ey, 90, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#09050c';
    ctx.beginPath();
    ctx.arc(ex, ey, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#feb2b2';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Floating shattered obsidian monoliths
    ctx.fillStyle = 'rgba(18, 9, 24, 0.8)';
    for (const [mx, my, mw, mh, phase] of [
      [74, 150, 18, 54, 0],
      [386, 130, 22, 62, 1.8],
      [130, 248, 14, 38, 3.1],
    ]) {
      const bob = Math.sin(time * 1.4 + phase) * 5;
      ctx.fillRect(mx, my + bob, mw, mh);
    }

    // Rising glowing embers
    for (let i = 0; i < 24; i++) {
      const rx = (i * 53 + Math.sin(time * 2 + i) * 18 + w) % w;
      const ry = h - ((i * 37 + time * (26 + (i % 4) * 8)) % h);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(252, 129, 129, 0.65)' : 'rgba(246, 213, 92, 0.6)';
      ctx.beginPath();
      ctx.arc(rx, ry, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawCelestialSummit(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#050816');
    bg.addColorStop(0.55, '#101b3b');
    bg.addColorStop(1, '#1e2c54');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Radiant golden-indigo nebula wash
    const neb = ctx.createRadialGradient(240, 130, 20, 240, 130, 210);
    neb.addColorStop(0, 'rgba(246, 213, 92, 0.14)');
    neb.addColorStop(0.5, 'rgba(128, 90, 213, 0.12)');
    neb.addColorStop(1, 'rgba(16, 27, 59, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, w, h);

    // Moon halo & luminous moon
    const moonGlow = ctx.createRadialGradient(388, 68, 16, 388, 68, 80);
    moonGlow.addColorStop(0, 'rgba(254, 252, 191, 0.42)');
    moonGlow.addColorStop(1, 'rgba(254, 252, 191, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(388, 68, 80, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fefcbf';
    ctx.beginPath();
    ctx.arc(388, 68, 22, 0, Math.PI * 2);
    ctx.fill();

    // Twinkling starfield
    for (let i = 0; i < 48; i++) {
      const sx = ((i * 89 + 23) % (w - 32)) + 16;
      const sy = ((i * 53 + 17) % (h - 60)) + 16;
      const alpha = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * 2.8 + i * 1.7));
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 6 === 0 ? 1.5 : 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Occasional shooting star across the summit sky
    const shootCycle = time % 5.5;
    if (shootCycle < 0.7) {
      const p = shootCycle / 0.7;
      const x0 = 60 + p * 260;
      const y0 = 24 + p * 75;
      ctx.strokeStyle = `rgba(254, 252, 191, ${(1 - p).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 - 28, y0 - 8);
      ctx.stroke();
    }

    // Luminous cloudbank along lower edge
    ctx.fillStyle = 'rgba(226, 232, 240, 0.1)';
    for (let x = -20; x < w + 40; x += 68) {
      ctx.beginPath();
      ctx.arc(x + Math.sin(time * 0.4 + x) * 6, h - 8, 42, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawSpringmossTerrace(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#16302a');
    bg.addColorStop(0.55, '#1f4434');
    bg.addColorStop(1, '#173426');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft canopy light from above
    const light = ctx.createRadialGradient(170, -20, 10, 170, -20, 220);
    light.addColorStop(0, 'rgba(198, 246, 213, 0.2)');
    light.addColorStop(1, 'rgba(198, 246, 213, 0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);

    // Stepped mossy terraces receding upward
    const tiers: Array<[number, number, string]> = [
      [120, 26, 'rgba(39, 103, 73, 0.35)'],
      [190, 34, 'rgba(47, 133, 90, 0.38)'],
      [262, 44, 'rgba(56, 161, 105, 0.32)'],
    ];
    for (const [ty, th, col] of tiers) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, ty + th);
      for (let x = 0; x <= w; x += 40) {
        ctx.lineTo(x, ty + Math.sin(x * 0.03 + ty) * 5);
      }
      ctx.lineTo(w, ty + th);
      ctx.closePath();
      ctx.fill();
      // Hanging moss fringe
      ctx.fillStyle = 'rgba(104, 211, 145, 0.22)';
      for (let x = 8; x < w; x += 22) {
        const len = 6 + ((x * 7 + ty) % 9);
        ctx.fillRect(x, ty + th - 2, 2, len);
      }
    }

    // Swaying fern fronds on the sides
    ctx.strokeStyle = 'rgba(72, 187, 120, 0.4)';
    ctx.lineWidth = 2;
    for (const [fx, fy, dir] of [
      [18, 300, 1],
      [462, 280, -1],
      [36, 180, 1],
      [446, 150, -1],
    ]) {
      const sway = Math.sin(time * 1.3 + fx) * 4;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(fx + dir * 18, fy - 26 + sway, fx + dir * 34 + sway, fy - 20);
      ctx.stroke();
    }

    // Bouncing spores / pollen
    for (let i = 0; i < 22; i++) {
      const px = (i * 61 + Math.sin(time * 0.6 + i * 2.1) * 20 + w) % w;
      const baseY = (i * 43) % (h - 40) + 20;
      const bounce = Math.abs(Math.sin(time * (1.4 + (i % 4) * 0.3) + i)) * 14;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(250, 240, 137, 0.7)' : 'rgba(198, 246, 213, 0.55)';
      ctx.beginPath();
      ctx.arc(px, baseY - bounce, i % 5 === 0 ? 1.8 : 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawGearworksGallery(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1c1410');
    bg.addColorStop(0.5, '#2e2018');
    bg.addColorStop(1, '#1f1712');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Riveted copper wall panels
    ctx.strokeStyle = 'rgba(205, 127, 50, 0.12)';
    ctx.lineWidth = 1;
    ctx.fillStyle = 'rgba(205, 127, 50, 0.16)';
    for (let x = 0; x < w; x += 80) {
      for (let y = 0; y < h; y += 88) {
        ctx.strokeRect(x + 4, y + 4, 72, 80);
        ctx.fillRect(x + 7, y + 7, 2, 2);
        ctx.fillRect(x + 71, y + 7, 2, 2);
        ctx.fillRect(x + 7, y + 79, 2, 2);
        ctx.fillRect(x + 71, y + 79, 2, 2);
      }
    }

    // Horizontal brass pipes
    for (const py of [58, 238]) {
      ctx.fillStyle = 'rgba(183, 121, 31, 0.28)';
      ctx.fillRect(0, py, w, 8);
      ctx.fillStyle = 'rgba(250, 210, 140, 0.12)';
      ctx.fillRect(0, py + 1, w, 2);
      ctx.fillStyle = 'rgba(120, 72, 20, 0.4)';
      for (let x = 30; x < w; x += 110) ctx.fillRect(x, py - 2, 6, 12);
    }

    // Large meshing gears
    this.drawGear(ctx, 70, 150, 46, 11, time * 0.5, 'rgba(205, 127, 50, 0.22)');
    this.drawGear(ctx, 132, 196, 30, 8, -time * 0.76, 'rgba(214, 158, 46, 0.2)');
    this.drawGear(ctx, 410, 170, 50, 12, -time * 0.42, 'rgba(183, 121, 31, 0.22)');

    // Pumping pistons
    for (const [px, phase] of [
      [216, 0],
      [262, 1.6],
      [308, 3.2],
    ]) {
      const stroke = (Math.sin(time * 2.4 + phase) * 0.5 + 0.5) * 34;
      ctx.fillStyle = 'rgba(90, 58, 34, 0.75)';
      ctx.fillRect(px - 9, 120, 18, 70);
      ctx.fillStyle = 'rgba(214, 158, 46, 0.35)';
      ctx.fillRect(px - 3, 86 + stroke, 6, 50);
      ctx.fillStyle = 'rgba(205, 127, 50, 0.55)';
      ctx.fillRect(px - 11, 80 + stroke, 22, 8);

      // Steam puffs vented at the piston top
      const puffT = (time * 0.9 + phase * 0.3) % 1;
      const a = (1 - puffT) * 0.14;
      ctx.fillStyle = `rgba(237, 242, 247, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px + Math.sin(time + phase) * 4, 74 - puffT * 50, 6 + puffT * 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting steam haze
    ctx.fillStyle = 'rgba(237, 242, 247, 0.05)';
    for (let i = 0; i < 8; i++) {
      const sx = ((i * 97 + time * 10) % (w + 60)) - 30;
      const sy = h - ((time * 18 + i * 52) % (h + 40));
      ctx.beginPath();
      ctx.arc(sx, sy, 16 + (i % 3) * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawCrumblingCauseway(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#2b1d3a');
    bg.addColorStop(0.45, '#6b3a3a');
    bg.addColorStop(0.8, '#b8664a');
    bg.addColorStop(1, '#d08a5a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Low setting sun
    const sun = ctx.createRadialGradient(330, 250, 8, 330, 250, 110);
    sun.addColorStop(0, 'rgba(254, 235, 200, 0.55)');
    sun.addColorStop(0.3, 'rgba(246, 173, 85, 0.25)');
    sun.addColorStop(1, 'rgba(246, 173, 85, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    // Distant broken arches of sandstone
    ctx.fillStyle = 'rgba(74, 40, 40, 0.55)';
    for (const [ax, aw, ah] of [
      [30, 70, 130],
      [150, 90, 100],
      [300, 80, 150],
      [400, 60, 90],
    ]) {
      const top = h - ah;
      ctx.beginPath();
      ctx.moveTo(ax, h);
      ctx.lineTo(ax, top + 14);
      ctx.lineTo(ax + aw * 0.3, top);
      ctx.lineTo(ax + aw * 0.55, top + 10);
      ctx.lineTo(ax + aw, top + 4);
      ctx.lineTo(ax + aw, h);
      ctx.lineTo(ax + aw - 14, h);
      ctx.quadraticCurveTo(ax + aw / 2, top + 40, ax + 14, h);
      ctx.closePath();
      ctx.fill();
    }

    // Causeway deck silhouette
    ctx.fillStyle = 'rgba(58, 32, 34, 0.7)';
    ctx.fillRect(0, h - 24, w, 24);
    for (let x = 0; x < w; x += 32) {
      ctx.fillRect(x + 4, h - 30 - ((x * 13) % 5), 18, 8);
    }

    // Rising wind wisps
    ctx.strokeStyle = 'rgba(254, 235, 200, 0.18)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      const wx = ((i * 73 + 20) % (w - 40)) + 20;
      const wy = h - ((time * 30 + i * 61) % (h + 60));
      const curl = Math.sin(time * 1.5 + i) * 10;
      ctx.beginPath();
      ctx.moveTo(wx, wy + 30);
      ctx.bezierCurveTo(wx + curl, wy + 18, wx - curl, wy + 10, wx + curl * 0.6, wy);
      ctx.stroke();
    }

    // Falling dust and pebbles
    for (let i = 0; i < 20; i++) {
      const px = (i * 47 + Math.sin(time * 0.8 + i) * 6 + w) % w;
      const py = (i * 31 + time * (28 + (i % 4) * 12)) % h;
      if (i % 4 === 0) {
        ctx.fillStyle = 'rgba(120, 72, 50, 0.7)';
        ctx.fillRect(px, py, 2.5, 2.5);
      } else {
        ctx.fillStyle = 'rgba(236, 201, 160, 0.45)';
        ctx.fillRect(px, py, 1.2, 1.2);
      }
    }
  }

  private drawCrownsRest(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#3a4a8c');
    bg.addColorStop(0.4, '#c77d8a');
    bg.addColorStop(0.75, '#f6c67a');
    bg.addColorStop(1, '#fde7b0');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Dawn sun just above the cloud sea
    const sx = 240;
    const sy = 236;
    const halo = ctx.createRadialGradient(sx, sy, 14, sx, sy, 150);
    halo.addColorStop(0, 'rgba(255, 250, 220, 0.75)');
    halo.addColorStop(0.35, 'rgba(254, 215, 120, 0.3)');
    halo.addColorStop(1, 'rgba(254, 215, 120, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Slowly rotating sun rays
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 0.05);
    ctx.fillStyle = 'rgba(255, 245, 200, 0.08)';
    for (let i = 0; i < 12; i++) {
      ctx.rotate((Math.PI * 2) / 12);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-14, -320);
      ctx.lineTo(14, -320);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(sx, sy, 20, 0, Math.PI * 2);
    ctx.fill();

    // Cloud sea, two parallax layers
    const layers: Array<[number, number, string, number]> = [
      [262, 30, 'rgba(255, 236, 214, 0.55)', 6],
      [300, 40, 'rgba(255, 248, 236, 0.8)', 12],
    ];
    for (const [cy, r, col, speed] of layers) {
      ctx.fillStyle = col;
      const off = (time * speed) % 60;
      for (let x = -60; x < w + 60; x += 60) {
        ctx.beginPath();
        ctx.arc(x + off, cy + Math.sin((x + cy) * 0.05) * 6, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillRect(0, cy, w, h - cy);
    }

    // Twinkling golden sparkles
    for (let i = 0; i < 26; i++) {
      const px = ((i * 83 + 19) % (w - 24)) + 12;
      const py = ((i * 47 + 11) % 220) + 10 + Math.sin(time * 0.7 + i) * 4;
      const tw = 0.5 + 0.5 * Math.sin(time * 3.2 + i * 1.9);
      const s = 1 + tw * 1.8;
      ctx.fillStyle = `rgba(255, 244, 196, ${(0.25 + tw * 0.6).toFixed(2)})`;
      ctx.fillRect(px - s, py - 0.5, s * 2, 1);
      ctx.fillRect(px - 0.5, py - s, 1, s * 2);
    }
  }
}