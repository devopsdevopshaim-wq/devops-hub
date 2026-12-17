// Copies the cad-studio site into cad-desktop/app/cad-studio, the files main.js serves under harat://app/.
// Run from anywhere: node cad-desktop/scripts/copy-app.mjs
import { cpSync, rmSync, mkdirSync, existsSync, statSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const desktop = join(here, '..');
const repo = join(desktop, '..');
const src = join(repo, 'cad-studio');
const out = join(desktop, 'app', 'cad-studio');

// Below cad-studio/: what the program does not use.
const SKIP = ['node_modules', 'test', 'tools', 'package.json', 'package-lock.json', 'README.md', '.gitignore', 'admin.html', 'js/admin.js'];   // the owner's licence page is web-only
const NEED = ['index.html', 'js/app.js', 'js/cam-worker.js', 'vendor/three/build/three.module.js', 'vendor/occt/occt-import-js.wasm', 'vendor/clipper/clipper.js', 'vendor/fonts/fonts.css', 'legal/eula-he.txt'];

for (const f of NEED) if (!existsSync(join(src, f))) throw new Error(`cad-studio/${f} is missing (run "node tools/vendor.mjs" in cad-studio first)`);
rmSync(join(desktop, 'app'), { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(src, out, {
  recursive: true,
  filter: (p) => {
    const norm = String(p).split(sep).join('/').replace(/\\/g, '/');
    const at = norm.toLowerCase().lastIndexOf('/cad-studio/');
    const rel = at >= 0 ? norm.slice(at + '/cad-studio/'.length) : '';
    if (!rel) return true;
    return !SKIP.some((s) => rel === s || rel.startsWith(s + '/'));
  }
});
writeFileSync(join(desktop, 'app', 'bundle.json'), JSON.stringify({ builtAt: new Date().toISOString() }, null, 1));
let files = 0, bytes = 0;
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n), s = statSync(p); if (s.isDirectory()) walk(p); else { files++; bytes += s.size; } } })(out);
for (const s of SKIP) if (existsSync(join(out, s))) throw new Error('left in the bundle although skipped: ' + s);
console.log(`copied ${files} files, ${(bytes / 1048576).toFixed(1)} MB into ${relative(repo, out)}`);
