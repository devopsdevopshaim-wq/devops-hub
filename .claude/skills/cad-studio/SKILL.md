---
name: cad-studio
description: "Work on the standalone site 'חרט — סטודיו CAD' (a browser CAD studio in Hebrew: opens SolidWorks SLDPRT/SLDASM, STEP, STL, OBJ, GLB; builds and edits parts; assembles; runs a virtual lab; makes front/top/side drawings and exports STEP/DXF for SolidWorks) (cad-studio/ in devops-hub, live at https://devopsdevopshaim-wq.github.io/devops-hub/cad-studio/): explain it, use it, change it, fix it or extend it. Use when the user mentions חרט, סטודיו CAD, cad-studio, סוליד וורקס / SolidWorks, SLDPRT, SLDASM, STEP, DXF, שרטוט חזית צד עליון, בניית חלקים, הרכבה, מעבדה וירטואלית, בדיקת חוזק, התנגשויות or ייצוא לסוליד."
---

# חרט — סטודיו CAD (cad-studio)

Static Hebrew RTL web app, no build step. Three.js 0.186.1, three-mesh-bvh 0.10.1 and three-bvh-csg 0.0.19 load from jsDelivr through the importmap in `index.html`. occt-import-js 0.0.23 loads on demand, only for STEP/IGES import. Units are mm and Y is up. The front view looks from +Z, top from +Y, right from +X.

| File | Role |
| --- | --- |
| `js/app.js` | UI and viewer: state `S`, `meshes`/`objs` maps, undo/redo (JSON snapshots), IndexedDB autosave (`harat-cad`/`kv`/`project`), TransformControls, modes (hole/boss/pocket/mate/measure), edit ops, assembly ops, lab tests, import, drawing dialog, part/package export, ribbon `ACTIONS`, `window.harat` debug hooks |
| `js/model.js` | `KINDS` (parametric parts), `newPart`, `sketchShapes`, `buildGeometry` (centre → features by CSG → creased normals), `boolean`, `toolFor`, `shellTool` |
| `js/sketch.js` | `openSketch()` → `{entities, mode: extrude/revolve, value, plane}` |
| `js/lab.js` | `MATERIALS`, `massProps` (divergence theorem), `stability`, `beam` (I from bbox × fill^0.75), `drop`, `thermal`, `buoyancy`, `interferences` (exact CSG volume, TOUCH 0.05 mm) |
| `js/export.js` | `VIEWS`, `edgeTable`, `projectView` (hidden lines by ray, DoubleSide forced), `sheet` (A3, ISO/ANSI), `toSVG`, `toDXF` (R12), `toSTL`, `toOBJ`, `toSTEP` (AP214 MANIFOLD_SOLID_BREP, planar faces merged, welding + `dropFins` + `fixTJunctions`, one solid per component), `zip` |
| `js/solidworks.js` | SLDPRT/SLDASM reader, copied from `assembly-studio/js/solidworks.js` (keep the two in step) |

Tests: `cd cad-studio && npm install && npm test` (Node, `test/core.test.mjs`). Deployed by `.github/workflows/vacation-hub-pages.yml` (copies `index.html`, `css`, `js`).

Known limits: SLDPRT cannot be written (closed format; export STEP instead). STEP faces are planar facets. Lab results are engineering estimates, not FEA. Files from before SolidWorks 2015 open only as a preview.
