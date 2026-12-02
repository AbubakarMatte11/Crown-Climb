/** Renders a shareable 1200x630 "summit reached" card and shares or downloads it. */

export interface VictoryCardStats {
  time: string;
  jumps: number;
  falls: number;
  relics?: string;
  preset: string;
  mirror: boolean;
  towerName: string;
  pb: boolean;
}

const W = 1200;
const H = 630;
const FONT = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

function drawCrown(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  const w = size;
  const h = size * 0.7;
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.save();
  ctx.fillStyle = '#f6d55c';
  ctx.strokeStyle = '#8a6a12';
  ctx.lineWidth = Math.max(2, size / 24);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + h * 0.25);
  ctx.lineTo(x + w * 0.25, y + h * 0.55);
  ctx.lineTo(x + w * 0.5, y);
  ctx.lineTo(x + w * 0.75, y + h * 0.55);
  ctx.lineTo(x + w, y + h * 0.25);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e53e3e';
  for (const [px, py] of [
    [0.5, 0.72],
    [0.2, 0.78],
    [0.8, 0.78],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x + w * px, y + h * py, size / 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function badge(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, bg: string, fg: string): number {
  ctx.font = `bold 24px ${FONT}`;
  const tw = ctx.measureText(text).width;
  const bw = tw + 32;
  ctx.fillStyle = bg;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, bw, 44, 10);
  else ctx.rect(x, y, bw, 44);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 16, y + 23);
  return bw;
}

function renderCard(s: VictoryCardStats): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2d context');

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1020');
  g.addColorStop(0.6, '#161b33');
  g.addColorStop(1, '#2a1f3d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // stars
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 90; i++) ctx.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H * 0.7), 2, 2);

  ctx.strokeStyle = '#f6d55c';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  drawCrown(ctx, W - 190, 170, 170);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f6d55c';
  ctx.font = `bold 72px ${FONT}`;
  ctx.fillText('SUMMIT REACHED', 70, 140);

  ctx.fillStyle = '#cbd5e0';
  ctx.font = `28px ${FONT}`;
  ctx.fillText(s.towerName || 'Crown Climb', 72, 190);

  const stats: [string, string][] = [
    ['TIME', s.time],
    ['JUMPS', String(s.jumps)],
    ['FALLS', String(s.falls)],
  ];
  if (s.relics) stats.push(['RELICS', s.relics]);
  stats.forEach(([label, value], i) => {
    const x = 72 + i * 260;
    ctx.fillStyle = '#a0aec0';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(label, x, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 48px ${FONT}`;
    ctx.fillText(value, x, 360);
  });

  let bx = 72;
  const by = 430;
  bx += badge(ctx, bx, by, s.preset.toUpperCase(), '#2b6cb0', '#ffffff') + 14;
  if (s.mirror) bx += badge(ctx, bx, by, 'MIRROR', '#6b46c1', '#ffffff') + 14;
  if (s.pb) badge(ctx, bx, by, 'NEW PB', '#f6d55c', '#1a202c');

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f6d55c';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText('Crown Climb', 72, 565);
  ctx.fillStyle = '#718096';
  ctx.font = `22px ${FONT}`;
  const url = 'danish-crown-climb.netlify.app';
  ctx.fillText(url, W - 72 - ctx.measureText(url).width, 565);

  return canvas;
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export async function shareVictoryCard(s: VictoryCardStats): Promise<string> {
  try {
    const canvas = renderCard(s);
    const blob = await toBlob(canvas);
    if (!blob) return 'Could not create image';
    const filename = 'crown-climb-summit.png';

    try {
      const file = new File([blob], filename, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: 'Crown Climb', text: `I reached the summit in ${s.time}!` });
        return 'Shared!';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'Share cancelled';
      // fall through to download
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return 'Card downloaded';
  } catch {
    return 'Could not create card';
  }
}
