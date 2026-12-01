import { GAME_CONFIG } from '../config/constants';
import { applyPhysicsPreset, devConfig } from '../config/devConfig';
import { isPresetId, type PhysicsPresetId } from '../config/presets';
import { MaskInput } from '../engine/InputSource';
import { GameSim } from './GameSim';
import { InputRecorder } from './Replay';
import { boardKey, mirrorTowerDef, validateTowerDef, type TowerDef } from './TowerDef';

export interface Submission {
  name: string;
  tower: TowerDef;
  preset: PhysicsPresetId;
  mirror: boolean;
  inputs: string;
  ticks: number;
}

export type VerifyResult =
  | { ok: true; ticks: number; jumps: number; falls: number; relics: number; boardKey: string }
  | { ok: false; reason: string };

/** Runs the simulation headlessly for a replay; used by the server and by tests */
export function simulateReplay(
  tower: TowerDef,
  preset: PhysicsPresetId,
  mirror: boolean,
  masks: Uint8Array
): { won: boolean; ticks: number; jumps: number; falls: number; relics: number } {
  applyPhysicsPreset(preset);
  const c = devConfig.cheats;
  c.godModeNoSplat = false;
  c.infiniteAirJump = false;
  c.noclipFly = false;
  c.disableWind = false;
  devConfig.physics.timeScale = 1;

  const def = mirror ? mirrorTowerDef(tower) : tower;
  const sim = new GameSim(def, null);
  sim.setModifiers({ mirror });
  sim.reset();
  const input = new MaskInput();
  for (let i = 0; i < masks.length; i++) {
    input.push(masks[i]);
    const ev = sim.step(GAME_CONFIG.FIXED_DT, input);
    if (ev.victory) {
      return { won: true, ticks: sim.ticks, jumps: sim.player.jumps, falls: sim.player.falls, relics: sim.tileMap.relicCount };
    }
  }
  return { won: false, ticks: sim.ticks, jumps: sim.player.jumps, falls: sim.player.falls, relics: sim.tileMap.relicCount };
}

export function verifySubmission(sub: Submission): VerifyResult {
  if (!sub || typeof sub !== 'object') return { ok: false, reason: 'bad body' };
  if (!isPresetId(sub.preset)) return { ok: false, reason: 'bad preset' };
  const tower = validateTowerDef(sub.tower);
  if (!tower) return { ok: false, reason: 'bad tower' };
  if (typeof sub.inputs !== 'string' || sub.inputs.length > 500_000) return { ok: false, reason: 'bad inputs' };
  const rec = InputRecorder.decode(sub.inputs);
  if (!rec) return { ok: false, reason: 'bad inputs' };
  if (!Number.isInteger(sub.ticks) || sub.ticks <= 0 || sub.ticks !== rec.length) {
    return { ok: false, reason: 'tick count mismatch' };
  }
  const result = simulateReplay(tower, sub.preset, Boolean(sub.mirror), rec.toMasks());
  if (!result.won || result.ticks !== sub.ticks) return { ok: false, reason: 'replay did not reach the crown' };
  return {
    ok: true,
    ticks: result.ticks,
    jumps: result.jumps,
    falls: result.falls,
    relics: result.relics,
    boardKey: boardKey(tower, sub.preset, Boolean(sub.mirror)),
  };
}
