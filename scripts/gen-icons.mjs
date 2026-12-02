// Generates the PWA icons (pixel crown on a dark background) with no dependencies.
// Usage: node scripts/gen-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

// ---------------------------------------------------------------- tiny PNG encoder
const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- crown art (15x12 grid)
// . = empty, G = gold, L = light gold, D = dark gold, R = ruby, B = sapphire
const CROWN = [
  'L......L......L',
  'G.....LGL.....G',
  'G.....GGG.....G',
  'GG...GGGGG...GG',
  'GGG.GGGGGGG.GGG',
  'GGGGGGGGGGGGGGG',
  'GGGGGGGGGGGGGGG',
  'GGRGGGGBGGGGRGG',
  'GRRRGGBBBGGRRRG',
  'GGRGGGGBGGGGRGG',
  'DDDDDDDDDDDDDDD',
  'DDDDDDDDDDDDDDD',
];

const PALETTE = {
  G: [246, 196, 58],
  L: [255, 232, 140],
  D: [184, 128, 24],
  R: [214, 52, 72],
  B: [72, 140, 230],
};
const BG = [0x1a, 0x1f, 0x2c];

function drawIcon(size, { artFraction, rounded }) {
  const buf = Buffer.alloc(size * size * 4);
  const radius = rounded ? size * 0.18 : 0;
  const cols = CROWN[0].length;
  const rows = CROWN.length;
  const cell = Math.floor((size * artFraction) / cols);
  const artW = cell * cols;
  const artH = cell * rows;
  const ox = Math.floor((size - artW) / 2);
  const oy = Math.floor((size - artH) / 2 + cell * 0.5);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      // Rounded-corner mask
      let inside = true;
      if (radius > 0) {
        const cx = x < radius ? radius : x > size - 1 - radius ? size - 1 - radius : x;
        const cy = y < radius ? radius : y > size - 1 - radius ? size - 1 - radius : y;
        inside = (x - cx) ** 2 + (y - cy) ** 2 <= radius * radius;
      }
      if (!inside) continue; // transparent

      // Subtle vertical gradient background
      const t = y / size;
      let rgb = BG.map((c) => Math.round(c * (1.15 - 0.3 * t)));

      const gx = Math.floor((x - ox) / cell);
      const gy = Math.floor((y - oy) / cell);
      if (x >= ox && y >= oy && gx < cols && gy < rows) {
        const ch = CROWN[gy][gx];
        if (PALETTE[ch]) rgb = PALETTE[ch];
      } else {
        // Drop shadow under the crown
        const sx = Math.floor((x - ox - cell * 0.5) / cell);
        const sy = Math.floor((y - oy - cell * 0.5) / cell);
        if (x - ox - cell * 0.5 >= 0 && y - oy - cell * 0.5 >= 0 && sx < cols && sy < rows && PALETTE[CROWN[sy][sx]]) {
          rgb = rgb.map((c) => Math.round(c * 0.55));
        }
      }
      buf[i] = Math.min(255, rgb[0]);
      buf[i + 1] = Math.min(255, rgb[1]);
      buf[i + 2] = Math.min(255, rgb[2]);
      buf[i + 3] = 255;
    }
  }
  return encodePng(size, size, buf);
}

mkdirSync(OUT_DIR, { recursive: true });
const outputs = [
  ['icon-192.png', 192, { artFraction: 0.72, rounded: true }],
  ['icon-512.png', 512, { artFraction: 0.72, rounded: true }],
  // Maskable: full-bleed background, art kept inside the 80% safe zone
  ['icon-maskable-512.png', 512, { artFraction: 0.56, rounded: false }],
  // iOS applies its own mask
  ['apple-touch-icon.png', 180, { artFraction: 0.68, rounded: false }],
];
for (const [name, size, opts] of outputs) {
  const png = drawIcon(size, opts);
  writeFileSync(join(OUT_DIR, name), png);
  console.log(`wrote public/${name} (${png.length} bytes)`);
}
