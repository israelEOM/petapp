#!/usr/bin/env node
// Turns a generated Pipoca clip (white background) into a transparent WebP sprite sheet the app
// plays frame by frame.
//
//   node scripts/art/clip-sprite.mjs <clip.mp4> <name> [--fps 12] [--size 360] [--to seconds] [--bbox]
//
// --to keeps only the start of a clip (it must end on the seated pose too).
//
// Every clip starts and ends on the same idle frame (art/pipoca/video/start-idle.png) with a static
// camera. Each clip is cropped to a square around everything that moves in it (so a jump isn't cut
// off and a calm clip stays sharp); the crop, in 640×640 source pixels, goes into the JSON and the
// app places the frame from it so every clip lines up with the idle pose. --bbox only prints the
// bounds and the crop. Writes assets/pipoca/clips/<name>.webp and <name>.json
// { fps, frames, cols, size, crop: { x, y, s } }.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { cut } from './cut.mjs';

const { PNG } = createRequire(import.meta.url)('pngjs');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'assets/pipoca/clips');

const SRC = 640;
const PAD = 8;
const COLS = 8;

const args = process.argv.slice(2);
const [clip, name] = args;
const opt = (flag, def) => (args.includes(flag) ? Number(args[args.indexOf(flag) + 1]) : def);
const FPS = opt('--fps', 12);
const SIZE = opt('--size', 360);
const TO = opt('--to', 0);
if (!clip || !name) throw new Error('usage: clip-sprite.mjs <clip.mp4> <name> [--fps 12] [--size 360] [--bbox]');

const tmp = mkdtempSync(join(tmpdir(), 'pipoca-clip-'));
try {
  execFileSync('ffmpeg', ['-v', 'error', '-i', clip, ...(TO ? ['-t', String(TO)] : []), '-vf', `fps=${FPS},scale=640:640`, join(tmp, 'f%03d.png')]);
  const files = readdirSync(tmp).filter((f) => f.endsWith('.png')).sort();
  const cuts = files.map((f) => cut(PNG.sync.read(readFileSync(join(tmp, f)))));

  const u = cuts.reduce(
    (a, { box }) => ({ x0: Math.min(a.x0, box.x0), y0: Math.min(a.y0, box.y0), x1: Math.max(a.x1, box.x1), y1: Math.max(a.y1, box.y1) }),
    { x0: 1e9, y0: 1e9, x1: 0, y1: 0 },
  );
  const side = Math.min(SRC, Math.max(u.x1 - u.x0, u.y1 - u.y0) + 1 + 2 * PAD);
  const clamp = (v) => Math.max(0, Math.min(SRC - side, Math.round(v)));
  const CROP = { x: clamp((u.x0 + u.x1 + 1 - side) / 2), y: clamp((u.y0 + u.y1 + 1 - side) / 2), s: side };
  console.log(`${name}: ${files.length} frames, moving box x ${u.x0}..${u.x1}, y ${u.y0}..${u.y1}; crop ${JSON.stringify(CROP)}`);
  if (args.includes('--bbox')) process.exit(0);

  const rows = Math.ceil(cuts.length / COLS);
  const sheet = new PNG({ width: COLS * SIZE, height: rows * SIZE });
  sheet.data.fill(0);
  const scale = CROP.s / SIZE;
  cuts.forEach(({ png }, n) => {
    const ox = (n % COLS) * SIZE;
    const oy = Math.floor(n / COLS) * SIZE;
    // Box-filter downscale of the crop, premultiplied so edges don't pick up the white paper.
    for (let y = 0; y < SIZE; y++) {
      const sy0 = CROP.y + y * scale;
      for (let x = 0; x < SIZE; x++) {
        const sx0 = CROP.x + x * scale;
        let r = 0, g = 0, b = 0, a = 0, cnt = 0;
        for (let yy = Math.floor(sy0); yy < Math.ceil(sy0 + scale); yy++)
          for (let xx = Math.floor(sx0); xx < Math.ceil(sx0 + scale); xx++) {
            if (xx < 0 || yy < 0 || xx >= png.width || yy >= png.height) { cnt++; continue; }
            const p = (yy * png.width + xx) * 4;
            const pa = png.data[p + 3];
            r += png.data[p] * pa;
            g += png.data[p + 1] * pa;
            b += png.data[p + 2] * pa;
            a += pa;
            cnt++;
          }
        const q = ((oy + y) * sheet.width + ox + x) * 4;
        if (a) {
          sheet.data[q] = Math.round(r / a);
          sheet.data[q + 1] = Math.round(g / a);
          sheet.data[q + 2] = Math.round(b / a);
        }
        sheet.data[q + 3] = Math.round(a / cnt);
      }
    }
  });

  mkdirSync(OUT, { recursive: true });
  const png = join(tmp, 'sheet.png');
  writeFileSync(png, PNG.sync.write(sheet));
  execFileSync('cwebp', ['-quiet', '-q', '82', '-alpha_q', '90', '-m', '6', png, '-o', join(OUT, `${name}.webp`)]);
  const meta = { fps: FPS, frames: cuts.length, cols: COLS, size: SIZE, crop: CROP };
  writeFileSync(join(OUT, `${name}.json`), JSON.stringify(meta) + '\n');
  console.log(`${name}: ${cuts.length} frames → assets/pipoca/clips/${name}.webp`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
