#!/usr/bin/env node
// Generates Pipoca's action clips with Seedance 2.5 image-to-video on the Higgsfield API.
//
//   node scripts/higgsfield/video.mjs <jobs.json> [--estimate] [--only name1,name2]
//   node scripts/higgsfield/video.mjs --fetch name=request_id   (re-download an interrupted clip)
//
// jobs.json: { "defaults": { ... }, "jobs": [{ "name", "prompt", "start", "end"?, "duration"?, "resolution"? }] }
// `start` / `end` are local images (uploaded once per run); every clip starts and ends on the
// idle frame so the actions chain in the app. Clips land in art/pipoca/raw/video/<name>-N.mp4
// (gitignored). Keys come from .env.local (HIGGSFIELD_KEY_ID / HIGGSFIELD_KEY_SECRET) and are
// never printed.

import { existsSync, mkdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'art/pipoca/raw/video');
const API = 'https://api.higgsfield.ai';
const MODEL = 'bytedance/seedance-2.5/image-to-video';
const RATE = { '480p': 0.1177, '720p': 0.2647, '1080p': 0.6518 }; // USD per second (estimate endpoint, 2026-12-02)

async function auth() {
  const env = {};
  for (const line of (await readFile(join(ROOT, '.env.local'), 'utf8')).split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  if (!env.HIGGSFIELD_KEY_ID || !env.HIGGSFIELD_KEY_SECRET) throw new Error('HIGGSFIELD_KEY_ID / HIGGSFIELD_KEY_SECRET missing in .env.local');
  return `Key ${env.HIGGSFIELD_KEY_ID}:${env.HIGGSFIELD_KEY_SECRET}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(key, path, init = {}) {
  const res = await fetch(path.startsWith('http') ? path : `${API}/${path}`, {
    ...init,
    headers: { Authorization: key, 'Content-Type': 'application/json', ...init.headers },
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${path}: ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : {};
}

const uploaded = new Map();
async function upload(key, file) {
  if (uploaded.has(file)) return uploaded.get(file);
  const type = file.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const u = await call(key, 'files/generate-upload-url', { method: 'POST', body: JSON.stringify({ content_type: type }) });
  const put = await fetch(u.upload_url, { method: 'PUT', headers: u.upload_headers, body: await readFile(join(ROOT, file)) });
  if (!put.ok) throw new Error(`upload ${file}: ${put.status}`);
  uploaded.set(file, u.public_url);
  return u.public_url;
}

async function run(key, job) {
  const body = {
    image_url: await upload(key, job.start),
    prompt: job.prompt,
    duration: job.duration,
    resolution: job.resolution,
    generate_audio: false,
  };
  if (job.end) body.end_image_url = await upload(key, job.end);
  const queued = await call(key, MODEL, { method: 'POST', body: JSON.stringify(body) });
  // Logged so a clip that was paid for can be fetched again (`--fetch name=request_id`).
  console.log(`${job.name}: queued ${queued.request_id}`);
  return save(key, job.name, queued.status_url);
}

/** Polls until done and downloads the clip; network blips are retried, not fatal. */
async function save(key, name, statusUrl) {
  for (let misses = 0; ; ) {
    await sleep(5000);
    let s;
    try {
      s = await call(key, statusUrl);
      misses = 0;
    } catch (e) {
      if (++misses > 10) throw e;
      continue;
    }
    if (s.status === 'queued' || s.status === 'in_progress') continue;
    if (s.status !== 'completed') throw new Error(`${name}: ${s.status} ${s.error ?? ''}`);
    let n = 1;
    while (existsSync(join(OUT, `${name}-${n}.mp4`))) n++;
    const file = join(OUT, `${name}-${n}.mp4`);
    await writeFile(file, Buffer.from(await (await fetch(s.video.url)).arrayBuffer()));
    console.log(`${name}: ${file}`);
    return file;
  }
}

async function main() {
  const [jobsPath, ...flags] = process.argv.slice(2);
  if (jobsPath === '--fetch') {
    // node video.mjs --fetch name=request_id: download a clip whose run was interrupted.
    mkdirSync(OUT, { recursive: true });
    const key = await auth();
    for (const pair of flags) {
      const [name, id] = pair.split('=');
      await save(key, name, `${API}/requests/${id}/status`);
    }
    return;
  }
  if (!jobsPath) throw new Error('usage: video.mjs <jobs.json> [--estimate] [--only a,b]');
  const spec = JSON.parse(await readFile(join(ROOT, jobsPath), 'utf8'));
  const onlyAt = flags.indexOf('--only');
  const only = onlyAt >= 0 ? flags[onlyAt + 1].split(',') : null;
  const jobs = spec.jobs
    .map((j) => ({ duration: 4, resolution: '480p', ...spec.defaults, ...j }))
    .filter((j) => !only || only.includes(j.name));
  if (!jobs.length) throw new Error('no jobs selected');

  const total = jobs.reduce((s, j) => s + RATE[j.resolution] * j.duration, 0);
  for (const j of jobs) console.log(`${j.name}: ${j.duration}s ${j.resolution} ≈ US$${(RATE[j.resolution] * j.duration).toFixed(2)}`);
  console.log(`total ≈ US$${total.toFixed(2)}`);
  if (flags.includes('--estimate')) return;

  mkdirSync(OUT, { recursive: true });
  const key = await auth();
  const results = await Promise.allSettled(jobs.map((j) => run(key, j)));
  for (const [i, r] of results.entries()) if (r.status === 'rejected') console.error(`${jobs[i].name} failed: ${r.reason.message}`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
