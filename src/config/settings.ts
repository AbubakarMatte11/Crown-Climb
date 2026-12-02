import type { PhysicsPresetId } from './presets';
import type { GameAction } from '../engine/InputSource';

/** Player-facing options (persisted). Separate from dev physics overrides. */
export interface Settings {
  preset: PhysicsPresetId;
  mirror: boolean;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  reducedMotion: boolean;
  highContrast: boolean;
  /** 1..2 */
  hudScale: number;
  touchMode: 'buttons' | 'drag';
  /** 0.7..1.4 */
  touchScale: number;
  /** 0.3..1 */
  touchOpacity: number;
  leftHanded: boolean;
  haptics: boolean;
  autoFullscreen: boolean;
  pixelPerfect: boolean;
  ghost: 'off' | 'personal' | 'global';
  /** 0.5..1 */
  assistSpeed: number;
  assistNoSplat: boolean;
  assistToggleCharge: boolean;
  playerName: string;
  bindings: Record<GameAction, string[]>;
}

const STORAGE_KEY = 'crown_climb_settings_v1';
const ACTIONS: readonly GameAction[] = ['left', 'right', 'jump', 'up', 'down'];

export const DEFAULT_BINDINGS: Record<GameAction, string[]> = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['Space', 'ArrowUp', 'KeyW'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
};

function cloneBindings(b: Record<GameAction, string[]>): Record<GameAction, string[]> {
  return {
    left: [...b.left],
    right: [...b.right],
    jump: [...b.jump],
    up: [...b.up],
    down: [...b.down],
  };
}

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function defaults(): Settings {
  return {
    preset: 'crown',
    mirror: false,
    masterVolume: 0.8,
    sfxVolume: 1,
    musicVolume: 0.6,
    reducedMotion: prefersReducedMotion(),
    highContrast: false,
    hudScale: 1,
    touchMode: 'buttons',
    touchScale: 1,
    touchOpacity: 0.7,
    leftHanded: false,
    haptics: true,
    autoFullscreen: false,
    pixelPerfect: false,
    ghost: 'personal',
    assistSpeed: 1,
    assistNoSplat: false,
    assistToggleCharge: false,
    playerName: '',
    bindings: cloneBindings(DEFAULT_BINDINGS),
  };
}

function num(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : Number.NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function sanitizeName(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 12);
}

/** Keys reserved for menus / focus navigation; never accepted as gameplay bindings (also filters old saves). */
export const RESERVED_BINDING_CODES: ReadonlySet<string> = new Set(['Escape', 'Backquote', 'F2', 'Tab']);

function sanitizeBindings(v: unknown, fallback: Record<GameAction, string[]>): Record<GameAction, string[]> {
  const out = cloneBindings(fallback);
  if (!v || typeof v !== 'object') return out;
  const src = v as Record<string, unknown>;
  for (const a of ACTIONS) {
    const list = src[a];
    if (!Array.isArray(list)) continue;
    const codes = list
      .filter(
        (c): c is string =>
          typeof c === 'string' && c.length > 0 && c.length <= 32 && !RESERVED_BINDING_CODES.has(c),
      )
      .slice(0, 4);
    if (codes.length > 0) out[a] = [...new Set(codes)];
  }
  return out;
}

/** Validate/clamp an arbitrary object onto a base Settings value. */
function sanitize(raw: unknown, base: Settings): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const has = (k: keyof Settings): boolean => Object.prototype.hasOwnProperty.call(r, k);
  return {
    preset: r.preset === 'crown' || r.preset === 'classic' ? r.preset : base.preset,
    mirror: bool(r.mirror, base.mirror),
    masterVolume: num(r.masterVolume, 0, 1, base.masterVolume),
    sfxVolume: num(r.sfxVolume, 0, 1, base.sfxVolume),
    musicVolume: num(r.musicVolume, 0, 1, base.musicVolume),
    reducedMotion: bool(r.reducedMotion, base.reducedMotion),
    highContrast: bool(r.highContrast, base.highContrast),
    hudScale: num(r.hudScale, 1, 2, base.hudScale),
    touchMode: r.touchMode === 'buttons' || r.touchMode === 'drag' ? r.touchMode : base.touchMode,
    touchScale: num(r.touchScale, 0.7, 1.4, base.touchScale),
    touchOpacity: num(r.touchOpacity, 0.3, 1, base.touchOpacity),
    leftHanded: bool(r.leftHanded, base.leftHanded),
    haptics: bool(r.haptics, base.haptics),
    autoFullscreen: bool(r.autoFullscreen, base.autoFullscreen),
    pixelPerfect: bool(r.pixelPerfect, base.pixelPerfect),
    ghost: r.ghost === 'off' || r.ghost === 'personal' || r.ghost === 'global' ? r.ghost : base.ghost,
    assistSpeed: num(r.assistSpeed, 0.5, 1, base.assistSpeed),
    assistNoSplat: bool(r.assistNoSplat, base.assistNoSplat),
    assistToggleCharge: bool(r.assistToggleCharge, base.assistToggleCharge),
    playerName: has('playerName') ? sanitizeName(r.playerName, base.playerName) : base.playerName,
    bindings: has('bindings') ? sanitizeBindings(r.bindings, base.bindings) : cloneBindings(base.bindings),
  };
}

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function load(): Settings {
  const base = defaults();
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return base;
    return sanitize(JSON.parse(raw), base);
  } catch {
    return base;
  }
}

function save(s: Settings): void {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* quota / private mode: ignore */
  }
}

/** Live settings object (mutated in place by updateSettings, so references stay valid). */
export const settings: Settings = load();

type Listener = (s: Settings, changed: (keyof Settings)[]) => void;
const listeners: Listener[] = [];

export function onSettingsChange(fn: Listener): void {
  listeners.push(fn);
}

export function updateSettings(patch: Partial<Settings>): void {
  const next = sanitize({ ...settings, ...patch }, settings);
  const changed: (keyof Settings)[] = [];
  for (const k of Object.keys(next) as (keyof Settings)[]) {
    const before = JSON.stringify(settings[k]);
    const after = JSON.stringify(next[k]);
    if (before !== after) changed.push(k);
  }
  if (changed.length === 0) return;
  Object.assign(settings, next);
  save(settings);
  for (const fn of listeners) {
    try {
      fn(settings, changed);
    } catch (err) {
      console.error('settings listener failed', err);
    }
  }
}

export function isAssistActive(): boolean {
  return settings.assistSpeed < 1 || settings.assistNoSplat || settings.assistToggleCharge;
}
