/**
 * Headless test suite (no browser): run with `npm test`.
 * Covers replay determinism, server verification, RLE, share codes, tower validation and physics.
 */
import { GAME_CONFIG } from '../src/config/constants';
import { applyPhysicsPreset, devConfig } from '../src/config/devConfig';
import { MaskInput } from '../src/engine/InputSource';
import { GameSim } from '../src/game/GameSim';
import { InputRecorder } from '../src/game/Replay';
import {
  decodeShareCode,
  defaultTowerDef,
  encodeShareCode,
  mirrorTowerDef,
  towerHash,
  validateTowerDef,
} from '../src/game/TowerDef';
import { simulateReplay, verifySubmission } from '../src/game/verify';

declare const process: { exit(code: number): never };

let failures = 0;
let passes = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passes++;
    console.log(`  ✓ ${name}`);
  } else {
    failures++;
    console.log(`  ✗ ${name} ${detail}`);
  }
}

const LEFT = 1;
const RIGHT = 2;
const JUMP = 4;

/** A scripted sequence: walk, then a few charge jumps */
function scriptedMasks(): number[] {
  const out: number[] = [];
  for (let i = 0; i < 30; i++) out.push(RIGHT);
  for (let i = 0; i < 20; i++) out.push(JUMP | LEFT);
  for (let i = 0; i < 90; i++) out.push(0);
  for (let i = 0; i < 36; i++) out.push(JUMP | RIGHT);
  for (let i = 0; i < 120; i++) out.push(0);
  for (let i = 0; i < 1; i++) out.push(JUMP);
  for (let i = 0; i < 60; i++) out.push(0);
  return out;
}

function runMasks(masks: number[]): { x: number; y: number; jumps: number } {
  applyPhysicsPreset('crown');
  const sim = new GameSim(defaultTowerDef(), null);
  sim.reset();
  const input = new MaskInput();
  for (const m of masks) {
    input.push(m);
    sim.step(GAME_CONFIG.FIXED_DT, input);
  }
  return { x: sim.player.x, y: sim.player.y, jumps: sim.player.jumps };
}

async function main(): Promise<void> {
  console.log('Replay / determinism');
  const masks = scriptedMasks();
  const a = runMasks(masks);
  const b = runMasks(masks);
  check('same inputs give identical results', a.x === b.x && a.y === b.y && a.jumps === b.jumps, JSON.stringify([a, b]));
  check('scripted run made 3 jumps', a.jumps === 3, `got ${a.jumps}`);

  const rec = new InputRecorder();
  for (const m of masks) rec.push(m);
  const decoded = InputRecorder.decode(rec.encode());
  check('RLE round-trips', decoded !== null && Array.from(decoded.toMasks()).join() === masks.join());
  check('RLE rejects garbage', InputRecorder.decode('zz!!') === null);
  check('RLE is compact', rec.encode().length < masks.length / 4, `${rec.encode().length} chars`);

  console.log('Save / restore');
  {
    // Save in the middle of a charge, round-trip through JSON, restore, and continue:
    // must match an uninterrupted run tick for tick (replays depend on this).
    const seq = scriptedMasks();
    const cut = 40; // inside the second charge
    applyPhysicsPreset('crown');
    const a2 = new GameSim(defaultTowerDef(), null);
    a2.reset();
    const ia = new MaskInput();
    for (const m of seq) {
      ia.push(m);
      a2.step(GAME_CONFIG.FIXED_DT, ia);
    }
    const b2 = new GameSim(defaultTowerDef(), null);
    b2.reset();
    const ib = new MaskInput();
    for (let i = 0; i < cut; i++) {
      ib.push(seq[i]);
      b2.step(GAME_CONFIG.FIXED_DT, ib);
    }
    const chargingAtCut = b2.player.state === 'charging';
    const snap = JSON.parse(JSON.stringify(b2.snapshot()));
    const c2 = new GameSim(defaultTowerDef(), null);
    c2.reset();
    c2.restore(snap);
    const ic = new MaskInput();
    ic.push(seq[cut - 1]); // the live game keeps the previous input edge
    for (let i = cut; i < seq.length; i++) {
      ic.push(seq[i]);
      c2.step(GAME_CONFIG.FIXED_DT, ic);
    }
    check('save point is mid-charge', chargingAtCut);
    check(
      'restore mid-charge continues identically',
      a2.player.x === c2.player.x && a2.player.y === c2.player.y && a2.player.jumps === c2.player.jumps,
      JSON.stringify([a2.player.x, a2.player.y, c2.player.x, c2.player.y])
    );
  }

  console.log('Physics');
  applyPhysicsPreset('crown');
  {
    const sim = new GameSim(defaultTowerDef(), null);
    sim.reset();
    const input = new MaskInput();
    const y0 = sim.player.y;
    let minY = y0;
    for (let i = 0; i < 36; i++) {
      input.push(JUMP);
      sim.step(GAME_CONFIG.FIXED_DT, input);
    }
    for (let i = 0; i < 80; i++) {
      input.push(0);
      sim.step(GAME_CONFIG.FIXED_DT, input);
      minY = Math.min(minY, sim.player.y);
    }
    const rise = y0 - minY;
    check('crown full jump rises ~7.5–8 tiles', rise > 120 && rise < 142, `rise ${rise.toFixed(1)}`);
  }
  applyPhysicsPreset('classic');
  {
    const sim = new GameSim(defaultTowerDef(), null);
    sim.reset();
    const input = new MaskInput();
    const y0 = sim.player.y;
    let minY = y0;
    for (let i = 0; i < 36; i++) {
      input.push(JUMP);
      sim.step(GAME_CONFIG.FIXED_DT, input);
    }
    for (let i = 0; i < 90; i++) {
      input.push(0);
      sim.step(GAME_CONFIG.FIXED_DT, input);
      minY = Math.min(minY, sim.player.y);
    }
    const rise = y0 - minY;
    check('classic full jump rises ~9 tiles', rise > 145 && rise < 160, `rise ${rise.toFixed(1)}`);
  }
  {
    applyPhysicsPreset('crown');
    const sim = new GameSim(defaultTowerDef(), null);
    sim.reset();
    const input = new MaskInput();
    // One-tick tap still hops
    input.push(JUMP);
    sim.step(GAME_CONFIG.FIXED_DT, input);
    input.push(0);
    sim.step(GAME_CONFIG.FIXED_DT, input);
    check('1-tick tap launches a hop', sim.player.jumps === 1 && sim.player.state === 'airborne');
  }
  {
    applyPhysicsPreset('crown');
    devConfig.physics.maxFallSpeed = 900;
    devConfig.physics.gravity = 2400;
    const sim = new GameSim(defaultTowerDef(), null);
    sim.reset();
    const input = new MaskInput();
    // Drop from high above the floor: must not tunnel through 1-tile platforms
    sim.player.teleport(100, sim.tileMap.rows * 16 - 16 * 30);
    for (let i = 0; i < 400; i++) {
      input.push(0);
      sim.step(GAME_CONFIG.FIXED_DT, input);
    }
    const floorTop = sim.tileMap.rows * 16 - 16;
    check('no tunnelling at extreme fall speed', sim.player.y + sim.player.height <= floorTop + 0.01, `y ${sim.player.y}`);
    applyPhysicsPreset('crown');
  }

  console.log('Server verification');
  {
    const tower = defaultTowerDef();
    const res = verifySubmission({ name: 'x', tower, preset: 'crown', mirror: false, inputs: rec.encode(), ticks: rec.length });
    check('non-winning replay is rejected', !res.ok);
    const bad = verifySubmission({ name: 'x', tower, preset: 'crown', mirror: false, inputs: rec.encode(), ticks: rec.length + 5 });
    check('tick mismatch is rejected', !bad.ok && bad.reason.includes('mismatch'));
    // Build a tiny tower where one full jump reaches the crown, then verify a real win
    const rows = Array.from({ length: 22 }, (_, r) =>
      r === 0 || r === 21 ? '#'.repeat(30) : '#' + '.'.repeat(28) + '#'
    );
    const tiny = validateTowerDef({ name: 'Tiny', rows, summit: { x: 228, y: 290, width: 24, height: 20 } });
    check('tiny tower validates', tiny !== null);
    if (tiny) {
      const winMasks: number[] = [];
      for (let i = 0; i < 12; i++) winMasks.push(JUMP);
      for (let i = 0; i < 60; i++) winMasks.push(0);
      const sim = simulateReplay(tiny, 'crown', false, Uint8Array.from(winMasks));
      check('tiny tower is won by a small hop', sim.won, JSON.stringify(sim));
      const r2 = new InputRecorder();
      for (const m of winMasks.slice(0, sim.ticks)) r2.push(m);
      const ok = verifySubmission({ name: 'x', tower: tiny, preset: 'crown', mirror: false, inputs: r2.encode(), ticks: r2.length });
      check('winning replay verifies on the server', ok.ok, JSON.stringify(ok));
    }
  }

  console.log('Full-tower solutions (scripts/fixtures, made by `npm run verify -- --solve`)');
  {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fs = (globalThis as any).process?.getBuiltinModule?.('node:fs');
    for (const preset of ['crown', 'classic'] as const) {
      const file = `scripts/fixtures/solution-${preset}.txt`;
      if (!fs || !fs.existsSync(file)) {
        console.log(`  - ${preset}: no fixture (skipped)`);
        continue;
      }
      const inputs = String(fs.readFileSync(file, 'utf8')).trim();
      const rec = InputRecorder.decode(inputs);
      const res = verifySubmission({
        name: 'fixture',
        tower: defaultTowerDef(),
        preset,
        mirror: false,
        inputs,
        ticks: rec?.length ?? 0,
      });
      check(`${preset}: a full climb to the crown verifies on the server`, res.ok, JSON.stringify(res));
    }
  }

  console.log('Towers & share codes');
  {
    const def = defaultTowerDef();
    check('default tower has 10 floors', def.rows.length === 10 * 22);
    check('default tower validates', validateTowerDef(def) !== null);
    const code = await encodeShareCode(def);
    const back = await decodeShareCode(code);
    check('share code round-trips', back !== null && towerHash(back) === towerHash(def));
    check('share code is short', code.length < 3000, `${code.length} chars`);
    check('bad share code rejected', (await decodeShareCode('zAAAA')) === null);
    const mirrored = mirrorTowerDef(mirrorTowerDef(def));
    check('mirror twice = original', towerHash({ ...mirrored, name: def.name }) === towerHash(def));
    check('invalid rows rejected', validateTowerDef({ rows: ['###'] }) === null);
  }

  console.log(`\n${passes} passed, ${failures} failed`);
  if (failures > 0) process.exit(1);
}

void main();
