import { COLS, ROWS_PER_SCREEN } from './TileMap';
import { DEFAULT_SPAWN_X, FLOOR_META, SECRET_WARPS, SUMMIT_GOAL, TEST_TOWER_ASCII } from './testTower';
import type { FloorMeta, FloorTheme, Rect, SecretWarpDef } from './types';

/** Tiles the game ships with (W = legacy portal, loads as air). Removed mechanics are rejected. */
const ALLOWED_CHARS: ReadonlySet<string> = new Set(['.', '#', '/', String.fromCharCode(92), 'I', 'S', 'B', '<', '>', 'W']);

const THEMES: ReadonlySet<string> = new Set(['stone', 'wood', 'frost', 'temple', 'brass', 'village', 'storm', 'alpine', 'cathedral', 'crystal', 'garden']);

/** A complete, shareable tower: tiles + floor names/wind + secret warps + crown position */
export interface TowerDef {
  v: 1;
  name: string;
  rows: string[];
  /** Index 0 = floor 1 (bottom) */
  floors: FloorMeta[];
  warps: SecretWarpDef[];
  /** Crown pedestal (absolute coords; the top screen starts at y = 0) */
  summit: Rect;
  /** x of the knight at the start of floor 1 */
  spawnX: number;
}

const MAX_SCREENS = 60;
const CUSTOM_KEY_V3 = 'crown_climb_custom_tower_v3';
const CUSTOM_KEY_V2 = 'crown_climb_custom_tower_v2';
const VERIFIED_KEY = 'crown_climb_custom_verified_v1';

export function defaultFloors(screens: number): FloorMeta[] {
  return Array.from({ length: screens }, (_, i) => {
    const f = i + 1;
    return FLOOR_META[f] ?? { name: `Sky Spire ${f}`, windMultiplier: f >= 7 ? 1.15 : 0 };
  });
}

export function defaultTowerDef(): TowerDef {
  const rows = [...TEST_TOWER_ASCII];
  return {
    v: 1,
    name: 'Crown Climb',
    rows,
    floors: defaultFloors(rows.length / ROWS_PER_SCREEN),
    warps: SECRET_WARPS.map((w) => ({ ...w })),
    summit: { ...SUMMIT_GOAL },
    spawnX: DEFAULT_SPAWN_X,
  };
}

function cleanText(v: unknown, max: number, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const s = v.replace(/[^\w\s'’\-:.!→]/g, '').trim().slice(0, max);
  return s || fallback;
}

/** Validates untrusted tower data (share codes, storage, server submissions) */
export function validateTowerDef(raw: unknown): TowerDef | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const rows = r.rows;
  if (!Array.isArray(rows) || rows.length === 0 || rows.length % ROWS_PER_SCREEN !== 0) return null;
  if (rows.length / ROWS_PER_SCREEN > MAX_SCREENS) return null;
  for (const row of rows) {
    if (typeof row !== 'string' || row.length !== COLS) return null;
    for (const ch of row) if (!ALLOWED_CHARS.has(ch)) return null;
  }
  const screens = rows.length / ROWS_PER_SCREEN;
  const baseFloors = defaultFloors(screens);
  const floors: FloorMeta[] = baseFloors.map((def, i) => {
    const src = Array.isArray(r.floors) ? (r.floors[i] as Record<string, unknown> | undefined) : undefined;
    if (!src || typeof src !== 'object') return def;
    const wind = typeof src.windMultiplier === 'number' && Number.isFinite(src.windMultiplier)
      ? Math.max(0, Math.min(2, src.windMultiplier))
      : def.windMultiplier;
    const theme = typeof src.theme === 'string' && THEMES.has(src.theme) ? (src.theme as FloorTheme) : def.theme;
    return theme ? { name: cleanText(src.name, 24, def.name), windMultiplier: wind, theme } : { name: cleanText(src.name, 24, def.name), windMultiplier: wind };
  });
  const warps: SecretWarpDef[] = [];
  if (Array.isArray(r.warps)) {
    for (const w of r.warps.slice(0, 20)) {
      if (typeof w !== 'object' || w === null) continue;
      const x = w as Record<string, unknown>;
      const nums = [x.sourceFloor, x.targetFloor, x.destCol, x.destFloorRow];
      if (!nums.every((n) => typeof n === 'number' && Number.isInteger(n))) continue;
      warps.push({
        sourceFloor: Math.max(1, Math.min(screens, x.sourceFloor as number)),
        targetFloor: Math.max(1, Math.min(screens, x.targetFloor as number)),
        destCol: Math.max(1, Math.min(COLS - 2, x.destCol as number)),
        destFloorRow: Math.max(1, Math.min(ROWS_PER_SCREEN - 1, x.destFloorRow as number)),
        label: cleanText(x.label, 48, 'SECRET PASSAGE'),
      });
    }
  }
  let summit: Rect = { ...SUMMIT_GOAL };
  if (typeof r.summit === 'object' && r.summit !== null) {
    const s = r.summit as Record<string, unknown>;
    if ([s.x, s.y].every((n) => typeof n === 'number' && Number.isFinite(n))) {
      summit = {
        x: Math.max(16, Math.min(440, s.x as number)),
        y: Math.max(16, Math.min(320, s.y as number)),
        width: 24,
        height: 20,
      };
    }
  }
  const spawnX = typeof r.spawnX === 'number' && Number.isFinite(r.spawnX) ? Math.max(16, Math.min(448, r.spawnX)) : 232;
  return { v: 1, name: cleanText(r.name, 32, 'Custom Tower'), rows: [...rows] as string[], floors, warps, summit, spawnX };
}

/** FNV-1a 32-bit hash of the gameplay-relevant parts of a tower */
export function towerHash(def: TowerDef): string {
  const text = JSON.stringify([def.rows, def.floors.map((f) => f.windMultiplier), def.warps, def.summit, def.spawnX]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const MIRROR_CHAR: Readonly<Record<string, string>> = { '/': '\\', '\\': '/', '<': '>', '>': '<' };

/** NG+ "Mirror Tower": flips every row and swaps directional tiles */
export function mirrorTowerDef(def: TowerDef): TowerDef {
  return {
    ...def,
    name: `${def.name} (Mirror)`,
    rows: def.rows.map((row) => Array.from(row).reverse().map((c) => MIRROR_CHAR[c] ?? c).join('')),
    warps: def.warps.map((w) => ({ ...w, destCol: COLS - 1 - w.destCol })),
    summit: { ...def.summit, x: COLS * 16 - def.summit.x - def.summit.width },
    spawnX: COLS * 16 - def.spawnX - 16,
  };
}

/** Leaderboard bucket: same tower + same physics + same mode */
export function boardKey(def: TowerDef, preset: string, mirror: boolean): string {
  return `${towerHash(def)}-${preset}-${mirror ? 'm' : 'n'}`;
}

// --- Share codes -------------------------------------------------------------

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export async function encodeShareCode(def: TowerDef): Promise<string> {
  const json = JSON.stringify({ n: def.name, r: def.rows, f: def.floors, w: def.warps, s: def.summit, x: def.spawnX });
  const bytes = new TextEncoder().encode(json);
  if (typeof CompressionStream === 'undefined') return `u${toBase64Url(bytes)}`;
  return `z${toBase64Url(await pipe(bytes, new CompressionStream('deflate-raw')))}`;
}

export async function decodeShareCode(code: string): Promise<TowerDef | null> {
  try {
    const kind = code[0];
    const raw = fromBase64Url(code.slice(1));
    if (raw.length > 200_000) return null;
    const bytes = kind === 'z' ? await pipe(raw, new DecompressionStream('deflate-raw')) : raw;
    if (bytes.length > 400_000) return null;
    const o = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    return validateTowerDef({ name: o.n, rows: o.r, floors: o.f, warps: o.w, summit: o.s, spawnX: o.x });
  } catch {
    return null;
  }
}

// --- Local custom tower (level maker) ------------------------------------------

function store(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadCustomTowerDef(): TowerDef | null {
  const s = store();
  if (!s) return null;
  try {
    const v3 = s.getItem(CUSTOM_KEY_V3);
    if (v3) return validateTowerDef(JSON.parse(v3));
    const v2 = s.getItem(CUSTOM_KEY_V2);
    if (v2) {
      const rows = JSON.parse(v2) as unknown;
      return validateTowerDef({ ...defaultTowerDef(), name: 'Custom Tower', rows, floors: undefined });
    }
  } catch {
    // ignore corrupt storage
  }
  return null;
}

export function saveCustomTowerDef(def: TowerDef): void {
  try {
    store()?.setItem(CUSTOM_KEY_V3, JSON.stringify(def));
  } catch {
    // ignore
  }
}

export function clearCustomTowerDef(): void {
  try {
    store()?.removeItem(CUSTOM_KEY_V3);
    store()?.removeItem(CUSTOM_KEY_V2);
  } catch {
    // ignore
  }
}

/** "Clear check": a custom tower can be shared only after its author beat it without cheats */
export function markTowerVerified(hash: string): void {
  try {
    store()?.setItem(VERIFIED_KEY, hash);
  } catch {
    // ignore
  }
}

export function isTowerVerified(hash: string): boolean {
  try {
    return store()?.getItem(VERIFIED_KEY) === hash;
  } catch {
    return false;
  }
}
