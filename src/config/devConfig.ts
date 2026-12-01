import {
  clampPhysicsValue,
  PHYSICS_LIMITS,
  PHYSICS_PRESETS,
  type PhysicsPresetId,
  type PhysicsValues,
} from './presets';

export type EditorBrush =
  | '.'
  | '#'
  | '/'
  | '\\'
  | 'I'
  | 'S'
  | 'D'
  | 'H'
  | 'W'
  | 'B'
  | '='
  | 'C'
  | 'G'
  | 'g'
  | '<'
  | '>'
  | '^'
  | 'R'
  | 'TP'
  | 'PICK';

export type DevPhysicsConfig = PhysicsValues;

export interface DevCheatsConfig {
  godModeNoSplat: boolean;
  infiniteAirJump: boolean;
  noclipFly: boolean;
  disableWind: boolean;
  showHitboxes: boolean;
  showCoords: boolean;
}

export interface DevEditorConfig {
  tileEditMode: boolean;
  brush: EditorBrush;
  showGrid: boolean;
  /** Drag paints a filled rectangle instead of a freehand stroke */
  rectMode: boolean;
}

export interface DevCheckpoint {
  x: number;
  y: number;
  floor: number;
}

export interface DevConfig {
  physics: DevPhysicsConfig;
  cheats: DevCheatsConfig;
  editor: DevEditorConfig;
  checkpoints: Record<string, DevCheckpoint>;
}

const DEV_STORAGE_KEY_V1 = 'crown_climb_dev_config_v1';
const DEV_STORAGE_KEY = 'crown_climb_dev_config_v2';
const CUSTOM_TOWER_KEY = 'crown_climb_custom_tower_v2';

let activePreset: PhysicsPresetId = 'crown';
/** Only the physics keys a developer changed away from the active preset */
let physicsOverrides: Partial<PhysicsValues> = {};

function safeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function createDefaultDevConfig(): DevConfig {
  return {
    physics: { ...PHYSICS_PRESETS.crown.values },
    cheats: {
      godModeNoSplat: false,
      infiniteAirJump: false,
      noclipFly: false,
      disableWind: false,
      showHitboxes: false,
      showCoords: false,
    },
    editor: {
      tileEditMode: false,
      brush: '#',
      showGrid: true,
      rectMode: false,
    },
    checkpoints: {},
  };
}

/** Pure defaults on load; stored developer overrides are only applied by loadStoredDevConfig() */
export const devConfig: DevConfig = createDefaultDevConfig();

function sanitizeOverrides(raw: unknown): Partial<PhysicsValues> {
  const out: Partial<PhysicsValues> = {};
  if (typeof raw !== 'object' || raw === null) return out;
  for (const key of Object.keys(PHYSICS_LIMITS) as (keyof PhysicsValues)[]) {
    const v = clampPhysicsValue(key, (raw as Record<string, unknown>)[key]);
    if (v !== null) out[key] = v;
  }
  return out;
}

function rebuildPhysics(): void {
  Object.assign(devConfig.physics, PHYSICS_PRESETS[activePreset].values, physicsOverrides);
}

/** Switches the base physics preset (dev overrides stay on top) */
export function applyPhysicsPreset(id: PhysicsPresetId): void {
  activePreset = id;
  rebuildPhysics();
}

export function getActivePreset(): PhysicsPresetId {
  return activePreset;
}

/** Loads developer cheats/overrides (call only when dev tools are enabled) */
export function loadStoredDevConfig(): void {
  const store = safeStorage();
  if (!store) return;
  try {
    const raw = store.getItem(DEV_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        physicsOverrides?: unknown;
        cheats?: Partial<DevCheatsConfig>;
        editor?: Partial<DevEditorConfig>;
        checkpoints?: Record<string, DevCheckpoint>;
      };
      physicsOverrides = sanitizeOverrides(parsed.physicsOverrides);
      Object.assign(devConfig.cheats, pickBooleans(parsed.cheats, devConfig.cheats));
      Object.assign(devConfig.editor, {
        ...pickEditor(parsed.editor),
        tileEditMode: false,
      });
      devConfig.checkpoints = sanitizeCheckpoints(parsed.checkpoints);
    } else {
      // v1 stored the whole physics object; it froze old defaults, so only keep cheats/checkpoints
      const legacy = store.getItem(DEV_STORAGE_KEY_V1);
      if (legacy) {
        const parsed = JSON.parse(legacy) as Partial<DevConfig>;
        Object.assign(devConfig.cheats, pickBooleans(parsed.cheats, devConfig.cheats));
        devConfig.checkpoints = sanitizeCheckpoints(parsed.checkpoints);
      }
    }
  } catch {
    // Ignore corrupt storage
  }
  rebuildPhysics();
}

function pickBooleans<T extends object>(src: unknown, shape: T): Partial<T> {
  const out: Partial<T> = {};
  if (typeof src !== 'object' || src === null) return out;
  for (const key of Object.keys(shape) as (keyof T)[]) {
    const v = (src as Record<string, unknown>)[key as string];
    if (typeof v === 'boolean') (out as Record<string, unknown>)[key as string] = v;
  }
  return out;
}

const VALID_BRUSHES: ReadonlySet<string> = new Set([
  '.', '#', '/', '\\', 'I', 'S', 'D', 'H', 'W', 'B', '=', 'C', 'G', 'g', '<', '>', '^', 'R', 'TP', 'PICK',
]);

function pickEditor(src: unknown): Partial<DevEditorConfig> {
  const out: Partial<DevEditorConfig> = {};
  if (typeof src !== 'object' || src === null) return out;
  const s = src as Record<string, unknown>;
  if (typeof s.brush === 'string' && VALID_BRUSHES.has(s.brush)) out.brush = s.brush as EditorBrush;
  if (typeof s.showGrid === 'boolean') out.showGrid = s.showGrid;
  if (typeof s.rectMode === 'boolean') out.rectMode = s.rectMode;
  return out;
}

function sanitizeCheckpoints(src: unknown): Record<string, DevCheckpoint> {
  const out: Record<string, DevCheckpoint> = {};
  if (typeof src !== 'object' || src === null) return out;
  for (const [slot, cp] of Object.entries(src as Record<string, unknown>)) {
    if (typeof cp !== 'object' || cp === null) continue;
    const c = cp as Record<string, unknown>;
    if ([c.x, c.y, c.floor].every((n) => typeof n === 'number' && Number.isFinite(n))) {
      out[slot] = { x: c.x as number, y: c.y as number, floor: c.floor as number };
    }
  }
  return out;
}

/** Records the current physics values as overrides (only keys that differ from the preset) */
function captureOverrides(): void {
  const base = PHYSICS_PRESETS[activePreset].values;
  const next: Partial<PhysicsValues> = {};
  for (const key of Object.keys(base) as (keyof PhysicsValues)[]) {
    if (devConfig.physics[key] !== base[key]) next[key] = devConfig.physics[key];
  }
  physicsOverrides = next;
}

export function saveDevConfig(): void {
  captureOverrides();
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(
      DEV_STORAGE_KEY,
      JSON.stringify({
        v: 2,
        physicsOverrides,
        cheats: devConfig.cheats,
        editor: { brush: devConfig.editor.brush, showGrid: devConfig.editor.showGrid, rectMode: devConfig.editor.rectMode },
        checkpoints: devConfig.checkpoints,
      })
    );
  } catch {
    // Ignore
  }
}

/** Sets one physics value through the safe range check */
export function setPhysicsValue(key: keyof PhysicsValues, value: number): void {
  const v = clampPhysicsValue(key, value);
  if (v === null) return;
  devConfig.physics[key] = v;
  saveDevConfig();
}

export function resetDevConfig(): void {
  const fresh = createDefaultDevConfig();
  physicsOverrides = {};
  rebuildPhysics();
  Object.assign(devConfig.cheats, fresh.cheats);
  Object.assign(devConfig.editor, fresh.editor);
  devConfig.checkpoints = {};
  const store = safeStorage();
  try {
    store?.removeItem(DEV_STORAGE_KEY);
    store?.removeItem(DEV_STORAGE_KEY_V1);
  } catch {
    // Ignore
  }
}

export function applyDevConfigJson(jsonText: string): boolean {
  try {
    const parsed = JSON.parse(jsonText) as Partial<DevConfig> & { physicsOverrides?: unknown };
    const physicsSrc = parsed.physicsOverrides ?? parsed.physics;
    if (physicsSrc) {
      const clean = sanitizeOverrides(physicsSrc);
      Object.assign(devConfig.physics, clean);
    }
    if (parsed.cheats) Object.assign(devConfig.cheats, pickBooleans(parsed.cheats, devConfig.cheats));
    if (parsed.checkpoints) devConfig.checkpoints = sanitizeCheckpoints(parsed.checkpoints);
    saveDevConfig();
    return true;
  } catch {
    return false;
  }
}

/** True when any physics value differs from the active preset (run becomes "modified") */
export function isPhysicsModified(): boolean {
  const base = PHYSICS_PRESETS[activePreset].values;
  return (Object.keys(base) as (keyof PhysicsValues)[]).some(
    (k) => devConfig.physics[k] !== base[k]
  );
}

/** True when a gameplay-changing cheat is on */
export function areGameplayCheatsActive(): boolean {
  const c = devConfig.cheats;
  return c.godModeNoSplat || c.infiniteAirJump || c.noclipFly || c.disableWind;
}

export function loadCustomTower(): string[] | null {
  const store = safeStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(CUSTOM_TOWER_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
      parsed.length % 22 === 0 &&
      parsed.every((row) => typeof row === 'string')
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCustomTower(rows: readonly string[]): void {
  try {
    safeStorage()?.setItem(CUSTOM_TOWER_KEY, JSON.stringify(rows));
  } catch {
    // Ignore
  }
}

export function clearCustomTower(): void {
  try {
    safeStorage()?.removeItem(CUSTOM_TOWER_KEY);
  } catch {
    // Ignore
  }
}
