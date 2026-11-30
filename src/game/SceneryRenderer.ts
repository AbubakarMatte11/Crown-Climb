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
}