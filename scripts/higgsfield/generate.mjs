#!/usr/bin/env node
// Generates Pipoca art with the Higgsfield API (pay-per-use). Local tool only: the key lives in
// .env.local (HIGGSFIELD_KEY_ID / HIGGSFIELD_KEY_SECRET) and never ships in the app.
//
//   node scripts/higgsfield/generate.mjs <jobs.json> [--estimate] [--only name1,name2]
//
// jobs.json: [{ "name": "sheet", "prompt": "...", "aspect_ratio": "1:1", "batch_size": 4, "seed": 42 }]
// Optional per job: "model": "qwen" | "grok" | "soul" (default soul) and "ref": "art/pipoca/pipoca-master.png"
// (a local image uploaded once and passed as the reference; needs qwen or grok).
// Images land in art/pipoca/raw/<name>-<n>.png (gitignored). Higgsfield deletes its copies after 7 days.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'art/pipoca/raw');
const API = 'https://api.higgsfield.ai';
const MODELS = {
  soul: 'higgsfield-ai/soul/v2/standard',
  qwen: 'alibaba/qwen-image-3/edit',
  grok: 'xai/grok-imagine-image-2.0',
};
const modelOf = (job) => MODELS[job.model ?? 'soul'];

async function loadEnv() {
  const text = await readFile(join(ROOT, '.env.local'), 'utf8');
  const env = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  if (!env.HIGGSFIELD_KEY_ID || !env.HIGGSFIELD_KEY_SECRET) throw new Error('HIGGSFIELD_KEY_ID / HIGGSFIELD_KEY_SECRET missing in .env.local');
  return env;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(auth, path, init = {}) {
  const res = await fetch(path.startsWith('http') ? path : `${API}/${path}`, {
    ...init,
    headers: { Authorization: auth, 'Content-Type': 'application/json', ...init.headers },
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${path}: ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : {};
}

function bodyOf(job, refUrls = []) {
  const model = job.model ?? 'soul';
  if (model === 'soul') {
    const b = { prompt: job.prompt, aspect_ratio: job.aspect_ratio ?? '1:1', resolution: job.resolution ?? '1080p', batch_size: job.batch_size ?? 1 };
    if (job.seed) b.seed = job.seed;
    if (job.style_id) b.style_id = job.style_id;
    return b;
  }
  const b = { prompt: job.prompt, aspect_ratio: job.aspect_ratio ?? '1:1', resolution: job.resolution ?? '2k' };
  if (refUrls.length) b.image_urls = refUrls;
  if (model === 'qwen') {
    if (job.seed) b.seed = job.seed;
    if (job.negative_prompt) b.negative_prompt = job.negative_prompt;
  }
  return b;
}

/** Uploads a local reference image once per run; returns its public URL. */
const uploaded = new Map();
async function upload(auth, file) {
  if (uploaded.has(file)) return uploaded.get(file);
  const type = file.endsWith('.png') ? 'image/png' : 'image/jpeg';
  const u = await call(auth, 'files/generate-upload-url', { method: 'POST', body: JSON.stringify({ content_type: type }) });
  const put = await fetch(u.upload_url, { method: 'PUT', headers: u.upload_headers, body: await readFile(join(ROOT, file)) });
  if (!put.ok) throw new Error(`upload ${file}: ${put.status}`);
  uploaded.set(file, u.public_url);
  return u.public_url;
}

const refsOf = async (auth, job) => (job.ref ? [await upload(auth, job.ref)] : []);

async function run(auth, job) {
  // Qwen and Grok return one image per request: repeat to get `batch_size` options.
  const repeat = (job.model ?? 'soul') === 'soul' ? 1 : job.batch_size ?? 1;
  const files = [];
  for (let n = 0; n < repeat; n++) files.push(...(await runOnce(auth, job, n)));
  return files;
}

async function runOnce(auth, job, offset) {
  const queued = await call(auth, modelOf(job), { method: 'POST', body: JSON.stringify(bodyOf(job, await refsOf(auth, job))) });

  for (;;) {
    await sleep(3000);
    const s = await call(auth, queued.status_url);
    if (s.status === 'queued' || s.status === 'in_progress') {
      continue;
    }
    if (s.status !== 'completed') throw new Error(`${job.name}: ${s.status}`);
    const files = [];
    for (const [i, img] of (s.images ?? []).entries()) {
      const res = await fetch(img.url);
      const file = join(OUT, `${job.name}-${offset + i + 1}.png`);
      await writeFile(file, Buffer.from(await res.arrayBuffer()));
      files.push(file);
    }
    console.log(`${job.name}: done (${files.length})`);
    return files;
  }
}

async function main() {
  const [jobsPath, ...flags] = process.argv.slice(2);
  if (!jobsPath) throw new Error('usage: generate.mjs <jobs.json> [--estimate] [--only a,b]');
  const env = await loadEnv();
  const auth = `Key ${env.HIGGSFIELD_KEY_ID}:${env.HIGGSFIELD_KEY_SECRET}`;
  let jobs = JSON.parse(await readFile(resolve(jobsPath), 'utf8'));
  const only = flags.includes('--only') ? flags[flags.indexOf('--only') + 1].split(',') : null;
  if (only) jobs = jobs.filter((j) => only.includes(j.name));

  if (flags.includes('--estimate')) {
    let total = 0;
    for (const job of jobs) {
      const refs = job.ref ? ['https://example.com/ref.png'] : [];
      const { usd } = await call(auth, `estimate/${modelOf(job)}`, { method: 'POST', body: JSON.stringify(bodyOf(job, refs)) });
      const times = (job.model ?? 'soul') === 'soul' ? 1 : job.batch_size ?? 1;
      total += Number(usd) * times;
      console.log(`${job.name}: US$ ${usd}`);
    }
    console.log(`total: US$ ${total.toFixed(3)}`);
    return;
  }

  await mkdir(OUT, { recursive: true });
  // Up to 4 jobs at once; the upload is shared through the `uploaded` cache.
  if (jobs.some((j) => j.ref)) await upload(auth, jobs.find((j) => j.ref).ref);
  const queue = [...jobs];
  const failed = [];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        try {
          await run(auth, job);
        } catch (e) {
          failed.push(job.name);
          console.error(`${job.name} failed: ${e.message}`);
        }
      }
    }),
  );
  if (failed.length) console.error(`failed: ${failed.join(',')} (rerun with --only)`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
