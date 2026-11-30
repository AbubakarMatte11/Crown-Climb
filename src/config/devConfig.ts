import { BIOME_PHYSICS, PLAYER_PHYSICS } from './constants';

export type EditorBrush = '.' | '#' | '/' | '\\' | 'I' | 'S' | 'TP';

export interface DevPhysicsConfig {
  walkSpeed: number;
  slideSpeed: number;
  gravity: number;
  maxFallSpeed: number;
  maxChargeTime: number;
  minJumpVy: number;
  maxJumpVy: number;
  jumpVx: number;
  wallBounceRestitution: number;
  splatFallVelocity: number;
  splatDuration: number;
  iceAccel: number;
  iceFriction: number;
  iceLandKeep: number;
  snowWalkSpeed: number;
  windStrength: number;
  windBlowDuration: number;
  windCalmDuration: number;
  maxWindVx: number;
  timeScale: number;
}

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

const DEV_STORAGE_KEY = 'crown_climb_dev_config_v1';
const CUSTOM_TOWER_KEY = 'crown_climb_custom_tower_v1';

export function createDefaultDevConfig(): DevConfig {
  return {
    physics: {
      walkSpeed: PLAYER_PHYSICS.WALK_SPEED,
      slideSpeed: PLAYER_PHYSICS.SLIDE_SPEED,
      gravity: PLAYER_PHYSICS.GRAVITY,
      maxFallSpeed: PLAYER_PHYSICS.MAX_FALL_SPEED,
      maxChargeTime: PLAYER_PHYSICS.MAX_CHARGE_TIME,
      minJumpVy: PLAYER_PHYSICS.MIN_JUMP_VY,
      maxJumpVy: PLAYER_PHYSICS.MAX_JUMP_VY,
      jumpVx: PLAYER_PHYSICS.JUMP_VX,
      wallBounceRestitution: PLAYER_PHYSICS.WALL_BOUNCE_RESTITUTION,
      splatFallVelocity: PLAYER_PHYSICS.SPLAT_FALL_VELOCITY,
      splatDuration: PLAYER_PHYSICS.SPLAT_DURATION,
      iceAccel: BIOME_PHYSICS.ICE_ACCEL,
      iceFriction: BIOME_PHYSICS.ICE_FRICTION,
      iceLandKeep: BIOME_PHYSICS.ICE_LAND_KEEP,
      snowWalkSpeed: BIOME_PHYSICS.SNOW_WALK_SPEED,
      windStrength: BIOME_PHYSICS.WIND_STRENGTH,
      windBlowDuration: BIOME_PHYSICS.WIND_BLOW_DURATION,
      windCalmDuration: BIOME_PHYSICS.WIND_CALM_DURATION,
      maxWindVx: BIOME_PHYSICS.MAX_WIND_VX,
      timeScale: 1.0,
    },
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
    },
    checkpoints: {},
  };
}

function loadStoredConfig(): DevConfig {
  const defaults = createDefaultDevConfig();
  try {
    const raw = window.localStorage.getItem(DEV_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DevConfig>;
    return {
      physics: { ...defaults.physics, ...(parsed.physics ?? {}) },
      cheats: { ...defaults.cheats, ...(parsed.cheats ?? {}) },
      editor: { ...defaults.editor, ...(parsed.editor ?? {}), tileEditMode: false },
      checkpoints: { ...(parsed.checkpoints ?? {}) },
    };
  } catch {
    return defaults;
  }
}

export const devConfig: DevConfig = loadStoredConfig();

export function saveDevConfig(): void {
  try {
    window.localStorage.setItem(DEV_STORAGE_KEY, JSON.stringify(devConfig));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetDevConfig(): void {
  const fresh = createDefaultDevConfig();
  Object.assign(devConfig.physics, fresh.physics);
  Object.assign(devConfig.cheats, fresh.cheats);
  Object.assign(devConfig.editor, fresh.editor);
  devConfig.checkpoints = {};
  try {
    window.localStorage.removeItem(DEV_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function applyDevConfigJson(jsonText: string): boolean {
  try {
    const parsed = JSON.parse(jsonText) as Partial<DevConfig>;
    if (parsed.physics) Object.assign(devConfig.physics, parsed.physics);
    if (parsed.cheats) Object.assign(devConfig.cheats, parsed.cheats);
    if (parsed.checkpoints) devConfig.checkpoints = { ...parsed.checkpoints };
    saveDevConfig();
    return true;
  } catch {
    return false;
  }
}

export function loadCustomTower(): string[] | null {
  try {
    const raw = window.localStorage.getItem(CUSTOM_TOWER_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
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
    window.localStorage.setItem(CUSTOM_TOWER_KEY, JSON.stringify(rows));
  } catch {
    // Ignore
  }
}

export function clearCustomTower(): void {
  try {
    window.localStorage.removeItem(CUSTOM_TOWER_KEY);
  } catch {
    // Ignore
  }
}