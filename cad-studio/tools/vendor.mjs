// Copies the libraries חרט uses from node_modules into vendor/, so the site and the desktop program run without a CDN.
// Run after `npm install`: node tools/vendor.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = join(root, 'node_modules');
const out = join(root, 'vendor');
rmSync(out, { recursive: true, force: true });

let files = 0, bytes = 0;
function copy(from, to) {
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to);
  files++; bytes += statSync(from).size;
}

// ES modules: copy the file and every file it imports by a relative path.
function copyModule(file, srcRoot, dstRoot, seen = new Set()) {
  if (seen.has(file)) return;
  seen.add(file);
  copy(file, join(dstRoot, relative(srcRoot, file)));
  const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
  for (const m of code.matchAll(/(?:import|export)\s[^'"]*?from\s*['"](\.{1,2}\/[^'"]+)['"]|import\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) {
    const dep = resolve(dirname(file), m[1] || m[2]);
    if (existsSync(dep)) copyModule(dep, srcRoot, dstRoot, seen);
  }
}

// three.js: the core build and the add-ons the app imports
const three = join(nm, 'three');
copyModule(join(three, 'build/three.module.js'), three, join(out, 'three'));
for (const a of ['controls/OrbitControls.js', 'controls/TransformControls.js', 'geometries/RoundedBoxGeometry.js', 'loaders/GLTFLoader.js',
  'loaders/OBJLoader.js', 'loaders/STLLoader.js', 'utils/BufferGeometryUtils.js', 'exporters/GLTFExporter.js']) {
  copyModule(join(three, 'examples/jsm', a), three, join(out, 'three'));
}
copy(join(three, 'LICENSE'), join(out, 'licenses/three.js.txt'));

copy(join(nm, 'three-mesh-bvh/build/index.module.js'), join(out, 'three-mesh-bvh/index.module.js'));
copy(join(nm, 'three-mesh-bvh/LICENSE'), join(out, 'licenses/three-mesh-bvh.txt'));
copy(join(nm, 'three-bvh-csg/build/index.module.js'), join(out, 'three-bvh-csg/index.module.js'));
copy(join(nm, 'three-bvh-csg/LICENSE'), join(out, 'licenses/three-bvh-csg.txt'));

for (const f of ['occt-import-js.js', 'occt-import-js.wasm']) copy(join(nm, 'occt-import-js/dist', f), join(out, 'occt', f));
copy(join(nm, 'occt-import-js/dist/license.occt-import-js.txt'), join(out, 'licenses/occt-import-js.txt'));
copy(join(nm, 'occt-import-js/dist/license.occt.txt'), join(out, 'licenses/opencascade.txt'));

copy(join(nm, 'clipper-lib/clipper.js'), join(out, 'clipper/clipper.js'));
writeFileSync(join(out, 'licenses/clipper.txt'), 'Clipper 6.4.2 by Angus Johnson (JavaScript port by Timo).\nBoost Software License 1.0: http://www.boost.org/LICENSE_1_0.txt\n');

// fonts: Heebo (Hebrew + Latin) and IBM Plex Mono, served locally
const fonts = [];
for (const w of [400, 500, 700, 800]) for (const sub of ['hebrew', 'latin']) {
  const n = `heebo-${sub}-${w}-normal.woff2`;
  copy(join(nm, '@fontsource/heebo/files', n), join(out, 'fonts', n));
  fonts.push(`@font-face{font-family:'Heebo';font-style:normal;font-weight:${w};font-display:swap;src:url(${n}) format('woff2');unicode-range:${sub === 'hebrew' ? 'U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F' : 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'}}`);
}
copy(join(nm, '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2'), join(out, 'fonts/ibm-plex-mono-latin-500-normal.woff2'));
fonts.push("@font-face{font-family:'IBM Plex Mono';font-style:normal;font-weight:500;font-display:swap;src:url(ibm-plex-mono-latin-500-normal.woff2) format('woff2')}");
writeFileSync(join(out, 'fonts/fonts.css'), fonts.join('\n') + '\n');
copy(join(nm, '@fontsource/heebo/LICENSE'), join(out, 'licenses/heebo-font.txt'));
copy(join(nm, '@fontsource/ibm-plex-mono/LICENSE'), join(out, 'licenses/ibm-plex-mono-font.txt'));

console.log(`vendor/: ${files} files, ${(bytes / 1048576).toFixed(1)} MB`);
