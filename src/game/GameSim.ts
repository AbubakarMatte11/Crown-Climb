import { GAME_CONFIG, PLAYER_PHYSICS } from '../config/constants';
import type { InputSource } from '../engine/InputSource';
import type { SpriteSheet } from '../engine/SpriteSheet';
import { rectsOverlap } from './collision';
import { Player, type PlayerEvent, type PlayerSnapshot } from './Player';
import { TileMap, ROWS_PER_SCREEN, type TileDynamicState } from './TileMap';
import type { TowerDef } from './TowerDef';
import type { WindZone } from './types';
import { WindSystem } from './WindSystem';

export interface SimEvents {
  player: PlayerEvent[];
  decoy: boolean;
  secret: boolean;
  crumble: boolean;
  relic: string | null;
  warp: { label: string; targetFloor: number } | null;
  victory: boolean;
}

export interface SimSnapshot {
  player: PlayerSnapshot;
  tiles: TileDynamicState;
  windTime: number;
  ticks: number;
  warpCooldown: number;
}

/**
 * The deterministic part of the game: one fixed-step tick = player + tiles + wind + warps + summit.
 * Used by the live game, ghosts, the level verifier and the Netlify leaderboard function.
 * It never touches the DOM, audio or the wall clock.
 */
export class GameSim {
  public readonly tileMap: TileMap;
  public readonly player: Player;
  public readonly wind: WindSystem;
  public def: TowerDef;
  public ticks = 0;
  public won = false;
  private warpCooldown = 0;
  private windScale = 1;

  constructor(def: TowerDef, sheet: SpriteSheet | null) {
    this.def = def;
    this.tileMap = new TileMap(def.rows);
    const s = this.spawnPoint();
    this.player = new Player(s.x, s.y, sheet);
    this.wind = new WindSystem(this.buildWindZones());
    this.applyThemes();
  }

  /** Applies per-floor tile skins from the tower metadata */
  private applyThemes(): void {
    const total = this.tileMap.totalScreens;
    this.tileMap.floorThemes = Array.from({ length: total }, (_, s) => this.def.floors[total - s - 1]?.theme);
    this.tileMap.invalidateCache();
  }

  /** Mirror/NG+ modifiers */
  public setModifiers(mods: { mirror: boolean }): void {
    this.windScale = mods.mirror ? 1.3 : 1;
    this.wind.strengthScale = this.windScale;
    this.player.snowCushions = !mods.mirror;
  }

  public loadTower(def: TowerDef): void {
    this.def = def;
    this.tileMap.loadFromAscii(def.rows);
    this.wind.setZones(this.buildWindZones());
    this.applyThemes();
  }

  /** Re-reads zones after the editor changed floors/wind */
  public refreshWindZones(): void {
    this.wind.setZones(this.buildWindZones());
  }

  public spawnPoint(): { x: number; y: number } {
    return {
      x: this.def.spawnX ?? 232,
      y: this.tileMap.rows * GAME_CONFIG.TILE_SIZE - GAME_CONFIG.TILE_SIZE - PLAYER_PHYSICS.HEIGHT,
    };
  }

  public buildWindZones(): WindZone[] {
    const zones: WindZone[] = [];
    const total = this.tileMap.totalScreens;
    for (let screenIdx = 0; screenIdx < total; screenIdx++) {
      const floorNum = total - screenIdx;
      const meta = this.def.floors[floorNum - 1];
      const mult = meta ? meta.windMultiplier : floorNum >= 7 ? 1.15 : 0;
      if (mult > 0) {
        zones.push({
          rect: {
            x: GAME_CONFIG.TILE_SIZE,
            y: screenIdx * GAME_CONFIG.VIRTUAL_HEIGHT,
            width: GAME_CONFIG.VIRTUAL_WIDTH - GAME_CONFIG.TILE_SIZE * 2,
            height: GAME_CONFIG.VIRTUAL_HEIGHT,
          },
          strengthMultiplier: mult,
          label: meta?.name,
        });
      }
    }
    return zones;
  }

  /** Fresh run from the spawn point */
  public reset(): void {
    const s = this.spawnPoint();
    this.player.reset(s.x, s.y);
    this.tileMap.resetDynamicState();
    this.wind.setSimTime(0);
    this.ticks = 0;
    this.won = false;
    this.warpCooldown = 0;
  }

  public snapshot(): SimSnapshot {
    return {
      player: this.player.getSnapshot(),
      tiles: this.tileMap.getDynamicState(),
      windTime: this.wind.getSimTime(),
      ticks: this.ticks,
      warpCooldown: this.warpCooldown,
    };
  }

  public restore(s: SimSnapshot): void {
    this.player.applySnapshot(s.player);
    this.tileMap.setDynamicState(s.tiles);
    this.wind.setSimTime(s.windTime);
    this.ticks = Math.max(0, Math.floor(s.ticks || 0));
    this.warpCooldown = Number(s.warpCooldown) || 0;
    this.won = false;
  }

  public get floorNumber(): number {
    const screenIdx = Math.floor(this.player.centerY / GAME_CONFIG.VIRTUAL_HEIGHT);
    return this.tileMap.totalScreens - Math.max(0, Math.min(this.tileMap.totalScreens - 1, screenIdx));
  }

  /** One fixed simulation tick */
  public step(dt: number, input: InputSource): SimEvents {
    const events: SimEvents = {
      player: [],
      decoy: false,
      secret: false,
      crumble: false,
      relic: null,
      warp: null,
      victory: false,
    };
    this.ticks++;
    if (this.warpCooldown > 0) this.warpCooldown = Math.max(0, this.warpCooldown - dt);

    const p = this.player;
    this.tileMap.advance(dt, p.getBounds());
    this.wind.update(dt);
    const windForce = this.wind.getForceAt(p.getBounds());
    p.update(dt, input, this.tileMap, windForce);

    const fx = this.tileMap.updateEffects(dt, p.getBounds(), p.isStanding);
    events.decoy = fx.decoyTriggered;
    events.secret = fx.secretDiscovered;
    events.crumble = fx.crumbleTriggered;
    events.relic = fx.relicPicked;
    if (fx.warpTile && this.warpCooldown <= 0) {
      events.warp = this.warpFrom(fx.warpTile.floorNumber);
    }

    if (!this.won && rectsOverlap(p.getBounds(), this.def.summit)) {
      this.won = true;
      events.victory = true;
    }

    events.player = p.events.splice(0);
    return events;
  }

  private warpFrom(sourceFloor: number): { label: string; targetFloor: number } {
    const total = this.tileMap.totalScreens;
    const warp = this.def.warps.find((w) => w.sourceFloor === sourceFloor);
    const targetFloor = warp ? Math.min(total, warp.targetFloor) : Math.min(total, sourceFloor + 2);
    const destScreenIdx = Math.max(0, total - targetFloor);
    const destCol = warp ? warp.destCol : 14;
    const destFloorRow = warp ? warp.destFloorRow : 18;
    const destX = destCol * GAME_CONFIG.TILE_SIZE;
    const destY =
      (destScreenIdx * ROWS_PER_SCREEN + destFloorRow) * GAME_CONFIG.TILE_SIZE - PLAYER_PHYSICS.HEIGHT;
    this.player.teleport(destX, destY);
    this.player.unstick(this.tileMap);
    this.warpCooldown = 1.5;
    return { label: warp?.label ?? `WARPED TO FLOOR ${targetFloor}`, targetFloor };
  }
}
