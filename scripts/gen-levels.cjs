/**
 * Generates the 10-floor tower in src/game/testTower.ts.
 *
 * Design rules (original layouts using classic charge-jump design principles):
 *  - Every floor has a solid floor with one 4-tile opening; a miss drops you at most one
 *    floor, back onto the ledge you came from. No long multi-floor falls.
 *  - Floors 1-6 are hand-built "scenes": the platforms ARE the scenery (ship yardarms,
 *    fortress girders, temple tiers, gear arms, rooftops, bridge planks).
 *  - Difficulty rises steadily and each mechanic is introduced on its own floor.
 *  - Checked with `npm run verify -- --per-floor` for both physics presets.
 *
 * Odd floors are entered from a gap at cols 3-6 and exit right (ledge under cols 23-26).
 * Even floors are entered from a gap at cols 23-26 and exit left (ledge under cols 3-6).
 * Run: node scripts/gen-levels.cjs
 */
const fs = require('fs');
const path = require('path');

const BS = String.fromCharCode(92);

// ---------------------------------------------------------------------------
// Hand-built floors 1-6. Items: ['h', row, c0, c1, ch] | ['v', col, r0, r1, ch] |
// ['box', r0, c0, r1, c1, ch] | ['s', row, col, ch]
// ---------------------------------------------------------------------------
const SCENES = {
  // 1 — Wrecked Galleon: start on the dock, climb onto the deck, then the yardarms
  1: [
    ['box', 19, 5, 20, 6], // cargo crates on the dock
    ['box', 17, 8, 20, 27], // hull; its top is the main deck
    ['box', 14, 23, 16, 27], // raised quarterdeck
    ['h', 12, 7, 14], // main mast, lower yardarm
    ['h', 10, 19, 26], // mizzen mast, lower yardarm
    ['h', 7, 8, 14], // main mast, topsail yardarm
    ['h', 3, 21, 26], // mizzen crow's nest (exit)
  ],
  // 2 — Frozen Bastion: ice girders, wall ledges, a diagonal beam and hanging cages
  2: [
    ['h', 17, 14, 19, 'I'], // icy girder
    ['h', 13, 24, 27], // bastion wall ledge
    ['box', 14, 26, 20, 27], // wall below it
    ['h', 10, 12, 19], // long girder
    ['h', 7, 8, 11], // short girder
    ['h', 3, 2, 6], // battlement (exit)
    ['box', 10, 1, 20, 3], // left bastion wall
    ['s', 16, 6, '/'], ['s', 15, 7, '/'], ['s', 14, 8, '/'], // diagonal ice beam
  ],
  // 3 — Sunken Temple: climb the ziggurat, then a slime stone launches you to the top
  3: [
    ['box', 18, 14, 20, 24], // ziggurat base
    ['box', 15, 16, 17, 22], // second tier
    ['box', 12, 18, 14, 20], // shrine top
    ['h', 11, 10, 14, 'B'], // slime-covered offering stone
    ['h', 3, 22, 26], // upper temple ledge (exit)
    ['v', 27, 10, 20], // broken temple column
  ],
  // 4 — Clockwork Tower: moving belts and gear arms
  4: [
    ['h', 17, 9, 14, '<'], // belt carrying you left
    ['h', 13, 1, 4], // piston head against the wall
    ['h', 10, 9, 13], // gear arm
    ['h', 7, 17, 22, '>'], // belt carrying you toward the wall
    ['h', 5, 10, 13], // upper gear arm
    ['h', 3, 2, 6], // gantry (exit)
    ['v', 20, 11, 16], // drive shaft
  ],
  // 5 — Cliffside Village: rooftops (slopes slide you off), a balcony and a bell tower
  5: [
    ['box', 18, 9, 20, 14], ['s', 17, 9, '/'], ['h', 17, 10, 13], ['s', 17, 14, BS], // cottage
    ['h', 13, 17, 21], // balcony
    ['box', 9, 9, 12, 14], ['s', 8, 9, '/'], ['h', 8, 10, 13], ['s', 8, 14, BS], // upper house
    ['v', 18, 6, 12], ['h', 5, 17, 19], // bell tower
    ['h', 3, 22, 26], // cliff path (exit)
  ],
  // 6 — Storm Bridge: a stone pier, broken rain-slick planks and the far tower
  6: [
    ['box', 17, 15, 20, 17], // bridge pier
    ['h', 13, 20, 24], // plank
    ['h', 10, 12, 15, 'I'], // rain-slick plank
    ['h', 7, 7, 9], // broken bridge stub
    ['box', 3, 2, 20, 5], // far tower (its top is the exit)
  ],
  // 7 — Snowcap Pass: deep-snow ledges (no walking) in strong wind; an overhang caps full jumps
  7: [
    ['h', 17, 12, 15, 'S'], // snowdrift ledge
    ['h', 13, 18, 21], // rock outcrop
    ['h', 9, 20, 23, 'S'], // snow-capped overhang (also a risky fork)
    ['h', 10, 9, 12], // wooden scaffold
    ['h', 6, 15, 18, 'S'], // snowy shelf
    ['h', 3, 23, 26], // pass summit rock (exit)
    ['box', 14, 26, 20, 28], // cliff base
  ],
  // 8 — Bell Cathedral: a bowl that keeps falls inside; narrow chandeliers and a wall bounce
  8: [
    ['box', 18, 9, 20, 13], // altar
    ['h', 14, 17, 18], // chandelier
    ['h', 10, 22, 23], // chandelier near the buttress (overshoot and rebound)
    ['h', 7, 12, 15], // rose-window ledge
    ['h', 3, 2, 6], // organ loft (exit)
    ['box', 8, 1, 20, 3], // left buttress
    ['s', 8, 4, BS], // sloped buttress cap
    ['box', 6, 27, 16, 28], // right buttress
    ['s', 6, 26, '/'],
  ],
  // 9 — Crystal Caverns: glowing mushroom caps launch you, crystal ledges slide
  9: [
    ['h', 18, 9, 11, 'B'], // mushroom cap
    ['h', 10, 15, 18, 'I'], // crystal ledge
    ['v', 19, 9, 10], // crystal wall that stops your slide
    ['h', 6, 6, 9], // stalactite ledge
    ['box', 2, 5, 3, 7], // stalactite ceiling over its left end
    ['h', 5, 14, 16, 'I'], // high crystal
    ['h', 3, 22, 26], // cave mouth (exit)
    ['v', 23, 16, 20], // stalagmite
  ],
  // 10 — Sky Gardens: floating islands in the wind; the crown sits on a gazebo you can overshoot
  10: [
    ['h', 17, 9, 13], // garden island
    ['h', 14, 2, 4, 'B'], // flower pad by the wall
    ['h', 10, 9, 12, 'I'], // glass bridge
    ['h', 7, 19, 22], // island
  ],
};

const TOP = 10;

function buildFloor(f) {
  const rows = Array.from({ length: 22 }, () => Array.from('#' + '.'.repeat(28) + '#'));
  if (f === TOP) rows[0] = Array.from('#'.repeat(30));
  rows[21] = Array.from('#'.repeat(30));
  if (f > 1) {
    const [a, b] = f % 2 === 1 ? [3, 6] : [23, 26];
    for (let c = a; c <= b; c++) rows[21][c] = '.';
  }
  if (SCENES[f]) {
    for (const item of SCENES[f]) {
      const kind = item[0];
      if (kind === 'h') {
        const [, row, c0, c1, ch = '#'] = item;
        for (let c = c0; c <= c1; c++) rows[row][c] = ch;
      } else if (kind === 'v') {
        const [, col, r0, r1, ch = '#'] = item;
        for (let r = r0; r <= r1; r++) rows[r][col] = ch;
      } else if (kind === 'box') {
        const [, r0, c0, r1, c1, ch = '#'] = item;
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) rows[r][c] = ch;
      } else {
        const [, row, col, ch] = item;
        rows[row][col] = ch;
      }
    }
  } else {
    throw new Error('No scene defined for floor ' + f);
  }
  if (f === TOP) {
    for (let c = 12; c <= 17; c++) rows[4][c] = '#'; // crown pedestal
  }
  return rows.map((r) => r.join(''));
}

const NAMES = {
  1: 'Wrecked Galleon', 2: 'Frozen Bastion', 3: 'Sunken Temple', 4: 'Clockwork Tower', 5: 'Cliffside Village',
  6: 'Storm Bridge', 7: 'Snowcap Pass', 8: 'Bell Cathedral', 9: 'Crystal Caverns', 10: 'Sky Gardens',
};

const all = [];
for (let f = TOP; f >= 1; f--) {
  all.push(`  // === SCREEN ${TOP - f} (Floor ${f} - ${NAMES[f]}) ===`);
  for (const r of buildFloor(f)) {
    if (r.length !== 30) throw new Error(`Floor ${f} row width ${r.length}`);
    all.push(`  '${r.split(BS).join(BS + BS)}',`);
  }
}

const file = path.join(__dirname, '..', 'src', 'game', 'testTower.ts');
let src = fs.readFileSync(file, 'utf8').split(String.fromCharCode(13)).join('');
const start = src.indexOf('export const TEST_TOWER_ASCII');
src = src.slice(0, start) + 'export const TEST_TOWER_ASCII: readonly string[] = [\n' + all.join('\n') + '\n];\n';
fs.writeFileSync(file, src);
console.log(`Wrote ${TOP} floors (${TOP * 22} rows)`);
