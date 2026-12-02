#!/usr/bin/env node
// Computes the skinned mesh for Pipoca's idle drawing (rive/pipoca2/scene.rml).
// The Rive CLI stores meshes but has no trace, triangulate or weight step, so this does them:
//
//   node scripts/art/rig-mesh.mjs [--audit]
//
// 1. Trace the outline of assets/pipoca/idle.png (alpha > 10%, holes filled, pushed ~5 px out).
// 2. Add rows at the joints the rig bends (neck, ear hinges, tail) plus a sparse interior fill.
// 3. Delaunay-triangulate and keep the triangles inside the outline.
// 4. Weight each vertex to the bones below by region, with soft blends across each joint.
// 5. Write the <Mesh> and the bone chains to art/pipoca/rig/{mesh,bones}.xml to paste into the scene.
//
// Coordinates are the drawing's pixels (512×512); the artboard uses the same space, so the
// bone positions here are also their world positions in the scene.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const IMAGE = join(ROOT, 'assets/pipoca/idle.png');
const OUT = join(ROOT, 'art/pipoca/rig');

// ---------- bones (world, at bind) ----------
// Chains: Body → Head → EarLStem → EarL, Head → EarRStem → EarR; Tail1 → Tail2.
// A Bone starts at its parent's tip; stems only carry the ear hinges to the right place.
const P = {
  hips: [252, 470],
  neck: [252, 232],
  crown: [252, 42],
  earLHinge: [158, 70],
  earLTip: [138, 184],
  earRHinge: [340, 64],
  earRTip: [356, 172],
  tailBase: [366, 392],
  tailMid: [378, 330],
  tailTip: [392, 268],
};
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const BONES = [
  { name: 'Body', id: '0:40', from: P.hips, to: P.neck, root: true },
  { name: 'Head', id: '0:41', from: P.neck, to: P.crown, parent: 'Body' },
  { name: 'EarLStem', id: '0:42', from: P.crown, to: P.earLHinge, parent: 'Head', stem: true },
  { name: 'EarL', id: '0:43', from: P.earLHinge, to: P.earLTip, parent: 'EarLStem' },
  { name: 'EarRStem', id: '0:44', from: P.crown, to: P.earRHinge, parent: 'Head', stem: true },
  { name: 'EarR', id: '0:45', from: P.earRHinge, to: P.earRTip, parent: 'EarRStem' },
  { name: 'Tail1', id: '0:46', from: P.tailBase, to: P.tailMid, root: true },
  { name: 'Tail2', id: '0:47', from: P.tailMid, to: P.tailTip, parent: 'Tail1' },
];
for (const b of BONES) {
  b.world = ang(b.from, b.to);
  b.length = len(b.from, b.to);
  const parent = BONES.find((p) => p.name === b.parent);
  b.rotation = parent ? normAngle(b.world - parent.world) : b.world;
}
function normAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}
// Tendons only for the bones that carry weight (stems carry none).
const TENDONS = BONES.filter((b) => !b.stem);
const tendonIndex = (name) => TENDONS.findIndex((b) => b.name === name);

// ---------- image → mask → outline ----------
const png = PNG.sync.read(readFileSync(IMAGE));
const W = png.width;
const H = png.height;
const alpha = (x, y) => png.data[(y * W + x) * 4 + 3];
let mask = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[y * W + x] = alpha(x, y) > 26 ? 1 : 0;

// Fill holes: everything not reachable from the border through empty pixels is inside.
{
  const out = new Uint8Array(W * H);
  const stack = [];
  const push = (x, y) => {
    const i = y * W + x;
    if (out[i] || mask[i]) return;
    out[i] = 1;
    stack.push(i);
  };
  for (let x = 0; x < W; x++) push(x, 0), push(x, H - 1);
  for (let y = 0; y < H; y++) push(0, y), push(W - 1, y);
  while (stack.length) {
    const i = stack.pop();
    const x = i % W;
    const y = (i - x) / W;
    if (x > 0) push(x - 1, y);
    if (x < W - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < H - 1) push(x, y + 1);
  }
  for (let i = 0; i < W * H; i++) mask[i] = out[i] ? 0 : 1;
}
const art = mask.slice(); // filled art, before the dilation

// Dilate by R so the outline sits just outside the fur.
const R = 5;
{
  const d = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!mask[y * W + x]) continue;
      for (let dy = -R; dy <= R; dy++)
        for (let dx = -R; dx <= R; dx++) {
          if (dx * dx + dy * dy > R * R) continue;
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < W && yy < H) d[yy * W + xx] = 1;
        }
    }
  mask = d;
}
const inMask = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1;

// Moore-neighbour trace of the outer boundary.
function trace() {
  let start = -1;
  for (let i = 0; i < W * H && start < 0; i++) if (mask[i]) start = i;
  const sx = start % W;
  const sy = (start - sx) / W;
  const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const pts = [[sx, sy]];
  let [cx, cy] = [sx, sy];
  let dir = 7;
  for (let guard = 0; guard < 100000; guard++) {
    let found = false;
    for (let k = 0; k < 8; k++) {
      const d = (dir + 6 + k) % 8; // start looking left of the last direction
      const nx = cx + dirs[d][0];
      const ny = cy + dirs[d][1];
      if (inMask(nx, ny)) {
        cx = nx;
        cy = ny;
        dir = d;
        found = true;
        break;
      }
    }
    if (!found || (cx === sx && cy === sy)) break;
    pts.push([cx, cy]);
  }
  return pts;
}

function simplify(pts, tol) {
  // Douglas–Peucker on a closed loop: split at the two farthest-apart points.
  let a = 0;
  let b = 0;
  let best = 0;
  for (let i = 0; i < pts.length; i += 4)
    for (let j = i + 1; j < pts.length; j += 4) {
      const d = len(pts[i], pts[j]);
      if (d > best) [best, a, b] = [d, i, j];
    }
  const dp = (seg) => {
    if (seg.length < 3) return seg;
    const [p, q] = [seg[0], seg[seg.length - 1]];
    const L = len(p, q) || 1;
    let far = 0;
    let idx = 0;
    for (let i = 1; i < seg.length - 1; i++) {
      const d = Math.abs((q[0] - p[0]) * (p[1] - seg[i][1]) - (p[0] - seg[i][0]) * (q[1] - p[1])) / L;
      if (d > far) [far, idx] = [d, i];
    }
    if (far <= tol) return [p, q];
    const left = dp(seg.slice(0, idx + 1));
    return [...left.slice(0, -1), ...dp(seg.slice(idx))];
  };
  const one = dp(pts.slice(a, b + 1));
  const two = dp([...pts.slice(b), ...pts.slice(0, a + 1)]);
  return [...one.slice(0, -1), ...two.slice(0, -1)];
}

function densify(loop, maxLen) {
  const out = [];
  for (let i = 0; i < loop.length; i++) {
    const p = loop[i];
    const q = loop[(i + 1) % loop.length];
    out.push(p);
    const n = Math.floor(len(p, q) / maxLen);
    for (let k = 1; k <= n; k++) out.push([p[0] + ((q[0] - p[0]) * k) / (n + 1), p[1] + ((q[1] - p[1]) * k) / (n + 1)]);
  }
  return out;
}

const outline = densify(simplify(trace(), 3.5), 34);

function insidePoly(x, y, poly = outline) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// ---------- interior vertices ----------
const interior = [];
const far = (p, min) => [...outline, ...interior].every((q) => len(p, q) >= min);
const add = (p, min = 9) => {
  if (inMask(Math.round(p[0]), Math.round(p[1])) && insidePoly(p[0], p[1]) && far(p, min)) interior.push(p);
};
const row = (a, b, step) => {
  const n = Math.max(1, Math.round(len(a, b) / step));
  for (let k = 0; k <= n; k++) add([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
};
// Neck: the joint row and one on each side (neck width ~150, rows 0.2 widths apart).
for (const y of [202, 232, 262]) row([150, y], [355, y], 30);
// Ear hinges: a row down each ear's inner edge, and one row across the ear base.
row([168, 70], [166, 200], 28);
row([150, 60], [150, 205], 30);
row([330, 64], [334, 195], 28);
row([348, 56], [350, 190], 30);
// Tail: rows across the tail at the base, the middle joint and near the tip.
const across = (c, half) => {
  const a = ang(P.tailBase, P.tailTip) + Math.PI / 2;
  row([c[0] - Math.cos(a) * half, c[1] - Math.sin(a) * half], [c[0] + Math.cos(a) * half, c[1] + Math.sin(a) * half], 14);
};
across(P.tailBase, 24);
across([372, 360], 26);
across(P.tailMid, 26);
across([385, 300], 22);
// Sparse fill elsewhere, on a staggered (triangular) lattice so no edge is axis-aligned.
for (let j = 0, y = 30; y < H; y += 40, j++) for (let x = (j % 2) * 23; x < W; x += 46) add([x, y], 26);

// ---------- Delaunay (Bowyer–Watson) ----------
const pts = [...outline, ...interior];
function delaunay(points) {
  const big = 1e5;
  const v = [...points, [-big, -big], [big, -big], [0, big]];
  const n = points.length;
  let tris = [[n, n + 1, n + 2]];
  const circ = (t) => {
    const [a, b, c] = t.map((i) => v[i]);
    const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    const ux = ((a[0] ** 2 + a[1] ** 2) * (b[1] - c[1]) + (b[0] ** 2 + b[1] ** 2) * (c[1] - a[1]) + (c[0] ** 2 + c[1] ** 2) * (a[1] - b[1])) / d;
    const uy = ((a[0] ** 2 + a[1] ** 2) * (c[0] - b[0]) + (b[0] ** 2 + b[1] ** 2) * (a[0] - c[0]) + (c[0] ** 2 + c[1] ** 2) * (b[0] - a[0])) / d;
    return [ux, uy, (a[0] - ux) ** 2 + (a[1] - uy) ** 2];
  };
  let circles = tris.map(circ);
  for (let i = 0; i < n; i++) {
    const [x, y] = v[i];
    const bad = [];
    tris.forEach((t, k) => {
      const [cx, cy, r2] = circles[k];
      if ((x - cx) ** 2 + (y - cy) ** 2 < r2) bad.push(k);
    });
    const edges = new Map();
    for (const k of bad) {
      const t = tris[k];
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
        const key = a < b ? `${a},${b}` : `${b},${a}`;
        edges.set(key, edges.has(key) ? null : [a, b]);
      }
    }
    const keep = new Set(bad);
    tris = tris.filter((_, k) => !keep.has(k));
    circles = circles.filter((_, k) => !keep.has(k));
    for (const e of edges.values()) {
      if (!e) continue;
      const t = [e[0], e[1], i];
      tris.push(t);
      circles.push(circ(t));
    }
  }
  return tris.filter((t) => t.every((i) => i < n));
}
const inside = ([a, b]) => insidePoly((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
let tris = delaunay(pts).filter((t) => {
  const [a, b, c] = t.map((i) => pts[i]);
  const cx = (a[0] + b[0] + c[0]) / 3;
  const cy = (a[1] + b[1] + c[1]) / 3;
  // Outline edges are allowed (their midpoint is on the boundary); interior chords must be inside.
  const N = outline.length;
  const onOutline = (i, j) => i < N && j < N && (Math.abs(i - j) === 1 || Math.abs(i - j) === N - 1);
  const edgeOk = (i, j) => onOutline(i, j) || inside([pts[i], pts[j]]);
  return insidePoly(cx, cy) && edgeOk(t[0], t[1]) && edgeOk(t[1], t[2]) && edgeOk(t[2], t[0]);
});
// Consistent winding (counter-clockwise in screen space doesn't matter to Rive, but keeps the audit simple).
tris = tris.map((t) => {
  const [a, b, c] = t.map((i) => pts[i]);
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0 ? [t[0], t[2], t[1]] : t;
});

// ---------- weights ----------
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
function weightsFor([x, y]) {
  const w = {};
  // Tail: right of the hind leg, from the base up; Tail2 takes over past the middle joint.
  const tb = P.tailBase;
  const axis = [P.tailTip[0] - tb[0], P.tailTip[1] - tb[1]];
  const t = ((x - tb[0]) * axis[0] + (y - tb[1]) * axis[1]) / (axis[0] ** 2 + axis[1] ** 2);
  const tail = y > 250 && y < 410 ? smooth(348, 370, x) * smooth(-0.15, 0.12, t) : 0;
  // Head above the collar, blended across the neck rows.
  const head = (1 - tail) * smooth(262, 202, y);
  const earL = head * smooth(170, 148, x) * smooth(48, 80, y);
  const earR = head * smooth(330, 352, x) * smooth(42, 74, y);
  const tail2 = tail * smooth(0.35, 0.7, t);
  w.Tail2 = tail2;
  w.Tail1 = tail - tail2;
  w.EarL = earL;
  w.EarR = earR;
  w.Head = head - earL - earR;
  w.Body = 1 - head - tail;
  // Quantize: keep up to 4 influences ≥ 1%, total exactly 255.
  let list = Object.entries(w)
    .filter(([, v]) => v >= 0.01)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const sum = list.reduce((s, [, v]) => s + v, 0);
  let q = list.map(([k, v]) => [k, Math.round((v / sum) * 255)]);
  q[0][1] += 255 - q.reduce((s, [, v]) => s + v, 0);
  q = q.filter(([, v]) => v > 0);
  let indices = 0;
  let values = 0;
  q.forEach(([k, v], slot) => {
    indices |= (tendonIndex(k) + 1) << (8 * slot);
    values |= v << (8 * slot);
  });
  return { indices: indices >>> 0, values: values >>> 0, list: q };
}

// ---------- emit ----------
const varuint = (n) => {
  const out = [];
  do {
    let b = n & 0x7f;
    n >>>= 7;
    if (n) b |= 0x80;
    out.push(b);
  } while (n);
  return out;
};
const triBytes = Buffer.from(tris.flat().flatMap(varuint)).toString('base64');
const f = (n) => Number(n.toFixed(3));
const vx = (p, i) => {
  const tag = i < outline.length ? 'ContourMeshVertex' : 'MeshVertex';
  const { indices, values } = weightsFor(p);
  return `                <${tag} x="${f(p[0] - W / 2)}" y="${f(p[1] - H / 2)}" u="${f(p[0] / W)}" v="${f(p[1] / H)}" name="V${i}">\n                    <Weight values="${values}" indices="${indices}"/>\n                </${tag}>`;
};
const tendon = (b) => {
  const c = Math.cos(b.world);
  const s = Math.sin(b.world);
  return `                    <Tendon boneId="${b.id}" xx="${f(c)}" xy="${f(s)}" yx="${f(-s)}" yy="${f(c)}" tx="${b.from[0]}" ty="${b.from[1]}" name="${b.name}"/>`;
};
const meshXml = [
  `            <Mesh triangleIndexBytes="${triBytes}" name="Mesh" id="0:31">`,
  ...pts.map(vx),
  `                <Skin xx="1" xy="0" yx="0" yy="1" tx="${W / 2}" ty="${H / 2}" name="Skin">`,
  ...TENDONS.map(tendon),
  `                </Skin>`,
  `            </Mesh>`,
].join('\n');

function boneXml(b, indent) {
  const kids = BONES.filter((c) => c.parent === b.name);
  const tag = b.root ? 'RootBone' : 'Bone';
  const pos = b.root ? ` x="${b.from[0]}" y="${b.from[1]}"` : '';
  const open = `${indent}<${tag}${pos} length="${f(b.length)}" rotation="${f(b.rotation)}" name="${b.name}" id="${b.id}"`;
  if (!kids.length) return `${open}/>`;
  return [`${open}>`, ...kids.map((k) => boneXml(k, indent + '    ')), `${indent}</${tag}>`].join('\n');
}
const bonesXml = BONES.filter((b) => b.root).map((b) => boneXml(b, '        ')).join('\n');

// The script never writes scene.rml (rive docs workflow: patch, do not regenerate). It writes
// the two computed blocks next to the art; paste them over the <Mesh> and the bones in the scene.
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'mesh.xml'), meshXml + '\n');
writeFileSync(join(OUT, 'bones.xml'), bonesXml + '\n');
console.log(`wrote ${join(OUT, 'mesh.xml')} and bones.xml`);

// ---------- audit ----------
const area = (t) => {
  const [a, b, c] = t.map((i) => pts[i]);
  return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
};
const minAngle = (t) => {
  const [a, b, c] = t.map((i) => pts[i]);
  const A = len(b, c);
  const B = len(a, c);
  const C = len(a, b);
  const angA = Math.acos(Math.min(1, Math.max(-1, (B * B + C * C - A * A) / (2 * B * C))));
  const angB = Math.acos(Math.min(1, Math.max(-1, (A * A + C * C - B * B) / (2 * A * C))));
  return (Math.min(angA, angB, Math.PI - angA - angB) * 180) / Math.PI;
};
// Art pixels not covered by any triangle.
let uncovered = 0;
let artPx = 0;
const inTri = (x, y, t) => {
  const [a, b, c] = t.map((i) => pts[i]);
  const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
  const d1 = s([x, y], a, b);
  const d2 = s([x, y], b, c);
  const d3 = s([x, y], c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
const boxes = tris.map((t) => {
  const xs = t.map((i) => pts[i][0]);
  const ys = t.map((i) => pts[i][1]);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
});
for (let y = 0; y < H; y += 2)
  for (let x = 0; x < W; x += 2) {
    if (!art[y * W + x] || alpha(x, y) <= 26) continue;
    artPx++;
    if (!tris.some((t, k) => x >= boxes[k][0] && x <= boxes[k][1] && y >= boxes[k][2] && y <= boxes[k][3] && inTri(x, y, t))) uncovered++;
  }
const meshArea = tris.reduce((s, t) => s + area(t), 0);
let artArea = 0;
for (let i = 0; i < W * H; i++) if (alpha(i % W, (i - (i % W)) / W) > 26) artArea++;
const angles = tris.map(minAngle).sort((a, b) => a - b);
console.log(
  JSON.stringify({
    vertices: pts.length,
    outline: outline.length,
    interior: interior.length,
    triangles: tris.length,
    uncoveredArtPx: uncovered * 4,
    artPx: artPx * 4,
    transparentShare: Number((1 - artArea / meshArea).toFixed(3)),
    medianMinAngle: Number(angles[Math.floor(angles.length / 2)].toFixed(1)),
    under20: Number((angles.filter((a) => a < 20).length / angles.length).toFixed(3)),
    bones: BONES.map((b) => `${b.name} rot=${f(b.rotation)} len=${f(b.length)}`),
  }, null, 1),
);
if (process.argv.includes('--audit')) {
  // Triangles over the texture, for a visual check.
  const outPng = new PNG({ width: W, height: H });
  png.data.copy(outPng.data);
  for (let i = 0; i < W * H; i++) {
    const a = outPng.data[i * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) outPng.data[i * 4 + c] = Math.round(outPng.data[i * 4 + c] * a + 255 * (1 - a));
    outPng.data[i * 4 + 3] = 255;
  }
  const colorOf = (p) => {
    const top = weightsFor(p).list[0][0];
    return { Body: [90, 90, 90], Head: [91, 63, 214], EarL: [0, 160, 0], EarR: [0, 160, 0], Tail1: [220, 0, 0], Tail2: [255, 140, 0] }[top];
  };
  const plot = (x, y, col) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    [outPng.data[i], outPng.data[i + 1], outPng.data[i + 2]] = col;
  };
  for (const t of tris)
    for (const [i, j] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      const n = Math.ceil(len(pts[i], pts[j]));
      for (let k = 0; k <= n; k++) plot(pts[i][0] + ((pts[j][0] - pts[i][0]) * k) / n, pts[i][1] + ((pts[j][1] - pts[i][1]) * k) / n, [40, 40, 40]);
    }
  for (const p of pts) for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) plot(p[0] + dx, p[1] + dy, colorOf(p));
  const file = process.argv[process.argv.indexOf('--audit') + 1] ?? join(ROOT, 'art/pipoca/rig-audit.png');
  writeFileSync(file, PNG.sync.write(outPng));
  console.log(`audit image: ${file}`);
}
