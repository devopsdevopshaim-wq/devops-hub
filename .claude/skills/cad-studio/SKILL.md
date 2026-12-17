---
name: cad-studio
description: "Work on 'חרט — סטודיו CAD ו-CAM' (a Hebrew CAD/CAM studio, browser and Windows desktop app cad-desktop/, with CNC toolpaths, G-code and sending to the machine: opens SolidWorks SLDPRT/SLDASM, STEP, STL, OBJ, GLB; builds and edits parts; assembles; runs a virtual lab; makes front/top/side drawings and exports STEP/DXF for SolidWorks) (cad-studio/ in devops-hub, live at https://devopsdevopshaim-wq.github.io/devops-hub/cad-studio/): explain it, use it, change it, fix it or extend it. Use when the user mentions חרט, סטודיו CAD, cad-studio, סוליד וורקס / SolidWorks, SLDPRT, SLDASM, STEP, DXF, שרטוט חזית צד עליון, בניית חלקים, הרכבה, מעבדה וירטואלית, בדיקת חוזק, התנגשויות, ייצוא לסוליד, CNC, G-code, מסלול כלי, כרסומת, לייזר, מחרטה, GRBL, שליחה למכונה, תוכנה למחשב or הסכם רישיון."
---

# חרט — סטודיו CAD (cad-studio)

Static Hebrew RTL web app, no build step, fully offline. Three.js 0.186.1, three-mesh-bvh 0.10.1, three-bvh-csg 0.0.19, occt-import-js 0.0.23 (on demand, STEP/IGES only), Clipper 6.4.2 and the Heebo / IBM Plex Mono fonts are vendored in `vendor/` by `tools/vendor.mjs` (licenses in `vendor/licenses`). `index.html` has a CSP: the importmap is allowed by its sha256 hash, so **recompute the hash in the CSP meta whenever the importmap changes**; `unsafe-eval` is needed by occt-import-js (embind). Units are mm and Y is up. The front view looks from +Z, top from +Y, right from +X.

| File | Role |
| --- | --- |
| `js/app.js` | UI and viewer: state `S`, `meshes`/`objs` maps, undo/redo (JSON snapshots), IndexedDB autosave (`harat-cad`/`kv`/`project`), TransformControls, modes (hole/boss/pocket/mate/measure), edit ops, assembly ops, lab tests, import, drawing dialog, part/package export, ribbon `ACTIONS`, `window.harat` debug hooks |
| `js/model.js` | `KINDS` (parametric parts), `newPart`, `sketchShapes`, `buildGeometry` (centre → features by CSG → creased normals), `boolean`, `toolFor`, `shellTool` |
| `js/sketch.js` | `openSketch()` → `{entities, mode: extrude/revolve, value, plane}` |
| `js/lab.js` | `MATERIALS`, `massProps` (divergence theorem), `stability`, `beam` (I from bbox × fill^0.75), `drop`, `thermal`, `buoyancy`, `interferences` (exact CSG volume, TOUCH 0.05 mm) |
| `js/export.js` | `VIEWS`, `edgeTable`, `projectView` (hidden lines by ray, DoubleSide forced), `sheet` (A3, ISO/ANSI), `toSVG`, `toDXF` (R12), `toSTL`, `toOBJ`, `toSTEP` (AP214 MANIFOLD_SOLID_BREP, planar faces merged, welding + `dropFins` + `fixTJunctions`, one solid per component), `zip` |
| `js/solidworks.js` | SLDPRT/SLDASM reader, copied from `assembly-studio/js/solidworks.js` (keep the two in step) |
| `js/cam.js` | CAM core (pure, also runs in Node with `globalThis.ClipperLib`): `MACHINES`, `POSTS`, `DEFAULT_TOOLS`, `feeds`, `planMill` (waterline roughing, wall finish, ball 3D finish, holes G83/helix, tabs), `plan2D` (kerf, holes first), `planLathe`, `gcode`, `simulate` (heightmap; cutter shrunk 0.75 cell for centre rounding). Machine coords: X = world x, Y = −world z, Z = world y |
| `js/cam-worker.js`, `js/cnc-ui.js` | module worker for plan/sim; CNC side pane `#cncPanel`, settings in localStorage `harat-cam`, tools in `harat-tools`, dialogs `codeDlg`/`toolsDlg` |
| `js/serial.js` | `Grbl` (character-counting streamer, 127-byte RX, feed hold on error), `sendRaw` (RS-232/DNC), `openMachine` dialog `#machineDlg` |
| `js/tips.js` | hover/focus tooltips for every control: `data-tip`, `title` (converted), or lookup by data-act/mode/tab/side/view/tool/kind and selector table. New buttons need an entry |
| `js/legal.js`, `legal/` | EULA (first run, localStorage `harat-eula`, version `APP.eula`), About; `eula-installer.txt` is used by the NSIS installer |
| `../cad-desktop/` | Electron app: serves `app/cad-studio` (copied by `scripts/copy-app.mjs`) under the privileged scheme `harat://app`, Web Serial port chooser, Hebrew menu, `window.haratDesktop` {version, quit}. Smoke test: `npm test` under `xvfb-run`. Built by `.github/workflows/harat-desktop.yml` → release `harat-latest/HaratCAD-Setup.exe` |

Tests: `cd cad-studio && npm install && npm test` (Node, `test/core.test.mjs`). Deployed by `.github/workflows/vacation-hub-pages.yml` (copies `index.html`, `css`, `js`, `vendor`, `legal`).

Known limits: CAM simulation is 2.5D (no undercuts, no holder collision); G-code streaming tested only against a mock GRBL; installer is not code-signed. SLDPRT cannot be written (closed format; export STEP instead). STEP faces are planar facets. Lab results are engineering estimates, not FEA. Files from before SolidWorks 2015 open only as a preview.
