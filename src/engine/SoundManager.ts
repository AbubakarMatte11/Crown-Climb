export type SoundEffect = 'jump' | 'land' | 'bounce' | 'splat' | 'victory';
export class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;

  constructor() {
    window.addEventListener('keydown', this.unlock, { once: true });
    window.addEventListener('pointerdown', this.unlock, { once: true });
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public play(effect: SoundEffect): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    switch (effect) {
      case 'jump':
        this.playTone(ctx, 'square', 220, 520, 0.12, 0.08, now);
        break;
      case 'land':
        this.playTone(ctx, 'triangle', 140, 65, 0.07, 0.12, now);
        break;
      case 'bounce':
        this.playTone(ctx, 'square', 310, 150, 0.09, 0.1, now);
        break;
      case 'splat':
        this.playTone(ctx, 'sawtooth', 120, 42, 0.2, 0.16, now);
        this.playNoiseBurst(ctx, 0.18, 0.14, now);
        break;
      case 'victory':
        this.playTone(ctx, 'square', 523.25, 523.25, 0.12, 0.08, now);
        this.playTone(ctx, 'square', 659.25, 659.25, 0.12, 0.08, now + 0.12);
        this.playTone(ctx, 'square', 783.99, 1046.5, 0.28, 0.1, now + 0.24);
        break;
    }
  }

  private readonly unlock = (): void => {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  };

  private ensureContext(): AudioContext | null {
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      this.ctx = new AudioContext();
    }
    return this.ctx;
  }

  private playTone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(startTime);
    noise.stop(startTime + duration);
  }
}