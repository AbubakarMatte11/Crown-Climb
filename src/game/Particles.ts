export type ParticleKind =
  | 'dust'
  | 'snow'
  | 'ice'
  | 'spark'
  | 'debris'
  | 'relic'
  | 'spring'
  | 'splat'
  | 'confetti';

const POOL_SIZE = 400;

const SHAPE_RECT = 0;
const SHAPE_CIRCLE = 1;
const SHAPE_RING = 2;
const SHAPE_STAR = 3;

interface KindSpec {
  count: number;
  gravity: number; // px/s^2
  drag: number; // velocity multiplier per second (0..1)
  life: [number, number];
  speed: [number, number];
  size: [number, number];
  colors: string[];
  shape: number;
}

const SPECS: Record<ParticleKind, KindSpec> = {
  dust: {
    count: 8, gravity: -20, drag: 0.05, life: [0.3, 0.55], speed: [20, 55],
    size: [1.5, 3], colors: ['#d6cbb8', '#b8ab96', '#e8e0d0'], shape: SHAPE_CIRCLE,
  },
  snow: {
    count: 10, gravity: 30, drag: 0.1, life: [0.4, 0.8], speed: [15, 50],
    size: [1.5, 2.8], colors: ['#ffffff', '#ebf8ff', '#e2e8f0'], shape: SHAPE_CIRCLE,
  },
  ice: {
    count: 7, gravity: 60, drag: 0.2, life: [0.25, 0.5], speed: [30, 80],
    size: [1, 2], colors: ['#9decf9', '#76e4f7', '#e6fffa'], shape: SHAPE_RECT,
  },
  spark: {
    count: 7, gravity: 260, drag: 0.15, life: [0.15, 0.35], speed: [70, 150],
    size: [1, 1.8], colors: ['#fefcbf', '#f6e05e', '#ed8936'], shape: SHAPE_RECT,
  },
  debris: {
    count: 8, gravity: 420, drag: 0.6, life: [0.5, 0.9], speed: [20, 70],
    size: [1.5, 3], colors: ['#8b5e3c', '#6b4226', '#a47148'], shape: SHAPE_RECT,
  },
  relic: {
    count: 14, gravity: -45, drag: 0.2, life: [0.6, 1.1], speed: [15, 50],
    size: [1, 2.2], colors: ['#d6bcfa', '#b794f4', '#faf5ff', '#9f7aea'], shape: SHAPE_STAR,
  },
  spring: {
    count: 9, gravity: 120, drag: 0.2, life: [0.35, 0.65], speed: [40, 100],
    size: [1.5, 3], colors: ['#68d391', '#48bb78', '#9ae6b4', '#c6f6d5'], shape: SHAPE_RECT,
  },
  splat: {
    count: 16, gravity: 40, drag: 0.04, life: [0.4, 0.75], speed: [40, 110],
    size: [2, 4], colors: ['#d6cbb8', '#b8ab96', '#e8e0d0'], shape: SHAPE_CIRCLE,
  },
  confetti: {
    count: 60, gravity: 140, drag: 0.35, life: [1.2, 2.2], speed: [80, 200],
    size: [2, 3.5], colors: ['#f56565', '#f6e05e', '#68d391', '#63b3ed', '#b794f4', '#ed64a6'],
    shape: SHAPE_RECT,
  },
};

export class Particles {
  /** When true emit ~1/3 the particles and no confetti. */
  public reducedMotion = false;

  private readonly x = new Float32Array(POOL_SIZE);
  private readonly y = new Float32Array(POOL_SIZE);
  private readonly vx = new Float32Array(POOL_SIZE);
  private readonly vy = new Float32Array(POOL_SIZE);
  private readonly life = new Float32Array(POOL_SIZE);
  private readonly maxLife = new Float32Array(POOL_SIZE);
  private readonly size = new Float32Array(POOL_SIZE);
  private readonly gravity = new Float32Array(POOL_SIZE);
  private readonly drag = new Float32Array(POOL_SIZE);
  private readonly spin = new Float32Array(POOL_SIZE);
  private readonly shape = new Uint8Array(POOL_SIZE);
  private readonly color: string[] = new Array<string>(POOL_SIZE).fill('#fff');
  private next = 0;
  private seed = 0x9e3779b9;

  /** Local xorshift32 PRNG in [0, 1). Visual only; never touches game sim. */
  private rand(): number {
    let s = this.seed;
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    this.seed = s >>> 0;
    return this.seed / 4294967296;
  }

  private range(r: [number, number]): number {
    return r[0] + (r[1] - r[0]) * this.rand();
  }

  public emit(
    kind: ParticleKind,
    x: number,
    y: number,
    opts?: { dir?: number; count?: number }
  ): void {
    if (this.reducedMotion && kind === 'confetti') return;
    const spec = SPECS[kind];
    const dir = opts?.dir ?? 0;
    let count = opts?.count ?? spec.count;
    if (this.reducedMotion) count = Math.max(1, Math.round(count / 3));

    for (let n = 0; n < count; n++) {
      let angle: number;
      const speed = this.range(spec.speed);
      switch (kind) {
        case 'dust':
          // Sideways puff, biased by dir
          angle = this.rand() < 0.5 + dir * 0.3 ? -0.25 * this.rand() : Math.PI + 0.25 * this.rand();
          break;
        case 'spark':
          // Fly away from the wall: toward -dir, upward cone
          angle = (dir > 0 ? Math.PI : 0) + (dir > 0 ? 1 : -1) * (this.rand() * 0.9 - 0.2);
          if (dir === 0) angle = -Math.PI / 2 + (this.rand() - 0.5) * 2;
          break;
        case 'debris':
          angle = Math.PI / 2 + (this.rand() - 0.5) * 1.6; // mostly downward
          break;
        case 'relic':
          angle = -Math.PI / 2 + (this.rand() - 0.5) * 2.2;
          break;
        case 'spring':
        case 'confetti':
          angle = -Math.PI / 2 + (this.rand() - 0.5) * (kind === 'confetti' ? 2.4 : 1.6);
          break;
        default:
          angle = this.rand() * Math.PI * 2;
          if (kind === 'splat') angle = Math.PI + this.rand() * Math.PI; // upper half
          break;
      }

      const i = this.next;
      this.next = (this.next + 1) % POOL_SIZE;

      this.x[i] = x + (this.rand() - 0.5) * 4;
      this.y[i] = y + (this.rand() - 0.5) * 2;
      this.vx[i] = Math.cos(angle) * speed + (kind === 'dust' || kind === 'splat' ? dir * 15 : 0);
      this.vy[i] = Math.sin(angle) * speed;
      if (kind === 'dust') this.vy[i] = -this.rand() * 18;
      const l = this.range(spec.life);
      this.life[i] = l;
      this.maxLife[i] = l;
      this.size[i] = this.range(spec.size);
      this.gravity[i] = spec.gravity;
      this.drag[i] = spec.drag;
      this.spin[i] = (this.rand() - 0.5) * 12;
      this.color[i] = spec.colors[(this.rand() * spec.colors.length) | 0];
      this.shape[i] = spec.shape;

      if (kind === 'spring' && n % 3 === 0) {
        this.shape[i] = SHAPE_RING;
        this.size[i] += 1.5;
      } else if (kind === 'splat' && n % 4 === 0) {
        this.shape[i] = SHAPE_STAR;
        this.color[i] = '#fefcbf';
        this.gravity[i] = -10;
      }
    }
  }

  public update(dt: number): void {
    for (let i = 0; i < POOL_SIZE; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) continue;
      const d = Math.pow(this.drag[i], dt);
      this.vx[i] *= d;
      this.vy[i] = this.vy[i] * d + this.gravity[i] * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const prevAlpha = ctx.globalAlpha;
    ctx.lineWidth = 1;
    for (let i = 0; i < POOL_SIZE; i++) {
      const life = this.life[i];
      if (life <= 0) continue;
      const t = life / this.maxLife[i];
      ctx.globalAlpha = t < 0.5 ? t * 2 : 1;
      const col = this.color[i];
      const px = this.x[i];
      const py = this.y[i];
      const s = this.size[i];
      switch (this.shape[i]) {
        case SHAPE_CIRCLE:
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(px, py, s * (0.6 + 0.4 * t), 0, Math.PI * 2);
          ctx.fill();
          break;
        case SHAPE_RING:
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.arc(px, py, s * (1.6 - 0.6 * t), 0, Math.PI * 2);
          ctx.stroke();
          break;
        case SHAPE_STAR: {
          const r = s * (0.6 + 0.6 * t);
          ctx.fillStyle = col;
          ctx.fillRect(px - r, py - 0.5, r * 2, 1);
          ctx.fillRect(px - 0.5, py - r, 1, r * 2);
          break;
        }
        default: {
          ctx.fillStyle = col;
          // Cheap flutter: squash width with spin for confetti-like rects
          const wobble = Math.abs(Math.cos((1 - t) * this.spin[i]));
          const ww = s * (0.35 + 0.65 * wobble);
          ctx.fillRect(px - ww / 2, py - s / 2, ww, s);
          break;
        }
      }
    }
    ctx.globalAlpha = prevAlpha;
  }

  public clear(): void {
    this.life.fill(0);
    this.next = 0;
  }
}
