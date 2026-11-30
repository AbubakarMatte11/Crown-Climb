export type SoundEffect =
  | 'jump'
  | 'land'
  | 'bounce'
  | 'splat'
  | 'victory'
  | 'decoy'
  | 'secret';

interface FloorTheme {
  readonly stepSeconds: number;
  readonly leadWave: OscillatorType;
  readonly bassWave: OscillatorType;
  readonly leadNotes: readonly number[]; // MIDI note numbers (0 = rest)
  readonly bassNotes: readonly number[];
  readonly leadVol: number;
  readonly bassVol: number;
  readonly windNoise?: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** 10 unique procedural musical themes — one per floor */
const FLOOR_THEMES: Readonly<Record<number, FloorTheme>> = {
  // Floor 1: Sunken Crypt — Somber dungeon minor lute
  1: {
    stepSeconds: 0.34,
    leadWave: 'triangle',
    bassWave: 'sine',
    leadNotes: [50, 0, 53, 57, 55, 0, 53, 52, 50, 0, 57, 60, 58, 0, 57, 0],
    bassNotes: [38, 0, 0, 0, 36, 0, 0, 0, 38, 0, 0, 0, 34, 0, 36, 0],
    leadVol: 0.038,
    bassVol: 0.045,
  },
  // Floor 2: Mossy Cavern — Echoing pentatonic water drops
  2: {
    stepSeconds: 0.28,
    leadWave: 'sine',
    bassWave: 'triangle',
    leadNotes: [64, 67, 0, 71, 69, 0, 67, 64, 62, 67, 0, 74, 71, 0, 67, 0],
    bassNotes: [40, 0, 0, 47, 0, 0, 43, 0, 38, 0, 0, 45, 0, 0, 43, 0],
    leadVol: 0.04,
    bassVol: 0.032,
  },
  // Floor 3: Whispering Ruins — Mysterious Dorian flute
  3: {
    stepSeconds: 0.3,
    leadWave: 'sine',
    bassWave: 'sine',
    leadNotes: [62, 65, 69, 0, 71, 69, 65, 64, 62, 0, 67, 69, 65, 64, 62, 0],
    bassNotes: [45, 0, 0, 0, 43, 0, 0, 0, 41, 0, 0, 0, 40, 0, 45, 0],
    leadVol: 0.036,
    bassVol: 0.042,
  },
  // Floor 4: Sunlit Belfry — Warm cathedral bells
  4: {
    stepSeconds: 0.38,
    leadWave: 'triangle',
    bassWave: 'sine',
    leadNotes: [65, 0, 69, 72, 76, 0, 72, 0, 67, 0, 71, 74, 72, 0, 69, 0],
    bassNotes: [41, 0, 0, 0, 45, 0, 0, 0, 43, 0, 0, 0, 48, 0, 45, 0],
    leadVol: 0.042,
    bassVol: 0.038,
  },
  // Floor 5: Clockwork Spire — Ticking baroque pulse
  5: {
    stepSeconds: 0.21,
    leadWave: 'square',
    bassWave: 'triangle',
    leadNotes: [69, 72, 76, 72, 68, 71, 76, 71, 69, 72, 77, 76, 74, 72, 71, 68],
    bassNotes: [45, 0, 52, 0, 44, 0, 52, 0, 45, 0, 53, 0, 47, 0, 52, 0],
    leadVol: 0.022,
    bassVol: 0.038,
  },
  // Floor 6: Frostbite Ridge — Crystalline shimmering glockenspiel
  6: {
    stepSeconds: 0.31,
    leadWave: 'sine',
    bassWave: 'sine',
    leadNotes: [76, 0, 79, 83, 86, 0, 83, 79, 74, 0, 78, 81, 83, 0, 79, 0],
    bassNotes: [48, 0, 0, 0, 47, 0, 0, 0, 45, 0, 0, 0, 43, 0, 0, 0],
    leadVol: 0.032,
    bassVol: 0.036,
    windNoise: 0.008,
  },
  // Floor 7: Tempest Gallery — Driving storm pulse
  7: {
    stepSeconds: 0.22,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    leadNotes: [57, 60, 64, 0, 63, 60, 57, 0, 55, 58, 62, 0, 64, 62, 60, 59],
    bassNotes: [33, 33, 0, 33, 36, 36, 0, 36, 31, 31, 0, 31, 35, 0, 33, 0],
    leadVol: 0.02,
    bassVol: 0.045,
    windNoise: 0.016,
  },
  // Floor 8: Glacial Gale — Fast icy blizzard arpeggio
  8: {
    stepSeconds: 0.19,
    leadWave: 'triangle',
    bassWave: 'sawtooth',
    leadNotes: [74, 77, 81, 77, 72, 76, 79, 76, 70, 74, 77, 74, 72, 76, 79, 81],
    bassNotes: [38, 0, 45, 0, 36, 0, 43, 0, 34, 0, 41, 0, 36, 0, 43, 0],
    leadVol: 0.03,
    bassVol: 0.024,
    windNoise: 0.02,
  },
  // Floor 9: Abyssal Spire — Intense Phrygian boss gauntlet
  9: {
    stepSeconds: 0.17,
    leadWave: 'sawtooth',
    bassWave: 'square',
    leadNotes: [64, 65, 68, 71, 72, 71, 68, 65, 64, 71, 72, 76, 77, 76, 72, 71],
    bassNotes: [40, 40, 41, 40, 40, 40, 43, 41, 40, 40, 41, 40, 47, 45, 43, 41],
    leadVol: 0.022,
    bassVol: 0.024,
    windNoise: 0.022,
  },
  // Floor 10: Celestial Summit — Ethereal heavenly harp & choir pad
  10: {
    stepSeconds: 0.36,
    leadWave: 'sine',
    bassWave: 'sine',
    leadNotes: [72, 76, 79, 83, 86, 83, 79, 76, 74, 79, 81, 86, 88, 86, 83, 79],
    bassNotes: [48, 0, 55, 0, 52, 0, 55, 0, 50, 0, 57, 0, 55, 0, 59, 0],
    leadVol: 0.034,
    bassVol: 0.04,
    windNoise: 0.01,
  },
};

export class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;
  public musicMuted = false;

  private activeFloor = 1;
  private stepIndex = 0;
  private stepTimer = 0;

  constructor() {
    window.addEventListener('keydown', this.unlock, { once: true });
    window.addEventListener('pointerdown', this.unlock, { once: true });
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    return this.musicMuted;
  }

  /** Drives per-floor procedural background music cleanly in sync with gameplay */
  public updateMusic(dt: number, floorNumber: number, active: boolean): void {
    if (!active || this.muted || this.musicMuted) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const clampedFloor = Math.max(1, Math.min(10, floorNumber));
    if (clampedFloor !== this.activeFloor) {
      this.activeFloor = clampedFloor;
      this.stepIndex = 0;
      this.stepTimer = 0;
    }

    const theme = FLOOR_THEMES[this.activeFloor] ?? FLOOR_THEMES[10];
    this.stepTimer += dt;
    if (this.stepTimer < theme.stepSeconds) return;
    this.stepTimer -= theme.stepSeconds;

    const now = ctx.currentTime;
    const idx = this.stepIndex % theme.leadNotes.length;
    const leadMidi = theme.leadNotes[idx];
    const bassMidi = theme.bassNotes[idx];

    if (leadMidi > 0) {
      this.playMusicNote(
        ctx,
        theme.leadWave,
        midiToFreq(leadMidi),
        theme.stepSeconds * 0.92,
        theme.leadVol,
        now
      );
    }

    if (bassMidi > 0) {
      this.playMusicNote(
        ctx,
        theme.bassWave,
        midiToFreq(bassMidi),
        theme.stepSeconds * 1.75,
        theme.bassVol,
        now
      );
    }

    // Subtle atmospheric wind texture on high storm/ice floors
    if (theme.windNoise && idx % 4 === 0) {
      this.playWindBreath(ctx, theme.stepSeconds * 3.8, theme.windNoise, now);
    }

    this.stepIndex++;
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
      case 'decoy':
        this.playNoiseBurst(ctx, 0.14, 0.11, now);
        this.playTone(ctx, 'triangle', 380, 110, 0.18, 0.1, now);
        break;
      case 'secret':
        this.playTone(ctx, 'sine', 523.25, 523.25, 0.12, 0.08, now);
        this.playTone(ctx, 'sine', 659.25, 659.25, 0.12, 0.08, now + 0.08);
        this.playTone(ctx, 'sine', 783.99, 783.99, 0.14, 0.08, now + 0.16);
        this.playTone(ctx, 'sine', 1046.5, 1046.5, 0.28, 0.09, now + 0.24);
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

  private playMusicNote(
    ctx: AudioContext,
    type: OscillatorType,
    freq: number,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'sawtooth' || type === 'square' ? 1400 : 3200, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playWindBreath(
    ctx: AudioContext,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    const sampleCount = Math.floor(ctx.sampleRate * Math.min(duration, 1.0));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, startTime);
    filter.Q.setValueAtTime(1.8, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + Math.min(duration, 1.0));

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(startTime);
    noise.stop(startTime + Math.min(duration, 1.0));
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
    filter.frequency.setValueAtTime(650, startTime);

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