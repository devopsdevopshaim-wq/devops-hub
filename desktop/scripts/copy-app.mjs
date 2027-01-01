// Copies the studio site into desktop/app/devops-hub/ so main.js can serve it as
// https://devopsdevopshaim-wq.github.io/devops-hub/... from disk.
// Run from anywhere: node desktop/scripts/copy-app.mjs
import { cpSync, rmSync, mkdirSync, existsSync, statSync, readdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const desktop = join(here, '..');
const repo = join(desktop, '..');
const out = join(desktop, 'app', 'devops-hub');

// Paths (relative to frame-studio/) left out of the bundle. Missing files fall back to the network at runtime.
const SKIP = [
  'tools',            // build scripts of the site, not used by pages
  'sitemap.xml',
  'media/explainer.mp4',
  'media/promo',      // the promo films (videos/promo-src), ~96 MB with the vertical ones and the tutorial; streamed from the web
  'media/flyer',      // the A4 flyer (12 MB), for print, not used by the program
];

// The heavy files of each kind of work are not in the installer: parts.js downloads the ones the owner ticked, from this exact
// commit, checked by SHA-256. (Paths relative to frame-studio/. The engines of the big editor, models/pro, come from Hugging Face.)
const PARTS = {
  designer: [],
  clip: ['clip/models', 'clip/vendor', 'clip/assets', 'models/face-paint-512-v2.onnx'],
  booth: ['models/style', 'models/face-paint-512-v2.onnx'],
  guide: ['guide', 'media/guide'],
};
SKIP.push(...new Set(Object.values(PARTS).flat()));

// Files outside frame-studio/ that its pages reference via ../portfolio/...
const PORTFOLIO = ['api.json', 'js/failover.js', 'js/track.js', 'css/mobile.css'];

rmSync(join(desktop, 'app'), { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const src = join(repo, 'frame-studio');
if (!existsSync(join(src, 'studio.html'))) throw new Error('frame-studio/studio.html not found at ' + src);

cpSync(src, join(out, 'frame-studio'), {
  recursive: true,
  filter: (p) => {
    // the path below frame-studio/, written with "/". (On Windows relative() between the two paths cpSync passes could
    // come out as "..\..\D:\…" — a drive letter in another case — so nothing matched and every skipped file went in:
    // the installer carried the 96 MB of films. The part after the last "/frame-studio/" is the same on every system.)
    const norm = String(p).split(sep).join('/').replace(/\\/g, '/'), at = norm.toLowerCase().lastIndexOf('/frame-studio/');
    const rel = at >= 0 ? norm.slice(at + '/frame-studio/'.length) : (norm.toLowerCase().endsWith('/frame-studio') ? '' : relative(src, p).split(sep).join('/'));
    if (!rel) return true;
    return !SKIP.some((s) => rel === s || rel.startsWith(s + '/'));
  },
});

// the list of the parts: every file with its size, SHA-256 and where it comes from
{
  const code = readFileSync(join(src, 'designer', 'js', 'pro-worker.js'), 'utf8');
  const pro = [...code.matchAll(/\{ f: '([^']+)', u: '([^']+)', n: (\d+), sha: '([0-9a-f]{64})' \}/g)];
  if (pro.length !== 3) throw new Error('designer/js/pro-worker.js: 3 engines expected, found ' + pro.length);
  const git = (args, input) => execFileSync('git', args, { cwd: repo, input, maxBuffer: 1 << 30 });
  const commit = git(['rev-parse', 'HEAD']).toString().trim(), slug = process.env.GITHUB_REPOSITORY || 'devopsdevopshaim-wq/devops-hub';
  const parts = {}, url = (p) => p.split('/').map(encodeURIComponent).join('/');
  for (const [id, paths] of Object.entries(PARTS)) {
    const names = paths.length ? git(['ls-tree', '-r', '--name-only', '-z', 'HEAD', '--', ...paths.map((p) => 'frame-studio/' + p)]).toString().split('\0').filter(Boolean) : [];
    for (const p of paths) if (!names.some((n) => n === 'frame-studio/' + p || n.startsWith('frame-studio/' + p + '/'))) throw new Error('part ' + id + ': nothing in ' + p);
    // the bytes as the commit holds them (a Windows checkout may change line ends)
    const blob = names.length ? git(['cat-file', '--batch'], names.map((n) => 'HEAD:' + n + '\n').join('')) : Buffer.alloc(0); let at = 0;
    parts[id] = names.map((p) => {
      const e = blob.indexOf(10, at), n = +blob.subarray(at, e).toString().split(' ')[2], b = blob.subarray(e + 1, e + 1 + n); at = e + 2 + n;
      return { p, n, sha: createHash('sha256').update(b).digest('hex'), u: ['https://raw.githubusercontent.com/' + slug + '/' + commit + '/' + url(p), 'https://devopsdevopshaim-wq.github.io/devops-hub/' + url(p)] };
    });
  }
  parts.designer = pro.map(([, f, u, n, sha]) => ({ p: 'frame-studio/models/pro/' + f, n: +n, sha, u: ['https://huggingface.co/' + u] }));
  writeFileSync(join(desktop, 'app', 'parts.json'), JSON.stringify({ commit, parts }));
  for (const [id, l] of Object.entries(parts)) console.log('part ' + id + ': ' + l.length + ' files, ' + (l.reduce((a, f) => a + f.n, 0) / 1048576).toFixed(0) + ' MB');
}

for (const f of PORTFOLIO) {
  const from = join(repo, 'portfolio', f);
  if (!existsSync(from)) { console.warn('warning: missing portfolio/' + f + ' (pages will fall back to the network)'); continue; }
  mkdirSync(dirname(join(out, 'portfolio', f)), { recursive: true });
  cpSync(from, join(out, 'portfolio', f));
}

// v278: the installer's licence page, one per language (electron-builder reads build/license_<lang_REGION>.txt, the region is needed; the English one is
// shown in every language that has none of its own). The single source stays frame-studio/legal/, the files the program shows.
for (const l of ['he', 'en']) {
  const from = join(src, 'legal', 'eula-' + l + '.txt');
  if (!existsSync(from)) throw new Error('missing frame-studio/legal/eula-' + l + '.txt');
  cpSync(from, join(desktop, 'build', 'license_' + (l === 'he' ? 'he_IL' : 'en_US') + '.txt'));
}

// Record what was bundled (version of the site) for diagnostics.
let siteVersion = '';
try { siteVersion = JSON.parse(readFileSync(join(src, 'version.json'), 'utf8')).v || ''; } catch { /* optional */ }
writeFileSync(join(desktop, 'app', 'bundle.json'), JSON.stringify({ siteVersion, builtAt: new Date().toISOString() }, null, 1));

let files = 0, bytes = 0;
(function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n), s = statSync(p);
    if (s.isDirectory()) walk(p); else { files++; bytes += s.size; }
  }
})(out);
for (const s of SKIP) if (existsSync(join(out, 'frame-studio', ...s.split('/')))) throw new Error('left in the bundle although skipped: ' + s);
console.log(`copied ${files} files, ${(bytes / 1048576).toFixed(1)} MB into ${relative(repo, out)} (site version ${siteVersion || '?'})`);
