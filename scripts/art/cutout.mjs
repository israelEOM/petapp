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

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');

const [outDir, sizeArg, ...pairs] = process.argv.slice(2);
const SIZE = Number(sizeArg);
if (!outDir || !SIZE || !pairs.length) throw new Error('usage: cutout.mjs <out-dir> <size> name=path ...');

const isBg = (r, g, b) => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max - min < 22 && min > 150;
};

function cut(png) {
  const { width: w, height: h, data } = png;
  const bg = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    const i = y * w + x;
    if (bg[i]) return;
    const p = i * 4;
    if (!isBg(data[p], data[p + 1], data[p + 2])) return;
    bg[i] = 1;
    stack.push(i);
  };
  for (let x = 0; x < w; x++) push(x, 0), push(x, h - 1);
  for (let y = 0; y < h; y++) push(0, y), push(w - 1, y);
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }

  // Soft edge: foreground pixels touching the background fade by how light they are, which
  // removes the white halo left by antialiasing against the paper.
  const out = new PNG({ width: w, height: h });
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p = i * 4;
      let a = 255;
      if (bg[i]) a = 0;
      else {
        let edge = false;
        for (let dy = -2; dy <= 2 && !edge; dy++)
          for (let dx = -2; dx <= 2 && !edge; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < w && yy < h && bg[yy * w + xx]) edge = true;
          }
        if (edge) {
          const min = Math.min(data[p], data[p + 1], data[p + 2]);
          a = Math.max(0, Math.min(255, Math.round(((245 - min) / 90) * 255)));
        }
      }
      out.data[p] = data[p];
      out.data[p + 1] = data[p + 1];
      out.data[p + 2] = data[p + 2];
      out.data[p + 3] = a;
      if (a > 40) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { png: out, box: { x0, y0, x1, y1 } };
}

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
