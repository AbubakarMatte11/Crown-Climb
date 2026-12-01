/**
 * Level verifier: brute-forces charge jumps with the real simulation to prove every floor
 * of the default tower can be climbed with each physics preset (wind assumed calm — players
 * can always wait for a calm phase). Run with `npm run verify`.
 */
import { GAME_CONFIG } from '../src/config/constants';
import { applyPhysicsPreset, devConfig } from '../src/config/devConfig';
import type { PhysicsPresetId } from '../src/config/presets';
import { MaskInput } from '../src/engine/InputSource';
import { GameSim, type SimSnapshot } from '../src/game/GameSim';
import { defaultTowerDef, mirrorTowerDef } from '../src/game/TowerDef';
import { TILE } from '../src/game/types';

declare const process: { argv: string[]; exit(code: number): never };

const LEFT = 1;
const RIGHT = 2;
const JUMP = 4;
const DT = GAME_CONFIG.FIXED_DT;

function verify(preset: PhysicsPresetId, mirror: boolean, fromFloor = 1, singleFloor = false): { ok: boolean; topFloor: number; states: number } {
  applyPhysicsPreset(preset);
  devConfig.cheats.disableWind = true;
  const def = mirror ? mirrorTowerDef(defaultTowerDef()) : defaultTowerDef();
  const sim = new GameSim(def, null);
  sim.setModifiers({ mirror });
  sim.reset();
  const input = new MaskInput();
  const total = sim.tileMap.totalScreens;

  const gearScreens = new Set<number>();
  for (let r = 0; r < sim.tileMap.rows; r++) {
    for (let c = 0; c < sim.tileMap.cols; c++) {
      const t = sim.tileMap.getTile(c, r);
      if (t === TILE.GEAR_A || t === TILE.GEAR_B || t === TILE.UPDRAFT) gearScreens.add(Math.floor(r / 22));
    }
  }

  const step = (mask: number): boolean => {
    input.push(mask);
    return sim.step(DT, input).victory;
  };

  /** Runs until the knight rests on the ground; returns 'win' | 'rest' | 'lost' */
  const settle = (): 'win' | 'rest' | 'lost' => {
    for (let i = 0; i < 900; i++) {
      if (step(0)) return 'win';
      const p = sim.player;
      if ((p.state === 'idle') && Math.abs(p.vx) < 0.5 && p.vy <= 30) return 'rest';
    }
    return 'lost';
  };

  const keyOf = (): string => {
    const p = sim.player;
    const screen = Math.floor(p.centerY / GAME_CONFIG.VIRTUAL_HEIGHT);
    const bucket = gearScreens.has(screen) ? Math.floor((sim.tileMap.simTime % 4) / 0.5) : 0;
    return `${Math.round(p.x / 4)},${Math.round(p.y)},${bucket}`;
  };

  const seen = new Set<string>();
  const queue: SimSnapshot[] = [];
  let topFloor = 1;

  if (fromFloor > 1) {
    // Start on the lowest standable tile of that floor, nearest the middle
    const top = (total - fromFloor) * 22;
    const cols = Array.from({ length: 28 }, (_, i) => i + 1).sort((a, b) => Math.abs(a - 14.5) - Math.abs(b - 14.5));
    let placed = false;
    for (let r = top + 21; r >= top + 2 && !placed; r--) {
      for (const c of cols) {
        if (!sim.tileMap.isSolidAt(c, r) || sim.tileMap.isSolidAt(c, r - 1) || sim.tileMap.isSolidAt(c, r - 2)) continue;
        sim.player.teleport(c * 16, r * 16 - 24);
        placed = true;
        break;
      }
    }
  }
  input.reset();
  if (settle() !== 'rest') return { ok: false, topFloor, states: 0 };
  seen.add(keyOf());
  queue.push(sim.snapshot());

  const charges: number[] = [];
  for (let c = 1; c <= 36; c += 2) charges.push(c);
  charges.push(36);

  while (queue.length > 0) {
    const start = queue.shift()!;
    const screen = Math.floor((start.player.y + 12) / GAME_CONFIG.VIRTUAL_HEIGHT);
    const waits = gearScreens.has(screen) ? [0, 30, 60, 90, 120, 150, 180, 210] : [0];
    for (const wait of waits) {
      for (const walk of [0, -8, 8, -20, 20, -36, 36]) {
        for (const charge of charges) {
          for (const dir of [0, LEFT, RIGHT]) {
            sim.restore(start);
            input.reset();
            for (let i = 0; i < wait; i++) step(0);
            const walkMask = walk < 0 ? LEFT : walk > 0 ? RIGHT : 0;
            for (let i = 0; i < Math.abs(walk); i++) step(walkMask);
            let won = false;
            for (let i = 0; i < charge && !won; i++) won = step(JUMP | dir);
            if (!won) won = step(dir);
            const result = won ? 'win' : settle();
            if (result === 'win') return { ok: true, topFloor: total, states: seen.size };
            if (result !== 'rest') continue;
            const f = sim.floorNumber;
            if (singleFloor && f > fromFloor) return { ok: true, topFloor: f, states: seen.size };
            if (singleFloor && f < fromFloor) continue;
            if (f > topFloor) topFloor = f;
            const k = keyOf();
            if (seen.has(k)) continue;
            seen.add(k);
            queue.push(sim.snapshot());
          }
        }
      }
    }
  }
  return { ok: false, topFloor, states: seen.size };
}

const args = process.argv.slice(2);
const presets: PhysicsPresetId[] = args.includes('--classic') ? ['classic'] : args.includes('--crown') ? ['crown'] : ['crown', 'classic'];
let failed = false;
const perFloor = args.includes('--per-floor');
for (const preset of presets) {
  if (perFloor) {
    const onlyArg = args.find((a) => a.startsWith('--floor='));
    const floors = onlyArg ? [Number(onlyArg.slice(8))] : Array.from({ length: 14 }, (_, i) => i + 1);
    for (const fl of floors) {
      const t0 = Date.now();
      const r = verify(preset, false, fl, true);
      console.log(`${preset} floor ${fl}: ${r.ok ? 'OK' : 'STUCK'} (${r.states} states, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
      if (!r.ok) failed = true;
    }
    continue;
  }

  for (const mirror of args.includes('--mirror') ? [false, true] : [false]) {
    const t0 = Date.now();
    const fromArg = args.find((a) => a.startsWith('--from='));
    const r = verify(preset, mirror, fromArg ? Number(fromArg.slice(7)) : 1);
    console.log(
      `${preset}${mirror ? ' (mirror)' : ''}: ${r.ok ? 'CLIMBABLE' : `STUCK at floor ${r.topFloor}`} — ${r.states} rest states, ${((Date.now() - t0) / 1000).toFixed(1)}s`
    );
    if (!r.ok) failed = true;
  }
}
if (failed) process.exit(1);
