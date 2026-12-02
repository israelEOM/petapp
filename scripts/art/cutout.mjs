#!/usr/bin/env node
// Cuts Pipoca's poses out of their white backgrounds (and the grey ground shadow) and writes
// transparent PNGs framed the same way, so every pose can swap in place in the app.
//
//   node scripts/art/cutout.mjs <out-dir> <size> name=path [name=path ...]
//
// Background = pixels connected to the image border that are light and unsaturated (white paper
// and grey shadow). Flood fill from the border means interior whites (eye highlights, teeth) stay.
// Each cutout is cropped to its bounds, scaled to fit a size×size canvas with the feet on a common
// baseline, and written as <out-dir>/<name>.png.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { cut } from './cut.mjs';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');

const [outDir, sizeArg, ...pairs] = process.argv.slice(2);
const SIZE = Number(sizeArg);
if (!outDir || !SIZE || !pairs.length) throw new Error('usage: cutout.mjs <out-dir> <size> name=path ...');

/** Box-filter downscale of the cropped region into a SIZE canvas, bottom-centred with a margin. */
function frame(src, box) {
  const bw = box.x1 - box.x0 + 1;
  const bh = box.y1 - box.y0 + 1;
  const margin = Math.round(SIZE * 0.04);
  const scale = Math.min((SIZE - 2 * margin) / bw, (SIZE - 2 * margin) / bh);
  const dw = Math.round(bw * scale);
  const dh = Math.round(bh * scale);
  const ox = Math.round((SIZE - dw) / 2);
  const oy = SIZE - margin - dh;
  const dst = new PNG({ width: SIZE, height: SIZE });
  dst.data.fill(0);
  const s = src.data;
  for (let y = 0; y < dh; y++) {
    const sy0 = box.y0 + y / scale;
    const sy1 = box.y0 + (y + 1) / scale;
    for (let x = 0; x < dw; x++) {
      const sx0 = box.x0 + x / scale;
      const sx1 = box.x0 + (x + 1) / scale;
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let yy = Math.floor(sy0); yy < Math.ceil(sy1); yy++)
        for (let xx = Math.floor(sx0); xx < Math.ceil(sx1); xx++) {
          const p = (yy * src.width + xx) * 4;
          const pa = s[p + 3];
          r += s[p] * pa;
          g += s[p + 1] * pa;
          b += s[p + 2] * pa;
          a += pa;
          n++;
        }
      const q = ((oy + y) * SIZE + ox + x) * 4;
      if (a) {
        dst.data[q] = Math.round(r / a);
        dst.data[q + 1] = Math.round(g / a);
        dst.data[q + 2] = Math.round(b / a);
      }
      dst.data[q + 3] = Math.round(a / n);
    }
  }
  return dst;
}

mkdirSync(outDir, { recursive: true });
for (const pair of pairs) {
  const [name, path] = pair.split('=');
  const { png, box } = cut(PNG.sync.read(readFileSync(path)));
  writeFileSync(join(outDir, `${name}.png`), PNG.sync.write(frame(png, box)));
  console.log(`${name}: box ${box.x1 - box.x0 + 1}x${box.y1 - box.y0 + 1}`);
}
