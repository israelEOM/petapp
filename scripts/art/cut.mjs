// Shared cutout: removes the white paper (and grey ground shadow) connected to the image border.
// Flood fill from the border keeps interior whites (eye highlights, teeth). Used by cutout.mjs
// (still poses) and clip-sprite.mjs (video frames).

import { createRequire } from 'node:module';

const { PNG } = createRequire(import.meta.url)('pngjs');

export const isBg = (r, g, b) => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max - min < 22 && min > 150;
};

export function cut(png) {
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

