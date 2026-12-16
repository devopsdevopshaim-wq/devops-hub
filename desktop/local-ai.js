// Local AI engine (מנוע AI מקומי): runs the studio's image edits on this computer with stable-diffusion.cpp
// and FLUX.2 klein 4B, so AI edits work without internet.
//
// Plain Node (no Electron imports), so it can be required and tested without Electron. main.js creates one engine
// with createEngine({ root, fetch }) and wires it to IPC.
//
// Files under <root> (main.js: <userData>/local-ai/):
//   manifest.json       what is installed (engine build, model files, sizes, sha256)
//   engine/             the extracted stable-diffusion.cpp release (sd-cli / sd-cli.exe and its DLLs)
//   models/             diffusion model GGUF, text encoder GGUF, VAE safetensors
//   downloads/          *.part files while downloading (resumable with HTTP Range)
'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { spawn, execFile } = require('node:child_process');
const http = require('node:http');
const net = require('node:net');

const MODEL_ID = 'flux-2-klein-4b';
const MANIFEST_VERSION = 1;
const RUN_TIMEOUT_MS = 15 * 60 * 1000;
const MAX_PROMPT = 2000;
const MAX_IMAGE_B64 = 16 * 1024 * 1024;   // ~12 MB of JPEG/PNG; the studio sends ~0.3 MB
const STEPS = 4;
const CFG = '1.0';
const SAMPLER = 'euler';

const SERVER_IDLE_MS = 10 * 60 * 1000;   // the loaded model is let go after this long without a picture
const SERVER_START_MS = 60 * 1000;       // the engine's server must answer by then (the model itself loads with the first picture)

const DEFAULTS = {
  hfBase: 'https://huggingface.co',
  ghApi: 'https://api.github.com',
  ghRepo: 'leejet/stable-diffusion.cpp',
};

// Where each file comes from. Every repo is listed through the Hugging Face API at install time and the file is
// picked by pattern, so a renamed quant or a moved VAE does not break the installer.
const SOURCES = {
  diffusion: {
    label: 'מודל התמונה FLUX.2 klein 4B',
    candidates: [{ repo: 'leejet/FLUX.2-klein-4B-GGUF' }],
    // lower index = preferred; Q4 is the size/quality sweet spot for 6-8 GB cards
    prefer: ['Q4_K_M', 'Q4_K_S', 'Q4_K', 'Q4_0', 'Q4_1', 'Q5_K_S', 'Q5_K_M', 'Q5_K', 'Q5_0', 'Q5_1', 'Q6_K', 'Q8_0'],
    match: (p) => /\.gguf$/i.test(p) && !/base/i.test(path.basename(p)) && !/mmproj/i.test(p),
    minSize: 1.0e9, maxSize: 6e9,
  },
  llm: {
    label: 'מקודד הטקסט Qwen3 4B',
    candidates: [{ repo: 'unsloth/Qwen3-4B-GGUF' }, { repo: 'Qwen/Qwen3-4B-GGUF' }],
    prefer: ['Q4_K_M', 'Q4_K_S', 'Q4_K', 'Q4_0', 'Q5_K_M', 'Q5_K_S', 'Q5_0', 'Q6_K', 'Q8_0'],
    match: (p) => /\.gguf$/i.test(p) && !/mmproj|imatrix/i.test(p) && !/(^|[-_/])UD[-_]/i.test(p) && /qwen3[-_]?4b/i.test(path.basename(p)) && !/instruct-2507|thinking-2507/i.test(p),
    minSize: 1.5e9, maxSize: 5e9,
  },
  vae: {
    label: 'מפענח התמונה (VAE) של FLUX.2',
    // black-forest-labs repos are gated (need a token), the Comfy-Org mirrors are open. First that lists and answers wins.
    candidates: [
      { repo: 'leejet/FLUX.2-klein-4B-GGUF' },
      { repo: 'Comfy-Org/flux2-klein-4B', dir: 'split_files/vae' },
      { repo: 'Comfy-Org/flux2-klein', dir: 'split_files/vae' },
      { repo: 'Comfy-Org/flux2-dev', dir: 'split_files/vae' },
      { repo: 'black-forest-labs/FLUX.2-klein-4B' },
      { repo: 'black-forest-labs/FLUX.2-dev' },
    ],
    prefer: ['flux2-vae', 'flux2_ae', 'flux2-ae', 'ae.safetensors', 'vae'],
    match: (p) => /\.safetensors$/i.test(p) && (/(^|\/)vae\//i.test(p) || /(^|[-_/])(ae|vae)\.safetensors$/i.test(p) || /flux2[-_]?(vae|ae)/i.test(path.basename(p))) && !/small[-_]?decoder|taef|tae[-_]/i.test(p),
    minSize: 50e6, maxSize: 1.2e9,
  },
  // the fast model (⚡ מקומי מהיר): DreamShaper XL Lightning, one SDXL file (model, text encoders and VAE in one), photo-to-photo
  // in 6 steps. Seconds on a graphics card instead of minutes. Open licence (CreativeML Open RAIL++-M) that allows commercial use.
  fast: {
    label: 'המודל המהיר DreamShaper XL Lightning',
    candidates: [{ repo: 'Lykon/dreamshaper-xl-lightning' }],
    prefer: ['DreamShaperXL_Lightning', 'fp16'],
    match: (p) => /\.safetensors$/i.test(p) && !p.includes('/') && /lightning/i.test(p) && !/inpaint|lora/i.test(p),
    minSize: 2e9, maxSize: 8e9,
  },
};
// the fast model's run: 6 steps of which 60% re-drawn (the CI test, .github/scripts/turbo-test.sh: steps 6, cfg 1.5, strength 0.6)
const FAST = { steps: 6, cfg: '1.5', strength: '0.6', sampler: 'euler_a', neg: 'deformed face, distorted, extra people, extra fingers, blurry, lowres, bad anatomy, text, watermark' };

// stable-diffusion.cpp release zips (names from .github/workflows/build.yml):
//   sd-master-<sha>-bin-win-vulkan-x64.zip, -bin-win-cpu-x64.zip (older: -bin-win-avx2-x64.zip), -bin-win-cuda12-x64.zip
//   sd-master-<sha>-bin-Linux-Ubuntu-24.04-x86_64[-vulkan].zip, sd-master-<sha>-bin-Darwin-macOS-15-arm64.zip
const ASSET_PATTERNS = {
  win32: {
    vulkan: [/-bin-win-vulkan-x64\.zip$/i],
    cpu: [/-bin-win-cpu-x64\.zip$/i, /-bin-win-avx2-x64\.zip$/i, /-bin-win-avx-x64\.zip$/i, /-bin-win-noavx-x64\.zip$/i],
    // NVIDIA's own compute (CUDA 12): the engine (~0.4 GB) and, beside it, NVIDIA's runtime DLLs (cublas, cudart; ~0.56 GB)
    cuda: [/-bin-win-cuda12-x64\.zip$/i, /-bin-win-cuda[\d.]*-x64\.zip$/i],
  },
  linux: {
    vulkan: [/-bin-linux-[^/]*x86_64-vulkan\.zip$/i],
    cpu: [/-bin-linux-[^/]*x86_64\.zip$/i],
  },
  darwin: {
    // Metal is built in; one build for both
    vulkan: [/-bin-darwin-[^/]*arm64\.zip$/i],
    cpu: [/-bin-darwin-[^/]*arm64\.zip$/i],
  },
};

// the CUDA runtime that the CUDA build needs next to it (cudart-sd-bin-win-cu12-x64.zip in the same release)
const CUDART = { win32: [/^cudart-.*-win-cu12-x64\.zip$/i, /^cudart-.*-win-cu[\d.]*-x64\.zip$/i] };

// ---------------------------------------------------------------- discovery (pure, tested with fixtures)

function quantRank(file, prefer) {
  const base = path.basename(file).toUpperCase();
  for (let i = 0; i < prefer.length; i++) {
    const q = prefer[i].toUpperCase();
    // match the quant as a whole token: "-Q4_K_M." but not "Q4_K" inside "Q4_K_M"
    const re = new RegExp('(^|[-_.])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[-_.])');
    if (re.test(base)) return i;
  }
  return prefer.length;
}

function fileSize(entry) {
  if (!entry) return 0;
  if (entry.lfs && Number(entry.lfs.size) > 0) return Number(entry.lfs.size);
  return Number(entry.size) || 0;
}

function fileSha256(entry) {
  const oid = entry && entry.lfs && (entry.lfs.oid || entry.lfs.sha256);
  return typeof oid === 'string' && /^[0-9a-f]{64}$/i.test(oid) ? oid.toLowerCase() : '';
}

// tree: array from /api/models/<repo>/tree/main?recursive=true ({type, path, size, oid, lfs?}),
// or a model info object with siblings [{rfilename, size?, lfs?}].
function normalizeTree(json) {
  const out = [];
  const list = Array.isArray(json) ? json : json && Array.isArray(json.siblings) ? json.siblings : [];
  for (const e of list) {
    if (!e) continue;
    const p = typeof e.path === 'string' ? e.path : typeof e.rfilename === 'string' ? e.rfilename : '';
    if (!p || (e.type && e.type !== 'file')) continue;
    out.push({ path: p, size: fileSize(e), sha256: fileSha256(e) });
  }
  return out;
}

function pickFile(kind, tree, dir, anySize) {
  const src = SOURCES[kind];
  let files = normalizeTree(tree).filter((f) => src.match(f.path));
  if (dir) files = files.filter((f) => f.path.startsWith(dir.replace(/\/+$/, '') + '/'));
  if (!anySize) files = files.filter((f) => !f.size || (f.size >= src.minSize && f.size <= src.maxSize));
  if (!files.length) return null;
  files.sort((a, b) => (quantRank(a.path, src.prefer) - quantRank(b.path, src.prefer)) || (a.path.length - b.path.length) || (a.size - b.size));
  return files[0];
}

function pickReleaseAsset(release, platform, variant) {
  const assets = release && Array.isArray(release.assets) ? release.assets : [];
  const pats = variant === 'cudart' ? (CUDART[platform] || []) : ((ASSET_PATTERNS[platform] || {})[variant] || []);
  for (const re of pats) {
    const a = assets.find((x) => x && typeof x.name === 'string' && re.test(x.name) && typeof x.browser_download_url === 'string');
    if (a) {
      const dg = typeof a.digest === 'string' && /^sha256:[0-9a-f]{64}$/i.test(a.digest) ? a.digest.slice(7).toLowerCase() : '';
      return { name: a.name, url: a.browser_download_url, size: Number(a.size) || 0, sha256: dg, tag: String(release.tag_name || '') };
    }
  }
  return null;
}

// ---------------------------------------------------------------- progress parsing
// sd.cpp prints "\r|=====>    | 2/4 - 3.21s/it\033[K" while sampling (also it/s), and the same bar with
// '#' and MB/s or GB/s while loading weights (pretty_bytes_progress). Phases are weighted into one percent.

const PROGRESS_RE = /(\d+)\/(\d+)\s*-\s*([\d.]+)\s*(s\/it|it\/s|MB\/s|GB\/s)/g;

function createProgressParser(steps) {
  const st = { phase: 'start', pct: 1, sampledOnce: false };
  return function feed(text) {
    let m; let changed = false;
    PROGRESS_RE.lastIndex = 0;
    while ((m = PROGRESS_RE.exec(String(text)))) {
      const a = Number(m[1]), b = Number(m[2]), unit = m[4];
      if (!(b > 0) || a > b) continue;
      let pct;
      if (unit === 'MB/s' || unit === 'GB/s') {        // loading the weights
        if (st.sampledOnce) continue;
        st.phase = 'load'; pct = 2 + 23 * (a / b);
      } else if (b === steps && st.phase !== 'decode') { // sampling
        st.phase = 'sample'; st.sampledOnce = true; pct = 30 + 60 * (a / b);
      } else if (st.sampledOnce) {                     // VAE decode in tiles
        st.phase = 'decode'; pct = 90 + 9 * (a / b);
      } else continue;
      pct = Math.min(99, Math.max(st.pct, Math.round(pct)));
      if (pct !== st.pct) { st.pct = pct; changed = true; }
    }
    return changed ? { pct: st.pct, phase: st.phase } : null;
  };
}

// ---------------------------------------------------------------- input validation and arguments

const B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

function validateRunInput(o) {
  if (!o || typeof o !== 'object') return { error: 'bad-input', detail: 'no input' };
  const mode = o.mode;
  if (mode !== 'restyle' && mode !== 'image') return { error: 'bad-input', detail: 'mode' };
  let prompt = typeof o.prompt === 'string' ? o.prompt : '';
  // control characters out, no leading dashes (the value goes after -p; keep it from ever looking like a flag)
  prompt = prompt.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim().replace(/^-+\s*/, '');
  if (!prompt || prompt.length > MAX_PROMPT) return { error: 'bad-input', detail: 'prompt length' };
  const w = Number(o.w), h = Number(o.h);
  for (const v of [w, h]) {
    if (!Number.isInteger(v) || v < 256 || v > 1536 || v % 16 !== 0) return { error: 'bad-input', detail: 'size' };
  }
  let seed = o.seed == null ? crypto.randomInt(0, 2147483647) : Number(o.seed);
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) return { error: 'bad-input', detail: 'seed' };
  let image = null, ext = '';
  if (mode === 'restyle') {
    const b64 = typeof o.imageB64 === 'string' ? o.imageB64.replace(/^data:image\/[a-z]+;base64,/, '') : '';
    if (!b64 || b64.length > MAX_IMAGE_B64 || !B64_RE.test(b64)) return { error: 'bad-input', detail: 'image' };
    image = Buffer.from(b64, 'base64');
    if (image.length > 3 && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff) ext = '.jpg';
    else if (image.length > 8 && image.readUInt32BE(0) === 0x89504e47) ext = '.png';
    else return { error: 'bad-input', detail: 'image type' };
  }
  return { mode, prompt, w, h, seed, image, ext };
}

// Exact sd-cli arguments. Paths come only from the manifest / temp dir, never from the page.
function buildArgs(files, input, opt) {
  const args = [
    '--diffusion-model', files.diffusion,
    '--vae', files.vae,
    '--llm', files.llm,
    '-p', input.prompt,
    '--cfg-scale', CFG,
    '--sampling-method', SAMPLER,
    '--steps', String(STEPS),
    '-W', String(input.w),
    '-H', String(input.h),
    '--seed', String(input.seed),
    '-o', opt.out,
  ];
  if (input.mode === 'restyle') args.push('-r', opt.ref);
  if (opt.offload) args.push('--offload-to-cpu');
  // the text encoder (Qwen3 4B, run once per picture) on the processor, so the image model fits the graphics card and runs
  // there without its weights coming in from RAM at every step (--offload-to-cpu keeps every weight in RAM: 15 minutes a picture)
  if (opt.clipCpu && !opt.offload) args.push('--clip-on-cpu');
  if (opt.vaeTiling) args.push('--vae-tiling');
  // flash attention in the diffusion model: faster and lighter on a graphics card (left out if the engine build does not know it)
  if (opt.fa) args.push('--diffusion-fa');
  // the graph-cut executor of current sd.cpp: how much video memory it may plan for (GiB; -1 = what the driver says is free),
  // and the diffusion layers streamed in from RAM. Without a budget it planned for the whole card and failed on a 6 GB laptop
  // card ("failed during allocated capacity check").
  if (opt.maxVram != null) args.push('--max-vram', String(opt.maxVram));
  if (opt.stream && opt.offload) args.push('--stream-layers');
  return args;
}

// The fast model's sd-cli arguments: one SDXL file, the photo as the starting image (-i) re-drawn by --strength.
function buildFastArgs(file, input, opt) {
  const args = ['-m', file, '-p', input.prompt, '-n', FAST.neg, '--cfg-scale', FAST.cfg, '--sampling-method', FAST.sampler, '--steps', String(FAST.steps),
    '-W', String(input.w), '-H', String(input.h), '--seed', String(input.seed), '-o', opt.out];
  if (input.mode === 'restyle') args.push('-i', opt.ref, '--strength', FAST.strength);
  // a card under 10 GB: the weights made 8-bit while loading (about 3.5 GB instead of 7), the text encoders on the processor
  if (opt.q8) args.push('--type', 'q8_0');
  if (opt.offload) args.push('--offload-to-cpu');
  if (opt.clipCpu && !opt.offload) args.push('--clip-on-cpu');
  if (opt.vaeTiling) args.push('--vae-tiling');
  if (opt.fa) args.push('--diffusion-fa');
  if (opt.maxVram != null) args.push('--max-vram', String(opt.maxVram));
  return args;
}

// The engine's server (sd-server, shipped next to sd-cli) takes the same model-loading arguments as sd-cli. Everything that
// belongs to one picture (prompt, negative prompt, size, seed, photo, strength, output file) goes in each request instead.
const PER_IMAGE = new Set(['-p', '-n', '-W', '-H', '--seed', '-o', '-r', '-i', '--strength']);
function serverArgs(cliArgs) {
  const out = [];
  for (let i = 0; i < cliArgs.length; i++) {
    if (PER_IMAGE.has(cliArgs[i])) { i++; continue; }
    out.push(cliArgs[i]);
  }
  return out;
}

// One picture as a request to the server's own API (POST /sdcpp/v1/img_gen). Steps, CFG and sampler come from the server's
// start arguments, the same values sd-cli gets.
function serverBody(input, fast) {
  const b = { prompt: input.prompt, negative_prompt: fast ? FAST.neg : '', width: input.w, height: input.h, seed: input.seed,
    batch_count: 1, output_format: 'png', preview: 'none' };
  if (input.mode === 'restyle') {
    const b64 = input.image.toString('base64');
    if (fast) { b.init_image = b64; b.strength = Number(FAST.strength); } else b.ref_images = [b64];
  }
  return b;
}

// the job's progress (stage + steps) -> the same 1..99 the sd-cli output gives
function serverPct(pr, prev) {
  if (!pr || typeof pr !== 'object') return prev;
  let pct = prev;
  const st = String(pr.stage || '');
  if (st === 'preparing') pct = 5;
  else if (st === 'conditioning' || st === 'vae_encode') pct = 25;
  else if (st === 'sampling' && pr.total > 0) pct = 30 + 60 * Math.min(1, (Number(pr.completed) || 0) / pr.total);
  else if (st === 'vae_decode') pct = 92;
  else if (st === 'encoding') pct = 97;
  return Math.min(99, Math.max(prev, Math.round(pct)));
}

// ---------------------------------------------------------------- GPU (VRAM) detection helpers

// `reg query HKLM\SYSTEM\ControlSet001\Control\Class\{4d36e968-...} /s` output -> [{name, vramMB}]
function parseRegGpus(text) {
  const out = [];
  let cur = null;
  for (const line of String(text || '').split(/\r?\n/)) {
    if (/^HKEY_/i.test(line)) {
      const m = /\\(\d{4})$/.exec(line.trim());
      cur = m ? { key: m[1], name: '', vramMB: 0 } : null;
      if (cur) out.push(cur);
      continue;
    }
    if (!cur) continue;
    let m = /^\s+DriverDesc\s+REG_SZ\s+(.+)$/i.exec(line);
    if (m) { cur.name = m[1].trim(); continue; }
    m = /^\s+HardwareInformation\.qwMemorySize\s+REG_QWORD\s+0x([0-9a-f]+)/i.exec(line);
    if (m) { cur.vramMB = Math.round(Number(BigInt('0x' + m[1]) / 1048576n)); continue; }
    m = /^\s+HardwareInformation\.MemorySize\s+REG_(?:DWORD|BINARY)\s+(?:0x)?([0-9a-f]+)/i.exec(line);
    if (m && !cur.vramMB) {
      const v = /REG_DWORD/i.test(line) ? parseInt(m[1], 16) : 0;
      if (v > 0) cur.vramMB = Math.round(v / 1048576);
    }
  }
  return out.filter((g) => g.name).map((g) => ({ name: g.name, vramMB: g.vramMB }));
}

// `nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits`
function parseNvidiaSmi(text) {
  return String(text || '').split(/\r?\n/).map((l) => l.split(',').map((s) => s.trim())).filter((p) => p.length >= 2 && p[0] && /^\d+$/.test(p[1]))
    .map((p) => ({ name: p[0], vramMB: Number(p[1]) }));
}

function speedFor(gpu, variant) {
  if (variant === 'cpu') return 'slow';
  return gpu && gpu.vramMB >= 6 * 1024 ? 'fast' : 'slow';
}

// ---------------------------------------------------------------- zip extraction (no dependency)

let CRC_TABLE = null;
function crc32(buf) {
  if (typeof zlib.crc32 === 'function') return zlib.crc32(buf) >>> 0;
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC_TABLE[n] = c >>> 0; }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function readZip64Extra(extra, need) {
  // need: which fields are 0xffffffff, in order usize, csize, offset
  let i = 0;
  while (i + 4 <= extra.length) {
    const id = extra.readUInt16LE(i), len = extra.readUInt16LE(i + 2);
    if (id === 0x0001) {
      const r = {}; let j = i + 4;
      for (const k of need) { if (j + 8 > i + 4 + len) break; r[k] = Number(extra.readBigUInt64LE(j)); j += 8; }
      return r;
    }
    i += 4 + len;
  }
  return {};
}

// Extracts every file of the zip into destDir. Rejects absolute paths and ../ escapes. Methods: stored, deflate.
async function extractZip(zipPath, destDir) {
  const buf = await fsp.readFile(zipPath);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('zip: no end of central directory');
  let count = buf.readUInt16LE(eocd + 10), cdOff = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || cdOff === 0xffffffff) {
    const loc = eocd - 20;
    if (loc >= 0 && buf.readUInt32LE(loc) === 0x07064b50) {
      const z64 = Number(buf.readBigUInt64LE(loc + 8));
      if (buf.readUInt32LE(z64) !== 0x06064b50) throw new Error('zip64: bad record');
      count = Number(buf.readBigUInt64LE(z64 + 32)); cdOff = Number(buf.readBigUInt64LE(z64 + 48));
    }
  }
  const root = path.resolve(destDir);
  await fsp.mkdir(root, { recursive: true });
  const written = [];
  let p = cdOff;
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip: bad central directory');
    const flags = buf.readUInt16LE(p + 8), method = buf.readUInt16LE(p + 10), crc = buf.readUInt32LE(p + 16);
    let csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const extAttr = buf.readUInt32LE(p + 38);
    let lho = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString(flags & 0x800 ? 'utf8' : 'latin1');
    const need = [];
    if (usize === 0xffffffff) need.push('usize');
    if (csize === 0xffffffff) need.push('csize');
    if (lho === 0xffffffff) need.push('lho');
    if (need.length) {
      const z = readZip64Extra(buf.slice(p + 46 + nameLen, p + 46 + nameLen + extraLen), need);
      if (z.usize != null) usize = z.usize; if (z.csize != null) csize = z.csize; if (z.lho != null) lho = z.lho;
    }
    p += 46 + nameLen + extraLen + commentLen;

    const rel = name.replace(/\\/g, '/');
    if (rel.endsWith('/')) continue;   // directory entry
    if (!rel || rel.startsWith('/') || /^[a-zA-Z]:/.test(rel) || rel.split('/').some((s) => s === '..')) throw new Error('zip: unsafe path ' + rel);
    const out = path.resolve(root, rel);
    if (!out.startsWith(root + path.sep)) throw new Error('zip: unsafe path ' + rel);
    if (flags & 1) throw new Error('zip: encrypted entry');

    if (buf.readUInt32LE(lho) !== 0x04034b50) throw new Error('zip: bad local header');
    const start = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28);
    const raw = buf.slice(start, start + csize);
    let data;
    if (method === 0) data = raw;
    else if (method === 8) data = zlib.inflateRawSync(raw);
    else throw new Error('zip: unsupported method ' + method + ' for ' + rel);
    if (data.length !== usize) throw new Error('zip: size mismatch for ' + rel);
    if (crc32(data) !== crc) throw new Error('zip: crc mismatch for ' + rel);
    await fsp.mkdir(path.dirname(out), { recursive: true });
    await fsp.writeFile(out, data);
    const mode = (extAttr >>> 16) & 0o777;
    if (process.platform !== 'win32' && mode & 0o111) await fsp.chmod(out, mode | 0o600).catch(() => {});
    written.push(rel);
  }
  return written;
}

// sd-cli (current releases) or sd (older releases), anywhere in the extracted tree
function findBinary(dir, platform) {
  const names = platform === 'win32' ? ['sd-cli.exe', 'sd.exe'] : ['sd-cli', 'sd'];
  const found = {};
  (function walk(d, depth) {
    if (depth > 4) return;
    let list = [];
    try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full, depth + 1);
      else if (names.includes(e.name) && !found[e.name]) found[e.name] = full;
    }
  })(dir, 0);
  for (const n of names) if (found[n]) return found[n];
  return '';
}

// ---------------------------------------------------------------- the engine

function createEngine(options) {
  const opt = Object.assign({}, DEFAULTS, options || {});
  const root = path.resolve(opt.root);
  const platform = opt.platform || process.platform;
  const doFetch = opt.fetch || globalThis.fetch;
  const log = opt.log || (() => {});
  const P = {
    manifest: path.join(root, 'manifest.json'),
    engine: path.join(root, 'engine'),
    models: path.join(root, 'models'),
    downloads: path.join(root, 'downloads'),
  };

  let installing = null;     // { ctl, cancelled, progress }
  let lastError = '';
  let gpuHint = null;        // { name, vramMB }
  let current = null;        // running child { child, cancelled, timedOut }
  let queue = Promise.resolve();
  let queued = 0;
  let generation = 0;        // bumped by cancel(): queued runs from before the cancel do not start

  function readManifest() {
    try {
      const m = JSON.parse(fs.readFileSync(P.manifest, 'utf8'));
      if (m && m.version === MANIFEST_VERSION && m.engine && m.files) return m;
    } catch { /* none */ }
    return null;
  }

  function modelPath(key, m) { return path.join(P.models, path.basename(m.files[key].local)); }

  function checkInstalled(m) {
    if (!m) return { ok: false, why: 'not-installed' };
    const bin = path.join(P.engine, m.engine.bin || '');
    if (!m.engine.bin || !bin.startsWith(P.engine + path.sep) || !fs.existsSync(bin)) return { ok: false, why: 'engine-missing' };
    for (const k of ['diffusion', 'llm', 'vae']) {
      const f = m.files[k];
      if (!f) return { ok: false, why: k + '-missing' };
      try { const st = fs.statSync(modelPath(k, m)); if (f.size && st.size !== f.size) return { ok: false, why: k + '-size' }; } catch { return { ok: false, why: k + '-missing' }; }
    }
    return { ok: true, bin };
  }

  // the fast model: ready when the engine and its one file are there (it does not need the FLUX files)
  function checkFast(m) {
    if (!m || !m.fast || !m.engine || !m.engine.bin) return { ok: false };
    const bin = path.join(P.engine, m.engine.bin);
    if (!bin.startsWith(P.engine + path.sep) || !fs.existsSync(bin)) return { ok: false };
    try { const st = fs.statSync(path.join(P.models, path.basename(m.fast.local))); if (m.fast.size && st.size !== m.fast.size) return { ok: false }; } catch { return { ok: false }; }
    return { ok: true, bin, file: path.join(P.models, path.basename(m.fast.local)) };
  }
  function fastStatus(m) { const c = checkFast(m); return { ready: c.ok && !installing, size: (m && m.fast && m.fast.size) || 0, installing: !!(installing && installing.fast) }; }

  function status() {
    const m = readManifest();
    const chk = checkInstalled(m);
    let state = 'none';
    if (installing) state = 'installing';
    else if (chk.ok) state = 'ready';
    else if (lastError) state = 'error';
    else if (m || fs.existsSync(P.downloads)) state = 'partial';
    let bytes = 0;
    if (m) for (const k of ['diffusion', 'llm', 'vae']) bytes += (m.files[k] && m.files[k].size) || 0;
    return {
      state,
      ready: chk.ok && !installing,
      why: chk.ok ? '' : chk.why,
      error: lastError,
      progress: installing ? installing.progress : null,
      running: !!current,
      queued,
      kept: !!(srv && !srv.exited),          // the model is loaded and waiting for the next picture
      engine: m && m.engine ? { variant: m.engine.variant, tag: m.engine.tag, asset: m.engine.asset, cudaFellBack: !!m.engine.cudaFellBack } : null,
      files: m ? Object.fromEntries(Object.entries(m.files).map(([k, f]) => [k, { repo: f.repo, path: f.path, size: f.size }])) : null,
      bytes,
      model: MODEL_ID,
      fast: fastStatus(m),
      platform,
      supported: !!ASSET_PATTERNS[platform] && (platform !== 'win32' || process.arch === 'x64' || opt.anyArch === true),
    };
  }

  // ---------- HTTP
  async function getJson(url, signal) {
    const r = await doFetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'FrameStudio-Desktop' }, signal });
    if (!r.ok) { const e = new Error('http-' + r.status + ' ' + url); e.status = r.status; throw e; }
    const link = r.headers && r.headers.get ? r.headers.get('link') : '';
    const json = await r.json();
    return { json, next: nextLink(link) };
  }
  function nextLink(link) {
    const m = /<([^>]+)>;\s*rel="?next"?/i.exec(String(link || ''));
    return m ? m[1] : '';
  }
  async function hfTree(repo, signal) {
    let url = opt.hfBase + '/api/models/' + repo + '/tree/main?recursive=true&expand=false';
    let all = [];
    for (let page = 0; url && page < 20; page++) {
      const { json, next } = await getJson(url, signal);
      if (!Array.isArray(json)) break;
      all = all.concat(json);
      url = next;
    }
    if (!all.length) {
      // older API shape: model info with siblings (no sizes unless ?blobs=true)
      const { json } = await getJson(opt.hfBase + '/api/models/' + repo + '?blobs=true', signal);
      return json;
    }
    return all;
  }
  function hfUrl(repo, file) { return opt.hfBase + '/' + repo + '/resolve/main/' + file.split('/').map(encodeURIComponent).join('/'); }

  async function probeUrl(url, signal) {
    try {
      const r = await doFetch(url, { headers: { Range: 'bytes=0-0', 'User-Agent': 'FrameStudio-Desktop' }, signal });
      try { if (r.body && r.body.cancel) await r.body.cancel(); } catch { /* ignore */ }
      return r.status === 200 || r.status === 206;
    } catch (e) { if (signal && signal.aborted) throw e; return false; }
  }

  async function discoverModel(kind, signal) {
    const src = SOURCES[kind];
    const tried = [];
    let net = 0;
    for (const c of src.candidates) {
      let tree;
      try { tree = await hfTree(c.repo, signal); } catch (e) { if (signal.aborted) throw e; if (!e.status) net++; tried.push(c.repo + ' (' + (e.status ? 'http ' + e.status : 'network') + ')'); continue; }
      const f = pickFile(kind, tree, c.dir, opt.anySize === true);   // anySize: tests only
      if (!f) { tried.push(c.repo + ' (no matching file)'); continue; }
      const url = hfUrl(c.repo, f.path);
      if (!(await probeUrl(url, signal))) { tried.push(c.repo + '/' + f.path + ' (download refused)'); continue; }
      return { key: kind, label: src.label, repo: c.repo, path: f.path, url, size: f.size, sha256: f.sha256, local: path.basename(f.path) };
    }
    const e = new Error((net === src.candidates.length ? 'offline:' : 'not-found:') + kind + ': ' + tried.join('; '));
    e.code = net === src.candidates.length ? 'offline' : 'not-found'; e.kind = kind;
    throw e;
  }

  async function discoverEngine(variant, signal) {
    const { json } = await getJson(opt.ghApi + '/repos/' + opt.ghRepo + '/releases/latest', signal);
    const a = pickReleaseAsset(json, platform, variant);
    if (!a) {
      const e = new Error('not-found:engine-' + variant + ': no release asset for ' + platform + ' in ' + (json && json.tag_name));
      e.code = 'not-found'; e.kind = 'engine'; throw e;
    }
    const item = { key: 'engine', label: 'מנוע stable-diffusion.cpp (' + (variant === 'cpu' ? 'מעבד' : variant === 'cuda' ? 'NVIDIA CUDA' : 'כרטיס מסך') + ')', url: a.url, size: a.size, sha256: a.sha256, local: a.name, tag: a.tag, variant };
    if (variant === 'cuda') {
      const rt = pickReleaseAsset(json, platform, 'cudart');
      if (!rt) { const e = new Error('not-found:cudart: no CUDA runtime in ' + (json && json.tag_name)); e.code = 'not-found'; e.kind = 'engine'; throw e; }
      item.runtime = { key: 'cudart', label: 'ספריות NVIDIA CUDA', url: rt.url, size: rt.size, sha256: rt.sha256, local: rt.name };
    }
    return item;
  }

  // Resumable download into downloads/<name>.part, then verified (size, sha256 when known) and moved to dest.
  async function download(item, dest, signal, onBytes) {
    await fsp.mkdir(P.downloads, { recursive: true });
    const part = path.join(P.downloads, path.basename(dest) + '.part');
    let have = 0;
    try { have = (await fsp.stat(part)).size; } catch { have = 0; }
    if (item.size && have > item.size) { await fsp.rm(part, { force: true }); have = 0; }
    let hash = crypto.createHash('sha256');
    if (have > 0) {
      // the hash has to cover the bytes already on disk
      await new Promise((ok, bad) => { fs.createReadStream(part).on('data', (d) => hash.update(d)).on('end', ok).on('error', bad); });
    }
    onBytes(have);
    if (!item.size || have < item.size) {
      const headers = { 'User-Agent': 'FrameStudio-Desktop' };
      if (have > 0) headers.Range = 'bytes=' + have + '-';
      const r = await doFetch(item.url, { headers, signal, redirect: 'follow' });
      if (r.status === 200 && have > 0) {
        // the server ignored the Range: this answer is the whole file, start the part over
        have = 0; hash = crypto.createHash('sha256'); onBytes(0);
      }
      if (r.status !== 200 && r.status !== 206) {
        try { if (r.body && r.body.cancel) await r.body.cancel(); } catch { /* ignore */ }
        const e = new Error('http-' + r.status + ' ' + item.url); e.status = r.status; throw e;
      }
      if (r.status === 206) {
        const cr = r.headers.get('content-range') || '';
        const m = /bytes\s+(\d+)-/.exec(cr);
        if (m && Number(m[1]) !== have) throw new Error('bad content-range ' + cr);
      }
      const out = fs.createWriteStream(part, { flags: have > 0 ? 'a' : 'w' });
      const done = new Promise((ok, bad) => { out.on('finish', ok); out.on('error', bad); });
      try {
        const reader = r.body.getReader();
        for (;;) {
          const { done: end, value } = await reader.read();
          if (end) break;
          const chunk = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
          hash.update(chunk); have += chunk.length; onBytes(have);
          if (item.size && have > item.size) throw new Error('more data than expected for ' + item.local);
          if (!out.write(chunk)) await new Promise((ok) => out.once('drain', ok));
        }
      } finally { out.end(); await done.catch(() => {}); }
    }
    const st = await fsp.stat(part);
    if (item.size && st.size !== item.size) throw new Error('size mismatch for ' + item.local + ': ' + st.size + ' != ' + item.size);
    if (item.sha256) {
      const got = hash.digest('hex');
      if (got !== item.sha256) { await fsp.rm(part, { force: true }); throw new Error('sha256 mismatch for ' + item.local); }
    }
    await fsp.mkdir(path.dirname(dest), { recursive: true });
    await fsp.rm(dest, { force: true });
    await fsp.rename(part, dest);
    return st.size;
  }

  function runQuiet(bin, args, ms) {
    return new Promise((resolve) => {
      execFile(bin, args, { cwd: path.dirname(bin), windowsHide: true, timeout: ms || 20000, maxBuffer: 1 << 20 }, (err, stdout, stderr) => {
        resolve({ code: err ? (typeof err.code === 'number' ? err.code : -1) : 0, out: String(stdout || '') + String(stderr || '') });
      });
    });
  }

  // After installing the Vulkan build: does it see a GPU? `--list-devices` prints "name<TAB>description" per device.
  async function probeVulkan(bin) {
    const r = await runQuiet(bin, ['--list-devices'], 30000);
    if (/unknown argument|invalid argument|unrecognized/i.test(r.out)) return { ok: true, unknown: true, out: r.out };   // older build: can't tell
    if (r.code !== 0) return { ok: false, out: r.out };
    const lines = r.out.split(/\r?\n/);
    const ok = lines.some((l) => /^(vulkan|cuda|rocm|metal)\d*\t/i.test(l)) ||
      (/vulkan/i.test(r.out) && !/no vulkan devices|vulkan.*(not found|failed|error)/i.test(r.out));
    return { ok, out: r.out };
  }

  async function installEngine(variant, signal, report) {
    const item = await discoverEngine(variant, signal);
    report.add(item);
    const zip = path.join(P.downloads, path.basename(item.local));
    await download(item, zip, signal, (b) => report.bytes(item.key, b));
    report.phase('extract', item.key);
    const tmp = path.join(root, 'engine.new');
    await fsp.rm(tmp, { recursive: true, force: true });
    await extractZip(zip, tmp);
    const bin = findBinary(tmp, platform);
    if (!bin) throw new Error('engine: sd-cli not found in ' + item.local);
    if (item.runtime) {
      // NVIDIA's runtime DLLs go next to sd-cli, where Windows looks for them first
      report.add(item.runtime);
      const rz = path.join(P.downloads, path.basename(item.runtime.local));
      report.phase('download', 'cudart');
      await download(item.runtime, rz, signal, (b) => report.bytes('cudart', b));
      report.phase('extract', 'cudart');
      const rtmp = path.join(root, 'cudart.new');
      await fsp.rm(rtmp, { recursive: true, force: true });
      await extractZip(rz, rtmp);
      for (const f of await fsp.readdir(rtmp)) await fsp.rename(path.join(rtmp, f), path.join(path.dirname(bin), f));
      await fsp.rm(rtmp, { recursive: true, force: true });
      await fsp.rm(rz, { force: true });
    }
    if (platform !== 'win32') await fsp.chmod(bin, 0o755).catch(() => {});
    await fsp.rm(P.engine, { recursive: true, force: true });
    await fsp.rename(tmp, P.engine);
    await fsp.rm(zip, { force: true });
    return { variant, tag: item.tag, asset: item.local, bin: path.relative(tmp, bin) };
  }

  async function install(onProgress, o) {
    if (installing) throw Object.assign(new Error('already installing'), { code: 'busy' });
    if (current) throw Object.assign(new Error('a picture is being made'), { code: 'busy' });
    await stopServer();
    const want = o && ['cpu', 'vulkan', 'cuda'].includes(o.variant) ? o.variant : '';
    const ctl = new AbortController();
    installing = { ctl, cancelled: false, progress: { phase: 'plan', files: [], done: 0, total: 0 } };
    lastError = '';
    const prog = installing.progress;
    let lastEmit = 0;
    const emit = (force) => {
      const now = Date.now();
      if (!force && now - lastEmit < 250) return;
      lastEmit = now;
      prog.done = prog.files.reduce((s, f) => s + f.done, 0);
      prog.total = prog.files.reduce((s, f) => s + (f.total || 0), 0);
      try { onProgress && onProgress(JSON.parse(JSON.stringify(prog))); } catch { /* renderer gone */ }
    };
    const report = {
      add(item) { if (!prog.files.find((f) => f.key === item.key)) prog.files.push({ key: item.key, label: item.label, total: item.size || 0, done: 0, name: item.local }); emit(true); },
      bytes(key, b) { const f = prog.files.find((x) => x.key === key); if (f) f.done = b; emit(false); },
      phase(p, key) { prog.phase = p; prog.current = key || ''; emit(true); },
    };
    const signal = ctl.signal;
    try {
      await fsp.mkdir(P.models, { recursive: true });
      const old = readManifest();
      // 1. plan: find every file first, so a missing file is reported before gigabytes are downloaded
      report.phase('plan');
      const found = {};
      for (const k of ['diffusion', 'llm', 'vae']) {
        const prev = old && old.files[k];
        if (prev && fs.existsSync(path.join(P.models, path.basename(prev.local))) && fs.statSync(path.join(P.models, path.basename(prev.local))).size === prev.size) {
          found[k] = Object.assign({ key: k, label: SOURCES[k].label, keep: true }, prev);
        } else found[k] = await discoverModel(k, signal);
      }
      const variant = want || (old && old.engine && old.engine.variant) || (platform === 'darwin' ? 'cpu' : 'vulkan');
      // the engine stays when it is there and no other build was asked for (e.g. only a model file went missing)
      const keepEngine = !!(!want && old && old.engine && old.engine.bin && fs.existsSync(path.join(P.engine, old.engine.bin)));
      for (const k of ['diffusion', 'llm', 'vae']) report.add(found[k]);
      for (const k of ['diffusion', 'llm', 'vae']) if (found[k].keep) report.bytes(k, found[k].size);

      // disk space: everything still to download + 1 GB slack
      const need = ['diffusion', 'llm', 'vae'].reduce((s, k) => s + (found[k].keep ? 0 : found[k].size || 0), 0) + 1e9 + (keepEngine ? 0 : 3e8);
      if (fsp.statfs) {
        try {
          const sf = await fsp.statfs(root);
          const free = Number(sf.bavail) * Number(sf.bsize);
          if (free && free < need) throw Object.assign(new Error('disk-full: need ' + Math.ceil(need / 1e9) + ' GB, free ' + (free / 1e9).toFixed(1) + ' GB'), { code: 'disk-full' });
        } catch (e) { if (e.code === 'disk-full') throw e; }
      }

      // 2. engine
      let engine = old && old.engine;
      if (!keepEngine) {
        report.phase('download', 'engine');
        engine = await installEngine(variant, signal, report);
        // NVIDIA (CUDA) that does not see the card (an old driver, no NVIDIA card): the general graphics card build instead
        if (engine.variant === 'cuda') {
          report.phase('probe', 'engine');
          const pr = await probeVulkan(path.join(P.engine, engine.bin));
          if (!pr.ok || (!pr.unknown && !/cuda/i.test(pr.out))) {
            log('local-ai: the CUDA build saw no NVIDIA card, installing the Vulkan build: ' + pr.out.slice(-400));
            prog.files = prog.files.filter((f) => f.key !== 'engine' && f.key !== 'cudart');
            engine = await installEngine('vulkan', signal, report);
            engine.cudaFellBack = true;
          } else engine.gpuSeen = !pr.unknown;
        }
        if (engine.variant === 'vulkan' && platform !== 'darwin') {
          report.phase('probe', 'engine');
          const pr = await probeVulkan(path.join(P.engine, engine.bin));
          if (!pr.ok && !want) {
            log('local-ai: vulkan probe failed, installing the CPU build: ' + pr.out.slice(-400));
            prog.files = prog.files.filter((f) => f.key !== 'engine');
            engine = await installEngine('cpu', signal, report);
            engine.fellBack = true;
          } else engine.gpuSeen = pr.ok && !pr.unknown;
        }
      }

      // 3. models
      const files = {};
      for (const k of ['diffusion', 'llm', 'vae']) {
        const f = found[k];
        if (!f.keep) {
          report.phase('download', k);
          await download(f, path.join(P.models, f.local), signal, (b) => report.bytes(k, b));
        }
        files[k] = { repo: f.repo, path: f.path, size: f.size || fs.statSync(path.join(P.models, f.local)).size, sha256: f.sha256 || '', local: f.local };
      }
      // models of an earlier install that are not used any more
      if (old) for (const k of Object.keys(old.files)) {
        if (files[k] && files[k].local !== old.files[k].local) await fsp.rm(path.join(P.models, path.basename(old.files[k].local)), { force: true });
      }
      const manifest = { version: MANIFEST_VERSION, model: MODEL_ID, engine, files, installedAt: new Date().toISOString() };
      if (old && old.fast) { manifest.fast = old.fast; manifest.fastAt = old.fastAt; }   // the fast model stays installed
      await fsp.writeFile(P.manifest + '.tmp', JSON.stringify(manifest, null, 2));
      await fsp.rename(P.manifest + '.tmp', P.manifest);
      await fsp.rm(P.downloads, { recursive: true, force: true });
      report.phase('done');
      emit(true);
      return { ok: true, status: (installing = null, status()) };
    } catch (e) {
      const cancelled = installing && installing.cancelled;
      lastError = cancelled ? '' : String(e && e.message || e);
      log('local-ai install: ' + (cancelled ? 'cancelled' : lastError));
      installing = null;
      return { ok: false, error: cancelled ? 'cancelled' : e && e.code === 'not-found' ? 'not-found' : e && e.code === 'disk-full' ? 'disk-full' : e && e.code === 'offline' ? 'offline' : e && !e.status && /fetch failed|ENOTFOUND|EAI_AGAIN|ECONN|ETIMEDOUT|network|ERR_INTERNET|ERR_NAME/i.test(String(e.message) + ' ' + String(e.cause && e.cause.code)) ? 'offline' : 'install-failed', detail: lastError, status: status() };
    }
  }

  // ⚡ the fast model: the engine (when it is not there yet) and one file; the FLUX files are not needed and are kept as they are
  async function installFast(onProgress) {
    if (installing) throw Object.assign(new Error('already installing'), { code: 'busy' });
    if (current) throw Object.assign(new Error('a picture is being made'), { code: 'busy' });
    await stopServer();
    const ctl = new AbortController();
    installing = { ctl, cancelled: false, fast: true, progress: { phase: 'plan', files: [], done: 0, total: 0, fast: true } };
    lastError = '';
    const prog = installing.progress;
    let lastEmit = 0;
    const emit = (force) => {
      const now = Date.now(); if (!force && now - lastEmit < 250) return; lastEmit = now;
      prog.done = prog.files.reduce((s, f) => s + f.done, 0); prog.total = prog.files.reduce((s, f) => s + (f.total || 0), 0);
      try { onProgress && onProgress(JSON.parse(JSON.stringify(prog))); } catch { /* renderer gone */ }
    };
    const report = {
      add(item) { if (!prog.files.find((f) => f.key === item.key)) prog.files.push({ key: item.key, label: item.label, total: item.size || 0, done: 0, name: item.local }); emit(true); },
      bytes(key, b) { const f = prog.files.find((x) => x.key === key); if (f) f.done = b; emit(false); },
      phase(p, key) { prog.phase = p; prog.current = key || ''; emit(true); },
    };
    const signal = ctl.signal;
    try {
      await fsp.mkdir(P.models, { recursive: true });
      const old = readManifest();
      report.phase('plan');
      const prev = old && old.fast;
      const have = prev && fs.existsSync(path.join(P.models, path.basename(prev.local))) && fs.statSync(path.join(P.models, path.basename(prev.local))).size === prev.size;
      const f = have ? Object.assign({ key: 'fast', label: SOURCES.fast.label, keep: true }, prev) : await discoverModel('fast', signal);
      const keepEngine = !!(old && old.engine && old.engine.bin && fs.existsSync(path.join(P.engine, old.engine.bin)));
      report.add(f); if (f.keep) report.bytes('fast', f.size);
      const need = (f.keep ? 0 : f.size || 0) + 1e9 + (keepEngine ? 0 : 3e8);
      if (fsp.statfs) {
        try {
          const sf = await fsp.statfs(root); const free = Number(sf.bavail) * Number(sf.bsize);
          if (free && free < need) throw Object.assign(new Error('disk-full: need ' + Math.ceil(need / 1e9) + ' GB, free ' + (free / 1e9).toFixed(1) + ' GB'), { code: 'disk-full' });
        } catch (e) { if (e.code === 'disk-full') throw e; }
      }
      let engine = old && old.engine;
      if (!keepEngine) {
        report.phase('download', 'engine');
        engine = await installEngine(platform === 'darwin' ? 'cpu' : 'vulkan', signal, report);
        if (engine.variant === 'vulkan' && platform !== 'darwin') {
          report.phase('probe', 'engine');
          const pr = await probeVulkan(path.join(P.engine, engine.bin));
          if (!pr.ok) { prog.files = prog.files.filter((x) => x.key !== 'engine'); engine = await installEngine('cpu', signal, report); engine.fellBack = true; }
          else engine.gpuSeen = !pr.unknown;
        }
      }
      if (!f.keep) { report.phase('download', 'fast'); await download(f, path.join(P.models, f.local), signal, (b) => report.bytes('fast', b)); }
      const fast = { repo: f.repo, path: f.path, size: f.size || fs.statSync(path.join(P.models, f.local)).size, sha256: f.sha256 || '', local: f.local };
      const manifest = Object.assign({ version: MANIFEST_VERSION, model: MODEL_ID, files: {} }, old || {}, { engine, fast, fastAt: new Date().toISOString() });
      await fsp.writeFile(P.manifest + '.tmp', JSON.stringify(manifest, null, 2));
      await fsp.rename(P.manifest + '.tmp', P.manifest);
      await fsp.rm(P.downloads, { recursive: true, force: true });
      report.phase('done'); emit(true);
      return { ok: true, status: (installing = null, status()) };
    } catch (e) {
      const cancelled = installing && installing.cancelled;
      lastError = cancelled ? '' : String(e && e.message || e);
      log('local-ai fast install: ' + (cancelled ? 'cancelled' : lastError));
      installing = null;
      return { ok: false, error: cancelled ? 'cancelled' : e && ['not-found', 'disk-full', 'offline'].includes(e.code) ? e.code : 'install-failed', detail: lastError };
    }
  }
  // only the fast model's file goes; the engine and the FLUX files stay
  async function removeFast() {
    const m = readManifest(); if (!m || !m.fast) return { ok: true, status: status() };
    await stopServer();
    await fsp.rm(path.join(P.models, path.basename(m.fast.local)), { force: true });
    delete m.fast; delete m.fastAt;
    await fsp.writeFile(P.manifest + '.tmp', JSON.stringify(m, null, 2)); await fsp.rename(P.manifest + '.tmp', P.manifest);
    return { ok: true, status: status() };
  }

  function cancelInstall() {
    if (!installing) return false;
    installing.cancelled = true;
    installing.ctl.abort();
    return true;
  }

  async function remove() {
    cancelInstall();
    cancel();
    for (let i = 0; i < 40 && (installing || current); i++) await new Promise((r) => setTimeout(r, 100));
    await stopServer();
    await fsp.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    lastError = '';
    return status();
  }

  // ---------- running
  let faOk = true;
  function setGpuHint(g) { gpuHint = g && typeof g === 'object' ? { name: String(g.name || ''), vramMB: Number(g.vramMB) || 0 } : null; }

  function cliArgs(m, input, flags, out, ref) {
    return flags.fastFile
      ? buildFastArgs(flags.fastFile, input, { out, ref, q8: flags.q8, offload: flags.offload, clipCpu: flags.clipCpu, vaeTiling: flags.vaeTiling, fa: flags.fa, maxVram: flags.maxVram })
      : buildArgs({ diffusion: modelPath('diffusion', m), llm: modelPath('llm', m), vae: modelPath('vae', m) }, input, { out, ref, offload: flags.offload, clipCpu: flags.clipCpu, vaeTiling: flags.vaeTiling, fa: flags.fa, maxVram: flags.maxVram, stream: flags.stream });
  }

  // ---------- keeping the model loaded between pictures
  // sd-cli reads the whole model from the disk for every picture (most of the time of a picture at an event). The engine's
  // server keeps it loaded: started with the first local picture, the same placement flags, and stopped after
  // SERVER_IDLE_MS without a picture, when the model or the flags change, before an install or a removal, and when the
  // program closes. Only the studio's own process talks to it: 127.0.0.1, a random port and a random key.
  // Anything that goes wrong with it (an older engine without the API, a failed picture) -> that picture again with sd-cli,
  // and after two failures sd-cli only, for the rest of the session.
  let srv = null;                       // { child, port, token, key, tail, exited }
  let serverOff = opt.server === false, serverFails = 0, idleTimer = null;
  const serverIdleMs = opt.serverIdleMs || SERVER_IDLE_MS;

  function serverBin(bin) {
    const f = path.join(path.dirname(bin), platform === 'win32' ? 'sd-server.exe' : 'sd-server');
    return fs.existsSync(f) ? f : '';
  }

  function freePort() {
    return new Promise((resolve, reject) => {
      const t = net.createServer();
      t.unref();
      t.on('error', reject);
      t.listen(0, '127.0.0.1', () => { const { port } = t.address(); t.close(() => resolve(port)); });
    });
  }

  function api(s, method, p, body, ms) {
    return new Promise((resolve, reject) => {
      const data = body ? Buffer.from(JSON.stringify(body)) : null;
      const headers = { Authorization: 'Bearer ' + s.token };
      if (data) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = data.length; }
      const req = http.request({ host: '127.0.0.1', port: s.port, path: p, method, headers, timeout: ms || 30000, agent: false }, (res) => {
        const ch = [];
        res.on('data', (c) => ch.push(c));
        res.on('end', () => {
          let json = null;
          try { json = JSON.parse(Buffer.concat(ch).toString('utf8')); } catch { /* not JSON */ }
          resolve({ status: res.statusCode, json });
        });
        res.on('error', reject);
      });
      req.on('timeout', () => req.destroy(new Error('timeout')));
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const keyFile = path.join(root, 'server.key');

  function stopServer() {
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    const s = srv; srv = null;
    try { fs.rmSync(keyFile, { force: true }); } catch { /* gone */ }
    if (!s || s.exited) return Promise.resolve(false);
    return new Promise((resolve) => {
      const done = () => { clearTimeout(t); resolve(true); };
      const t = setTimeout(() => { try { s.child.kill('SIGKILL'); } catch { /* gone */ } resolve(true); }, 5000);
      if (t.unref) t.unref();
      s.child.once('exit', done);
      try { s.child.kill(); } catch { done(); }
    });
  }

  function armIdle() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { idleTimer = null; if (!current) stopServer(); else armIdle(); }, serverIdleMs);
    if (idleTimer.unref) idleTimer.unref();
  }

  async function startServer(sbin, args, key) {
    await stopServer();
    const port = await freePort();
    const token = crypto.randomBytes(24).toString('hex');
    fs.mkdirSync(root, { recursive: true });
    fs.writeFileSync(keyFile, token + '\n', { mode: 0o600 });
    const all = args.concat(['--listen-ip', '127.0.0.1', '--listen-port', String(port), '--api-key-file', keyFile]);
    let child;
    try {
      child = spawn(sbin, all, { cwd: path.dirname(sbin), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], shell: false });
    } catch (e) {
      try { fs.rmSync(keyFile, { force: true }); } catch { /* gone */ }
      return { error: String(e.message || e) };
    }
    const s = { child, port, token, key, tail: '', exited: false };
    const onData = (d) => { s.tail = (s.tail + d.toString('utf8')).slice(-6000); };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', (e) => { s.exited = true; s.tail += '\n' + String(e.message || e); if (srv === s) srv = null; });
    child.on('exit', () => { s.exited = true; if (srv === s) srv = null; });
    srv = s;
    const t0 = Date.now();
    let why = 'no answer';
    while (Date.now() - t0 < (opt.serverStartMs || SERVER_START_MS)) {
      if (s.exited) { why = 'exited'; break; }
      const r = await api(s, 'GET', '/sdcpp/v1/capabilities', null, 5000).catch(() => null);
      if (r && r.status === 200) { try { fs.rmSync(keyFile, { force: true }); } catch { /* read already */ } return { s }; }
      if (r && r.status === 404) { why = 'no-api'; break; }   // an older engine without the native API
      await sleep(200);
    }
    const tail = s.tail;
    await stopServer();
    return { error: why, detail: tail.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').split(/[\r\n]+/).filter((l) => l.trim()).slice(-6).join('\n') };
  }

  async function runOnServer(sbin, m, input, onProgress, flags) {
    const t0 = Date.now();
    const sargs = serverArgs(cliArgs(m, input, flags, 'out.png', 'in.png'));
    const key = JSON.stringify([sbin, sargs]);
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    const job = { child: null, cancelled: false, timedOut: false, server: null };
    current = job;
    try {
      let s = srv && srv.key === key && !srv.exited ? srv : null;
      const warmStart = !!s;
      if (!s) {
        const st = await startServer(sbin, sargs, key);
        if (!st.s) return { ok: false, error: 'server-unavailable', detail: st.error + (st.detail ? '\n' + st.detail : '') };
        s = st.s;
      }
      if (job.cancelled) return { ok: false, error: 'cancelled' };
      const sub = await api(s, 'POST', '/sdcpp/v1/img_gen', serverBody(input, !!flags.fastFile), 60000).catch((e) => ({ status: 0, err: e }));
      if (sub.status !== 202 && sub.status !== 200 || !sub.json || !sub.json.id) {
        return { ok: false, error: sub.status === 400 || sub.status === 404 ? 'server-unavailable' : 'local-failed', detail: 'submit ' + sub.status + ' ' + JSON.stringify(sub.json || String(sub.err || '')).slice(0, 300) };
      }
      const id = encodeURIComponent(String(sub.json.id));
      job.server = { s, id };
      let pct = 1;
      for (;;) {
        await sleep(300);
        if (job.cancelled) { api(s, 'POST', '/sdcpp/v1/jobs/' + id + '/cancel', null, 5000).catch(() => {}); return { ok: false, error: 'cancelled' }; }
        if (Date.now() - t0 > (opt.timeoutMs || RUN_TIMEOUT_MS)) { job.timedOut = true; await stopServer(); return { ok: false, error: 'timeout' }; }
        if (s.exited) return { ok: false, error: 'local-failed', detail: 'server stopped\n' + s.tail.slice(-1500), gpu: /out of memory|ErrorOutOfDeviceMemory|VK_ERROR|failed to allocate|cudaMalloc|not enough memory/i.test(s.tail) };
        const r = await api(s, 'GET', '/sdcpp/v1/jobs/' + id, null, 60000).catch(() => null);
        if (!r || !r.json) continue;
        const j = r.json;
        const np = serverPct(j.progress, pct);
        if (np !== pct) { pct = np; try { onProgress && onProgress({ pct, phase: j.progress && j.progress.stage === 'sampling' ? 'sample' : 'load' }); } catch { /* ignore */ } }
        if (j.status === 'completed') {
          const img = j.result && Array.isArray(j.result.images) && j.result.images[0] && j.result.images[0].b64_json;
          const png = img ? Buffer.from(String(img), 'base64') : null;
          if (png && png.length > 8 && png.readUInt32BE(0) === 0x89504e47) {
            return { ok: true, image: png.toString('base64'), mime: 'image/png', ms: Date.now() - t0, model: flags.fastFile ? 'dreamshaper-xl-lightning' : MODEL_ID, seed: input.seed, kept: true, warm: warmStart };
          }
          return { ok: false, error: 'local-failed', detail: 'no image in the result' };
        }
        if (j.status === 'failed' || j.status === 'cancelled') {
          const msg = j.error ? String(j.error.message || j.error.code || '') : '';
          return { ok: false, error: j.status === 'cancelled' ? 'cancelled' : 'local-failed', detail: msg + '\n' + s.tail.slice(-1500) };
        }
      }
    } finally {
      if (current === job) current = null;
      if (srv) armIdle();
    }
  }

  async function runOnce(bin, m, input, onProgress, flags) {
    const sbin = !serverOff && serverBin(bin);
    if (sbin) {
      const r = await runOnServer(sbin, m, input, onProgress, flags);
      if (r.ok || r.error === 'cancelled' || r.error === 'timeout') return r;
      serverFails++;
      if (r.error === 'server-unavailable' || serverFails >= 2) serverOff = true;
      log('local-ai server: ' + r.error + ' ' + String(r.detail || '').slice(0, 400));
      await stopServer();   // its memory back before sd-cli loads the model on its own
    }
    return runCli(bin, m, input, onProgress, flags);
  }

  function runCli(bin, m, input, onProgress, flags) {
    return new Promise((resolve) => {
      const t0 = Date.now();
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-local-ai-'));
      const out = path.join(dir, 'out.png');
      const ref = input.image ? path.join(dir, 'in' + input.ext) : '';
      if (ref) fs.writeFileSync(ref, input.image);
      const args = cliArgs(m, input, flags, out, ref);
      // photo-to-photo re-draws only part of the steps (6 × 0.6 → 4 shown by the engine)
      const feed = createProgressParser(flags.fastFile ? (input.mode === 'restyle' ? Math.ceil(FAST.steps * Number(FAST.strength)) : FAST.steps) : STEPS);
      let tail = '', head = '';
      let child;
      try {
        child = spawn(bin, args, { cwd: path.dirname(bin), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], shell: false });
      } catch (e) {
        fs.rmSync(dir, { recursive: true, force: true });
        return resolve({ ok: false, error: 'local-failed', detail: String(e.message || e) });
      }
      const job = { child, cancelled: false, timedOut: false };
      current = job;
      const timer = setTimeout(() => { job.timedOut = true; try { child.kill(); } catch { /* gone */ } }, opt.timeoutMs || RUN_TIMEOUT_MS);
      const onData = (d) => {
        const s = d.toString('utf8');
        tail = (tail + s).slice(-6000);
        if (head.length < 3000) head = (head + s).slice(0, 3000);   // an argument error is printed first, before the long usage text
        const p = feed(s);
        if (p) { try { onProgress && onProgress(p); } catch { /* ignore */ } }
      };
      child.stdout.on('data', onData);
      child.stderr.on('data', onData);
      let finished = false;
      const finish = (code, err) => {
        if (finished) return; finished = true;
        clearTimeout(timer);
        if (current === job) current = null;
        let res;
        if (job.cancelled) res = { ok: false, error: 'cancelled' };
        else if (job.timedOut) res = { ok: false, error: 'timeout' };
        else {
          let png = null;
          try { png = fs.readFileSync(out); } catch { png = null; }
          if (code === 0 && png && png.length > 8 && png.readUInt32BE(0) === 0x89504e47) {
            res = { ok: true, image: png.toString('base64'), mime: 'image/png', ms: Date.now() - t0, model: flags.fastFile ? 'dreamshaper-xl-lightning' : MODEL_ID, seed: input.seed };
          } else {
            const clean = tail.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').split(/[\r\n]+/).filter((l) => l.trim() && !/\d+\/\d+\s*-\s*[\d.]+/.test(l)).slice(-8).join('\n');
            res = { ok: false, error: 'local-failed', detail: (err ? String(err.message || err) + '\n' : '') + clean, code };
            // the engine refused an argument (it then prints its whole usage): which one, from the start of the output
            const all = (head + '\n' + tail).replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
            const bad = /(?:unknown|invalid|unrecognized)\s+(?:argument|option)[:\s'"]*(--?[\w-]+)/i.exec(all);
            if (bad || /^usage:|\busage:/im.test(all) || /--vae-tile-size/.test(clean)) {
              res.argError = bad ? bad[1] : true;
              const line = (all.split(/[\r\n]+/).find((l) => /error|unknown|invalid|unrecognized/i.test(l)) || '').trim();
              if (line) res.detail = line + '\n' + res.detail;
            }
            if (/out of memory|ErrorOutOfDeviceMemory|VK_ERROR|alloc(ate)?.*fail|failed to allocate|cudaMalloc|ggml_vulkan|capacity check|workspace allocation|weight preparation|not enough memory/i.test(clean)) res.gpu = true;
          }
        }
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temp dir */ }
        resolve(res);
      };
      child.on('error', (e) => finish(-1, e));
      child.on('close', (code) => finish(code));
    });
  }

  let cutOk = true, streamOk = true, clipOk = true, slowOnly = false;   // the engine takes --max-vram / --stream-layers (false after a build refused one)
  function run(o, onProgress) {
    const input = validateRunInput(o);
    if (input.error) return Promise.resolve({ ok: false, error: input.error, detail: input.detail });
    const gen = generation;
    queued++;
    const p = queue.then(async () => {
      queued--;
      if (gen !== generation) return { ok: false, error: 'cancelled' };
      if (installing) return { ok: false, error: 'busy', detail: 'installing' };
      const m = readManifest();
      if (o.fast === true) return runFast(m, input, onProgress, gen);
      const chk = checkInstalled(m);
      if (!chk.ok) return { ok: false, error: 'not-installed', detail: chk.why };
      const cpu = m.engine.variant === 'cpu';
      const vram = gpuHint ? gpuHint.vramMB : 0;
      // weights ~5 GB: keep them in RAM and move them in as needed unless the card clearly has room
      // a card under 10 GB: the fast placement first (image model on the card, text encoder on the processor); everything in RAM
      // (--offload-to-cpu, slow) only after that ran out of memory on this computer (kept for the session in slowOnly)
      const small = !cpu && !(vram >= 10 * 1024);
      const flags = { offload: small && slowOnly, clipCpu: small && !slowOnly && clipOk, vaeTiling: !cpu && !(vram >= 8 * 1024), fa: !cpu && faOk };
      // a memory budget below the card's size (2 GB kept for the driver and the engine's own context), as unsloth does
      const budget = vram > 0 ? Math.max(1, Math.floor((vram / 1024 - 2) * 100) / 100) : -1;
      if (!cpu && cutOk) { flags.maxVram = budget; flags.stream = streamOk; }
      try { onProgress && onProgress({ pct: 1, phase: 'start' }); } catch { /* ignore */ }
      let r = await runOnce(chk.bin, m, input, onProgress, flags);
      if (!r.ok && flags.fa && r.error === 'local-failed' && gen === generation && !r.gpu && /diffusion-fa|unknown (argument|option)|invalid (argument|option)|unrecognized/i.test(r.detail || '')) {
        // this engine build does not take flash attention: off from now on, and once more without it
        faOk = false;
        flags.fa = false;
        r = await runOnce(chk.bin, m, input, onProgress, flags);
      }
      // an engine build that does not know --stream-layers or --max-vram: without it from now on (the named one, or the
      // newer one first when the engine did not say which), and once more
      for (let k = 0; k < 2 && !r.ok && r.argError && gen === generation; k++) {
        const name = typeof r.argError === 'string' ? r.argError : '';
        if (flags.clipCpu && /clip-on-cpu/.test(name)) { clipOk = false; delete flags.clipCpu; }
        else if (flags.stream && (!name || /stream-layers/.test(name))) { streamOk = false; delete flags.stream; }
        else if (flags.maxVram != null && (!name || /max-vram|^-\d/.test(name))) { cutOk = false; delete flags.maxVram; delete flags.stream; }
        else break;
        r = await runOnce(chk.bin, m, input, onProgress, flags);
      }
      if (!r.ok && r.gpu && flags.clipCpu && gen === generation) {
        // the fast placement does not fit this card: the slow one from now on, and once more with it
        slowOnly = true;
        r = await runOnce(chk.bin, m, input, onProgress, { offload: true, vaeTiling: true, fa: flags.fa, maxVram: flags.maxVram, stream: flags.stream });
      }
      // ran out of video memory: again with everything that saves VRAM and a smaller budget (3/4, then 1/2 of it)
      for (const scale of [0.75, 0.5]) {
        if (r.ok || !r.gpu || gen !== generation) break;
        const b = cutOk ? (budget > 0 ? Math.max(1, Math.floor(budget * scale * 100) / 100) : -1) : undefined;
        r = await runOnce(chk.bin, m, input, onProgress, { offload: true, vaeTiling: true, fa: flags.fa, maxVram: b, stream: cutOk && streamOk });
      }
      if (!r.ok && r.error === 'local-failed' && m.engine.variant === 'vulkan') r.suggestCpu = true;
      if (!r.ok && r.error === 'local-failed' && m.engine.variant === 'cuda') r.suggestGeneral = true;   // NVIDIA build failed: the general one
      return r;
    });
    queue = p.catch(() => {});
    return p;
  }

  // ⚡ the fast model: 8-bit weights and the text encoders on the processor on a card under 10 GB; out of memory → again with
  // everything in RAM (slower, still far faster than FLUX)
  async function runFast(m, input, onProgress, gen) {
    const fc = checkFast(m);
    if (!fc.ok) return { ok: false, error: 'not-installed', detail: 'fast-missing' };
    const cpu = m.engine.variant === 'cpu', vram = gpuHint ? gpuHint.vramMB : 0, small = !cpu && !(vram >= 10 * 1024);
    const budget = vram > 0 ? Math.max(1, Math.floor((vram / 1024 - 1.5) * 100) / 100) : -1;
    const flags = { fastFile: fc.file, q8: small, clipCpu: small && clipOk, vaeTiling: !cpu && !(vram >= 8 * 1024), fa: !cpu && faOk };
    if (!cpu && cutOk) flags.maxVram = budget;
    try { onProgress && onProgress({ pct: 1, phase: 'start' }); } catch { /* ignore */ }
    let r = await runOnce(fc.bin, m, input, onProgress, flags);
    for (let k = 0; k < 3 && !r.ok && r.argError && gen === generation; k++) {
      const name = typeof r.argError === 'string' ? r.argError : '';
      if (flags.fa && /diffusion-fa/.test(name)) { faOk = false; delete flags.fa; }
      else if (flags.clipCpu && /clip-on-cpu/.test(name)) { clipOk = false; delete flags.clipCpu; }
      else if (flags.maxVram != null && (!name || /max-vram/.test(name))) { cutOk = false; delete flags.maxVram; }
      else if (flags.q8 && /type/.test(name)) delete flags.q8;
      else break;
      r = await runOnce(fc.bin, m, input, onProgress, flags);
    }
    if (!r.ok && r.gpu && gen === generation) r = await runOnce(fc.bin, m, input, onProgress, Object.assign({}, flags, { offload: true, vaeTiling: true, clipCpu: false, maxVram: flags.maxVram != null && budget > 0 ? Math.max(1, Math.floor(budget * 0.6 * 100) / 100) : flags.maxVram }));
    if (!r.ok && r.error === 'local-failed' && m.engine.variant === 'vulkan') r.suggestCpu = true;
      if (!r.ok && r.error === 'local-failed' && m.engine.variant === 'cuda') r.suggestGeneral = true;   // NVIDIA build failed: the general one
    return r;
  }

  function cancel() {
    generation++;
    if (current) {
      current.cancelled = true;
      if (current.child) { try { current.child.kill(); } catch { /* gone */ } }
      if (current.server) { const { s, id } = current.server; api(s, 'POST', '/sdcpp/v1/jobs/' + id + '/cancel', null, 5000).catch(() => {}); }
      return true;
    }
    return false;
  }

  // the loaded model out of memory now (the panel's button; also before installs and removals)
  async function release() { const was = await stopServer(); return { ok: true, released: was }; }

  function shutdown() { cancelInstall(); cancel(); stopServer(); }

  // Warm-up: the engine starts again for every picture and reads several GB of model from the disk each time. Reading the
  // files once, slowly, in the background puts them in the operating system's file cache, so the next loads come from
  // memory. Only when the computer has room for them (RAM at least 1.6x the model files), never while a picture runs,
  // and in 4 MB steps with a pause, so the computer stays responsive.
  let warming = null;
  function warm() {
    if (warming) return warming;
    const m = readManifest(); if (!checkInstalled(m).ok) return Promise.resolve({ ok: false, why: 'not-installed' });
    const files = ['diffusion', 'llm', 'vae'].map((k) => modelPath(k, m));
    let total = 0; for (const f of files) { try { total += fs.statSync(f).size; } catch { /* checked above */ } }
    if (os.totalmem() < total * 1.6) return Promise.resolve({ ok: false, why: 'ram' });
    const buf = Buffer.allocUnsafe(4 * 1024 * 1024);
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    warming = (async () => {
      let read = 0;
      for (const f of files) {
        let fd;
        try {
          fd = await fsp.open(f, 'r');
          for (;;) {
            if (current) await pause(2000);   // a picture is running: it reads the files itself
            const { bytesRead } = await fd.read(buf, 0, buf.length, null);
            if (!bytesRead) break;
            read += bytesRead; await pause(2);
          }
        } catch { /* a file that can't be read is simply not warmed */ } finally { if (fd) await fd.close().catch(() => {}); }
      }
      return { ok: true, bytes: read };
    })();
    warming.finally(() => { const t = setTimeout(() => { warming = null; }, 10 * 60 * 1000); if (t.unref) t.unref(); });
    return warming;
  }

  return { status, install, installFast, removeFast, cancelInstall, remove, run, cancel, release, shutdown, setGpuHint, warm, paths: P, _discoverModel: discoverModel, _discoverEngine: discoverEngine };
}

module.exports = {
  createEngine,
  // exported for tests
  pickFile, pickReleaseAsset, normalizeTree, quantRank, createProgressParser, validateRunInput, buildArgs, buildFastArgs, FAST, serverArgs, serverBody, serverPct,
  extractZip, findBinary, parseRegGpus, parseNvidiaSmi, speedFor, crc32, SOURCES, ASSET_PATTERNS, CUDART, MODEL_ID, STEPS,
};
