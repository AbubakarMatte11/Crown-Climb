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
        this.drawSunkenCrypt(ctx, W, H, time);
        break;
      case 2:
        this.drawMossyCavern(ctx, W, H, time);
        break;
      case 3:
        this.drawWhisperingRuins(ctx, W, H, time);
        break;
      case 4:
        this.drawSunlitBelfry(ctx, W, H, time);
        break;
      case 5:
        this.drawClockworkSpire(ctx, W, H, time);
        break;
      case 6:
        this.drawFrostbiteRidge(ctx, W, H, time);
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

  private drawSunkenCrypt(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#12101a');
    bg.addColorStop(1, '#241e30');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Vaulted crypt arches
    for (let x = 44; x < w - 44; x += 96) {
      ctx.fillStyle = '#191624';
      ctx.beginPath();
      ctx.roundRect(x, 62, 54, 250, [27, 27, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Hanging iron chains
    ctx.strokeStyle = 'rgba(113, 128, 150, 0.25)';
    ctx.setLineDash([3, 2]);
    ctx.lineWidth = 1.4;
    for (const [cx, ch] of [
      [148, 88],
      [332, 74],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, ch);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Flickering wall torches
    const pulse = Math.sin(time * 12) * 2.5 + Math.cos(time * 19) * 1.4;
    for (const tx of [92, 386]) {
      const glow = ctx.createRadialGradient(tx + 2, 204, 2, tx + 2, 204, 58 + pulse);
      glow.addColorStop(0, 'rgba(246, 173, 85, 0.36)');
      glow.addColorStop(0.5, 'rgba(221, 107, 32, 0.12)');
      glow.addColorStop(1, 'rgba(221, 107, 32, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx + 2, 204, 62, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#744210';
      ctx.fillRect(tx, 210, 4, 15);
      ctx.fillStyle = '#ed8936';
      ctx.beginPath();
      ctx.ellipse(tx + 2, 204 - pulse * 0.2, 3.6, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fefcbf';
      ctx.beginPath();
      ctx.ellipse(tx + 2, 205 - pulse * 0.15, 1.7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawMossyCavern(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0d1a20');
    bg.addColorStop(1, '#1a333c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Distant subterranean waterfall ribbon
    const wf = ctx.createLinearGradient(296, 0, 320, 0);
    wf.addColorStop(0, 'rgba(129, 230, 217, 0.05)');
    wf.addColorStop(0.5, 'rgba(144, 205, 244, 0.18)');
    wf.addColorStop(1, 'rgba(129, 230, 217, 0.05)');
    ctx.fillStyle = wf;
    ctx.fillRect(296, 0, 24, h);

    ctx.fillStyle = 'rgba(235, 248, 255, 0.25)';
    for (let i = 0; i < 14; i++) {
      const wy = (i * 28 + time * 95) % h;
      ctx.fillRect(300 + (i % 4) * 5, wy, 2, 10);
    }

    // Cavern pillars
    ctx.fillStyle = '#152730';
    ctx.fillRect(58, 0, 32, h);
    ctx.fillRect(366, 0, 38, h);

    // Swaying moss vines
    ctx.strokeStyle = '#38a169';
    ctx.lineWidth = 2;
    for (const [vx, vh] of [
      [118, 56],
      [136, 36],
      [254, 68],
      [340, 44],
    ]) {
      const sway = Math.sin(time * 1.7 + vx) * 3.2;
      ctx.beginPath();
      ctx.moveTo(vx, 0);
      ctx.quadraticCurveTo(vx + sway, vh * 0.5, vx + sway * 1.4, vh);
      ctx.stroke();
    }

    // Bioluminescent fireflies
    for (let i = 0; i < 12; i++) {
      const fx = ((i * 57 + Math.sin(time * 0.9 + i) * 16) % (w - 48)) + 24;
      const fy = ((i * 41 + Math.cos(time * 0.7 + i) * 12) % (h - 48)) + 24;
      const a = 0.35 + 0.45 * Math.sin(time * 3 + i);
      ctx.fillStyle = `rgba(154, 230, 180, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawWhisperingRuins(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#16162c');
    bg.addColorStop(0.6, '#232042');
    bg.addColorStop(1, '#2c2544');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Broken stone colonnade silhouette
    ctx.fillStyle = 'rgba(20, 18, 36, 0.75)';
    for (const [px, topY] of [
      [76, 110],
      [158, 155],
      [288, 130],
      [372, 95],
    ]) {
      ctx.fillRect(px, topY, 22, h - topY);
      ctx.fillRect(px - 4, topY, 30, 7);
    }

    // Gothic rose window glow in center background
    const roseGlow = ctx.createRadialGradient(240, 120, 6, 240, 120, 64);
    roseGlow.addColorStop(0, 'rgba(183, 148, 244, 0.22)');
    roseGlow.addColorStop(1, 'rgba(183, 148, 244, 0)');
    ctx.fillStyle = roseGlow;
    ctx.beginPath();
    ctx.arc(240, 120, 64, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(160, 174, 192, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(240, 120, 34, 0, Math.PI * 2);
    ctx.stroke();

    // Drifting twilight dust motes
    ctx.fillStyle = 'rgba(214, 188, 250, 0.45)';
    for (let i = 0; i < 18; i++) {
      const dx = (i * 63 + time * 9) % w;
      const dy = (i * 47 + Math.sin(time + i) * 14) % h;
      ctx.beginPath();
      ctx.arc(dx, dy, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawSunlitBelfry(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#2a1f2d');
    bg.addColorStop(0.55, '#432c33');
    bg.addColorStop(1, '#241b24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Tall cathedral lancet windows
    for (const wx of [104, 218, 332]) {
      const winGrad = ctx.createLinearGradient(wx, 40, wx, 240);
      winGrad.addColorStop(0, 'rgba(246, 213, 92, 0.32)');
      winGrad.addColorStop(1, 'rgba(237, 137, 54, 0.08)');
      ctx.fillStyle = winGrad;
      ctx.beginPath();
      ctx.roundRect(wx, 48, 44, 190, [22, 22, 0, 0]);
      ctx.fill();
    }

    // Diagonal golden volumetric sunbeams
    ctx.save();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.06)';
    for (const bx of [80, 195, 310]) {
      ctx.beginPath();
      ctx.moveTo(bx + 20, 0);
      ctx.lineTo(bx + 72, 0);
      ctx.lineTo(bx + 150, h);
      ctx.lineTo(bx + 84, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Gently swaying belfry bell silhouette at top
    const swing = Math.sin(time * 1.1) * 0.08;
    ctx.save();
    ctx.translate(240, 24);
    ctx.rotate(swing);
    ctx.fillStyle = 'rgba(24, 16, 20, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-18, 52);
    ctx.quadraticCurveTo(-15, 16, 0, 12);
    ctx.quadraticCurveTo(15, 16, 18, 52);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawClockworkSpire(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#181412');
    bg.addColorStop(1, '#2d221b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Interlocking slowly rotating brass gears
    this.drawGear(ctx, 118, 120, 52, 12, time * 0.35, 'rgba(183, 121, 31, 0.22)');
    this.drawGear(ctx, 196, 174, 38, 10, -time * 0.48, 'rgba(214, 158, 46, 0.2)');
    this.drawGear(ctx, 358, 108, 60, 14, -time * 0.25, 'rgba(151, 90, 22, 0.22)');
    this.drawGear(ctx, 326, 248, 44, 10, time * 0.4, 'rgba(183, 121, 31, 0.18)');

    // Rising steam wisps
    ctx.fillStyle = 'rgba(237, 242, 247, 0.07)';
    for (let i = 0; i < 10; i++) {
      const sx = ((i * 83 + 30) % (w - 60)) + 30;
      const sy = h - ((time * 24 + i * 44) % (h + 40));
      ctx.beginPath();
      ctx.arc(sx + Math.sin(time + i) * 8, sy, 14 + (i % 3) * 5, 0, Math.PI * 2);
      ctx.fill();
    }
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

  private drawFrostbiteRidge(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    time: number
  ): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0b1829');
    bg.addColorStop(1, '#1d3b5c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Shimmering Aurora Borealis ribbons
    ctx.save();
    const aurora = ctx.createLinearGradient(0, 20, w, 120);
    aurora.addColorStop(0, 'rgba(56, 178, 172, 0.05)');
    aurora.addColorStop(0.45, 'rgba(104, 211, 145, 0.22)');
    aurora.addColorStop(0.8, 'rgba(99, 179, 237, 0.18)');
    aurora.addColorStop(1, 'rgba(159, 122, 234, 0.06)');
    ctx.fillStyle = aurora;
    ctx.beginPath();
    ctx.moveTo(0, 95);
    for (let x = 0; x <= w; x += 30) {
      const y = 66 + Math.sin(x * 0.018 + time * 0.8) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, 130);
    ctx.lineTo(0, 130);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Jagged snow-capped mountain peaks
    ctx.fillStyle = '#152b42';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(110, 128);
    ctx.lineTo(225, h);
    ctx.lineTo(355, 108);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(235, 248, 255, 0.75)';
    ctx.beginPath();
    ctx.moveTo(86, 176);
    ctx.lineTo(110, 128);
    ctx.lineTo(134, 176);
    ctx.closePath();
    ctx.fill();

    // Gentle snow
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    for (let i = 0; i < 28; i++) {
      const sx = (i * 59 + time * (12 + (i % 4) * 4)) % w;
      const sy = (i * 37 + time * (20 + (i % 3) * 6)) % h;
      ctx.beginPath();
      ctx.arc(sx, sy, 1 + (i % 2) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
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