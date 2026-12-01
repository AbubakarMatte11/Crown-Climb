export type SoundEffect =
  | 'jump'
  | 'land'
  | 'bounce'
  | 'splat'
  | 'victory'
  | 'decoy'
  | 'secret'
  | 'bonk'
  | 'spring'
  | 'crumble'
  | 'relic'
  | 'step'
  | 'charge-full'
  | 'countdown'
  | 'go'
  | 'emote'
  | 'gust'
  | 'ui';

export interface PlayOptions {
  surface?: string;
  intensity?: number;
}

interface FloorTheme {
  readonly stepSeconds: number;
  readonly leadWave: OscillatorType;
  readonly bassWave: OscillatorType;
  readonly leadNotes: readonly number[]; // MIDI note numbers (0 = rest)
  readonly bassNotes: readonly number[];
  readonly leadVol: number;
  readonly bassVol: number;
  readonly windNoise?: number;
  /** Lead note length as a fraction of a step (default 0.92). */
  readonly leadLen?: number;
  /** Optional harmony voice: semitone offset played under the lead at reduced volume. */
  readonly harmony?: number;
  /** Optional mechanical click on every step (volume). */
  readonly tick?: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const MIN_FLOOR = 1;
const MAX_FLOOR = 14;
const LOOKAHEAD = 0.05; // seconds ahead of currentTime we schedule against
const SCHEDULE_WINDOW = 0.12; // schedule all steps falling inside this window
const FLOOR_FADE = 0.35; // seconds for floor-change crossfade (out then in)
const NOISE_SECONDS = 2;

/** 14 unique procedural musical themes — one per floor */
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
  // Floor 11: Springmoss Terrace — Bouncy, playful staccato pentatonic
  11: {
    stepSeconds: 0.24,
    leadWave: 'triangle',
    bassWave: 'square',
    leadNotes: [72, 0, 76, 79, 0, 76, 72, 0, 74, 0, 77, 81, 0, 79, 76, 0],
    bassNotes: [48, 0, 55, 0, 48, 0, 55, 0, 50, 0, 57, 0, 43, 0, 55, 0],
    leadVol: 0.036,
    bassVol: 0.018,
    leadLen: 0.45,
  },
  // Floor 12: Gearworks Gallery — Mechanical ticking ostinato
  12: {
    stepSeconds: 0.2,
    leadWave: 'square',
    bassWave: 'triangle',
    leadNotes: [69, 0, 76, 0, 72, 0, 76, 0, 71, 0, 76, 0, 68, 0, 76, 74],
    bassNotes: [45, 0, 0, 45, 0, 0, 45, 0, 47, 0, 0, 47, 0, 0, 44, 0],
    leadVol: 0.018,
    bassVol: 0.04,
    leadLen: 0.5,
    tick: 0.014,
  },
  // Floor 13: Crumbling Causeway — Tense, sparse tritone drone
  13: {
    stepSeconds: 0.4,
    leadWave: 'sine',
    bassWave: 'sawtooth',
    leadNotes: [63, 0, 0, 0, 0, 0, 69, 0, 0, 0, 62, 0, 0, 0, 0, 68],
    bassNotes: [31, 0, 0, 0, 0, 0, 0, 0, 31, 0, 0, 0, 37, 0, 0, 0],
    leadVol: 0.034,
    bassVol: 0.022,
    windNoise: 0.012,
  },
  // Floor 14: Crown's Rest — Triumphant finale fanfare
  14: {
    stepSeconds: 0.26,
    leadWave: 'triangle',
    bassWave: 'sine',
    leadNotes: [62, 66, 69, 74, 0, 74, 76, 78, 0, 78, 76, 74, 71, 74, 78, 81],
    bassNotes: [38, 0, 45, 0, 43, 0, 45, 0, 47, 0, 43, 0, 45, 0, 50, 0],
    leadVol: 0.034,
    bassVol: 0.042,
    harmony: -5,
  },
};

type DocListener = { type: string; fn: () => void };

export class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;
  public musicMuted = false;

  // Gain chain: sfxGain/musicGain -> masterGain -> destination; themeGain -> musicGain for crossfades
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private themeGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private masterVol = 1;
  private sfxVol = 1;
  private musicVol = 1;

  private activeFloor = 1;
  private stepIndex = 0;
  private nextNoteTime = 0;
  private pendingFloor: number | null = null;
  private fadeTimer = 0;

  private chargeOsc: OscillatorNode | null = null;
  private chargeGain: GainNode | null = null;

  private unlockListeners: DocListener[] = [];

  constructor() {
    if (typeof document === 'undefined') return;
    const handler = (): void => this.unlock();
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
      try {
        document.addEventListener(type, handler, { capture: true, passive: true });
        this.unlockListeners.push({ type, fn: handler });
      } catch {
        /* ignore */
      }
    }
    try {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') this.resumeIfNeeded();
      });
    } catch {
      /* ignore */
    }
  }

  /** Create (if needed) and resume the AudioContext. Safe to call any time. */
  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'running') {
      this.removeUnlockListeners();
      return;
    }
    try {
      // Playing a silent buffer inside the gesture fully unlocks iOS Safari.
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      /* ignore */
    }
    try {
      const p = ctx.resume();
      if (p && typeof p.then === 'function') {
        p.then(
          () => {
            if (ctx.state === 'running') this.removeUnlockListeners();
          },
          () => undefined
        );
      }
    } catch {
      /* ignore */
    }
  }

  public setVolumes(master: number, sfx: number, music: number): void {
    this.masterVol = clamp01(master);
    this.sfxVol = clamp01(sfx);
    this.musicVol = clamp01(music);
    this.applyGains();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyGains();
    if (this.muted) this.setChargeTone(null);
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    this.applyGains();
    return this.musicMuted;
  }

  /** Drives per-floor procedural background music, scheduled on the audio clock with look-ahead. */
  public updateMusic(dt: number, floorNumber: number, active: boolean): void {
    const ctx = this.ctx;
    if (!active || this.muted || this.musicMuted || !ctx || ctx.state !== 'running') {
      this.nextNoteTime = 0;
      return;
    }

    try {
      const target = Math.max(MIN_FLOOR, Math.min(MAX_FLOOR, Math.round(floorNumber) || MIN_FLOOR));
      const now = ctx.currentTime;

      // Floor change: fade current theme out, then switch and fade back in.
      if (target !== this.activeFloor && this.nextNoteTime === 0 && this.pendingFloor === null) {
        // Music wasn't playing: switch immediately, no fade needed.
        this.activeFloor = target;
        this.stepIndex = 0;
      } else if (target !== this.activeFloor && this.pendingFloor !== target) {
        this.pendingFloor = target;
        this.fadeTimer = FLOOR_FADE;
        this.rampTheme(0, now);
      }
      if (this.pendingFloor !== null) {
        this.fadeTimer -= dt;
        if (this.fadeTimer <= 0) {
          this.activeFloor = this.pendingFloor;
          this.pendingFloor = null;
          this.stepIndex = 0;
          this.nextNoteTime = now + LOOKAHEAD;
          this.rampTheme(1, now);
        }
      }

      const theme = FLOOR_THEMES[this.activeFloor] ?? FLOOR_THEMES[MAX_FLOOR];
      if (this.nextNoteTime < now) {
        // First call or we fell behind (tab hidden, hitch): resync instead of bursting.
        this.nextNoteTime = now + LOOKAHEAD;
      }

      while (this.nextNoteTime < now + SCHEDULE_WINDOW) {
        this.scheduleStep(ctx, theme, this.nextNoteTime);
        this.nextNoteTime += theme.stepSeconds;
        this.stepIndex++;
      }
    } catch {
      /* never let audio break the game loop */
    }
  }

  public play(effect: SoundEffect, opts?: PlayOptions): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state !== 'running') {
      this.resumeIfNeeded();
      return;
    }

    try {
      this.playEffect(ctx, effect, opts, ctx.currentTime + 0.005);
    } catch {
      /* ignore */
    }
  }

  /** Rising soft tone while charging (ratio 0..1). null fades it out. */
  public setChargeTone(ratio: number | null): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      if (ratio === null || this.muted) {
        if (this.chargeGain) {
          this.chargeGain.gain.cancelScheduledValues(now);
          this.chargeGain.gain.setTargetAtTime(0, now, 0.03);
        }
        return;
      }
      if (!this.chargeOsc || !this.chargeGain) {
        const dest = this.sfxGain;
        if (!dest) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180, now);
        gain.gain.setValueAtTime(0, now);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        this.chargeOsc = osc;
        this.chargeGain = gain;
      }
      const r = clamp01(ratio);
      this.chargeOsc.frequency.cancelScheduledValues(now);
      this.chargeOsc.frequency.setTargetAtTime(180 + (520 - 180) * r, now, 0.03);
      this.chargeGain.gain.cancelScheduledValues(now);
      this.chargeGain.gain.setTargetAtTime(0.018 + 0.022 * r, now, 0.03);
    } catch {
      /* ignore */
    }
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  private removeUnlockListeners(): void {
    if (typeof document === 'undefined') return;
    for (const { type, fn } of this.unlockListeners) {
      try {
        document.removeEventListener(type, fn, { capture: true });
      } catch {
        /* ignore */
      }
    }
    this.unlockListeners = [];
  }

  private resumeIfNeeded(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    // 'interrupted' (iOS) is not in the TS union, so compare as string.
    const state = ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      try {
        void ctx.resume().catch(() => undefined);
      } catch {
        /* ignore */
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const Ctor: typeof AudioContext | undefined =
      (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      this.ctx = ctx;

      const master = ctx.createGain();
      const sfx = ctx.createGain();
      const music = ctx.createGain();
      const theme = ctx.createGain();
      theme.gain.value = 1;
      theme.connect(music);
      sfx.connect(master);
      music.connect(master);
      master.connect(ctx.destination);
      this.masterGain = master;
      this.sfxGain = sfx;
      this.musicGain = music;
      this.themeGain = theme;
      master.gain.value = this.muted ? 0 : this.masterVol;
      sfx.gain.value = this.sfxVol;
      music.gain.value = this.musicMuted ? 0 : this.musicVol;

      const len = Math.floor(ctx.sampleRate * NOISE_SECONDS);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    } catch {
      this.ctx = null;
      return null;
    }
    return this.ctx;
  }

  private applyGains(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    try {
      const now = ctx.currentTime;
      setSmooth(this.masterGain.gain, this.muted ? 0 : this.masterVol, now);
      setSmooth(this.sfxGain.gain, this.sfxVol, now);
      setSmooth(this.musicGain.gain, this.musicMuted ? 0 : this.musicVol, now);
    } catch {
      /* ignore */
    }
  }

  private rampTheme(value: number, now: number): void {
    const g = this.themeGain;
    if (!g) return;
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(g.gain.value, now);
    g.gain.linearRampToValueAtTime(value, now + FLOOR_FADE);
  }

  private scheduleStep(ctx: AudioContext, theme: FloorTheme, t: number): void {
    const idx = this.stepIndex % theme.leadNotes.length;
    const leadMidi = theme.leadNotes[idx];
    const bassMidi = theme.bassNotes[idx];
    const leadLen = theme.stepSeconds * (theme.leadLen ?? 0.92);

    if (leadMidi > 0) {
      this.playMusicNote(ctx, theme.leadWave, midiToFreq(leadMidi), leadLen, theme.leadVol, t);
      if (theme.harmony) {
        this.playMusicNote(
          ctx,
          theme.leadWave,
          midiToFreq(leadMidi + theme.harmony),
          leadLen,
          theme.leadVol * 0.55,
          t
        );
      }
    }

    if (bassMidi > 0) {
      this.playMusicNote(ctx, theme.bassWave, midiToFreq(bassMidi), theme.stepSeconds * 1.75, theme.bassVol, t);
    }

    if (theme.tick) {
      const accent = idx % 4 === 0 ? 1.6 : 1;
      this.noise(ctx, 0.025, theme.tick * accent, t, 'highpass', idx % 2 === 0 ? 5200 : 3800, 1, this.themeGain);
    }

    // Subtle atmospheric wind texture on high storm/ice floors
    if (theme.windNoise && idx % 4 === 0) {
      this.playWindBreath(ctx, theme.stepSeconds * 3.8, theme.windNoise, t);
    }
  }

  private playEffect(ctx: AudioContext, effect: SoundEffect, opts: PlayOptions | undefined, now: number): void {
    switch (effect) {
      case 'jump':
        this.playTone(ctx, 'square', 220, 520, 0.12, 0.08, now);
        break;
      case 'land': {
        const i = clamp01(opts?.intensity ?? 0.5);
        this.playTone(ctx, 'triangle', 120 + 40 * i, 55 + 20 * i, 0.05 + 0.05 * i, 0.12 * (0.5 + i), now);
        if (i > 0.55) this.noise(ctx, 0.06 + 0.08 * i, 0.06 * i, now, 'lowpass', 500);
        break;
      }
      case 'bounce':
        this.playTone(ctx, 'square', 310, 150, 0.09, 0.1, now);
        break;
      case 'splat':
        this.playTone(ctx, 'sawtooth', 120, 42, 0.2, 0.16, now);
        this.noise(ctx, 0.18, 0.14, now, 'lowpass', 650);
        break;
      case 'decoy':
        this.noise(ctx, 0.14, 0.11, now, 'lowpass', 650);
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
      case 'bonk':
        this.playTone(ctx, 'sine', 170, 70, 0.1, 0.16, now);
        this.noise(ctx, 0.07, 0.08, now, 'lowpass', 420);
        break;
      case 'spring':
        this.playTone(ctx, 'triangle', 200, 760, 0.16, 0.1, now);
        this.playTone(ctx, 'sine', 400, 1100, 0.12, 0.035, now + 0.02);
        break;
      case 'crumble':
        this.noise(ctx, 0.32, 0.1, now, 'bandpass', 900, 0.8);
        this.noise(ctx, 0.08, 0.06, now + 0.09, 'bandpass', 1500, 1.2);
        this.noise(ctx, 0.08, 0.05, now + 0.18, 'bandpass', 700, 1.2);
        break;
      case 'relic': {
        const notes = [783.99, 987.77, 1174.66, 1567.98, 1975.53];
        notes.forEach((f, k) => this.playTone(ctx, 'sine', f, f, 0.18, 0.055, now + k * 0.055));
        this.noise(ctx, 0.25, 0.015, now + 0.05, 'highpass', 7000);
        break;
      }
      case 'step': {
        const surface = opts?.surface;
        const jitter = 0.9 + Math.random() * 0.2;
        if (surface === 'snow') {
          this.noise(ctx, 0.06, 0.022, now, 'lowpass', 700 * jitter);
        } else if (surface === 'ice') {
          this.playTone(ctx, 'sine', 2400 * jitter, 1800 * jitter, 0.035, 0.012, now);
          this.noise(ctx, 0.025, 0.012, now, 'highpass', 4500);
        } else {
          this.noise(ctx, 0.03, 0.02, now, 'bandpass', 1800 * jitter, 1.5);
          this.playTone(ctx, 'triangle', 190 * jitter, 120 * jitter, 0.03, 0.018, now);
        }
        break;
      }
      case 'charge-full':
        this.playTone(ctx, 'sine', 1318.5, 1318.5, 0.14, 0.045, now);
        this.playTone(ctx, 'sine', 1975.5, 1975.5, 0.1, 0.02, now + 0.01);
        break;
      case 'countdown':
        this.playTone(ctx, 'square', 660, 660, 0.12, 0.05, now);
        break;
      case 'go':
        this.playTone(ctx, 'square', 1320, 1320, 0.25, 0.06, now);
        break;
      case 'emote':
        this.playTone(ctx, 'sine', 420, 880, 0.07, 0.07, now);
        break;
      case 'gust':
        this.gust(ctx, now);
        break;
      case 'ui':
        this.playTone(ctx, 'triangle', 900, 700, 0.03, 0.04, now);
        break;
    }
  }

  private playMusicNote(
    ctx: AudioContext,
    type: OscillatorType,
    freq: number,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    const dest = this.themeGain;
    if (!dest) return;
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
    gain.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playWindBreath(ctx: AudioContext, duration: number, volume: number, startTime: number): void {
    const buf = this.noiseBuffer;
    const dest = this.themeGain;
    if (!buf || !dest) return;
    const len = Math.min(duration, 1.0);

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, startTime);
    filter.Q.setValueAtTime(1.8, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + len);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    src.start(startTime, Math.random() * Math.max(0, NOISE_SECONDS - len));
    src.stop(startTime + len);
  }

  private gust(ctx: AudioContext, startTime: number): void {
    const buf = this.noiseBuffer;
    const dest = this.sfxGain;
    if (!buf || !dest) return;
    const len = 0.6;

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.2, startTime);
    filter.frequency.setValueAtTime(380, startTime);
    filter.frequency.exponentialRampToValueAtTime(1100, startTime + len * 0.6);
    filter.frequency.exponentialRampToValueAtTime(500, startTime + len);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, startTime);
    gain.gain.linearRampToValueAtTime(0.06, startTime + len * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + len);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    src.start(startTime, Math.random() * (NOISE_SECONDS - len));
    src.stop(startTime + len);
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
    const dest = this.sfxGain;
    if (!dest) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  /** Filtered burst from the cached noise buffer (no per-call allocation of sample data). */
  private noise(
    ctx: AudioContext,
    duration: number,
    volume: number,
    startTime: number,
    filterType: BiquadFilterType,
    freq: number,
    q = 1,
    destination: AudioNode | null = this.sfxGain
  ): void {
    const buf = this.noiseBuffer;
    if (!buf || !destination) return;
    const len = Math.min(duration, NOISE_SECONDS);

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);
    if (filterType === 'bandpass') filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + len);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    src.start(startTime, Math.random() * (NOISE_SECONDS - len));
    src.stop(startTime + len);
  }
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function setSmooth(param: AudioParam, value: number, now: number): void {
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value, now);
  param.setTargetAtTime(value, now, 0.04);
}
