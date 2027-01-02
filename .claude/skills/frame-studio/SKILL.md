---
name: frame-studio
description: "Work on the standalone site 'פריים מגנטים / פריים־סטודיו' (a business site for event photo magnets plus its editing and printing studio) (frame-studio/ in devops-hub, live at https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/): explain it, use it, change it, fix it or extend it. Use when the user mentions פריים סטודיו, עריכת תמונות, מסגרות PNG, מסגרת לתמונה, הדפסת תמונות, מדפסת תמונות, הסרת רקע, צלם אירועים, magnet / מגנטים לאירועים, frame studio, frame-studio, עריכה מרובה, סגנון קומיקס / מנגה / גרפיטי, גיבורי על, ספריית אירועים or תכנון הדפסה."
---

# פריים מגנטים + פריים־סטודיו (frame-studio)

Two pages:
- `index.html` — the public site of an event-magnets business (פריים מגנטים): a designer's portfolio hero, how it works, a gallery of designs per event type, a designer where a visitor picks event type, names, date, frame, colour and font (and may load their own photo, which stays on the device) and sends the request to WhatsApp, packages, the AI/tech section, FAQ and a contact form that opens WhatsApp. All business details (name, phone/WhatsApp, e-mail, social links, areas, hours, packages and prices, FAQ, event types) live in `business.json`; the prices there are examples until the owner sets real ones. With no WhatsApp number, links open WhatsApp's contact picker. Code: `js/site.js`, `css/site.css`.
- `studio.html` — the working studio described below (it was `index.html` before; the PWA starts here).

`js/events.js` (shared): `FS.EVENTS` (style per event type: frame, colour, font, palette, frames, greetings), `FS.buildMagnet(p, o)` (frame + names + date/hashtag + logo laid out in the frame's free band; `o.frameRef` for a user PNG frame), `FS.sampleScene` (drawn sample photos, no real people), `FS.photoFrom`.

`js/event-studio.js` (studio): the "אירוע" tab — event form saved in prefs, "תבנית פעילה" applies the event to every new photo (`FS.afterAdd` hook in `core.js`), smart face centring, saved events (`localStorage` `frame-studio-events`), logo colours (k-means); the live event station — `showDirectoryPicker` on the camera folder, polled every 1.5s, a file is taken once its size is steady, template → quality check → queue → `FS.printNow({list, paper, layout, margin, marks})` when a sheet is full (Chrome `--kiosk-printing` prints with no dialog); counters (printed total in `localStorage`). Extra AI: magnet design from a description (Gemini through the hubs server, local keyword fallback), quality check (`FS.quality`: variance of the Laplacian for blur, MediaPipe FaceLandmarker blendshapes for closed eyes; badges on the strip; print can skip failed photos), skin retouch (`FS.smoothSkin`, edge-keeping blur in face ovals, `doc.photo.skin`), face light (exposure/shadows from face brightness), greetings (ready per event + AI). Magnet sizes in `FS.FORMATS`: 5×7.5, 7.5×5, 6×9, 7×10, 6×6. Extra frames: `classic`, `floral`, `boho`.

The studio: a Hebrew (RTL) photo editor for photographers that runs in the browser and installs as an app on Mac, Windows and phones (PWA: `manifest.webmanifest`, `sw.js`). The user loads photos (several at once), edits them, puts frames on them (ready frames drawn in code, or their own PNG frames), adds text, stickers and AI effects, plays games with the photos, saves in several formats and prints on any printer installed on the computer.

Live: https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/ · Code: `frame-studio/` in https://github.com/devopsdevopshaim-wq/devops-hub

## How it is built
Plain static files, no build step, no server. Photos never leave the computer, except the downsized picture the editing assistant sends when the user presses it.

| File | Role |
| --- | --- |
| `studio.html` | the studio screen: tool rail (8 tabs), the panel, the canvas stage, the photo strip, a dialog, the hidden print area |
| `js/core.js` | `window.FS`: state, page formats (300dpi px + paper mm), the photo pipeline (`FS.processed` → `FS.adjustPixels`: exposure, tone curve LUT, white balance, vibrance, hue matrix, clarity/sharpen by box blur, vignette, grain; `FS.pixelate` for face blur; `FS.replaceBackground` with the person mask), `FS.draw` (page → photo → frame → layers → selection), layers and hit testing, undo/redo (page JSON per photo), IndexedDB (`frame-studio` db: `frames`, `designs`) |
| `js/frames.js` | `FS.GEN_FRAMES` (15 frames drawn at the page size with any colour/thickness; some add their own text layers), user PNG frames (`FS.detectHole` finds the transparent window by flood fill), `FS.setFrame` (a PNG frame of another shape changes the page to its shape) |
| `js/ui.js` | tabs, photo strip, pointer drag / pinch / wheel / handle (scale+rotate), keyboard (Ctrl+Z/Y/S/P/D, Delete, arrows), sliders, presets (`FS.PRESETS`, my presets in `localStorage`), frames panel, text and sticker editor, layers list |
| `js/ai.js` | MediaPipe tasks-vision 0.10.14 from jsDelivr, loaded on first use: selfie segmenter (background blur / colour / image / B&W / transparent) and BlazeFace (smart centring, face stickers, face blur). Pictures from a description: Pollinations (`image.pollinations.ai`, no key); Hebrew is first translated through the hubs server. Editing assistant: `{action:'ai', tag:'photo', prompt, image, mime}` to `hasadna-hubs` (Gemini), answers JSON with adjustments, captions and a frame |
| `js/output.js` | JPG/PNG/WEBP, PDF written directly (`FS.pdf`, JPEG pages at true mm size), ZIP of all (`FS.zip`, stored), project file `.fstudio.json` (photos, pages, the PNG frames used), "my designs" in IndexedDB, save a design as a new PNG frame, share, print |
| `js/games.js` | design roulette, sliding puzzle, scratch card (original over edited), guess the filter, sticker rain, memory |
| `css/studio.css` | dark editor look; under 980px the stage goes on top and the tools become a sideways bar; print rules |

A page: `{ fmt, w, h, bg, frame, layers:[], photo:{ x, y, s, r, fh, fv, adj, preset, bg:{mode,color,src,amount}, blurs } }`. Layers: `text` (font, size, colour, gradient, stroke, background, shadow, spacing), `emoji`, `image` (src data URL, `s`). Frame refs: `{kind:'gen', id, color, thick, opacity}` or `{kind:'png', id, tint, tintAmt, opacity, clip}`.

Printing: the browser cannot list printers, so the site builds pages at the exact paper size (`@page size`) and opens the system print dialog, where the user picks any installed printer. Layouts: one per page (borderless fills the paper), as many as fit at true size, 2/4/9 per page, copies, cut marks.

## 🎬 סרטון לאירוע: photos that come to life, in Optimus (Dec 31, v300)
- A mode of its own: a wide button on the home screen (key 8), in the modes bar and in the modes menu of the workspace. `js/clip.js` (`FS.clip`: open, close, isOn, photos, photo) shows `clip/studio.html` in a frame over the whole window, like the big editor.
- `clip/` is a copy, never edited here: the source is `event-video/` in `devopsdevopshaim-wq/project-2026-01-19`. After a change there run `python3 frame-studio/tools/sync-clip.py <path of that repository>`, then `bump.py`. The page must stay named `studio.html` and inside `frame-studio/`: the installed program is cross-origin isolated and sends the isolation headers only to pages of that name.
- `clip/js/host.js` (from the source) finds `parent.FS.clip` and adds "לאופטימוס" (back) and "להביא N תמונות מאופטימוס": the marked photos or all, at most 10, as they were loaded, without the frame.
- Moving people come from the free kit for Wan2GP on the user's own computer (Windows, NVIDIA) or from Veo with the user's own Gemini key. Without either, the film still has camera motion, depth, 3D scenes, titles and music.
- Hebrew only for now: `css/home.css` hides the buttons in the other languages and `FS.clip.open` does nothing there.

## The guests' QR page installs as an app (Nov 6, v118)
- The event QR (`live.html?e=…&k=…`, and the main QR `?m=…`) now opens a page that is also the guests' app: `guest.webmanifest` (id `frame-guest`, "התמונות שלי", start_url `live.html?app=1`, icons `guest-192/512.png`), apart from the studio's Optimus manifest.
- `js/live-app.js` (`window.FLApp`, loaded after `install-help.js`):
  - remembers each event opened on the phone in `fs-live-events` (`{e, k, t, at}`, the 20 latest);
  - `live-guest.js` sends a page opened without keys (from the home screen) to the last saved event;
  - on phones, outside the installed app, a bar `#lv-app` shows after 2.5 s. Its button installs in one tap where the browser sent `beforeinstallprompt` (Android Chrome / Edge); elsewhere it opens `FS.installHelp` with the exact steps (iPhone, Samsung, inside WhatsApp…);
  - after the first photo is sent, the install steps open by themselves once (`fs-live-app`: `done` / `later-<time>`, quiet for 3 days).
- `guest-app.json` `{ storeUrl }`: the Regaim app (`events-hub/`, https://devopsdevopshaim-wq.github.io/devops-hub/events-hub/). When set to an https address, a 🛍️ store button shows on the bar, after sending, and on a closed event. Empty = no button.
- A fully automatic install is not possible in any browser: it always needs one tap from the guest.

## One person stays one; "👤 רק על אדם אחד" (Oct 28, v70)
- A photo of one man came back with two: the people were counted with every face the tiled detector found (lights and reflections too), so the prompt said "exactly 2 people" and the check compared against the same wrong number. Now `FS.detectFaces(im)` (ai.js) gives boxes and `FS.mainFaces` keeps the clear faces (score 0.6+, at least 40% as wide as the largest); `FS.countFaces` is that count. `restyleTry` counts the original this way, hands the count to the prompt (`p._n0`) and checks every answer with it (`guarded`).
- **👤 רק על אדם אחד** (`FS.aiOnePerson`, 'fs-ai-one'; `#mt-one` in the workspace's AI engine card, `#ax-one` in the studio's AI tab): on a photo with 2+ main faces, `pickPerson` asks which (a picker of face crops in `#dlg`; in a batch, `FS.aiBatch(list.length > 1)` set by `FS.runAI`, the largest face; the pick is reused for 2 minutes so "3 versions" ask once). `onePerson` crops the area of that person (3.6 face widths × 7.5 face heights), sends only the crop (neighbours partly inside are counted and told to stay as they are), and lays back only the person: the answer's person mask × a falloff around the chosen face (full to 1.6 face widths, none by 2.2) × a border halfway to each neighbouring face × soft crop edges. Everyone else stays as shot.

## Without internet the AI looks always reach the local engine (Oct 28, v69)
- A user with the local engine installed got "אין חיבור לשרת ה־AI" on every look: `FS.askServer` (ai.js) handed a failed cloud answer to this computer only for quota-like errors, never for `offline` / `timeout`, and never when a cloud engine was chosen in the engine bar or the mode was "cloud only".
- Now, for pictures (`restyle` / `image`) with the local engine ready: any cloud failure (except a cancel) goes to `askLocal`, and `cloudOff` sends the next pictures straight there (10 minutes after a lost connection, 30 after a quota); a chosen cloud engine does the same (straight to local when offline or within `cloudOff`); "cloud only" still uses this computer when there is no connection. Without the local engine, the `offline` message now says how to install it (☰ ← 🖥️ AI מקומי).

## 16 AI frame designs, in the program and on the site; a real showcase run (Oct 27, v68)
- The design directions live in `FS.INV_FRAME_STYLES` (js/inv-frame.js, 16: classic, minimal luxury, corner bouquets, Art Deco gold, watercolour, names band, arch, round wreath, botanical, festive, gallery passe-partout, lace, dark luxury, designer instant photo, dried flowers, gilded carved frame); `FS.invFramePrompt` adds `o.extra` and asks for a breathtaking, top-stationery-designer result.
- The program's frame editor uses them (`AI_DIRS`, "🤖 16 מסגרות AI"); the site's designer (design.html, "🤖 מסגרת AI כמו ההזמנה") has a gallery: "▯ 16 לאורך" / "▭ 16 לרוחב" (`aiSet`, three at a time, each joins `#ai-frames` with its name; a second click stops).
- `.github/workflows/frame-showcase.yml` + `.github/scripts/frame-showcase.mjs`: the studio page in a browser on GitHub, the real hubs server (calls routed with the site's origin): an invitation (its art from the image AI, Hebrew words set on it; a drawn one when the AI cannot), every style as a see-through frame and with an event photo, `sheet.jpg` and `report.json`, pushed to the branch `ci-frame-showcase`. Runs by hand (shapes: portrait / landscape / both) or when those files change on the working branch.

## Ten AI frames from the invitation; in front of or behind the photo; full text editing (Oct 27, v67)
- **🤖 10 מסגרות AI** (examples tab, `#fm-ai10`, orientation `#fm-aior`: עומדות / שוכבות / שתיהן): `AI_DIRS` holds ten design directions (classic, minimal, floral, gold Art Deco, watercolour, wide names band, arch, oval, botanical, festive); each goes to `FS.aiFrameFromInvite` with `o.extra` (now appended by `FS.invFramePrompt` as "Design direction for this version"). Three at a time; each card (`#fm-aiex`, states wait / ok / err) fills the moment its frame is back; a failed card asks again on a click; the button stops the run (`FS.aiStop`). Choosing one (`useAI`) sets the design's size (portrait 10×15 / landscape 15×10, or the current size when it already has that direction), its picture and window, and the names under the window. The results stay while the program is open.
- **In front of / behind the photo:** an element with `under: true` is drawn before the window is cut, so the photo covers it inside the window; `⇅` in the selection bar switches it (gold when behind).
- **Texts:** `textCv(e)` draws a text with font, colour, weight, italic, an outline (`stroke`, `sw`) and letter spacing (`ls`); the text tab sets all of these on the selected text live, lists every text on the frame (`#fm-tlist`: change the words in place, 🎯 select, ✕ delete), and a double-click on a text on the frame opens it. Changing the words keeps the letters' size (the box grows with the words). A new text goes to a free height in the band under (or above) the window (`freeY`). Quick texts: names, date, hashtag, "תודה שבאתם", "מזל טוב".

## The opening on the whole screen; the frame editor (Oct 27, v66)
- **The opening** now fills the screen (`css/splash.css`, the v66 block; markup in studio.html): a camera shutter of eight blades (`svg.sp-shutter`, `preserveAspectRatio="xMidYMid slice"`, wedges along +x turned by 45°) covers the screen and opens (each `.sp-sh` slides out 250 units while `.sp-sh-g` twists −38°, 0.25–1.5 s), light rays turn behind (`.sp-rays`, a repeating conic gradient under a radial mask), a viewfinder draws in the four corners with two rules and its readouts (`.sp-vf`), and a diagonal light band crosses with the flash (`.sp-sweep`). The lens mark and the name are bigger (`clamp(…vmin…)`).
- **The frame editor** (`js/frame-maker.js` + `css/frame-maker.css`, `FS.frameMaker.open()`; any `[data-fm-open]` button: the studio's frames tab and the workspace's frames panel). studio.html now also loads `js/invite.js` and `js/inv-frame.js` (pure functions).
  - A design: `{ size, bg: { color, src, gen, dim }, win (shares), shape: rect|round|oval|arch, radius, line: { color, w, double }, els: [{ t: orn|text|img, key/text/src, color, font, weight, x, y, w (shares), rot, op, flip, shadow }] }`. `bg.gen` rebuilds the background from the invitation at any size: `magnet` (`FS.inviteAsMagnet` at `FS.invSmartWindow`), `border` (`FS.frameFromInvite`), `cover`; those set the window. `render(W, H, withPhoto)`: background, the line, the window cut, then the elements (so they may overlap the photo).
  - Examples (`examples()`): with an invitation, six from it (itself with a round / oval / arch window, its border thick / fine, it as the background), then corners, minimal, floral, dark-gold, polaroid in its colours (`FS.invitePalette`, `FS.accentOf`); without one, the last five in ivory and gold. "🤖 מסגרת חדשה בעיצוב ההזמנה" = `FS.aiFrameFromInvite`; "🤖 קריאת ההזמנה" = `FS.readInvite` (names, date, font) and its ornaments cut out with `FS.cutPiece`; "✂️ חיתוך חלק מההזמנה" cuts any box by hand.
  - Editing: drag to move, the round handle or the wheel to size, Shift+wheel to turn; the bar over the stage: colour, opacity, −/+, turn, mirror, duplicate (Ctrl+D), forward/back, delete (Delete); arrows nudge; Ctrl+Z / Ctrl+Y (60 steps). mate.js ignores keys while `body.fm-on`.
  - Saving (💾, Ctrl+S): `FS.addUserFrame` (+ `FS.emit('frames')`), and to the folder chosen once (📁; its handle in IndexedDB 'fs-frame-maker' / 'h'): `name.png` and `name.optimus-frame.json` (opens again with 📂). Without the File System Access API both are downloaded. The last 30 designs are kept in 'fs-frame-maker' / 'd' ("העיצובים שלי").

## Before|after tiles never go black; the AI's before|after in its own column (Oct 27, v65)
- The edit screen showed black boxes: a rebuilt grid (`keepCanvases`/`reuse`, and `refreshTile`) put back the tile's first canvas straight into the new tile and kept its signature, so `drawTile` skipped the before|after pair. Now `drawn(el)` keeps either the whole `.mt-ba` pair (only once its "after" is drawn) or the single canvas, and `put(el, o, sig)` puts it back only into a tile of the same kind; otherwise the tile is drawn afresh.
- The AI view on a screen ≥1100px is two columns: the looks on one side, the before|after card (`.mt-aibac`) in its own sticky column (`clamp(380px, 30vw, 560px)`, scrolling inside), so it never covers the styles. Narrower: on top, not sticky.

## One person stays one person; "only on the person"; a finer look (Oct 27, v64)
- The models added a partner or a figure to a photo of one girl (superhero looks). `restyleTry` now also throws away an answer with more faces than the photo (`extra-people`; a group of 5+ may gain one), and asks again as for `lost-people`.
- `restyleOnce` writes the count into the prompt: for one face "each person / every person / the people / everyone" become "the person", plus "exactly ONE person … do not add any other person, partner, figure, silhouette, reflection or face"; for N faces "exactly these N people". Every restyle also asks for a high-end result: the face sharp, lit and fully visible (no mask, hood or shadow over it), cinematic grading.
- **🎯 רק על הדמות** (`FS.aiOnlyPerson`, 'fs-ai-only', off by default; `#mt-only` in the workspace's AI engine card, `#ax-only` in the studio's AI tab): the person of the AI answer (its person mask, `FS.ensureMask` on a temporary photo, grey → alpha) is laid over the original photo, so the background and everyone else stay as they were.

## An AI result without the people is never applied (Oct 27, v63)
- A "שילוב משלך" (comic + magic forest + superheroes + sparkles) came back as a forest with nobody in it, from the free engine (Pollinations), with its name stamped in the corner.
- `FS.restyleTry` (styles.js) now counts the faces of the original (`p.faces`, or `FS.countFaces`, ai.js: the whole picture, then 2x2 tiles) and of each answer. An answer with no face, or under half of a group of 3+, is thrown away and asked again: the same engine choice (or 'free' with a new seed), then the engine on this computer when installed. When every try loses the people the error is `lost-people` (its message in `FS.aiError`), and the photo stays as it was.
- An answer from Pollinations has its bottom 6% left out (`matchShape(res, orig, trimBottom)`), where the free engine stamps its name.
- The mix prompt (`promptOf`, ai-studio.js) now opens with: the same people stay the main subjects, as large and in the same poses; only the look around them changes.

## Frames that load, the AI's before / after, saved edits (Oct 27, v62)
- **Frames in the fast workspace** (edit → "מסגרות"): "➕ מסגרות משלי" takes many files at once (`multiple`), "📁 תיקיית מסגרות" a whole folder (`webkitdirectory`). `FS.addFrameFiles(files, { noUse })` (ui.js) now returns a promise of the frames added; a file that fails no longer stops the rest. One new frame goes straight onto the photos on screen. The chips show each frame's picture, mark the current one, and a ✕ deletes a frame of your own. `FS.emit('frames')` after the frames load from storage or are added, so the list is never stale.
- **AI before / after:** the AI view opens with a sticky card `.mt-aibac` / `#mt-aiba`: the photos the AI works on (up to 6, `aiList()`), "לפני" beside "אחרי" (the same `.mt-ba` tiles as the edit screen). It redraws while `runAI` runs (every 0.9 s, and on `doc`), so each result shows the moment it is back; a click opens the big before/after.
- **Saved edits** (edit → "💾 שמורים", and in the full editor):
  - a "look" (`lookOf(p)`) is the colour correction, effect, instant style, background mode, frame, title and clipart (placed by share of the page), without what belongs to one picture (crop, faces, blur spots, AI);
  - "📋 העתקת העריכה" / "📥 הדבקה" (Ctrl+Shift+C / V), kept in `fs-mate-clip`;
  - "⤺ כמו התמונה הקודמת": each target gets the edit of the photo before it;
  - named looks (up to 40) in `fs-mate-looks`, applied in one click next time. `lookOn(list, look)`; `FS.mateLooks`.

## A luxurious opening and before / after side by side (Oct 27, v61)
- **The opening** was rebuilt (`css/splash.css`, `sp-*` classes, about 5 s), like the first light through a lens:
  - gold dust drifts up (a canvas `.sp-dust`, 90 particles, drawn by the inline script; skipped under reduced motion), a spotlight opens;
  - the lens barrel's 72 ticks turn into place, two rings draw, the six blades turn open with a stagger;
  - a metal shine runs over the blades (SVG gradient, SMIL from 1.9 s), the AI spark ignites with a camera flash and an anamorphic flare (`.sp-flare`, `.sp-flare.v`);
  - "OPTIMUS" settles letter by letter out of a blur, then a gold glint runs across it; "אופטימוס" between two gold lines; the tag "STUDIO · AI · PRINT";
  - the stage lifts away at 4.5 s, the splash leaves at 4.55 s. The inline script removes it on its own animationend, on a click (`op-out`), or at 6.2 s.
  - An inline `<style>` in the head paints the page #050506 until `op-seen`, so there is no white flash before the CSS loads.
- **Before / after in the fast workspace** (`js/mate.js`), on by default, saved as `fs-mate-cmp`:
  - `origCanvas(p, size)` draws the photo as it came in (`p.origSrc || p.src`), whole, in a box of the page's shape.
  - The edit screen's tiles get `.mt-ba` with "לפני" (`.mt-b`) and "אחרי" (`.mt-a`) side by side; the toggle is `#mt-cmp` "◧ לפני | אחרי" in the edit bar.
  - The full editor shows `#mt-cv0` ("לפני") beside `#mt-cv` ("אחרי") in `#mt-cvw.two`; the toggle is `#mt-dcmp`.
  - The big preview (`big(p)`) is `.mt-big2`, two figures.
  - `setCmp(v)` saves and rebuilds; the "before" canvas is cached by its signature (`B._s`).

## The program is called אופטימוס (Optimus), with an animated logo (Oct 27, v60)
- **The name:** every user-facing "פריים־סטודיו" is now "אופטימוס". That covers the studio, the gate, the intro, the site, the download page, the agreement, the admin, the licence emails in `access-handle.js`, the NSIS texts, the dialogs in main.js, the shortcut (`shortcutName`) and the Windows apps list ("אופטימוס (Optimus)"). The business is still "פריים מגנטים".
- **What did not change:** the internal `productName` "Frame Studio", the exe, `%APPDATA%\Frame Studio` (settings, licence vault, the 5.5 GB local AI), the appId and the installer file names (`FrameStudio-Setup*.exe`, which the update system downloads). So an update installs over the old program and keeps everything.
- **The logo:** `optimus.svg`, a gold camera aperture of six blades (clipped to a ring, alternating gradients) with an AI spark in the middle, on graphite. It is the studio's favicon, the PWA icon (manifest), the workspace mark (`.mt-mark img`), and the desktop's `build/icon.png` / `icon.ico` (rendered from the SVG; 16 to 256 px).
- **The opening** (`css/splash.css` + the `#op-splash` markup at the top of studio.html's body):
  - the ring draws, the blades turn open with a stagger, the spark pops in with a glow, a light sweeps across;
  - "OPTIMUS" rises letter by letter (the gradient is on each span, since background-clip text fails on transformed children), then "אופטימוס" and a tagline;
  - it leaves at about 3.5 s, and a click skips it.
- It shows once per session (`sessionStorage` "op-splash" → `html.op-seen`), so on every start of the desktop program. An inline script removes the element when it ends (or after 4.6 s at the latest), so it never stands over the program.
- `gate.css` excludes `#op-splash` from the gated hiding.

## The workspace's new look (Oct 27, v59)
- At the end of `css/mate.css` ("the look, 2026"):
  - deep graphite with soft champagne light (radial glows), scoped tokens on `#mt` (`--g0..--g4`, `--gold`, `--gold-grad`);
  - a top bar with a gold hairline and the program's mark (no name);
  - tabs as a pill group whose active tab is gold;
  - sub-tabs with an underline; bars, cards and tiles with soft depth;
  - tiles that lift on hover, a gold ring when marked, a gold size chip and a dark copies stepper on the photo;
  - custom sliders; an empty state as a drop zone with a floating icon;
  - views fading in and tiles rising in. `prefers-reduced-motion` turns the motion off.
- `mate.js` swaps the emoji on its own buttons for line icons (`ICON`, `EMOJI` → `svg()`), adds the mark (`.mt-mark`) and the drop zone's icon.

## Real faces kept, no distortion (Oct 26, v58)
- `js/face-keep.js`, `FS.keepFaces(original, result)`: for prompts that must stay a photograph of the same people (`REAL_KEEP` "very same people", smart edits "Keep everything else exactly as it is"), `FS.restyleTry` lays every original face back into the AI result. It runs on this computer, with no internet:
  - MediaPipe FaceLandmarker on both pictures;
  - each face matched by place and size;
  - a least-squares similarity fit on 15 stable points; a fit error above 7.5% of the face width leaves the model's face;
  - the original warped onto the new head;
  - colours moved 55% towards the new light (mean/std in the oval);
  - laid in through the face oval pulled in a little and blurred.
- Tried on the live comparison results: 2 faces restored per picture in about 0.3s (2.6s on the first, with the model loading). Results that redrew the people at another size are left as they are.
- On/off: `fs-ai-keepfaces` (on by default), "🙂 שמירת הפנים המקוריות" in the AI tab and the workspace's engine card. Cartoon-style looks (the KEEP prompt) are never touched.

## Free and faster: the cloud and this computer together (Oct 26, v57)
- The owner wants no paid engine. So, in the desktop program with the local engine installed, auto mode online runs the free cloud (3 at once) **and** this computer (1 more lane, `engine: 'local'`) at the same time (`both` in `FS.runAI`; the busy sign says "כולל המחשב").
- When the cloud answers quota / no-free-tier / rate-limited / engine-off / ai-failed, `askServer` sends pictures straight to the local engine for 30 minutes (`cloudOff`, `FS.cloudOff()`), so no time is lost waiting on a cloud that ran out. The local engine queues its runs, so parallel calls are safe.
- Local speed: the reference photo is scaled down to the size of the picture being made (`fitRef` in js/local-ai.js; fewer tokens, much faster on a processor), and the panel offers 512 "⚡ הכי מהיר" beside 768 and 1024 (`fs-ai-local-size`).
- What stays true: free cloud capacity is small (Workers AI ~8-20 pictures a day; Pollinations' anonymous limit). Free *and* fast all evening needs a graphics card in the event computer (the same FLUX.2 klein 4B then makes a picture in seconds).

## Lifelike AI on real people (Oct 26, v56)
- **Compared on the live server** (`frame-ai-compare.yml` + `.github/scripts/frame-ai-compare.mjs`, one event photo `.github/ai-compare/wedding-*.jpg`, the real-person looks, results with times on the branch `ci-ai-compare`):
  - FLUX.2 klein 4B given the old 496px copy (`small`) drew new, generic people;
  - given the 1024px photo it kept the same faces and framing and looked like a real photo (about 6-8s);
  - FLUX.2 dev drifted further from the faces;
  - Workers AI sometimes refuses real-person results (3030 "output flagged", then the next model is tried);
  - the free daily neurons ran out after about 8 pictures, and Pollinations answered 402 FREE_LIMIT.
- So `FS.restyleTry` sends the same 1024px JPEG as `image` and `small`. The real-person prompt (`REAL_KEEP`, also used by the heroes) asks to keep the framing, the camera angle and the people's size, and to change only clothes, look and surroundings.
- The hubs server takes `fluxModel` (klein-4b / klein-9b / dev) to put one FLUX model first (default order unchanged).
- Offline, the local engine runs the same klein 4B on the 1024px photo, so the quality matches; its speed depends on the graphics card.

## Fast switch, 4/6/9 edit screen (Oct 25, v55)
- `#mt-switch` (mate.js): one fixed switch "⚡ עבודה מהירה | 🎨 סטודיו עיצוב" on both screens (top centre in the workspace, bottom above the status line in the studio, bottom on phones), and F2 toggles (`FS.mate.toggle`). The old "⚡ סביבת עבודה" and "🎨 הסטודיו המלא" buttons are gone. A switch takes ~10–50 ms: grids keep their drawn canvases (`keepCanvases`/`reuse`, by photo and size; `drawTile` redraws only a photo whose doc changed), and closing selects the photo on the next frame only when it changed.
- The edit view ("ערוך תמונה") shows a page of 4 (2×2), 6 (3×2) or 9 (3×3) photos filling the screen (`fs-mate-en`), with paging (◀ ▶, PageUp/PageDown). "🔗 עריכה של כל התמונות שבמסך יחד" (`fs-mate-etog`, on by default) makes every change (sliders, auto, reset, title, frames, effects, clipart) reach all the photos on the page, redrawn live while the slider moves.

## Good pictures were turned down (Dec 31, v295)
- A night run of 38 live pictures (5-8 s each on the server). One reason "not every design works": a head the AI turned a little was compared as a flat outline and refused. `bones()` in face-keep.js compares the rigid points in depth after turning one face onto the other: the same person 0.014-0.043 (34 faces), other people half above 0.058 (630 pairs); up to 0.036 the picture stays. A mouth that closed (0.12-0.14) is now the last resort and not a refusal.
- Replayed on the same 24 answers: 20 kept; the pictures with swapped or missing people are still refused.
- "Neon signs without any words" draws gibberish words. Say what stands there instead (bare walls, light tubes along the roofs).
- Groups of 5: a game look kept everyone, the country looks swapped or lost people twice and were refused.

## AI at events never waits for minutes (Dec 30, v294)
- Owner report: 20 minutes for 2 photos. Reproduced in a simulated run: one cloud request without an answer (or a dropped one) handed the photo, and every photo of the next 5 minutes, to the local engine, whose only limit was 15 minutes a picture (`RUN_TIMEOUT_MS`).
- `askLocal` now has a limit: 40 s with internet, 2 minutes without; then `local-slow`, remembered for 30 minutes (`fs-ai-local-ms`, `FS.localQuick()`). With internet only a computer known to make a picture in under 45 s stands in for the cloud. `fs-ai-local-wait` = '1' brings the unlimited wait back.
- `askTwice`: no answer in 22 s sends the request a second time and the first good answer is taken. A picture request is dropped after 45 s.
- `guarded`: three tries on the cloud (no free engine and no local engine after them), and no new try once a photo has had 60 s. The second round runs 3 at a time and only inside a time limit; a finished allowance or no answer at all ends the batch at once and opens the on-device designs (`FS.offlineChooser(label, why)`).

## Faster AI at events, photoreal looks (Oct 25, v53)
- `FS.runAI` runs up to 3 photos at once (one at a time on the local engine); the busy sign counts the ready ones. The cloud photo is 1024px JPEG 0.86 (was 1280 at 0.9), and the server's per-address picture limit is 120 an hour (`IMG_IP_HOUR`).
- Measured live on Oct 25 (`frame-ai-health.yml`, 512×768): auto 7s, FLUX on Cloudflare 8s, Pollinations gptimage 6s; Gemini still 429 (no billing). Once FLUX's free daily neurons run out, only Pollinations is left (one picture per 45s per address), so lasting speed at events needs billing on Gemini or Workers Paid.
- `FS.AI_HEROES` (v54): 12 superhero looks on the real people (classic suit and cape, high-tech armour with the helmet open, night vigilante, lightning, fire, ice, flying over the city, a team, a warrior heroine, a kid hero, a movie poster, cosmic). Original costumes only: no known characters, logos or brands, the faces uncovered. "🦸 גיבורי על" in the AI tab and the workspace.
- `FS.AI_REAL` (ai-studio.js): 30 looks that keep a real photograph of the same people (Hollywood, magazine cover, business headshot, wedding attire, gala, the 20s/50s/70s, wild west, knights, pilots, doctors, chefs, football, rock stars, runway, astronauts, Paris, New York, Venice, the Maldives, the Alps, safari, a yacht, the Western Wall, the Dead Sea, evening make-up, a family studio portrait, a lantern festival, 20 years younger). In the studio's AI tab ("🧑 על אדם אמיתי") and the workspace's AI view.

## Paid program updates, managed by the owner (Oct 23, v52)
- **Server** (`n8n/snippets/access-handle.js`, tests `[updates]` in `n8n/test/access.test.mjs`): a licence may run desktop versions ("1.0.N") up to `L.appVer`, set from the version it was first activated or checked with. `sd.appUpd = {versions:[{ver, notes, price, free, at}], price}`. `updFor(L, running)` rides on every `lic-activate` / `lic-check` answer as `upd`: `latest`, `allowed` (a download link only then), `locked` (running a version newer than approved and not covered by a free update), `back` (the approved version's installer), `req`. A page version like "52" (the online studio) is never locked.
  - Licence holder: `upd-request {token, ver}` (4 a day) emails the owner.
  - Admin: `upd-publish {ver, notes, price, free}`, `upd-unpublish`, `upd-settings {price}`, `upd-grant {email, ver, amount, method}` (adds a payment with `kind: 'update'`, raises `appVer`, clears the request). `lic-list` returns `upd`; each licence view has `appVer` and `updReq`.
- **Studio** (`js/updates.js`, loaded right after account.js): wraps `FS.license.check/activate`, keeps `fs-upd`; "⬆️ עדכון גרסה" in ☰ (red dot when there is a newer one) and in the workspace; the dialog shows what's new and the price, "📨 בקשת העדכון", WhatsApp to Haim, or "⬇️ הורדה והתקנה" once approved. An unapproved version shows `#upd-lock` (remembered per version in `fs-upd-lock`, also offline) with the way back. The owner is never locked; in a browser nothing shows.
- **Desktop** (`main.js` IPC `app:update`, preload `FSDesktop.update(ver, onProgress)`): downloads only `releases/download/desktop-v<ver>/FrameStudio-Setup-<ver>.exe`, checks it is an exe (MZ, >5MB), runs it with `--updated` (data and the local AI stay) and quits.
- **Admin** (`js/admin-licenses.js`, "⬆️ עדכוני גרסה"): default price, publish a recent build (from the GitHub releases) with notes, price or free, the published list, open requests with WhatsApp and "✔ אישור", and ⬆️ per licence.
- Every push still builds a new installer and moves `desktop-latest`; customers who install it without approval get the lock and the way back.

## The fast workspace, no site name on photos, more AI (Oct 23, v51)
- **`js/mate.js` + `css/mate.css`** (`FS.mate.open/close/print`): a full-screen workspace over the same photos, where the studio opens (`fs-mate` = on/off, remembered). Tabs:
  - **ראשי**: a tile per photo with its print size ("10X15"), copies (− / + per tile, 0 = not printed; `p.copies`), ✓ mark (`S.marked`), 🔍 and the name. Bars: 📐 size (`FS.mySizes()`, להתאים/לחתוך = `FS.fitPhoto(d, img, 'contain'|'cover')`, turned to the photo's direction, on the marked photos or all), 📁 photos (mark all/none/invert, show filter, sort, remove), 🧾 copies, 🏷️ business details (add / remove the credit layer on request). Tiles draw from their own small cache (`p._mc`, a proxy object to `FS.draw`), lazily, a few per frame.
  - **ערוך תמונה**: big tiles + a panel: colour correction (brightness, contrast, exposure, saturation, warmth, **R/G/B** = new adj fields `cr/cg/cb` in `FS.ADJ0`, sharpness), title (a linked `mt-title` layer), frames (base + user PNG), effects (the presets with previews, the pro styles), clipart (emoji, logo). Changes reach the marked photos (or the highlighted one); "החל את התיקון על כל התמונות".
  - **עורך מלא**: one photo on a big canvas (drag to move the photo or an object, wheel to zoom), a folder browser (`showDirectoryPicker`, subfolders, thumbnails, click to bring a photo in), and tools underneath: general (frame, auto level, sharpen, clarity, backlight, film tone, filters, resize, rotate/flip, quick sliders), objects, crop (sizes, fit/crop, centre on faces), AI; save, print, undo/redo, undo all.
  - **AI**: on-computer tools (auto, face light, skin, centre, full, background blur/white/B&W/remove, face blur, eyes & sharpness check, mark the best), the engine bar, smart edits (`FS.AI_EDITS`, 18: restore, colourise, enhance, studio light, smiles, open eyes, remove people, new backgrounds, confetti, snow, extend), viral and styles.
  - **הדפסה** (dialog): printer (`FS.choosePrinter`, through the helper), paper (`FS.PAPERS`), DPI (`plan.dpi` → `FS.pageCanvas`), true size (margins, cut marks) or page size (fit / crop, one per sheet, turned to the sheet), which photos, a page-by-page preview, print the current page or all, saved settings (`fs-mate-print`).
- **No site name**: the business line (`FS.BIZ.credit.on`) is off by default and was turned off once for everyone (`fs-credit-off-v1`); `business.json` credit.on is false. The studio's title and welcome say "סטודיו עריכה", and saved PDF/ZIP names are the date (`FS.outName()`).
- **AI**: 80 `FS.AI_STYLES` (18 new: cinematic B&W, golden hour, bokeh, fashion cover, charcoal, pastel, stained glass, mosaic, ukiyo-e, impressionism, gold leaf, neon night, Mediterranean beach, garden, castle, 80s, polaroid, caricature) and the smart edits also sit in the studio's AI tab.

## Offline, light, base frames (Oct 2026)
- **Everything AI runs locally.** These are shipped with the site, and the service worker keeps them in their own cache (`frame-studio-ai-v1`):
  - In `vendor/`: MediaPipe tasks-vision 0.10.14, onnxruntime-web 1.20.1 (WASM build), pdf.js 3.11.174 and qrcode-generator.
  - In `models/`: the selfie multiclass and selfie segmenters, the BlazeFace detector, the face landmarker and the AnimeGAN ONNX model.
  - The "עריכות AI" tab (`js/ai-studio.js`, data-tab `styles`) is real image AI only: a combination builder (`FS.AI_COMBOS`: 26 styles × 26 worlds × 21 outfits × 13 moods, 🎲 surprise), 30 ready combinations, the 36 `FS.AI_STYLES` and free text. `FS.runAI(prompt, label, list)` runs photo by photo; the busy sign's ⏹ (`FS.busy(msg, onStop)`, `FS.aiStop()` aborts the request in flight) stops it, and photos done so far keep their result. The photos screen's 🤖 AI menu runs the same on the picked photos. The drawing styles and the in-browser anime were removed at the owner's request (the pixel style engine stays so old projects render; `js/anime.js` is no longer loaded). Each restyle starts from the original (`p.origSrc`), sending a 1280px copy (`image`, for Gemini) and a 496px one (`small`, for FLUX).
  - Server (`n8n/build-hubs-workflow.py`, generated into the Worker): restyle/image tries Gemini's image models first, then OpenAI `gpt-image-1` (edits / generations through `fetch`, when OPENAI_API_KEY is set), when GEMINI_API_KEY is set (a key without image allowance is skipped for 6 hours, `sd.gemImgOff`), then FLUX on Workers AI. A FLUX answer carries `skipped` (why the better models didn't answer), and the deploy log prints it; FLUX out of its daily 10,000 neurons stops at once and answers `quota`.
- **Light files.**
  - Photos over 3000px (`FS.PHOTO_MAX`), or JPEGs over 4MB, are re-encoded on arrival.
  - Frame files are compacted to at most 2400px, WebP with alpha when that is smaller (`FS.compactFrame`); stored old frames are compacted once on load.
  - The photos screen caches a small whole-photo thumbnail per photo (`p._gt`).
- **Base frames.** `FS.BASE_FRAMES` holds six plain white frames (thin, classic, wide, band for text, rounded, oval), drawn in any colour. They are the only ready frames in the studio and come first in the designer. The decorated frames stay for the site's samples and the event templates.
  - "🗑 מחיקת כל המסגרות השמורות" clears the user frames, and a one-time question (`fs-frames-clean-v1`) offers it.
- **Photos screen** shows each whole photo uncropped by default ("🖼 כל התמונה"), or "🧲 כמו בהדפסה".
- **Designer (`js/inv-frame.js`)**:
  - **AI frame like the invitation (the main way, "🤖 מסגרת AI כמו ההזמנה"):** `FS.aiFrameFromInvite(img, W, H, {round, band})` sends the invitation, placed on a canvas of the frame's shape (image models answer in the shape they get), to the image AI (`restyle`). `FS.invFramePrompt` asks for a new frame in the invitation's exact colours, paper and ornaments, with a window of flat pure green (#00FF00) and no text. `FS.keyGreenWindow` cuts the green part holding the centre (or the biggest one), fills specks inside it and cleans the green fringe, giving a PNG frame. Every result stays as a thumbnail to pick from (`#ai-frames`). Names and date are added as text afterwards.
  - **"✨ הכי איכותי: ליצור ב־ChatGPT או ב־Gemini" (`#ext`):** for the owner's own ChatGPT / Gemini account. It gives the invitation on a canvas of the chosen shape (`FS.invShot`), copies the instruction (`FS.invFramePrompt`), and links to chatgpt.com / gemini.google.com (plus Web Share to the apps on phones). "📥 העלאת המסגרת שקיבלתי" cuts the green window with `FS.keyGreenWindow`; when the answer's shape differs from the chosen one, the matching shape is used.
  - The basic offline builder below is folded under "גרסה בסיסית, בלי אינטרנט": `FS.frameFromInvite(img, W, H, {border, band, text, accent})` rebuilds the invitation's own border around the photo at any size. It uses nine parts: corners kept, edges repeated mirrored, a names band in the invitation's paper colour, and the window cut see-through.
  - Buttons make a portrait, landscape or square frame from it. The result is kept in the design as `D.invFrame` (WebP) and registered as a PNG frame.
  - `FS.ELEMENTS` and `FS.elementCanvas` give 15 ornaments drawn in code, in any colour. `FS.textCanvas` adds free text.
  - Elements are added on the 🧩 tab and deleted with 🗑 or the Delete key; "ניקוי כל האלמנטים" removes them all.
- **Videos.** The site's `#videos` section holds the three promo films plus `media/explainer.mp4` (60s); show.html plays the studio film. The old `media/promo.mp4` (styles that are no longer offered) was removed.
- **Promo films (Oct 22):** `media/promo/{site,studio,app}.mp4` (16:9, ~45s each) and `*-v.mp4` (9:16 for status, Reels and TikTok), with posters `*.jpg`. They are made by `videos/promo-src/build.py`, which generates six HyperFrames projects (`videos/promo-{site,studio,app}{,-v}`, git-ignored) from one scene spec. The pictures are real: screenshots taken with `videos/promo-src/capture/cap*.cjs`, the sample photos and show images, and the local-AI end-to-end pictures in `promo-src/e2e`. Render each project with `npx hyperframes@0.8.185 render -o renders/video.mp4`, then encode for the web (H.264 CRF 25/26, faststart, loudnorm -15 LUFS); the commands are in the PR that added them (#379).
  - Music: Kevin MacLeod (incompetech.com), CC BY 4.0 ("Inspired", "Upbeat Forever", "Beauty Flow"), credited on each end card and under the site videos (`promo-src/music/CREDITS.md`). The tracks were fetched by `.github/workflows/ci-music-fetch.yml` (incompetech and FreePD are blocked from the sandbox); MusicGen was not used because its weights are non-commercial.
  - The admin home has a "🎬 סרטוני תדמית" section: each film plays, with downloads in both shapes and a WhatsApp share (`PROMOS` in admin.js). The desktop bundle leaves `media/promo` out (streamed from the web).

## Collages, choosing photos, slideshow; the look (Oct 2026)
- **Look:** all four screens share one identity, a design studio for graphic and photo design.
  - **Palette and type:** velvet black, champagne gold foil and ivory, in Frank Ruhl Libre, Assistant and Heebo.
  - **Where it lives:** the studio in `css/lux-studio.css` (its `--ink` means ivory there; the near-black is `--lx-ink`), the admin in `css/lux-admin.css`, the main site in `css/lux-site.css` + `js/lux.js`, and the showcase in `show.*`.
  - **No fridge or magnets theme:** magnets are one product among several.
- **"קולאז׳" tab (`js/collage.js`):**
  - `FS.collageLayouts(ars, W, H, gap, mode, seed)` tries up to 4000 guillotine trees. Split ratios follow the photos' aspects, and the cost is crop + small cells + uneven sizes, or the first photo at about 45% in `hero` mode; `grid` is a uniform grid. It returns up to 12 distinct layouts ("🔀 סידור אחר").
  - `FS.drawCollage` cover-crops around `p.faces`, and adds margin, gap, corner radius, background and an optional title band.
  - The result is added as a photo with `applyFormat('cm', W, H)` (`p.collage`).
- **"בחירה ומצגת" tab (`js/curate.js`):**
  - `FS.scorePhoto(p)` → `p.rate`, a score from 0 to 100: sharpness via Laplacian variance (40), exposure via histogram middle and clipping (25), faces with eyes open (20) and smiles (15), using `FS.getLandmarker()` blendshapes. Reasons: מטושטשת / חשוכה / שרופה / עיניים עצומות.
  - `FS.scoreAll` adds near-duplicates (64-bit dHash, Hamming ≤ 6); in each group only the best stays good.
  - Weak photos are listed with their reasons, and can be marked or removed.
  - `FS.slideshow(list, sec, title)` plays the best N spread over the evening: a canvas with a blurred fill, a slow move towards the faces and dissolves. ⏺ records it with MediaRecorder (mp4 where supported, otherwise webm).
  - **Transitions:**
    - 14 transitions sit in the `TR` table (`FS.slideTransitions`). "אקראי (מתחלף)" is the default; it shuffles without repeating a transition twice in a row.
    - Slides are prerendered once (`makeFrame`), with the blur made by drawing small and stretching back.
    - Controls: a transition select with a live preview, transition length 0.4–2.5s, seconds per photo, and the same select in the player bar. They are saved under `fs-slide-prefs`.
    - The recording captures the same transitions.
  - `scoreAll` yields to the browser about every 14ms (requestIdleCallback), so scoring hundreds of photos doesn't freeze the page.
- `FS.busy(msg, onStop)` shows ⏹ on the busy sign, which lives in `.stage` so it shows on the photos screen too.

## Admin-only studio, calendar sync, the invitation as the magnet (Oct 2026)
- **The studio opens only for the owner** (`js/gate.js`, `css/gate.css`). `<body class="gated">` hides everything until `FS.account.isAdmin()`. A device signed in as admin opens at once, even offline at an event. `FS.account.me()` then checks with the server, and a signed-out, revoked or non-admin session closes it. Anyone else gets `FS.account.form(..., { adminOnly: true })`.
  - This hides the tool; the protection itself is on the server, since business data needs an admin token there. The public site no longer links to the studio.
- **Two screens in the admin** (`js/admin-views.js`): "⚙️ מסך מנהל" and "👁 מסך לקוח". The customer screen shows the site as customers see it (main site, showcase or designer) in a frame, at desktop or phone width.
- **Admin locked out:** the admin password comes from the GitHub secret ADMIN_PASSWORD. Never write the password in code or commits.
  - When the secret's hash changes, the server resets the admin password to it and clears lock-outs.
  - `RESET` in `.github/scripts/cloudflare-deploy.mjs` (now 'v2') changes that hash once for the same secret value. Bump it, then run the Cloudflare deploy after the owner sets the secret.
  - The emailed "forgot password" needs BREVO_API_KEY or RESEND_API_KEY, and none is set.
- **Calendar sync** (`admin-biz.js`, `#cal-link`): "📅 הוספה ל־Google Calendar" opens `calendar.google.com/calendar/render?cid=webcal://…/frame-cal?k=…`, which subscribes the private feed in the signed-in Gmail account. There is also an Apple/Outlook `webcal:` link, and the raw link sits under a fold. Google refreshes such feeds every few hours.
- **The invitation itself as the magnet** (designer, invitation tab, "💌 מסגרת מההזמנה"), the main way to make a frame from an invitation. It is made automatically as soon as the invitation is uploaded (`imCreate('smart')` in `openInvite`), and "💌 יצירת המגנט מההזמנה" makes it again.
  - `FS.inviteAsMagnet(img, W, H, rect, shape, edge)` keeps the invitation untouched (cover-fit) and cuts the window. It returns `{canvas, hole, map}`, where `map` is where the invitation sits on the page, so a window moved on the magnet maps back.
  - Shapes: rect, round, oval, arch.
  - Edges: `none`, `line` (a fine line in the invitation's darkest tone), `double`, and `mat` (a paper-coloured passe-partout inside the window).
  - `FS.invSmartWindow(img, aspect, area)` finds the quietest spot on the invitation (the least edge detail, via an integral image on a ~96px map) for a photo-shaped window: 4:5 on a tall invitation, about 4:3 on a wide one.
  - Placement buttons (`data-place`): smart, big, center, top, bottom. The magnet format is the one closest to the invitation's proportions, and the designer's names, date and line are cleared.
  - The window stays editable (`IM`: format, rect, shape, edge, map, key):
    - the sliders, ➖/➕ and the placement buttons;
    - the `#inv-sel` box on the invitation (drag to move, corner handle to resize, or draw a new box);
    - directly on the preview `#cv`, where the corners resize the window and its edge moves it. The move is shown live as an outline and rebuilt on release (`imFromPage`).
  - Rebuilds drop the previous invitation frame from `FS.USER_FRAMES` and `FS.IMGS`, so memory doesn't grow.
  - **Editing everything on the preview** (design.js, `overlay()` + the `#cv` pointer handlers):
    - the photo is dragged inside the window and the wheel zooms it (`PZ`, preview only);
    - texts with a stable key (`mg0…` from `buildMagnet`, `biz`, `line`) are dragged, resized with their round handle, or resized with the wheel when selected. The changes are kept in `D.lay[key] = {dx, dy, k}` and applied in `build()`;
    - ornaments are dragged and resized with their handle.
  - The other ways (AI frame, ChatGPT/Gemini, the basic offline frame, auto-design with ornaments, cutting pieces) are folded under "עוד דרכים" (`.dz-more`), because the owner found the ornament version tacky.

## Showcase page (`show.html`, Oct 2026)
A designed landing page for customers, linked from the site's nav ("✨ החוויה"). Its look: a fridge door at night, with enamel #EEF0F3, night #14101F, horseshoe-magnet red #E5383B, steel and foil gold. Type is Karantina for display, Assistant for body text and Rubik 900 for the letter magnets.
- **Hero:** the headline "על המקרר" is coloured plastic letter magnets. A camera flash plays on arrival, and photo magnets (`show/m*.webp`, the site's sample magnets) snap on and can be dragged.
- **"דקה אחת":** pinned and scrubbed by scroll (GSAP ScrollTrigger). A stopwatch runs 0:00 to 1:00 through flash, frame, print and in hand, and the card goes into the printer and comes out framed.
- **Styles:** one photo in ten styles, with a clip-path wipe (`show/p-*.webp`).
- **"המגנט שלכם" (`#yours`):** a live magnet. Names, date, event type, frame colour and the visitor's own photo (an object URL, never uploaded) update it as they type. "שולחים לנו את העיצוב בוואטסאפ" opens wa.me with the names, date, event and colour.
- **The fridge wall:** a magnet per event type, each with a label-maker tape, linking to its page in `l/`.
- **Packages and FAQ:** price tags held by magnets. Both are read from `business.json`, with a built-in fallback.
- **The rest:** the promo film, the booking block (WhatsApp, phone, form, designer), and magnetic CTAs.
- Page-to-page cross-fade with `@view-transition`. The shared mobile sheet's padding on `<main>` is cancelled here, so sections run edge to edge.
- GSAP 3.14.2 is vendored in `vendor/gsap/`. Without it, or with reduced motion, every section shows its final state.

## Clean editor, offline AI tab, printer and event summary (Oct 2026)
- **No top row (`js/shell.js`).** `body.clean-shell` hides `.standalone-bar` and `.topbar`.
  - Undo / redo, ◐ original and `#fmt` move into the stage bar (`.sb-quick`); 🖨️ print, 💾 save and ☰ (`#sb-menu`: business details, packages, deals, site admin, install, business site, invitation frame) go to `.sb-act`.
  - The event, text & stickers and games tab buttons are removed. `FS.openTab('event'|'games')` falls back to photos; the text pane still opens when a layer is selected. The event template (`prefs.eventOn`) is forced off, and the intro's "אירוע חדש" is hidden.
- **Undo.** `FS.undo` / `FS.redo` step every photo being batch-edited, not just the current one. `FS.resetEdits()` (⟲ איפוס in the stage bar) returns to the photo as it came in (first snapshot, AI restyle undone) and is itself undoable. The undo button shows the number of steps.
- **The computer's printers (`helper/`).** A web page can't list printers, so a small local helper answers on `http://localhost:17777` only:
  - Windows: `frame-print.ps1` + `start-frame-print.bat` (PowerShell HttpListener; `Win32_Printer` / `Win32_PrintJob` for state, Windows-reported problems such as no paper or low ink, and queue; prints a 300dpi sheet JPEG with `System.Drawing.Printing` on the printer's closest paper, from the paper's edge).
  - Mac / Linux: `frame_print.py` + `frame-print-mac.command` (CUPS `lpstat` / `lpoptions` / `lp`).
  - Both send CORS and `Access-Control-Allow-Private-Network`. The downloads are `helper/frame-print-windows.zip` and `frame-print-mac.zip`; rebuild them when the scripts change.
  - In `printlog.js`, `poll()` reads `/printers` every 5s (15s while it's not running). "המדפסות במחשב" in the output tab lists each printer with its state and queue, plus "חלון ההדפסה של המחשב". The choice is kept in `frame-studio-printer-sel` (the default printer is picked once), and every printer keeps its own ink/paper counters (`frame-studio-printers`).
  - When a printer is chosen, `FS.doPrint` goes through `FS.directPrint(plan)`: `FS.pageCanvas` per sheet is POSTed to `/print`, and the same `printed` / `print-job` events fire. The preview and the status line show the printer, its state and its queue.
- **Printer and print log (`js/printlog.js`).** Most printers don't report ink to the computer, so:
  - The owner sets a printer profile once (`localStorage` `frame-studio-printer`: name with a model list, type dye/inkjet/laser, prints per ink set and per paper roll, used counters, "החלפתי דיו" / "מילאתי נייר", a test page). The print preview shows it on top and asks for it on first print.
  - `doPrint` emits `print-job` with the plan. Each job is logged (`frame-studio-printlog`: sheets, photos, per-size counts, paper, printer), photos get `p.printed`, and a toast shows sheets out and estimated ink/paper left.
  - `#pl-bar`, fixed at the bottom left: printer, sheets sent, sheets still waiting (`FS.planPrint` over unprinted photos with the print panel's settings) and ink/paper estimates. A click opens `FS.printSummary()`: photos printed, by size and by paper, sheets, a jobs list, CSV, copy, and "סיום ואירוע חדש" (archived to `frame-studio-printlog-past`).

## Pro workflow (filmstrip, batch, styles, print plan, library)
- **The photos screen (`js/grid.js`, `#gv`).** Two or more photos added at once open the photos screen instead of the editor. Every photo is spread out on the main screen, and the tile size is a slider.
  - Picking: a click picks a photo, Shift picks a range, Ctrl+A picks all, Esc clears. A double-click or ✏️ opens that one photo.
  - Show filters: all, picked, edited, untouched or failed, plus a size filter.
  - Actions on the picked photos, right on this screen: 🎨 filter (every preset and my presets), 🖌️ instant style, 📐 size (the formats, my saved sizes, or a new size in cm that can be saved with a name), copies and remove.
  - "✏️ עריכת N התמונות" opens the editor with batch editing on. The strip then shows only those photos (`S.onlyMarked`), and "▦ כל התמונות" (`#to-grid`) goes back.
  - Exposed: `FS.showGrid()`, `FS.gridMode()`, `FS.isEdited(p)` (the business credit line does not count) and `FS.select(i)`. `FS.emit('photos-added')` fires after files are added.
- **Sizes.** Seven fixed base sizes (`FS.BASE_SIZES`: 7.5×10, 10×7.5, 10×10, 10×15, 15×10, 15×20, 20×15 cm, ids `b<w>x<h>` in mm) plus any number of the owner's own (`FS.prefs.sizes`, `[{id, name, w, h}]` in mm; `prefs.sizesV2` dropped the old seeded 5×7.5 sizes once).
  - `FS.mySizes()` (base + own), `FS.userSizes()`, `FS.saveSize`, `FS.delSize`, `FS.sizeOf('my:<id>')`, `FS.sizeOfDoc(doc)` (matches a page by mm), `FS.sizeLabel(z)`, `FS.syncFmt()`, `FS.manageSizes()` (base sizes shown fixed, own sizes editable).
  - Only these show in `#fmt` (two optgroups, plus "＋ הוספת גודל / ניהול" and a "נוכחי" entry when a page matches none), `#fmt-new` (with a 📐 גדלים button), the ☰ menu, the photos screen's 📐 menu and the print preview's per-photo size. Applied as `applyFormat(doc, 'cm', img, w, h)`. `FS.FORMATS` remains only for the site samples and the designer.
- **Any number of photos.** Photos are blob URLs (`FS.addPhotoFile`), thumbnails are drawn only when they scroll into view (IntersectionObserver), and only the photo on screen keeps a big preview (`p.cache` is cleared on switching). 150 photos load in about 3s. Project files and "my designs" turn blobs into data URLs on save (`FS.toDataURL`, async `FS.projectOf`).
- **Filmstrip (`ui.js`).** Each tile shows the frame name, the size in cm, `×copies`, 🎨 for a style, 🤖 for an AI restyle, and a quality badge. Click selects. Ctrl/⌘+click or the checkbox marks a tile, and Shift marks a range. The bar has mark all / clear / invert / "פסולות", copies for the marked photos (`p.copies`) and remove. **Batch is automatic**: marking two or more photos turns it on (`S.batch` is undefined = on, ✏️ toggles it off), and marking a photo brings a marked one onto the screen, so `FS.targets()` returns every marked photo, and `FS.batch(fn)` copies the change from the current photo to the rest. It covers sliders, tone, auto, reset, presets, frames and frame options, rotate/flip/fit, page size, background colour and styles. The event tab's "להחיל" applies to the marked photos, and "📋 העתקת הטקסט והמדבקות" copies layers to them.
- **Linked layers.** Frame words (`link: 'ft<i>'`), magnet words (`'mg<i>'`, `'mglogo'`) and layers added or copied while photos are marked share a `link`. `FS.syncLinked(L, keys)` copies text, colour, font, size, position, rotation and toggles to the same layer on every marked photo. Deleting a linked layer deletes it on all of them.
- **AI accuracy.** Person masks use MediaPipe's multiclass 256 model (with the selfie model as fallback), are brought up to 1024px and refined on the photo's edges with a guided filter. Faces are found on the whole photo plus five overlapping tiles and merged, so small faces in group photos are found too. AI restyles send 1536px and a prompt that keeps identity, the number of faces and the aspect ratio. The answer is centre-cropped back to the original's shape.
- **Motion.** Line icons on the tool rail, a ripple on press, a gold sheen on primary buttons, panels and tiles that slide in, a spring on dialogs and toasts, custom sliders and a turning-lens loader. The site's sections rise in on scroll. All of it turns off with `prefers-reduced-motion`.
- **Stage.** "▣ עריכה" or "◧ מקור | עריכה" (split: the untouched photo on the left, the page on the right). Zoom −/100%/+ (`S.zoom`). Info shows px, cm, 300dpi, zoom and copies. A histogram (RGB + luminance) sits in the adjust tab.
- **Custom size.** "📐 גודל מותאם (ס״מ)…" in the size menu, or `cm` in the event tab: `FS.applyFormat(d, 'cm', img, wmm, hmm)` sets `d.mm`. `FS.mmOf(d)` is the true size used everywhere.
- **Styles tab (`styles.js`).** 22 instant styles (also: old photo, soft pastel, colouring page, blueprint, mosaic, lomo, gold engraving, thermal), 11 in-browser AI looks (anime plus a style on top), 36 AI transformations. Instant styles run in the pipeline as `doc.photo.style = {id, amt}` (Kuwahara with integral images, Sobel ink, halftone, screentone, posterize…; at most 1400px, then mixed back): cartoon, comic, manga, pop, graffiti, sketch, oil, watercolor, stained, neon, pixel, glitch, duotone, noir. There are 20 AI transformations (3D animation, anime, manga, comic, superheroes, animals, graffiti, clay, oil, watercolor, pixel game, cyberpunk, fairy tale, astronauts, royalty, pop art, chibi sticker, caricature, 1920s, costumes) plus free text. Each sends a 1280px JPEG to the hubs server's `restyle` action (Gemini image model). The answer replaces `p.src`, and the original stays in `p.origSrc`; "↩ החזרת המקור" brings it back.
- **Print plan (`output.js`).** `FS.planPrint(job)` gives pages of `{p, x, y, w, h, rot}` in mm. Items of the same size share sheets. Layouts: fill-at-true-size with a gap, or 1/2/4/6/9. `FS.printPreview()` opens the layout dialog: paper, layout, margins, gap, cut marks, totals (items, sheets, per sheet, paper use), and a row per photo for include, frame, size and copies, with live page previews. `FS.doPrint(plan)` prints. The station calls `FS.printNow(job)` and prints at once.
- **Library (`library.js`).** "📤 פרסום לספריית האתר" renders the marked photos (1400px JPEG). It commits them with the git-data API (one commit) to `frame-studio/library/<album>/n.jpg` and prepends the album to `frame-studio/library/library.json`, using the owner's fine-grained token (Contents read/write on devops-hub) kept in `localStorage['fs-gh-token']`. Without a token, albums stay in IndexedDB (`designs` with `lib:true`). "ניהול הספרייה" removes an album from the site (one commit), and can publish local albums. The site's "אירועים" section reads `library/library.json`, shows albums by event type, and opens them in a lightbox.
- **Server.** `n8n/build-hubs-workflow.py` has the `restyle` action, rate limited per address (12/hour) and per day (200). Tests are in `n8n/test/hubs.test.mjs`, and `n8n-deploy.yml` deploys it on push.

## Deals, documents and payments (`js/deals.js`, `pay.html`)

The studio's 📑 עסקאות button opens one file per client deal, stored in IndexedDB (`frame-studio` v2, store `deals`): client, event, package (its price fills in, with a 30% deposit), extras, discount, VAT mode (none / included / plus), deposit, balance date, terms, private notes, a payments log and two signature pads. "🤝 סגירת עסקה" gives the deal a number (`fs-no-deal` in localStorage, from 1001) and prints the deal-closure document. Each recorded payment gets a number (`fs-no-pay`) and a "📄 אישור" payment confirmation. Both documents print on A4 into `#print-root` (`body.printing-doc`, RTL) and can be saved as PDF from the print dialog. The ⚙️ tab keeps the owner's payment options (Bit, PayBox, card and PayPal links, which must be https; bank details; cash/check) and document details in `FS.BIZ.pay`.

`pay.html` (`js/pay.js`, `css/pay.css`) is the client's payment page. The deal summary and payment options travel in the link (`pay.html#<base64url JSON>`, written by `FS.dealPayLink`); nothing is stored on a server. It escapes everything and only opens https links. A payment confirmation is not a tax invoice or receipt; official ones come from a licensed invoicing service.

## Accounts and the business's data on the server (`cloudflare/src/frame.mjs`)

- **Sign-in**: the admin and the customers use the sites' sign-in server (Cloudflare Worker `hasadna-auth`, the same one as SPIDER's): email and password (PBKDF2), an initial password by email, choosing one's own, lock-outs, new devices approved by email, and the owner's authenticator code when `ADMIN_TOTP_SECRET` is set. `js/account.js` (`FS.account`) wraps it.
  - Customers sign up from `design.html` with `site: 'frame'`. That gives them `sites: ['frame']`, plan `frame`, no end date, and emails in the frame shop's name, open even when SPIDER's own sign-up is closed (`n8n/snippets/access-handle.js`, test `[frame]` in `n8n/test/access.test.mjs`).
  - **Emails only go out when the Worker has `BREVO_API_KEY` or `RESEND_API_KEY`.** Without one, no initial password arrives.
- **Data**: it lives in its own Durable Object (`frame`). The Worker resolves the session in the `main` object (`whoIs`) and passes `{role, email}`; a page can never set it.
  - `GET /frame-site` returns the published site content (only the `PUBLIC` keys) and the owner's frames. `GET /frame-file?id=` serves a frame PNG.
  - `POST /frame-biz` (text/plain JSON with `token`): a person's own designs (`designs`, `design-get`, `design-save`, `design-del`). Admin only: `all`, `site-save`, `settings-save` (card numbers refused by Luhn), `deal-save`, `deals-import` (newer wins), `deal-del`, `expense-save`, `expense-del`, `frame-add`, `frame-update`, `frame-del`, `designs-of`, `design-of`.
  - Big values are split into 100KB chunks. Tests: `cloudflare/test/frame.test.mjs` (unit) and the `frame:` checks in `cloudflare/test/worker.test.mjs` (wrangler dev, in CI).
- **Booking requests** (`frameBook`, `POST /frame-book`, anyone, from the site's origin only):
  - Senders: the site's contact form (`#c-form`, now "שליחת בקשת הזמנה") and the chat, after it asks for a phone number.
  - The server checks the date against the calendar and keeps the request as `rq:<id>` with status `pending` and a number `R-101…`.
  - It answers `free` true or false. The calendar is the deals that hold a date (closed or with a payment), indexed in `cal`, plus the owner's `busy` dates, with `settings.perDay` events a day.
  - The same phone asking for the same date updates the open request.
  - Refused: a past date, a bad phone, or a card number. A hidden `website` field catches bots. The rate limit is 6 an hour per address and 300 a day.
  - The owner gets an email, and a WhatsApp message through CallMeBot when `CALLMEBOT_APIKEY` and `CALLMEBOT_PHONE` are set. The customer gets an email when they gave one.
  - **Only the owner approves.** Admin actions:
    - `request-decide` `approve` makes a closed deal with the next number and the package price, and puts it in the calendar. A taken date answers 409 `date-taken` unless `force` is set.
    - `request-decide` `decline` or `pending`, with an optional `answer` emailed to the customer.
    - `request-del`, `date-state`, and `cal-key`. `cal-key` makes the secret for `GET /frame-cal?k=`, an iCalendar feed of the events plus the pending requests as tentative, for Google Calendar's "from URL".
  - `/frame-site` returns `taken`, the full future dates only, and the site shows them as busy.
  - A signed-in customer reads their own requests with `my-requests`, shown in design.html → "👤 החשבון שלי".
- **Customers' accounts**: `all` also returns `accounts`, the frame customers from the sign-in data: name, email, phone, sign-up, last sign-in, online, active. `account-set` blocks or unblocks a frame-only customer and ends their sessions. Both are handled in the Worker against the main object.
- **Pages**: `FS.siteData()` merges `business.json` with `/frame-site`, so whatever is published in the admin shows at once; the site, the designer, the studio and `l/*.html` use it.
  - The studio's `FS.publishSite` and its deals (`deals.js`) go to the server when the owner is signed in. Each deal is saved locally at once and sent to the server after 2.5s. Studio links: `?deals`, `?deal=<id>`.
  - `admin.html` has a CSP (scripts only from the site, connections to `*.workers.dev` and the n8n host) and no GitHub token.
  - `js/admin-biz.js` holds these sections:
    - 📥 requests: approve, decline, WhatsApp to the customer, add to Google Calendar.
    - 🗓️ calendar: a month grid, events a day, and the private calendar link.
    - Deals, and reports (month and year, print and CSV).
    - Expenses.
    - 👥 customers: everyone with an account, a request or a deal, each with their designs, requests and deals, contact buttons, and block or unblock.
    - Payment and bank details.
  - The side menu links to the site, the designer and the studio.
  - `#requests` and the other hashes open a section. New requests are fetched every 90 seconds, with a count badge and a toast.

## The three platforms: site, customers' designer, admin

- **`design.html` (`js/design.js`, `css/design.css`)**: customers design their own frame.
  - They pick an event type, a frame (the built-in frames minus `business.json` `hideFrames`, plus the owner's PNG frames from `frames/frames.json`) and a magnet size.
  - They set names, date, hashtag, an extra line, font, frame colour and text colour.
  - Ornaments are image layers that can be dragged on the preview and changed in size, rotation and opacity. They can be flipped, duplicated as a mirrored pair, or copied to all four corners.
  - "📨 מההזמנה": an image or a PDF (pdf.js 3.11.174, first page). `js/invite.js` takes the colours locally (k-means) and asks the hubs server `ai` (tag `invite`) for names, date, venue, line, palette, font, frame and ornament boxes (0–1000). `FS.cutPiece` cuts those boxes with the edge colour flood-filled away, and the customer can cut a box by hand too. "✨ עיצוב מסגרת מההזמנה" applies all of it, with the biggest ornament placed in the corners.
  - "✨ עיצוב עם AI": a request in plain words becomes a JSON patch (tag `design`). A new ornament comes from the `image` action (FLUX on Cloudflare) with its white background removed.
  - PNG: "⬇️ שמירת המסגרת כ־PNG" (under the preview, and on the save tab) builds the page at 2x its 300dpi size (600dpi, e.g. 1182×1772 for 5×7.5). The frame is see-through where the photo goes, and "הדמיה" includes the photo.
  - Saving: designs go to IndexedDB `mydesigns` (`frame-studio` v3). There are PNG downloads of the preview and of a see-through frame, and a WhatsApp send (files shared on phones). `?owner` adds "הוספה למסגרות שלי בסטודיו" (`FS.addUserFrame`).
- **`admin.html` (`js/admin.js`, `js/admin-biz.js`, `css/admin.css`)**: the owner's business and content management, signed in with email and password (see above).
  - Sections: business details, the site's texts, packages, FAQ, reviews, busy dates, event types, and frames for customers.
  - Site texts: every element with `data-t` in `index.html` can be overridden from `business.json` `texts`, and `site.js` `texts()` applies them.
  - The draft is kept in localStorage `fs-admin-draft` on every change, comes back by itself, and "💾 שמירה" confirms it. The packages are one draft shared with the studio's 💰 editor through `frame-studio-packages`: the latest save from either one wins, and publishing writes the published list back. "פרסום באתר" re-reads `business.json` and writes only the changed top-level keys.
  - Preview: `index.html?preview` takes the draft by `postMessage` from the same origin.
  - The owner's PNG frames are committed at once (git-data) to `frames/<id>.png` together with `frames/frames.json`.
  - ✨ next to every text field asks the AI (tag `admin`) for 3 alternatives, and the FAQ section can suggest missing questions.
- **Hubs server, text on Cloudflare**: when Gemini can't answer, `ai` falls back to Workers AI: Llama 3.3 70B for text, Llama 4 Scout for one picture (as a data URL). Tests are in `n8n/test/hubs-cloudflare.test.mjs`.

## AI without Gemini

- **In the browser** (`js/anime.js`): AnimeGANv2 "face paint 512 v2" (MIT, `models/face-paint-512-v2.onnx`, about 9MB) through onnxruntime-web 1.20.1 from jsDelivr. It uses WebGPU when present, WebAssembly otherwise, and works in 512px tiles with feathered overlaps. `FS.LOCAL_AI` (in `styles.js`) holds the anime result plus an optional instant style on top (comic, cartoon, oil, sketch). It is free, has no quota, and keeps faces. The Hayao and Shinkai weights are personal-use only and must not be used.
- **On the server**: in the Cloudflare Worker, the hubs code sees `ENV.AI` (Workers AI). `image` uses FLUX.1 schnell, then FLUX.2 klein 4B. `restyle` uses FLUX.2 klein 4B, then 9B, then FLUX.2 dev, in a multipart form with `input_image_0` (the studio sends the photo under 512px, plus `w`/`h` for the output). It is free up to the daily neurons allowance. In n8n, which has no `ENV`, the old Gemini path stays.
- Tests: `n8n/test/hubs-cloudflare.test.mjs`. The Cloudflare deploy runs whenever `n8n/hasadna-*.json` changes, and its summary shows one real text and one real picture.

## Growth tools: chat, free dates, reviews, guest gallery, event pages

- **Chat** (`js/chat.js`, styles in `css/site.css`) replaces the WhatsApp button on the site. Fixed answers come from `business.json`: packages, FAQ, areas and hours. Free text goes to the hubs server (`action: 'ai'`, `tag: 'frame-chat'`) with the business facts and asks for JSON `{reply, lead, handoff}`. When the server is down or busy, it falls back to keyword and FAQ matching, then to WhatsApp. It asks for a quote step by step (event, date, guests, venue, name), checks the date against `busy`, and hands off to the owner's WhatsApp. The message carries `studio.html#lead=<base64url>`, which `js/grow.js` opens as a new deal. "בדיקת תאריך פנוי" and the package buttons open the chat.
- **Free dates**: in the deals list, "📢 עדכון תאריכים תפוסים באתר" writes the future dates of closed deals to `business.json` `busy` (dates only, no names). The contact form date shows free or busy.
- **Reviews** live in `business.json` `reviews` [{name, type, stars, text}] and `googleReviews`, and are edited in the deals dialog's ⭐ tab (`js/grow.js`). The site section `#reviews` stays hidden until there are some. Never invent reviews. In a deal, "⭐ בקשת המלצה" asks the client for one on WhatsApp.
- **WhatsApp Business replies**: the 💬 tab builds a greeting, an away message and quick replies from the real packages and payment options.
- **Receipts**: when ⚙️ has "קישור לתוכנת הקבלות", each payment gets 🧾, which copies its details and opens that service.
- **Guest gallery**: `gallery.html?a=<album id>` (`js/gallery.js`, `css/gallery.css`) shows a published album with save one and save all. In the studio's library dialog, "📱 QR לאורחים" draws a QR code (qrcode-generator 1.4.4 from jsDelivr, `FS.qrCanvas`) and prints a table sign.
- **Event pages for Google**: `l/<event>.html` and `sitemap.xml` are generated by `python3 frame-studio/tools/build-landing.py`. Edit the texts there and rerun it. `js/landing.js` refreshes the packages from `business.json`. `index.html` carries LocalBusiness JSON-LD and og tags.
- **Accessibility**: `accessibility.html` is the statement, linked from the footers. There is a skip link and visible focus.

## Offline AI built in, realistic sample photos, sign-in that stays (Oct 2026, v44)

**AI designs that need no internet** (`js/offline-ai.js`; the old `js/anime.js` is gone):
- Quality pass (Oct 22): only what keeps faces clean is offered. `FS.PRO_STYLES` (11 of the 22 pixel styles: cartoon, oil, watercolor, sketch, lineart, noir, duotone, oldphoto, lomo, pastel, manga). Pointillism was removed (muddy).
- With no internet (or a failed call with `offline`) and no local engine, a cloud design opens `FS.offlineChooser(label)`, which lists the built-in designs, instead of an error. `body.no-net` dims the cloud designs, and `.ax-cloud-note` says they need the internet.
- `FS.OFFLINE_AI` lists the built-in designs. They are run with onnxruntime-web 1.20 from `vendor/ort` (WebAssembly, one thread unless cross-origin isolated):
  - anime: AnimeGANv2 face paint, `models/face-paint-512-v2.onnx`, 512 tiles;
  - mosaic, candy, rain, udnie, pointillism: fast neural style, `models/style/*.onnx`, the whole photo at once.
- Read tensor values with `.data`: `getData()` is async in 1.20 and gave black pictures.
- `FS.restyleOffline(p, id, progress)` replaces the photo like a cloud design: `origSrc`, `aiPrev`, and "↩ ביטול AI" undoes it. Output is 1024px on the long side.
- The AI designs tab has a "🖥️ מובנה בתוכנה · עובד בלי אינטרנט" card at the top. It holds the neural styles, and the 22 instant pixel styles of `FS.LOCAL_STYLES`, applied as `p.doc.photo.style` (click again to remove).
- `#ax-net` says what works offline; the local engine also runs the cloud designs when installed.
- The desktop bundle now includes `vendor/ort` and the models (app content ~70 MB).
- Measured in a one-core container: candy at 1024px takes ~16 s, anime at 768px ~36 s.

**Realistic sample photos:**
- `js/real-photos.js` holds `FS.REAL_PHOTOS` {event type: [media/real/*.webp]}. It is loaded before `events.js` on index, design, studio and admin.
- `FS.realPhoto(type, seed)` feeds:
  - `FS.magnetCanvas`;
  - the site's `magnet()`;
  - the designer's `sample()`;
  - the studio's `#demo` and the event tab's demo photo.
- When the list is empty, the drawn scenes stay.
- The photos are AI-generated people, made in CI by `.github/workflows/frame-studio-photos.yml` (run by hand) with `frame-studio/tools/real-photos.mjs`. It tries the site's own image server first (`/hasadna-hubs` `action: image`, Gemini / FLUX on Cloudflare, no watermark), with Pollinations as the fallback (its watermark cropped), then sharp to 900×1350 WebP. Any file can be replaced by a real photo with the same name.
- Look at every new set before keeping it. In v46, henna-1/2 (Indian bridal look, a bindi) and holiday-1 (a Christmas tree) were deleted from the list and the folder.
- The homepage and show.html images (`show/p-*.webp`, `show/m0..m6.webp`, `show/mp.webp`) are rendered in a browser from these photos: `FS.magnetCanvas` for the magnets (m0 wedding, m1 bar mitzvah, m2 engagement, m3 birthday 6.6×6.6, m4 brit, m5 henna, m6 company; mp = wedding seed 5), and a 640px square crop of the wedding seed 5 photo run through `FS.applyStyle` / `FS.offlineStyleCanvas` for the styles. Show only styles that are still offered (PRO_STYLES and the built-in AI ones): original, oldphoto, noir, sketch, manga, cartoon, oil, lomo, anime, candy, rain.
- The sketch filter lifts dark tones (`0.2 + 0.8·L`) before its colour dodge and darkens the lines ×2.3: without the lift, deep shadows turned JPEG/WebP block noise into black squares.

**Sign-in that stays:**
- Licence:
  - `FS.license.check` has no 7-day limit: offline it is always ok;
  - `signed-out` (the 30-day session ended) re-activates quietly with the email and code kept in the vault;
  - only revoked, moved or unpaid closes it, and forgets the code.
- `FS.vault` (`js/account.js`): in the desktop program it uses `FSDesktop.vault` (Electron `safeStorage`, DPAPI on Windows) in `userData/vault.json`, and keeps nothing without OS encryption. In a browser it uses `localStorage` `fs-vault-*`, for the licence code only.
- The owner's email and password are kept only in the desktop program, after an admin login. `FS.account.relogin()` signs in again when `me` says the session ended.
- `gate.js` opens at once when there is an admin session, a licence or a saved sign-in, and checks in the background.
- "🚪 יציאה" (`FS.gateLogout`) forgets the vault.
- Tested: a licence 40 days old with no internet opens; an expired session gets a new token through `lic-activate`; a revoked licence closes.

## RAW developed for real, and the event folder on the computer (Oct 2026, v43)

**RAW files:**
- `FS.addPhotoFile` first uses the full-size JPEG the camera stored inside the RAW (fast).
- When there is none, it is under 1500px (many DNG files), or `FS.prefs.rawMode === 'full'`, the RAW is developed by `FS.decodeRaw`:
  - LibRaw through `vendor/libraw/` (libraw-wasm 1.6.0, ISC, ~1.4 MB wasm, its own module worker; it needs no cross-origin isolation);
  - half size, the camera's white balance, 8-bit, JPEG 0.95.
- Measured: a 26 MP Sony ARW opens from its preview in ~0.5 s; developed takes ~5–20 s.
- RAW is accepted everywhere photos come in: the main inputs, the strip's "+", drag and drop, and the folder station (`isImg` uses `FS.RAW_EXT`).

**The event folder (`js/folders.js`, card at the top of "שמירה והדפסה"):**
- `showDirectoryPicker` (readwrite, `id: 'frame-studio-events'`). The handle is kept in IndexedDB `fs-folders`; permission is checked with `queryPermission` and asked again with "חיבור לתיקייה".
- Each event gets a folder named after the event: the name field, or the live event's date + title, or the date + "אירוע". Inside it:
  - "מגנטים מוכנים": `FS.renderFull(p, 1)` as JPEG 0.95, rewritten only when the photo changed (`sig`);
  - "מקור": `p.origFile`, set by wrapping `FS.addPhotoFile`, with RAW bytes kept as they are.
- Settings in `localStorage` `fs-folders`: auto-save on `print-job`, and whether to keep the originals.
- "🏁 סיום האירוע" (also in the live tab, `#lv-finish`):
  - saves everything missing;
  - then **asks** whether to ZIP the event's folders;
  - the ZIP is streamed to `<event>.zip` next to the folder: stored, UTF-8 names, DOS dates, stopped above 4 GB;
  - the folders stay.
- Browsers without the API (Firefox, Safari, phones) get a note to use "שמירת הכל (ZIP)".
- It works in the Electron program too (checked: `showDirectoryPicker` exists, and LibRaw's worker and wasm load through the bundle).
- Testing in this container: mock `showDirectoryPicker` with the browser's private storage (`navigator.storage.getDirectory()`), and launch Chromium with `LANG=C.UTF-8`. Without it, Hebrew folder names silently write into the parent folder.

## The customer's design reaches the studio (Oct 2026, v42)

**Designer (`design.html` / `js/design.js`):**
- A "הבא ←" button (`.dz-next`) at the end of each step: frame → text → decorations → approve. The last tab is now "✅ אישור ושליחה".
- "📏 בדיקת הדפסה" (`#guides`):
  - It draws the cut line and the safe area 3 mm inside it (`safe(d)` from `FS.mmOf`).
  - `printCheck` warns in `#warn` about texts (not the business credit) that cross it and decorations that leave the magnet.
- **Approval** (`#approve`):
  - Fields: event date, phone, a note, and a checkbox confirming names, date, spelling and the print check.
  - It needs the customer's account; otherwise the account dialog opens, and the design is saved first.
  - It sends `design-approve` with the see-through print frame (`snapshot(2400, true)`, or 1800 when the PNG is over 4.1 MB) and a JPEG preview.
  - `#ap-st` shows when it was approved, and "my designs" mark it "✅ אושר".

**Server (`frame.mjs`):**
- Customer action `design-approve`:
  - Stores `dzf:<email>:<id>` (the PNG, ≤ `MAX_FRAME`) and `dzp:…` (the preview), and sets `approved` on the design and its index row.
  - Adds a row to `dzok` (newest first, at most 300).
  - Notify `{design}` emails the owner (`frameNotify`).
- Admin actions: `approved-list`, `approved-frame` {email, id}, `approved-del`.

**Studio (`js/live.js`), for the admin:**
- "🎨 עיצובים מאושרים של לקוחות" opens a list with these actions:
  - "🎯 המגנט של האירוע": `useDesign` saves `design` {email, id, name} on the live event and sets the station's `cfg.tplFrame`;
  - "🖼️ על התמונה שעל המסך";
  - "⬇️ PNG להדפסה";
  - "✏️ פתיחה בעורך" (`design.html?owner&open=`);
  - "🗑".
- `dzFrame` turns the PNG into one of the studio's own frames once (`FS.addUserFrame`, kept in `fs-live-dz`).
- `putDesign` applies it with `FS.setFrame`, and sets `p.noCredit` and removes the credit layer, because the frame already carries the business line. `FS.applyCredit` respects `p.noCredit`.
- When a station starts on an event with `design`, it loads that frame, and every guest photo arrives in it.

## Live event: guests' photos, big screen, couple's album, stations, reports, staff mode (Oct 2026, v41)

**Server:** `cloudflare/src/live.mjs` runs in the `frame` Durable Object through `State.liveCall`. Tests: `cloudflare/test/live.test.mjs` (unit), plus the `live:` checks in `test/worker.test.mjs`.

**Routes:**
- `POST /frame-live`: site origin only.
- `GET /frame-live-img?e=&p=&v=[&a=1]`: one photo, or its voice message.

**Event data:**
- An event `lv:<id>` belongs to the signed-in studio that made it: the admin, or a licensed studio (`role: 'studio'`, the email is the owner). `lvidx` maps id to owner.
- Each event has two random keys:
  - `k` (the guests' key, in the QR code): uploads only;
  - `v` (the viewing key): the big screen and the album, read-only.
- Photos:
  - meta `lp:<e>:<p>` = {st: new / claimed / printed / hidden, src: guest / studio, name, text, audio, station};
  - image `li:<e>:<p>` and voice `la:<e>:<p>`, both chunked through `FrameStore.putBig`;
  - limits: image ≤1.7 MB base64, voice ≤700 KB, 1500 guest photos per event.

**Actions:**
- Public:
  - `guest-info` / `guest-up` (key `k`; card numbers refused; 120 an hour per IP);
  - `feed` (key `v`; hidden photos left out; returns `k` only while uploads are open).
- Owner:
  - `ev-list`, `ev-save` (title, date, couple {name, phone, email}, open, copies 1–4, album, cost per magnet, price, bizName, google), `ev-del`, `ev-get`;
  - `claim` (the shared queue: each photo goes to one station; a claim untouched for 10 minutes returns to the queue);
  - `mark` (printed / hidden / new), `studio-up` (a printed magnet into the album), `stat` (prints for the report), `review-sent`.

**Cron** (`State.liveTick`, every 2 hours):
- Photos are deleted 60 days after the event (`purged`; the numbers stay).
- One to four days after the event, the couple gets an email with the album link and the Google review link, once, when mail is configured.

**Pages** (no sign-in; the keys are in the link; shared helper `js/live-common.js` → `window.FL`):
- `live.html` + `js/live-guest.js`: the guest's phone page.
  - Camera or gallery; the photo is scaled to 1600px JPEG on the phone.
  - Name, a written greeting, and a voice greeting (MediaRecorder, up to 30 s).
  - Styles: `css/live.css` on `pay.css`.
- `wall.html` + `js/wall.js` + `css/wall.css`: the big screen.
  - A slideshow with six transitions and Ken Burns; new photos jump the queue, marked "חדש".
  - Greetings appear as captions; the QR code is in the corner.
  - Polls every 6 s.
- `album.html` + `js/album.js`: the couple's album.
  - Tabs: everything, magnets, guests' photos, guest book with audio.
  - Saved photos and the ZIP carry the business's name small in a corner; the ZIP adds `ספר הברכות.txt`.
  - Print the guest book; review and CTA cards.

**Studio** (`js/live.js` + `css/live-studio.css`, rail tab "אירוע חי", before קולאז׳):
- The event: new, from a deal, edit, delete.
- The table sign: two on an A4, through `FS.printDoc` and `FS.qrCanvas`.
- Links: the wall (opens in a window), the guest link, the album link.
- Managing photos: hide, show, back to the queue.
- The open-for-uploads switch.
- The station:
  - Name, and print each photo at once or 2, 4 or "fill" on a sheet, with auto-print.
  - Double print (`copies`, set as `p.copies`).
  - "🎯 העיצוב של התמונה שעל המסך" stores `cfg.tpl` (a copy of the doc) and applies it to every guest photo with `FS.fitPhoto`.
  - It polls `claim` every 4 s.
  - On `print-job` it marks the photos printed, adds to `stat`, and uploads each printed magnet once to the album (`p.albumUp`).
- The event report: guest photos, greetings, magnets, paper cost, income, profit. A monthly report with CSV.
- Review reminders for events of the past week: a WhatsApp message to the couple with the album and the Google link.
- Staff mode: `body.staff-mode`. The PIN is SHA-256 in `localStorage` `fs-staff`. Only these tabs stay: photos, adjust, frames, output, live. The ☰ menu and the owner blocks (`.lv-owner`) are hidden. A bar offers exit with the PIN.
  - It is a convenience for an event worker, not a security boundary.

**Main site:** `index.html` `#tech` has cards for these features.

**Testing:**
- Run `wrangler dev` on 8787.
- Serve the repo on 8099.
- In Playwright, route `spider-auth…workers.dev` to localhost with `Origin: https://devopsdevopshaim-wq.github.io`.
- Put the admin session into `localStorage` `frame-session`.

## Desktop program fixes, collage shapes, undoing AI (Oct 2026, v39)

- **AI in the program**: Chromium no longer falls back to software WebGL by itself, so on a computer whose graphics driver it rejects, `getContext('webgl2')` is null and MediaPipe (faces, cut-outs, quality check, smart centring) failed with "רכיב ה־AI לא נטען" (`_glActiveTexture ... activeTexture`). `desktop/main.js` sets `app.commandLine.appendSwitch('enable-unsafe-swiftshader')`, which gives software WebGL only when the GPU is unavailable.
- **Closing**: the studio's `beforeunload` (unsaved photos) made Electron cancel the close silently, so the X did nothing. `will-prevent-unload` now asks (יציאה / ביטול) with `dialog.showMessageBoxSync`. Desktop only: a ✕ `#app-close` in the stage bar and "✕ סגירת התוכנה" in ☰ call `FSDesktop.close()` (preload → IPC `app:close` → `win.close()`).
- **Opening again**: `will-quit` shuts the local AI engine down and forces `app.exit(0)` after 4 s, so nothing keeps the single-instance lock. A second launch focuses the window, opens a new one if none is left, or relaunches if the old run is quitting.
- **Removing the program**: `desktop/build/installer.nsh` (UTF-8 with BOM, `nsis.include`):
  - `customCheckAppRunning` force-closes `Frame Studio.exe` and `sd-cli.exe` before installing or removing, because a stuck background run made the old uninstaller give up.
  - `customUnInstall` (not on updates) offers to delete `%APPDATA%\Frame Studio` (settings and the local AI, up to ~6 GB).
  - The program appears in Windows' apps list as "פריים־סטודיו (Frame Studio)".
  - In the studio, ☰ → "🗑️ הסרת התוכנה מהמחשב" calls `FSDesktop.uninstall()` (IPC `app:uninstall`): it asks, starts `Uninstall *.exe` from the install folder, detached, and exits.
  - `download.html` has a "how to remove" section.
- **Undoing AI designs**: `FS.restyle` keeps up to 5 earlier AI results in `p.aiPrev`. `FS.unstyleStep(p)` goes back one step, and `FS.unstyle(p)` goes back to the original. A "↩ ביטול AI" `#ai-undo` button appears in the stage bar whenever the photo on screen has an AI design. The AI designs tab has `#style-back` (last design) and `#style-orig` (original), both for the photo or for all marked photos.
- **Collage** (`js/collage.js`):
  - Arrangements (`SPECIAL` in `FS.collageLayouts`):
    - `polaroid`: rotated cards with a wide bottom;
    - `film`: strips with sprocket holes, from `cells.under`;
    - `heart`: a heart of small squares, where photos repeat;
    - `circle`: a big round photo and a ring around it;
    - `hex`: a honeycomb.
  - Photo shapes `#cl-shape`: rect, circle, oval, heart, hex, arch, diamond (`shapeBox` / `shapePath`).
  - Photo styles `#cl-deco`: none, white border, shadow, gold line, thin line.
  - Background styles `#cl-bgs`: solid, soft glow, paper, dots, stripes, plus colour swatches `#cl-sw`.
  - Cells may carry `shape`, `rot` and `card`.
- **Testing the program locally**:
  - Download Electron with `node node_modules/electron/install.js`.
  - Run it under `xvfb-run` with `--remote-debugging-port`.
  - Connect with Playwright `connectOverCDP`.
  - For the server, map `spider-auth...workers.dev` to a local HTTPS mock with `--host-resolver-rules`, with the mock's CA added to `~/.pki/nssdb`.

## Professional editor, richer edits, local AI (Oct 2026)
- **Look:** a pro layer at the end of `css/lux-studio.css` makes the studio a neutral graphite workspace (#121214 / #1B1B1E / #232327, hairlines in black and white with alpha), with champagne for active states and the main actions.
- **`js/pro.js`:**
  - A status bar under the photo: name, i/n, px, cm, dpi, zoom, where the AI runs, and "? קיצורים". It mirrors the hidden `#stage-info`.
  - A shortcuts sheet (`?`) and new shortcuts: `[` `]` previous/next photo, `0` fit, `+`/`−` zoom, `\` held to compare.
- **Adjust pane (Lightroom-style):**
  - Seven collapsible sections, each with a reset: אור, צבע, נוכחות, מיקסר צבעים, דירוג צבע, עקומה, אפקטים.
  - One-row sliders with a number box; double-click resets a slider.
  - New adj fields: `dehaze`, `texture`, `hsl` (8 bands), `grade` (shadows/mid/highlights hue+amount, balance), `curve` (points).
    - The object ones are `null` unless used, and `FS.adjPlain(a)` tells whether the photo needs a pixel pass.
    - `adjustPixels` stays a single pass with LUTs (a 33³ LUT for the mixer in fast preview).
  - The styling is in `css/edits-x.css`.
- **Filters:** 59 presets in category chips. Thumbnails come from one 132px copy and are drawn in chunks.
- **Local AI, desktop only:**
  - Code: `desktop/local-ai.js` (pure Node, tested by `cd desktop && node --test test/local-ai.test.js`), wired in `desktop/main.js` and `preload.js` as `window.FSDesktop.localAI`.
  - Engine and model: stable-diffusion.cpp from GitHub releases (Vulkan by default, falling back to CPU) running FLUX.2 klein 4B, the same model as the cloud. Apache-2.0, so commercial use is fine. About 5.5 GB is downloaded from Hugging Face to userData/local-ai.
  - Panel: `js/local-ai.js` and `css/local-ai.css`, reached from the AI tab and ☰.
  - Mode in `fs-ai-mode`:
    - auto: cloud when online, local when offline or when the cloud fails;
    - local;
    - cloud.
  - `FS.askServer` in `js/ai.js` routes `restyle`/`image` through `askLocal` when the mode says so; text AI stays in the cloud.
  - **Proven end to end (Oct 22)** by `.github/workflows/local-ai-e2e.yml` (`desktop/scripts/local-ai-e2e.mjs`, run by hand on windows-latest, pictures pushed to the branch `ci-local-ai-e2e`): the CPU build installed from the real GitHub/HF in 30 s (sd master-987, flux-2-klein-4b-Q4_0 2.46 GB, Qwen3-4B-Q4_K_M 2.5 GB, flux2-vae 336 MB), and 3d / anime / oil on a 512×768 wedding photo all came out at cloud quality with the faces kept, about **24 minutes each** on 4 EPYC cores. So the CPU build works at 768 by default (`localSize`) and the panel says 10–25 minutes; with a 6 GB+ graphics card (Vulkan) it should be tens of seconds (not measured).
  - **The download is visible everywhere (v50):** a floating card (`#la-float`, `showFloat` in js/local-ai.js) on every screen with %, GB and time left; the taskbar button's progress bar (`FSDesktop.progress`, `app:progress` → `setProgressBar`; red when it fails); at the end "✅ ההתקנה הסתיימה" on the card and a Windows notification (`FSDesktop.notify`, `app:notify`; `setAppUserModelId('il.frame-magnets.studio')`). A page reloaded mid-download follows it again from `status()` (`followStatus`).
  - **Installs itself:** the first opening with internet starts the download in the background (`fs-ai-local-auto`; stopping or removing it turns that off), the progress shows on the AI tab pill and the ☰ button, then `activate()` makes a 256×256 test picture and, if the graphics-card build fails, installs the CPU build and tests again. The NSIS installer says so (`customInstall`, new installs only) and runs the program at the end (`runAfterFinish`).
  - The instant pixel filters are no longer offered in the AI tab or the no-internet dialog (the owner found them ugly); without internet the dialog points to the local engine. An experiment with Magenta arbitrary style transfer and more AnimeGAN weights was judged not professional and left out.

## AI engines and more designs (Oct 22)
- **Engine choice:** the hubs server (`n8n/build-hubs-workflow.py`) takes `engine` on `restyle`/`image`: `gemini`, `openai` (gpt-image-1, needs OPENAI_API_KEY), `flux` (Workers AI, Cloudflare only) or `free` (Pollinations). Empty means each in turn, as before. An engine the server lacks answers `engine-off` (503); an unknown one `bad-engine`. `action: 'engines'` lists what is on. Tests are in `n8n/test/hubs-cloudflare.test.mjs`.
- **Studio:** the AI tab has a "⚙️ מנוע ה־AI" bar. It shows auto, the engines `FS.aiEngines()` reports, and "🖥️ מקומי" in the desktop program; the choice is stored in `fs-ai-engine` (`FS.aiEngine`). `FS.askServer` sends `engine: 'local'` to the local engine and any other engine straight to the cloud.
- **3 versions:** "🎯 3 גרסאות לבחירה" (`fs-ai-variants`). For one photo, `runVariants` asks up to three engines at once (`FS.restyleTry`, which does not apply), then shows a chooser (`.ai-vars`); the picked one is applied with `FS.applyAI`. Failed engines are listed with their reason. With several photos, the chosen engine runs as usual.
- **Live check (Oct 22, `.github/workflows/frame-ai-health.yml`, run by hand):** Gemini images answered 429 (no billing on the key), Workers AI was out of its 10,000 daily neurons, and Pollinations without POLLINATIONS_TOKEN opens only `gptimage` (kontext, nanobanana and seedream need a "pollen key"). The n8n hub answered "problem executing the workflow". So the free engine now asks `gptimage` first without a key, remembers key-only models for 6 hours (`sd.polKeyOnly`), waits once on its 429; `engines` drops FLUX for the rest of the day once the neurons run out (`sd.fluxOffDay`). For AI that always works, the owner needs billing on the Gemini key, a Pollinations key, Workers Paid, or an OpenAI key.
- **26 more styles** in `FS.AI_STYLES` (62 now): Israel and the holidays (the Kotel, Jerusalem, Tel Aviv beach, Hanukkah, Seder, Rosh Hashana, a chuppah at sunset), travel (Paris, Santorini, a safari, underwater), looks (classic 2D animation, dreamy anime, fashion dolls, a 1950s wedding, classic Hollywood, a fashion shoot, a child's crayon drawing) and materials (marble, wood, origami), plus vikings, samurai, Egypt, a flower crown and a vintage circus.

## Main site navigation and a lighter desktop program (Oct 2026)
- **index.html's menu is short:** works, frames, how it works, design it yourself, packages, questions, contact. Then the studio download and "👤 כניסה".
  - The full editor, the showcase, and the admin and studio links are in the footer.
  - Under 1120px a "תפריט" button (`#menu-btn`, code in `js/lux.js`) opens a full-screen menu. The header drops its blur while open, so the fixed menu fills the viewport.
- The hub strip (`.standalone-bar`) is hidden on the business site.
- The events section (`#events`) stays hidden until there are albums.
- **The desktop bundle leaves out:**
  - the unused anime model and onnxruntime (`models/face-paint-512-v2.onnx`, `vendor/ort`);
  - the 16 MB fine background model, which is fetched from the web when online, with the small one used offline;
  - Electron locales other than `he`/`en-US` (`electronLanguages`).
  - NSIS compression is `maximum`. The app content went from 52 MB to 17 MB.
- `.github/workflows/portfolio-manage.yml` had invalid YAML (a `: ` in a plain `run:` line) and failed on every push; that step now uses a block scalar.

## Paid licences, the purchase agreement, downloads (Oct 2026)
- **A licence opens only after the owner records a payment.**
  - `lic-activate` answers `license-unpaid` (402) until the licence is paid.
  - `lic-check` closes the studio if the payment is removed.
- **The owner's actions:**
  - `lic-pay` {email, amount, date, method, ref, note} adds a payment and marks the licence paid. `undo: '1'` with the payment's `at` removes it.
  - `lic-create` takes `price`, plus `paidNow`/`amount`/`method`/`ref`.
  - `lic-settings` {price} sets the default price, kept in `sd.licSettings` (default 990 ₪). The public `lic-info` returns the price, which `download.html` shows through `js/download.js`.
- **Purchase agreement:** `agreement.html`, version **v1**, held in `FS.license.AGREEMENT`.
  - The gate has a required checkbox. `lic-activate` needs `agree: 'v1'` and stores `L.agreement = {ver, at, ip, ua}`.
  - A new version: bump both the page and `AGREEMENT`, and everyone accepts again on their next activation.
  - The text is a base draft and should be checked by a lawyer.
- **Admin "🔑 רישיונות סטודיו":**
  - Counts: downloads of the installer (GitHub releases API, public; admin.html's CSP allows `https://api.github.com`), licences, paid, installed, used this week, software income, this month, and money waiting.
  - A price setting, and a payment form per licence (💰) with a payments list and delete.
  - Each licence shows its payment status and whether the agreement was accepted.
- **"🔥 טרנדים ויראליים":** in `js/ai-studio.js` (`VIRAL`, 22 complete prompts, e.g. action figure in a blister pack, snow globe, toy-brick minifigures, movie poster, trading card, toddlers, 50 years on). They use `KEEP_FREE`, which keeps the faces recognisable but doesn't lock the framing or age.

## AI pictures that don't run out (Oct 2026)
- **The server's image order** (`n8n/build-hubs-workflow.py`, `restyle` and `image`):
  1. Gemini (this key has no image allowance, so it is skipped for 6h).
  2. OpenAI (if OPENAI_API_KEY is set).
  3. FLUX on Workers AI (the free daily allowance). Output is now at most 1024px, about 3× more pictures a day.
  4. **Pollinations**: free, with no daily allowance.
- **Pollinations, new picture:** `flux`, then `turbo`.
- **Pollinations, photo edit:** `kontext`, then `nanobanana`, `seedream`, `gptimage`.
  - Pollinations reads the photo from a link on the Worker, `GET /hubs-tmp?id=<40 hex>`. It lives 3 minutes in the hubs Durable Object's memory and is never stored (`ENV.TMP_PUT`, through a Proxy over env in `State.handle`).
  - The optional secret `POLLINATIONS_TOKEN` (free at enter.pollinations.ai, a key "sk_…"; auth.pollinations.ai closed) lifts the anonymous limit and opens the edit models. The deploy passes it if set.
  - Privacy: photos sent this way go to a third-party free service (`private=true`, no logo).
- **Caps:** IMG_DAY is 800 and IMG_IP_HOUR is 60; the hubs test was updated to match.
- **Combos in `js/ai-studio.js`:** 40 styles, 38 places, 29 outfits, 19 moods and 54 ready combos.

## Studio licences and the desktop program (Oct 2026)
- **Who can open the studio:** the owner (admin sign-in) or a licence holder. `js/gate.js` shows two tabs, "🔑 קוד הפעלה" (email + code) and "🔐 מנהל".
  - A licence holder gets `body.studio-licensed`, which hides the owner's business screens and admin links (`css/gate.css`).
  - ☰ has "🚪 יציאה".
- **Server** (`n8n/snippets/access-handle.js`, the `lic-*` actions on `/hasadna-auth`):
  - **One licence per email** in `sd.licenses`. The code is random, `FS-XXXX-XXXX-XXXX-XXXX` (31-letter alphabet, ~79 bits). It is kept in the server so the owner can see it; only an admin session can list it.
  - **`lic-activate` {email, code, machine}** binds the licence to the first machine (`sha256('lic-machine:'+machine)`). Another machine gets `license-in-use`, an entry in the history, and an email alert to the owner. It allows 12 tries per IP per hour and locks the email for an hour after 6 wrong codes. It opens one `studio` session (30 days), ending any other for that licence.
  - **`lic-check` {token, machine}** answers on every studio start. A revoked licence ends the session; so does a token used from another machine (`license-moved`). It renews the session while in use.
  - **Admin actions:** `lic-list`, `lic-create` {email, name, phone, note, send}, `lic-set` {active}, `lic-release` (frees the computer), `lic-rotate` (new code; the old one stops), `lic-mail`, `lic-delete`.
  - A `studio` session is not a site login (`me` refuses it).
  - Local server test: `node /path/lic.mjs` against `wrangler dev`; the 20 checks are described in PR history.
- **Page side** (`FS.license` in account.js):
  - The machine id is `window.FSDesktop.machineId()` in the desktop program (a hash of the Windows MachineGuid), or the browser's device id.
  - The licence is kept in localStorage `frame-license`.
  - Offline, a licence checked in the last 7 days keeps working.
- **Admin:** "🔑 רישיונות סטודיו" (`js/admin-licenses.js`).
  - Counts: total, active, installed, in the desktop program, used this week.
  - Issuing a code shows it in a card, with copy and WhatsApp.
  - Per licence: copy, WhatsApp, email, release computer, new code, cancel/restore, history, delete.
- **`download.html`** links the Windows installer `https://github.com/devopsdevopshaim-wq/devops-hub/releases/download/desktop-latest/FrameStudio-Setup.exe` and explains SmartScreen and activation. The main site's nav has "⬇ הסטודיו למחשב"; the footer links download and studio.
- **The desktop program** is in `desktop/` (Electron), built by `.github/workflows/desktop-build.yml`; see `desktop/README.md`.

## Customers' way in, and RAW photos (Oct 2026)
- **admin.html opens on "👤 כניסת לקוח"**, with no password: name plus phone or email (`FS.account.enterForm`). "🔐 כניסת מנהל" is the second tab; `admin.html?admin` opens on it.
  - With an email, the server emails a 6-digit code (`frame-code`). The right code (`frame-code-verify`, 5 tries, 10 minutes) creates or opens a frame client (`sites: ['frame']`), approves the device as an emailed password would, and opens a client session.
  - With a phone only, or when the code can't be emailed (`mail-failed`: no BREVO_API_KEY or RESEND_API_KEY), the customer enters as an unverified visitor (`frame-visit`).
  - Every entry is recorded in `sd.frameVisitors` (name, email or phone, first and last visit, visits, verified). The admin's `all` call returns it as `visitors`, and the customers screen shows it in "🚪 מי נכנס למסך הלקוח", with counts for 24h, 7 days and verified.
  - A customer gets the customer screen (`body.adm-client-mode`: only the client view of admin-views.js, with "שלום NAME" and a logout). The visitor is kept in localStorage `frame-visitor`.
  - The main site's nav has "👤 כניסה" (admin.html), and the footer has links for customers and the owner.
- **Server source:** the cases are in `n8n/snippets/access-handle.js`. Rebuild with `python3 n8n/build-access-workflow.py`, then `cd cloudflare && node build.mjs`. `frameVisitors()` is in `cloudflare/src/worker.mjs`.
- **WhatsApp codes to customers** would need the WhatsApp Business Cloud API (Meta: a business account, an approved authentication template, paid per message). It isn't wired; CallMeBot only messages the owner's own phone.
- **RAW** (`FS.RAW_EXT`: CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2, PEF and others):
  - `FS.addPhotoFile` takes the biggest embedded JPEG in the file and applies the TIFF orientation tag 0x0112.
  - The photo inputs' `accept` lists the RAW extensions, since Windows hides them under `image/*`.
  - A RAW file with no embedded JPEG fails with a clear reason.

## Speed (Oct 2026, the owner's computer is slow)
Profile with Playwright, CPU throttling ×4 (CDP `Emulation.setCPUThrottlingRate`) and a longtask observer before changing anything heavy.
- `FS.PHOTO_MAX` is 2400 (300dpi on the biggest 15×20 magnet).
- `FS.processed` skips the getImageData/putImageData pass when the photo has no edits.
- The grid's whole-photo tiles draw from `FS.smallOf(p, 720)`, a small copy made once.
- While dragging or using a slider, the stage draws at most 640px.
- Never use `toDataURL` on big canvases; use `FS.canvasURL(c, type, q)`, which goes through toBlob and FileReader. This is used for frames and the invitation frame.
- Frame tiles (`buildFrames`) render on a ~320px copy of the page, are cached in `FP`, and are drawn a few at a time in idle time.
- The studio has no `backdrop-filter`; it repainted every frame and every grid tile.
- `#file-frames` accepts any image. A frame without transparency (JPG) gets its flat centre cut as the window by `FS.cutFlatWindow` (a flood fill from the centre with a soft edge).

## Entry screen
- `studio.html` opens on `#intro` (`js/intro.js`, `css/intro.css`). It is a design studio's portfolio wall: three columns of the studio's work (`show/p-*.webp`), matted like prints with a number and a name, drifting slowly. The motion is CSS transform only and pauses on hover. There is no WebGL, no three.js and no fridge, at the owner's request (the fridge and `js/fridge3d.js` were removed in Oct 2026).
- The copy side has the date line, a gold-foil title and four ways in: new event, open photos, continue project and my designs. The owner asked for no link row under them; admin, the business details, packages, deals and the designer are all in the studio's ☰ menu. "לסטודיו Enter" sits in the top corner, and Enter or Esc closes the screen.
- Its counts come from this browser only (saved events, magnets printed, my frames), and a zero is left out. Dropping files also closes it. `?skip` in the address skips it, which is what the tests use.

Edit the files in place. Push to `main`: `.github/workflows/vacation-hub-pages.yml` publishes `frame-studio/` to GitHub Pages (about two minutes). If you add a file, add it to `FILES` in `sw.js` and bump `CACHE`. Every page loads its own `js/` and `css/` files with `?v=N` (now 38). Bump that number in all the `*.html` pages on each release, together with `CACHE`, so a new page never runs with old scripts from the browser cache. That mix froze the studio intro and the designer in Oct 2026. `sw.js` fetches with `cache: 'no-cache'` and, offline, falls back to the cache with `ignoreSearch`. Each page also has an inline self-heal script at the top of `<head>` (`window.FS_V`). It compares `FS_V` with `version.json` (fetched with no-store; the service worker skips it). On a mismatch it unregisters the service worker, deletes the caches except the AI models cache (`frame-studio-ai*`), and reloads once with `?fresh=`. Any script error from `/frame-studio/` shows a "🔄 רענון מלא" pill that calls `FS_HEAL`, and the ☰ menu has the same action. **On each release run `python3 frame-studio/tools/bump.py N`.** It sets `?v=`, `FS_V`, `version.json` and `CACHE` together, and recomputes the sha256 of the self-heal script in admin.html's CSP (`script-src 'self' 'sha256-…'`); without that the inline script is blocked there.
- Opening photos (`addFiles` in ui.js) yields between photos and shows "טוען תמונות… i מתוך n" with the file name and size, plus a stop button. A photo that has not opened after 45s is skipped. `FS.addPhotoFile` first reads the file into memory, so an unreadable cloud placeholder fails at once; it recognises HEIC by its `ftyp` header (outside Safari). Every failure carries a Hebrew `err.why`, and a dialog lists the files that didn't open, with the reason and the version. The ☰ menu shows the version next to "רענון מלא". Decoding stays on the plain `<img>` path (`FS.addPhotoFile`); a createImageBitmap path hung on the owner's Windows Chrome app in Oct 2026, so don't bring it back. Business details change in `business.json` only.

## Checking it
Serve the repo root (`python3 -m http.server`) and open `/frame-studio/` (site: check `.mag`, `.g-item canvas`, the designer `#d-canvas` after changing `#d-type`/`#d-names`, no sideways scroll at 390px) and `/frame-studio/studio.html`. Studio, with Playwright: click `#demo` (a drawn sample photo), move `[data-adj]` sliders, click `#presets .tile`, `#gen-frames .tile`, set `#file-frames` with a PNG that has a transparent middle and check `FS.USER_FRAMES`, `#add-text`, drag on `#view`, Ctrl+Z, open each `[data-game]`, then `#save-one`, `#save-all` (ZIP), `#out-type [data-t=pdf]` (check with `pdfinfo`), `#save-project` and reopen it through `#file-project`, and `#print` with `window.print` stubbed (check `#print-root .pp` and `#page-size`). For AI, route `cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/**` to a local `npm pack` copy and load `portfolio/img/maya-full.jpg`. For the event flow: fill `#mg-prompt` and click `#mg-make` (mock `/webhook/hasadna-hubs` with `{ok:false,error:'no-key'}` to test the local fallback), `#qc-one` then read `FS.cur().quality`, `#face-all`, and the station by replacing `window.showDirectoryPicker` with a fake folder whose `values()` yields files, `#st-print` on and `window.print` stubbed. Check there is no horizontal scroll at 360px.

## Rules
- Answer in Hebrew unless the user writes in another language. The site is RTL.
- Do not name or copy another company's product (for example MAGNETOTI); this is the user's own tool.
- Do not add keys, accounts or personal data to the repo. Photos stay in the browser unless the user presses the editing assistant.

## Wide stays wide, tall stays tall on import (Oct 28, v71)

- New photos used to take the default size as is (10×15 portrait), so wide photos came in tall.
- `FS.matchOrient(d, img)` (core.js) now turns the page to the photo's own direction right after import:
  - saved and preset sizes swap their mm through `'cm'`;
  - `orig` / `custom` swap the pixels;
  - square photos or square pages are left alone.
- It is on by default. It follows `FS.prefs.keepOrient`, which is the "לפי כיוון התמונה" checkbox (`#mt-orient`) in the size bar (mate.js); the checkbox is now saved.
- The event template (`FS.applyEvent`) still forces its own size when it is on.

## Tall and wide sections, a frame for each direction (Oct 28, v72)

- mate.js has a direction filter: `ori` = all / tall / wide. It is saved as `fs-mate-ori` and shown as the `.mt-ori` segment, with counts, in two places: the "📁 תמונות" bar and the edit bar.
  - `oriOf(p)` reads the page: wider than 1.02 is wide, taller than 1.02 is tall, anything else is square.
  - `byOri` filters, or in "all" groups tall, then wide, then square, keeping the import order. Both `shown()` and `editList()` go through it.
  - The main grid puts an `.mt-orih` heading before each group. Its "✔ סימון כולן" button marks or unmarks the whole group.
- The frames panel has a "מסגרת לפי כיוון" box. It holds two selects, `#mt-ftall` and `#mt-fwide` (remembered as `fs-mate-f<o>`), and their `[data-fori]` "החל" buttons put the chosen frame on every photo of that direction.
- A PNG frame has a direction (`frameOri` from `USER_FRAMES[id].aspect`). It is listed only in its own direction's select. Clicking it in the chips reaches only the targets of that direction, and a toast reports the rest as skipped. This matters because `FS.setFrame` reshapes the page to a PNG frame's aspect, which would otherwise flip a wide photo tall.

## Friendlier edit screen: one whole photo, a strip, side arrows, slides (Oct 28, v73)

- **Photos per screen** (edit view, mate.js): the choices are now 1, 2, 4, 6 and 9, with 1 as the default (`fs-mate-en2`).
  - `eCols` gives 1 column for 1, 2 columns for 2 and 4, and 3 columns otherwise.
  - The tile size is capped at 1600 for 1 or 2 per screen.
  - Each tile shows its whole page (contain).
- **Before | after** is off by default (`fs-mate-cmp2`), so the photo gets the whole space. Holding a tile for 260 ms shows the original over it (`.mt-peekw`), and letting go returns to the edit.
- **Edit view navigation:**
  - The grid sits in `.mt-estage` with big round side arrows `#mt-enavp` / `#mt-enavn` (SVG chevrons). In right-to-left the next page is on the left. The small top arrows are hidden.
  - `#mt-estrip` is a strip of every photo in `editList()`, drawn lazily as `.mt-pj` tiles. The photos on screen are lit, and a click goes to that photo's page (`ePageGo(0, to)`).
  - Swiping (more than 70 px horizontal within 700 ms) turns the page.
  - ← and → turn the page as well as PageUp/PageDown; ← is next.
  - `slide(el, n)` adds `.sl-n` or `.sl-p`, a 0.32 s slide-and-fade in from the side the page comes from. It respects reduced motion.
  - The counter reads "2 מתוך 8".
- **Design view** has the same side arrows on the canvas (`#mt-dnavp` / `#mt-dnavn`), and `step()` slides too.

## Free trial, free tier, event pass and subscriptions (Oct 29, v74)

**Server** (`n8n/snippets/access-handle.js`, built into `n8n/hasadna-access.json` with `python3 n8n/build-access-workflow.py`; Cloudflare builds from that JSON at deploy):
- `TRIAL = { events: 2, days: 30, maxDays: 90, eventPrints: 20 }` and `PASS_HOURS = 48`.
- `planOf(L)` returns one of:
  - `pro`: paid, and `paidUntil` (if set) is still in the future;
  - `pass`: `passUntil` is still in the future;
  - `trial`: within 90 days of the start, and either fewer than 2 events or still within 30 days;
  - `free`: anything else, with `was` set to trial or sub.
- `licOpens(L)`: a licence opens when it is paid, on trial, or once had a period or a pass. A licence the owner issued and nobody paid for still answers 402.
- New actions:
  - `trial-start` (public): name, email, phone, machine and agreement. It allows one trial per email and one per computer (`sd.trialMachines`), creates a licence with `trial: {start, events}` and a code, returns a token, the code and the plan, and alerts the owner with the lead.
  - `trial-event` (session): a day with at least 20 prints counts once.
  - `plan-request` (session): pass / month / year / full. It sets `L.planReq` and alerts the owner with the price.
- `lic-pay` takes `plan`:
  - `full` (the default) sets `paid` and removes `paidUntil`;
  - `month` / `year` set `paid` and add 30 / 365 days to `paidUntil`;
  - `pass` adds 48 h to `passUntil` without setting `paid`, and its payments are tagged `kind:'pass'`.
- `lic-settings` takes `passPrice` / `monthPrice` / `yearPrice` (defaults 79 / 89 / 790; full 990). `lic-info` returns them.
- `lic-activate`, `lic-check` and the admin view all return `plan`.
- Tests are in `n8n/test/access.test.mjs` (`studioTrial`); `node n8n/test/run-all.mjs` must pass.

**Program:**
- `account.js`:
  - `FS.license.trialStart(name, email, phone)` keeps the code in the vault;
  - `FS.license.plan()` / `setPlan()` read and write the plan cached with the licence, and emit `plan`.
- `gate.js`: "🎁 ניסיון חינם" is the first, default tab, ahead of "🔑 קוד הפעלה" and "🔐 מנהל".
- `js/plan.js` (loaded last):
  - `FS.planTier()`: the owner and licences from before plans count as full. It ages the cached plan by the clock and by the events counted locally (`fs-plan-events`).
  - `FS.can(what)` and `FS.planGate(what)`.
  - The free tier:
    - `FS.renderFull` adds a band "נערך באופטימוס · פריים מגנטים · גרסה חינמית" to every print and file;
    - `FS.askServer` allows 3 restyle/image calls a day (`fs-plan-ai`), then returns `plan-limit`;
    - `FS.openTab('collage')`, `[data-fm-open]` / `FS.frameMaker.open` and `FS.localAI.open` are gated;
    - `ai.js` drops the local engine when `!FS.can('local-ai')`.
  - `FS.on('printed')` totals the day's prints (`fs-plan-day`) and reports `trial-event`.
  - `#plan-pill` sits in the workspace header and shows the trial (events and days left), the pass, the free tier, or a subscription ending within 7 days.
  - `FS.upgrade(why)` opens a window comparing free with full and offering 4 plan cards. "📩 בקשה" sends `plan-request`, with WhatsApp as a fallback. The window opens by itself once, when the trial ends.
- `admin-licenses.js`:
  - a plan cell (trial events and end date, pass, subscription, free, 📩 request);
  - the payment row has a plan select that is prefilled from the request;
  - price fields for the plans;
  - stats for trials and requests.
- `download.html` advertises the trial, and `download.js` shows the subscription prices.

## Verified registration, usage hours, the AI-focused free tier, tips and a guide (Oct 29, v75)

**Registration (server, access-handle.js):**
- `trial-start` is gone. Every entry to the trial is verified in two steps:
  1. `trial-code` takes a full name (two words), a phone (`0\d{8,11}`), an email and `where` (`download` or `app`). It stores `sd.trialLeads[e]` and emails a 6-digit code, valid for 30 minutes with 5 tries.
     - The mail is not soft, so a failed send answers `mail-failed`.
     - The code is also kept in plain text (`code.plain`) so the owner can send it by WhatsApp from the admin.
  2. `trial-verify` checks the code:
     - with no machine (the download page), it marks the lead verified and returns the exe URL (`STUDIO_EXE`);
     - with a machine (the program), it starts or re-signs the trial on that computer (one per email and one per computer);
     - a buyer verifying their email gets their own licence.
  - The owner is alerted once per new verified lead, with name, phone and email.
- `usage` (session) takes `days` as JSON `{YYYY-MM-DD: minutes}` plus `prints` and `ai`, and adds them to `L.usage` (the last 120 days are kept).
- `lic-list` returns `leads` (an unverified lead shows its live code). `lead-delete` removes one.
- `lic-settings` and `lic-info` carry `promo` and `terms`.
- Tests: `studioTrial` in `n8n/test/access.test.mjs` (423 checks).

**Program:**
- `gate.js`: the trial tab has two steps, details and then the code. It offers resend, fixing the details, and getting the code by WhatsApp; the WhatsApp link is the only option after `mail-failed`. `FS.license.trialCode` / `trialVerify` live in account.js.
- `plan.js`:
  - **Usage:** a minute counts while the program is visible and was used in the last 2 minutes (`fs-usage`). It is sent every 5 minutes, at start and on `online` (`FS.usageSend`), and only what was sent is subtracted.
  - **Free tier = AI:** `FREE_AI` is 15 a day, and `FREE_PICK` opens the first 4 heroes, 3 real, 5 edits, 3 viral and 6 styles, plus editing in words. Everything else gets `.pl-lock` ⭐ (from a MutationObserver), and a click on it opens the upgrade.
  - **Reliable AI:** `FS.askServer` always answers within `AI_WAIT` (150 s) and never throws. `FS.runAI` catches errors and shows a calm toast.
  - The upgrade window shows `promo` and `terms`.
- `js/help.js`:
  - A floating tip (`#fs-tip`) after 450 ms on any tab or button. The text comes from `TIPS`, else from the element's title, which is moved to `data-tip`.
  - `FS.helpGuide()`: a guide to every part of the program. It opens once (`fs-guide-seen`), right after the trial starts, and from "❓ עזרה" in the workspace header.

**Pages:**
- `download.html` has two panels:
  - registration (name, phone, email, code, then the download starts);
  - the full purchase (prices from `lic-info`, promotion, payment terms, what is included, WhatsApp).
  - The script is `download.js`.
- `admin-licenses.js`:
  - a "📝 נרשמים להורדה ולניסיון" card (verified or not, the live code with a WhatsApp send, call, delete);
  - a "⏱️ שימוש" column (total hours, this week, prints and AI);
  - promotion and payment-terms fields.

## Mail: the verification codes go out through Gmail (Oct 29)

- **The problem:** codes never arrived because the Cloudflare server (which runs the site) had no mail provider. There was no BREVO_API_KEY, RESEND_API_KEY or GMAIL_APP_PASSWORD, so `sendMail` returned `no-mail-provider`, the trial code answered `mail-failed`, and only the WhatsApp fallback worked.
- **`cloudflare/src/smtp.mjs`:** `smtpSend(open, {...})` is a small SMTP client:
  - it uses `AUTH LOGIN` on smtp.gmail.com:465 over TLS;
  - the subject is UTF-8 (B-encoded) and the body base64;
  - `verifyOnly` signs in and stops.
  - The Worker opens the socket with `cloudflare:sockets` `connect(..., {secureTransport:'on'})`.
  - Tests: `cloudflare/test/smtp.test.mjs`, against a fake server; they run in the deploy.
- **`sendMail` order:** Brevo, then Resend, then Gmail (`GMAIL_APP_PASSWORD` plus optional `GMAIL_USER`, default the admin's Gmail; the mail goes out from that address).
- **The deploy** (`cloudflare-deploy.mjs`) takes `GMAIL_APP_PASSWORD` from its own secret or from the SPIDER bundle (`GMAIL_APP_PASSWORD xxxx xxxx xxxx xxxx`), masks it, sets it as a Worker secret, and signs in to Gmail once (sending nothing). Its log line is "✅ מיילים נשלחים דרך Gmail", or ❌ with the reason.
- **The owner's one-time step when it is missing:** Google account → 2-Step Verification on → https://myaccount.google.com/apppasswords → create one (16 letters) → GitHub secret `GMAIL_APP_PASSWORD` → run "Deploy sign-in server to Cloudflare".

## The version at the bottom, and checking mail for a given address (Oct 29, v76)

- **Version label:** `gate.js` adds `#fs-ver` on every screen, including the sign-in. It reads "אופטימוס · גרסה {FS_V} · תוכנה {FSDesktop.version}", sits fixed at the bottom centre and doesn't take clicks.
- **Mail check for one address:** the Cloudflare deploy's manual input `mailtest` takes an email address.
  - The deploy signs in as the admin and logs what the server knows of that address: registered or not, verified or not, whether a live code exists, the licence, and the latest registrations with masked addresses.
  - Then it sends that address a real code with its own name and phone.
  - With `mailtest` = 1 it mails the owner's `+mailtest` address instead.

## The code by SMS or WhatsApp (Oct 29, v77)

**Server:**
- `trial-code`'s mail carries `fallback: {phone, text}`. If the email fails and SMS is set up, the Worker sends the same code by SMS and answers `via: 'sms'`.
- `trial-resend` {email, via: sms|whatsapp} sends the same live code, and only to the phone that registered. Limits: 4 an hour per email, 10 an hour per IP.
- `cloudflare/src/text.mjs` (`sendText`, `textChannels`, `intlPhone`) talks to Twilio:
  - SMS uses `TWILIO_SMS_FROM`;
  - WhatsApp uses `TWILIO_WHATSAPP_FROM`, plus `TWILIO_WA_CONTENT_SID`, an approved template with {{1}} = the code, for messages outside a chat.
- Every `step: 'code'` answer carries `alt`, the channels that are on.
- Missing Twilio secrets mean `alt` is `[]` and resend answers `channel-off`.
- The deploy checks the Twilio account.
- Tests: `cloudflare/test/text.test.mjs` and `studioTrial` (426 checks).

**Gate and download page:**
- "לא הגיע? לקבל את הקוד לטלפון: 📱 ב־SMS / 💬 בוואטסאפ" appears when `alt` is not empty.
- The text says where the code was sent.
- The manual "קבלת הקוד בוואטסאפ" (to Haim) stays.

**Mail:**
- No custom Message-ID any more (Gmail sets its own).
- The text asks people to look in spam and promotions too.

## SMS / WhatsApp removed (Oct 29, v78)

- The owner doesn't want a paid provider, so all of v77's phone channels are gone:
  - Twilio, `text.mjs` and its test;
  - `trial-resend`;
  - the SMS fallback;
  - `alt`;
  - the gate and download buttons.
- The code goes by email only, from the owner's Gmail.
- The free manual ways stay:
  - the customer's link "קבלת הקוד בוואטסאפ" (a message to Haim);
  - the admin's "💬 קוד" button, which sends the live code by WhatsApp from Haim's phone.

## Code mails out of spam (Oct 29)

- Codes landed in the recipient's spam folder. Three changes:
  - the sender name is now "אופטימוס · פריים מגנטים" (`fromName` on trial-code), not SPIDER;
  - every Gmail SMTP mail is multipart/alternative: a text part plus an HTML part from `mailHtml(mail)` in worker.mjs (RTL card, the 6-digit code large);
  - there is no custom Message-ID.
- A first mail to a new recipient can still be filtered. Once the person marks it "not spam" (or adds the sender to contacts), the next ones arrive in the inbox.
- Real sender authority needs an own domain with SPF/DKIM/DMARC.

## No lock-outs for the owner, a live view and a daily summary (Oct 29, v79)

**Login** (access-handle.js):
- A trusted admin device (`sd.adminDevices`, now up to 30) skips:
  - the per-IP login rate limit;
  - the `email|IP` lock and the email lock;
  - the admin-guess lock.
- A wrong password from a trusted device answers `bad-login` and never locks.
- Unknown devices are still stopped after 10 guesses an hour.
- Test: `adminNoLock`.

**Deploy:**
- It signs in as the admin with one fixed device, `DEPLOY_DEV` (an HMAC of ADMIN_PASSWORD). Random devices used to push the owner's real devices out of the list of 10.
- Its wrong-password check uses `deploy-check@example.com`, never the admin's address.

**Live view:**
- `lic-list` returns `activity`: studio log lines (registration, codes, trials, upgrades, events, payments, updates).
- `admin-licenses.js` opens with "📊 מצב עכשיו":
  - who is online;
  - registered today and this week;
  - verified this week;
  - downloads;
  - hours of use today and this week;
  - trial, free and paying counts;
  - open upgrade requests with phones;
  - a "🕘 מה קרה לאחרונה" feed.
- It refreshes every minute, but not while a row is open or a field has focus.

**Daily summary:**
- The Worker cron (every 2 h) calls `studioDigest()` on the main object.
- After 20:00 Israel time, once a day (`sd.digestDay`), it emails the owner a summary: new leads with phones, verified, trials started, events, open requests, payments, who worked today with hours, and trials not used yet.
- It is skipped on a day with no activity.

## Offers on the left, the owner's to-do list, and lifting the admin lock (Oct 29, v80)

**Admin lock:**
- The deploy's `RESET` is bumped to v3. A new seed hash lifts every admin lock-out (the password stays the secret's).
- While `admin-guess` holds unknown devices back, the emailed initial password ("שכחתי סיסמה") still signs in; a guessed password never does.

**Offers panel:**
- `#pl-offers` in plan.js is a drawer fixed to the left edge. It shows on trial, free and pass, and never on the gate.
- It holds the promotion, the 4 plans with prices, "אני מעוניין/ת", what is included and the terms.
- "אני מעוניין/ת" sends `plan-request` with a note ("מתוך חלון המבצעים בתוכנה"). The owner gets the alert email.
- ✕ collapses it to a "💎 מבצעים" tab, remembered as `fs-offers-min`.

**Owner's to-do list:**
- "📋 משימות לביצוע" is worked out in admin-licenses.js from the leads and licences:
  - ⏳ unverified, with the live code to send;
  - 📞 every registration (an intro call);
  - 📩 upgrade request, with 💰 to the payment row;
  - ⌛ trial ending in 3 days or less;
  - 😴 trial not used after a day;
  - 🔁 trial ended, now on free;
  - 📅 subscription ended.
- Each task has 💬, 📞 and "✔ בוצע".
- The server keeps only what was done (`sd.tasksDone`, admin action `task-done`, returned by `lic-list`).
- A badge counts the open tasks, and a checkbox shows the done ones.

## One trial per email, computer, phone and network; the owner releases (Oct 29, v81)

**Blocking** (`trial-verify`, the program path):
- A new trial is refused when any of these already had one:
  - **computer:** `sd.trialMachines`;
  - **phone:** `sd.trialPhones`;
  - **network:** `sd.trialIps`, a sha256 of the IP;
  - **email:** an existing trial on another computer.
- A refusal answers `trial-used` with `why`, records `sd.trialBlocked[e]` (name, phone, why, prev), and alerts the owner at most once a day per email.
- Reinstalling on the same computer with the same email signs back into the same trial. It never starts a new one.

**Release** (admin action `trial-release`):
- For a blocked person it sets `sd.trialAllow[e]`: one trial that bypasses the indexes.
- For an existing trial it unbinds the computer, and with `fresh` it restarts the trial (start = now, events = []) and ends its sessions.
- `lic-list` returns `blocked`.

**Admin:**
- A 🚫 task with "🔓 שחרור".
- A 🔄 button on trial licences (a fresh trial).

**Customer:** the `trial-used` message says Haim got word and can release.

**Offers:** the drawer re-reads prices and the promotion every 10 minutes and on `online` (`freshOffers`).

Tests: 434.

## Update requests reach the owner, and the pulse on every admin screen (Oct 29, v82)

**Update requests:**
- **The bug:** `upd-request` answered 404 for a version the owner had not published. That is usually the installed build on the lock screen, so no email went out and nothing showed in the admin.
- **The fix:** any valid version is now recorded. An unpublished one gets the default price and the note "(עוד לא פורסמה)".
- **The alert** reads "⬆️ בקשת עדכון לאופטימוס {ver}: {name}", with email, phone, the installed and approved versions, and the price.
- The customer's WhatsApp texts in `updates.js` add name, email, installed version and approved version.
- **Admin task:** ⬆️ with "✔ אישור עדכון", which calls `grant(L)`.

**`lic-pulse`** (admin only) returns:
- counts: online, leads today, trials, paying, plan requests, update requests, blocked;
- the latest 40 items: upd, plan, blocked, lead, trial.

**`js/admin-pulse.js`** (admin.html):
- polls every 45 s and when the tab becomes visible;
- `#adm-pulse` is a status bar fixed bottom-left that links to #licenses, with requests highlighted;
- `#adm-pops` shows a pop-up per new item (keys remembered in `adm-pulse-shown`), with "לטיפול", WhatsApp and call;
- leads and trials older than the first visit don't pop up;
- the title shows the number of open requests.

Tests: 437.

## Secure payment links, and security events with alerts (Oct 30, v83)

**Payments:**
- The owner pastes his own payment pages (Morning / חשבונית ירוקה, Grow, PayBox business …), one per plan, in admin "💰 מחיר ותנאים". They are stored as `licSettings.payLinks` (https only) and returned by `lic-info`.
- Where the "💳 לתשלום מאובטח" buttons appear:
  - the offers drawer (`.plo-pay`);
  - the upgrade window;
  - the download page (`[data-pay]`).
- A click also sends `plan-request` with the note "עבר/ה לדף התשלום המאובטח", so the owner gets the lead and the alert.
- The provider issues the invoice or receipt and emails it: the original to the customer and a copy to the owner.
- Opening the plan is still the owner's 💰. Full automation (a provider webhook, then the plan opens by itself) waits for the owner's provider account and API key.
- The code already has Morning invoice support (`INVOICE`, MORNING_CLIENT_ID / MORNING_CLIENT_SECRET, unset).

**Security** (access-handle.js):
- `secEvent(kind, text, who)` keeps `sd.sec` (300 entries) and emails "🛡️ התראת אבטחה" at most once an hour per kind.
- Events recorded:
  - a foreign origin (403);
  - a wrong admin password from an unknown device;
  - an admin-only action without the admin;
  - an admin sign-in from a new device (recorded, not emailed separately; every admin sign-in already emails).
- `lic-pulse` returns `counts.sec` (24 h) and `sec` items.
- `lic-list` returns `sec` and `security` {twoFactor, adminDevices}.

**Admin:**
- The "🛡️ אבטחה" card lists the protections and warns (with a link to portfolio/admin-2fa.html) when 2-step verification is off.
- It shows the event feed.
- The pulse bar shows "🛡️ מאובטח" or the count of today's events, and pops up security items.

Tests: 439.

## Bank transfer or standing order by the owner, receipts, and the licences screen never stuck (Oct 30, v84)

The owner does not want card clearing: every purchase goes through him, by bank transfer or standing order (הוראת קבע). The v83 payment links are gone.

**Payments:**
- `lic-info` no longer returns `payLinks`, and `lic-settings` deletes any that were stored. No "💳 לתשלום מאובטח" buttons remain (offers drawer, upgrade window, download page).
- "אני מעוניין/ת" sends `plan-request`. The owner gets a 📩 task, an alert and a pop-up.
- The owner's bank details live in `licSettings.bankInfo` {holder, bank, branch, account, standing}, saved through `lic-settings` as `bank_*`. The business on the receipt lives in `licSettings.biz` {name, kind, id, address}, saved as `biz_*`. Neither is ever returned to customers.
- When empty, the admin form prefills them from the site's "🏦 תשלום ובנק" (`settings.pay`).
- Admin action `pay-details` {email, want, amount}:
  - returns `no-bank` (400) when there is no account;
  - otherwise emails the customer the amount, a reference `OPT-xxxx-MMDD`, the account and the standing-order text;
  - stores `L.payDetails` (shown in `view`);
  - returns `text` so the admin can also send it by WhatsApp.
- The mail has `keep: true`: when it fails, AFTER_MAIL still answers, with `mailed: false`.
- The 📩 task has "🏦 פרטי תשלום". It asks for the amount, sends, then shows the text with WhatsApp and copy. Once sent, the task says so.
- `lic-pay` numbers receipts (`sd.receiptNo` from 1001; `payment.receipt`):
  - `mail` is the original to the customer;
  - `mail2` is the copy to the owner (worker.mjs sends `h.mail2` after `cur.mail`).
- The admin shows "🧾 קבלה N" per payment.
- Payment methods now start with "העברה בנקאית" and "הוראת קבע".
- Whether a receipt is legally valid depends on the business status (עוסק פטור / מורשה). The receipt carries the details the owner fills in.

**Licences screen:**
- An expired token returns `signed-out` (401) with no security event.
- `load()`:
  - on `signed-out` / `admin-only`, tries `ACC.relogin()` once;
  - otherwise every card shows "🔑 החיבור כמנהל פג … כניסה מחדש" (logout and reload to the sign-in);
  - other errors, and no answer within 20 s, show "↻ לנסות שוב".
- The deploy checks `lic-list` and `lic-pulse` with the admin session ("✅ מסך הרישיונות עונה").

Tests: 445.

## The accountant and taxes: monthly package, VAT and advances, the year and declarations, deadlines (Oct 30, v85)

New admin section "🧮 רואה חשבון ומיסים" (`js/admin-tax.js`, `FS.adminTax(m, ctx)`, `VIEWS.tax`). Its settings are `settings.tax`, saved with `settings-save`:
- accountant: `cpaName`, `cpaEmail`, `cpaPhone`;
- reporting: `vatFreq` and `advFreq` (1 or 2 months), `advPct`, `niMonthly`, `ceiling` (default 120000; the owner checks it each year);
- `close[ym]` (the month-close checklist) and `paid[]` (payments to the authorities: kind, period, date, amount, ref).

**Where the income comes from:** magnet deal payments (`FS.adminBiz.month`) plus the אופטימוס licence payments from `lic-list`, which carry their receipt numbers. Each income row has `src`.
- For עוסק מורשה / חברה, VAT is taken out of income. `net` is the turnover without VAT, and advances = `net × advPct`.

**Tabs:**
1. 📦 Monthly package (default: last month):
   - summary, income by source and method, expenses with a "missing document" marker, expenses by category;
   - VAT, advances, payments to the authorities, open customer balances;
   - the month-close checklist.
2. 🏛️ VAT and advances per period of the year, with the due date (the 15th after the period) and "לא נרשם" when a payment is late. Payments are recorded here.
3. 📑 Year:
   - a P&L summary for the annual report;
   - the עוסק פטור turnover declaration (draft; due 31 January), with a check against the ceiling;
   - a general income declaration (for a bank or ביטוח לאומי).
4. 📅 Deadlines and settings: upcoming deadlines, the last 6 months' close status, reports sent, accountant and tax settings, and guidance on proper bookkeeping.

**Output:**
- Every document can be printed (`FS.adminBiz.printHtml`) or exported to CSV.
- "✉️ שליחה לרואה החשבון" calls the new `report-mail` action in `frame.mjs`:
  - owner only; at most 40 a day;
  - the HTML is stripped of scripts, handlers and `javascript:`;
  - up to 3 CSV attachments of 1 MB; card numbers are refused;
  - each send is logged in `sentReports` (its own key, returned by `all`).
- `bizCall` sends `r.mail` with `sendMail`, and the body says `mailed` / `why`.
- `sendMail` and `smtpSend` now take `html` and `attachments` (SMTP builds multipart/mixed; Brevo and Resend use their attachment fields).

**Other changes:** expense categories gained טלפון ואינטרנט, ביטוחים, רואה חשבון ושירותים מקצועיים and עמלות בנק. `FS.adminBiz` exports printHtml, csv, totals, MONTHS, METHODS, CATS, heDate, num and pay.

Everything is labelled a draft for the accountant; official filing is the accountant's or on the tax authority's site.

Tests: frame +5 (report-mail), smtp +1 (attachment).

## Suppliers, purchases with receipt photos, the price list, and the weekly Excel backup (Oct 30, v86)

New file `js/admin-buy.js` (`FS.adminBuy`). It replaces the old `V.expenses` view (`VIEWS.expenses`) and adds the `VIEWS.suppliers` and `VIEWS.backup` screens.

**Server** (`frame.mjs`):
- `expense-save` also keeps `supId`, `item`, `qty`, `unit`, `unitPrice`, `printer` and `note`. It keeps `photo` from the stored row.
- `supplier-save` / `supplier-del` work on `sup:<id>`: max 500 suppliers, https-only site, card numbers refused.
- `receipt-put` / `receipt-get` / `receipt-del` work on `rcpt:<id>` through `putBig`. Images only (data URL jpeg/png/webp), up to 2.5 MB; `expense-del` also deletes the photo.
- `backup-mark` stores `backupAt`.
- `all` now also returns `suppliers` and `backupAt`.

**Expenses and purchases (💸 הוצאות ורכישות):**
- Form fields:
  - supplier (with "＋ ספק חדש…"), category, item (datalist), quantity, unit, unit price, total (auto = qty × unit price);
  - a printer field that appears for ribbon, ink, toner or printer;
  - invoice number, VAT included, description.
- A 📷 receipt photo: camera capture, shrunk to 1600 px JPEG of at most about 2.3 MB.
- ✏️ editing (and adding a photo later).
- Filters: month or all months, category, supplier, search.
- Totals by category and by supplier.
- 🏷️ price list per item (+ printer): purchases, quantity, average unit price, last price and supplier, cheapest supplier.

**Suppliers (🏪 ספקים):**
- Cards with contact, phone, WhatsApp, mail, site, items, terms and notes.
- Purchases count, this year's total, overall total, the last purchase and the items bought.
- 🧾 opens the expenses filtered by that supplier (`supFilter`).

**Backup (💾 גיבוי וייצוא לאקסל):**
- `FS.xlsx(sheets)` in `js/xlsx-lite.js` writes a real .xlsx with no library: inline strings, RTL, frozen header, autofilter, widths, and a stored ZIP with CRC32. `FS.zip` and `FS.saveBlob` live in the same file.
- 11 tabs: סיכום חודשי, הכנסות (magnets + Optimus receipts), הוצאות ורכישות, לפי קטגוריה (× year), לפי ספק, מחירון פריטים, ספקים, עסקאות, רישיונות אופטימוס, תשלומים לרשויות, בקשות הזמנה.
- The full ZIP holds the xlsx, `קבלות/<date>_<supplier>_<amount>_<id>.jpg` and a full-data JSON.
- Downloaded file names are ASCII (`frame-magnets-YYYY-MM-DD.xlsx`, `backup-frame-magnets-….zip`): headless Chromium ignored a Hebrew `download` name.
- The home screen shows "💾 … הגיע הזמן לגיבוי השבועי" after 7 days.

**Other changes:** new menu items 🏪 ספקים and 💾 גיבוי וייצוא לאקסל; "הוצאות" renamed "הוצאות ורכישות".

Tests: frame +10 (suppliers, purchase fields, receipt photos, backup mark). The xlsx was checked with openpyxl (no warnings).

## Maton alerts, the Saturday-night summary, the Google Calendar, documents, and the phone (Oct 31, v87)

New file `cloudflare/src/notify.mjs` (tests in `cloudflare/test/notify.test.mjs`, which runs in the deploy workflow). The owner's Maton key is the `MATON_API_KEY` secret: its own GitHub secret, or a `MATON_API_KEY …` line in SPIDER. The deploy masks it and passes it to the Worker. It is never in code or pages.

**Maton:**
- `maton(env, path, init)` calls `https://api.maton.ai` + `/app/...` with `Authorization: Bearer`, and tries `gateway.maton.ai` on 404 / 5xx / network failure.
- Apps:
  - Gmail: `/google-mail/gmail/v1/users/me/messages/send` with `raw` (base64url RFC 2822);
  - Telegram: `/telegram/:token/sendMessage`; `getUpdates` finds the chat after the owner sends `/start`;
  - Google Calendar: `/google-calendar/calendar/v3/calendars/primary/events`.
- WhatsApp Business through Maton is paid (Meta), so it is not used (the owner refused paid messaging).

**The two messages:**
- `frameDaily(S, now)` is null when there is nothing worth sending. It covers:
  - events today, tomorrow and in 7 days (time, venue, phone, balance);
  - pending booking requests ("the date is not held until you approve"), with days to the event and days waited (⚠️ within a week);
  - open quotes (no deposit) within 21 days;
  - balances to collect within 7 days;
  - documents expiring at 30, 14, 7, 3, 1 or 0 days;
  - a backup more than 7 days old.
- `frameWeekly(S, now, lic)`:
  - the week that ended (Sunday … Saturday): events held, income from magnets + Optimus (`licWeek` on the main object), expenses, profit, new requests by status, Optimus leads, trials and open requests;
  - the week ahead: events with balances, the total to collect, pending requests, open quotes, the 15th tax date (when relevant), and the backup.
- `dealTotals` matches `admin-biz.js` (VAT only when `vatMode === 'plus'`).

**Delivery and schedule:**
- `notifyOwner` sends by Telegram (when `chatId` is set) and Gmail through Maton. When neither goes out, it falls back to the server's own `sendMail`.
- `State.frameWatch(kind, preview)` on the frame object runs from the cron (every 2 h):
  - the morning message at the first tick from 07:00 Israel time (`notifyMeta.day`);
  - the weekly summary on Saturday from 20:00 (`notifyMeta.week`);
  - the calendar every 6 h.
- `calendarSync` keeps `calMap` (dealId → Google event id + hash): it creates events for deals that hold a date (from yesterday to 180 days ahead), patches changed ones, deletes cancelled or quote ones, and keeps past ones. Reminders are popups at 1440 and 180 minutes. Timed events use the Asia/Jerusalem time zone.
- Admin actions reach `bizCall` as `notify-*`, owner only:
  - `notify-status` (key set? and which apps answer);
  - `notify-tg-find`;
  - `notify-preview {kind}`;
  - `notify-send {kind: daily | weekly | calendar}`.
- Settings live in `settings.notify` {daily, weekly, calendar, gmail, telegram, email, chatId, chatName}.

**Documents:**
- `frame.mjs` actions `doc-save` / `doc-get` / `doc-del`:
  - `doc:<id>` holds title, cat, date, expiry, note and size; `docimg:<id>` holds the image through `putBig`;
  - images only, up to 2.5 MB, max 1500;
  - renaming keeps the photo.
- `all` returns `docs` and `notifyState`; `frameSnapshot(storage)` feeds the messages.

**Admin** (`js/admin-notify.js`, `FS.adminNotify`):
- 📁 מסמכים: camera or file, category, expiry, view, edit, delete.
- 🔔 התראות וסיכום שבועי:
  - Maton status per app and the connection steps;
  - toggles, the email and Telegram "🔎 מציאת הצ׳אט שלי";
  - preview and send-now for both messages, and calendar sync now.
- The backup ZIP adds a `מסמכים/` folder, and `docs` is added to the JSON.

**Phone** (≤ 820 px):
- A floating 📷 button (`#adm-cam`) on every admin screen opens "🧾 קבלה / הוצאה" or "📁 מסמך" and starts the camera in the same tap.
- The pulse bar shows only urgent items, or nothing.
- No horizontal overflow on any screen at 390 px.

Tests: notify 21, frame +7 (documents).

## The manager app for the phone (PWA), photos shared to it, and no Windows download on a phone (Nov 1, v88)

The owner tried to open `FrameStudio-Setup.exe` (over 100 MB) on the phone. Instead, the admin is an installable app: no store, no big file, it updates itself.
- **Install page:** `app.html` + `css/app.css` (https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/app.html):
  - Android: the `beforeinstallprompt` button;
  - iPhone: a Safari "הוסף למסך הבית" sheet;
  - computer: a QR code (`vendor/qrcode.js`) to open the page on the phone.
- **Manifest:** `admin.webmanifest`:
  - "פריים ניהול", start `admin.html?app=1`, scope `./`, standalone, RTL;
  - PNG icons `app-192.png`, `app-512.png`, `app-maskable-512.png`, plus `apple-touch-icon.png`;
  - shortcuts to expenses, requests, documents and licences;
  - `share_target` (POST multipart `photo`, image/*).
- **Install bar:** `js/app-install.js`, on admin.html and app.html:
  - registers `sw.js` (https only), handles the install prompt and the iOS help;
  - on a phone outside the app, shows a small "📲 התקנה" bar after 4 s; ✕ hides it for 7 days;
  - admin.html links the manifest and app.css, with apple meta tags (no inline script: the page's CSP allows only the self-heal hash).
- **Share to app** (`sw.js`):
  - a POST to `share-in.html` stores the file in cache `frame-share` (kept on activate) and redirects 303 to `admin.html?app=1&shared=1#expenses`;
  - the expenses view takes it as the receipt photo (`shrink`), deletes it and cleans the URL;
  - `share-in.html` itself only redirects (when the worker is not installed).
- **Download page:** on a phone, `download.js` shows that Optimus is for Windows and, after the code, does not start the .exe download.
- **Admin menu:** new link "📲 אפליקציה לטלפון".

Checked with Chrome DevTools Protocol: `getAppManifest` and `getInstallabilityErrors` report no errors. On a Pixel 7 emulation, the share POST got the redirect and the photo arrived in the expense form.

## ✨ The living photo: 3D from a still, out of the frame, a video for the couple (Nov 1, v89)

New file `js/wow.js` (`FS.livingPhoto(p)`; `FS.livingPrepare` and `FS.livingFrame` are exposed for tests). Buttons `[data-wow]` "✨ תמונה חיה תלת־ממד" sit at the top of the filters, AI and output panes, styled `.wow-btn` with a passing sheen.

**Preparing the layers** (`prepare`; everything local, nothing online):
- The person mask is `FS.ensureMask`; under 2 % cover it says there is no person.
- The person layer is the processed photo (`FS.processed(p, 1600)`) cut by the mask.
- The background behind the person is filled by push-pull over a canvas pyramid: the mask is widened (blur ×3), punched out, and transparent pixels take their neighbours' colour.
- The page without the photo (`FS.draw` with `noPhoto` + `transparent`) stays on top, still: the frame, texts and stickers.

**Each frame** (`frame(S, ctx, t, mode, tilt)`):
- Both layers use the photo's own matrix (`FS.photoMatrix`), scaled about the person's centroid and clipped to the frame window (`FS.frameOf(...).clip`).
- The loop goes there and back with a cubic ease, so it is seamless (6 s).
- Gold bokeh dots float behind the person and (every 4th) in front; a soft-light sheen passes once per loop.
- On the free tier, a "נוצר באופטימוס" band is drawn.

**Modes:**
- `dolly`: the camera moves in; the person comes forward faster than the background.
- `pop`: the person grows in front of the frame, out of the magnet. It is clipped to the frame window's bottom, so it breaks over the top and sides only.
- `tilt`: follows the mouse or the phone's tilt (`deviceorientation`, with the iOS permission). While recording it moves in a circle.

**The viewer** (full screen, `.wow`): mode buttons, ✕, and 🎬 which records 2 loops (12 s) with MediaRecorder from `captureStream(30)`, as mp4 (avc1) where supported, else webm, 9 Mbps. The file is `living-photo-<name>.mp4`.

Checked in Chromium on `media/real/wedding-2.webp`: the layers separate cleanly, the pop-out works with the `w-wide` frame, and a 12 s MP4 of 7.4 MB was saved.

## Eight wow features: the living magnet, the time capsule, the magic mirror, find me, open eyes, the live mosaic, the spoken greeting, colours from the invitation (Nov 1, v90)

**Server** (`cloudflare/src/live.mjs`; tests in `cloudflare/test/magic.test.mjs`, which runs in the deploy workflow):

Codes and files:
- `studio-up` also takes:
  - `code` (/^[a-z0-9]{10,16}$/, once per event; index `lcode:<e>:<code>` → magnet id);
  - `mask` (the page's person mask, JPEG/PNG ≤600 KB → `lm:`);
  - `from` (the guest photo: its name, text and voice are copied onto the magnet, so they outlive the 60-day purge).
- `liveFile(storage, e, p, v, kind, c, k)`:
  - by viewing key with kind '' / audio / mask / hero / cap;
  - or by the magnet's own code with k = img / mask / audio.
- The worker reads `frame-live-img` with `a=1`, `m=1`, `h=1`, `cap=1`, or `c=&k=`.

Public actions:
- `magic` {e, c} gives the magnet's guest name, text, audio and mask flag (or `pending`), the title, `capsuleOpens` and the business. No event key is ever returned.
- `capsule-put` {e, c, name, text, audio}:
  - needs a real code; closed once the capsule opens;
  - stored as `lc:` + `lca:`; at most 3000 per event; rate-limited like `guest-up`.
- `capsules` {e, v}: before `capsuleOpens(ev)` (event date + 1 year) only the count; after it, every message, with voice via `cap=1`.
- `find` {e, v, d}: ranks the photos by their closest face signature (RMS over int8) and returns up to 40, skipping hidden ones.

Owner actions:
- `ev-hero` (`lh:`, `ev.hero`; `feed` reports `hero` and `faces`).
- `faces` {items: [{p, f: [sig…]}]} → `lf:<e>` JSON via `putBig`, `ev.n.faces`.
- `ev-get` returns `faced`.

Keeping and deleting:
- The 60-day purge (`dropPhotos(…, false)`) keeps magnets that have a code. They go after `MAGIC_DAYS` = 400.
- On the capsule's day the couple gets the email "💌 שנה לאירוע" (cron `kind: 'capsule'`, sent by `liveTick`) linking `capsule.html?e=&v=`. Capsules are deleted 120 days after opening.
- `ev-del` removes everything (`dropPhotos(…, true)` + capsules + hero).

**Shared craft:** `js/magic-core.js` (`window.MagicCore`): alpha, fillBehind (push-pull), cut, centroid, dots, sheen, swing, `layers(img, mask)`, `magnetFrame(ctx, L, t, tilt)`. `wow.js` now uses it.

**1. The living magnet**
- In the station, the option "✨ מגנט חי" (`cfg.magic`, on by default) calls `FS.magicTag(p, ev)`:
  - a new code, and an `image` layer `magicQr` with the QR for `m.html?e=&c=` (`siteBase`);
  - placed in the frame's bottom margin, else the left margin, else inside the photo's corner (15 % of the short side).
- On `print-job`, a living magnet always goes up, even when the station is off. Its `pageMask` is the person mask on the page, black under the frame (`noPhoto` overlay), JPEG 0.8.
- The button "✨ QR חי לתמונה הזו" tags the current photo.
- `m.html` + `js/magic.js` + `css/magic.css`:
  - "✨ לחצו כדי להעיר את המגנט": the person comes forward with gold light and the guest's voice plays;
  - 3D by tilt or mouse; 🎬 a 12 s video, shared with `navigator.share` when possible;
  - the capsule form (text or voice up to 30 s); a call to action for the business.
- `live-common.js` now reads `c` from the URL.
- The QR decodes at full print resolution (checked with jsQR).

**2. The time capsule:** `capsule.html` + `js/capsule.js`. Before the date it shows the count; after it, the messages with their voices.

**3. The magic mirror:** `mirror.html` + `js/mirror.js` + `css/mirror.css`.
- The camera, with live selfie segmentation (VIDEO mode, GPU then CPU).
- Backgrounds: none, blurred, gold lights, night, pastel, or your own photo.
- The magnet frame comes from the studio's photo: `localStorage` `fs-mirror-frame`, and `postMessage({mirrorFrame})` for the desktop program's other origin.
- 3-2-1 and a flash. The photo is saved unmirrored and without the frame (the station applies the event's design), then sent with `guest-up` named "🪞 מראה קסם".
- Studio button "🪞 מראה קסם".

**4. Find me:**
- `js/faces.js` (`window.FaceSig`): FaceLandmarker with 12 faces. The signature is 150 log-ratios of 3D distances between 21 rigid points (rotation-invariant), plus 12 colour bytes (forehead, cheek, hair, lips) = 162 bytes in base64.
- Studio:
  - `FS.faceIndex(p, ev, id)` runs after each guest photo is taken and after each `studio-up`;
  - "🔍 מצא אותי" (`FS.faceIndexEvent`) indexes the rest of the event.
- The album has a "🔍 מצא אותי" tab when `feed.faces` is set: a selfie → `FaceSig.selfie` → `find`.
- Test: 20 transformed probes all matched their own photo first (distance 1–3 against 3–10).

**5. Open eyes:** `js/eyes.js`, `FS.openEyes(p, donors)`, button `[data-open-eyes]` in the AI pane.
- An eye counts as closed when the lid gap is under 13 % of the eye's width.
- The same person in a donor is found by a similarity fit on 9 stable points (residual < 0.12 of the eye distance), and the donor's eye must be open (> 0.2).
- The donor is warped with a least-squares similarity on corners, brow, nose bridge and cheek, colour-matched to the skin under the eye, and blended through a feathered ellipse.
- Donors are the marked photos, or the strip neighbours ±4. The original stays in `origSrc` / `aiPrev`, so "↩ ביטול AI" undoes it.

**6. The live mosaic:**
- `js/mosaic.js` on `wall.html?…&mosaic=1` (`wall.js` steps aside).
- The grid follows the hero photo's shape. Early photos take several cells; every new photo flies in.
- The hero shows through as the grid fills. The reveal comes on "R" / "💞 חשיפה", or automatically when the grid is full with at least 20 photos, with the title and a sheen.
- Studio buttons: "💞 תמונת הזוג לפסיפס" (`ev-hero` from the current photo) and "🧩 פסיפס חי".

**7. The spoken greeting:**
- `live-guest.js` runs `SpeechRecognition` (he-IL) while recording the voice greeting, and fills the text if it is empty.
- The station option "✍️ הברכה של האורח בכתב יד על המגנט" (`cfg.wish`, `addWish`) adds an Amatic SC text layer `wishLayer`, up to 3 lines plus the name.

**8. Colours from the invitation:** `js/palette.js`, under "צבע המסגרת".
- From the invitation file or the current photo, k-means finds 6 swatches.
- A tap sets the generated frame's colour (through `#frame-color`'s input handler) and, optionally, the texts (not `wishLayer`).

## The edit screen ("ערוך תמונה") made for several photos at once (Nov 1, v91)

`js/mate.js` + `css/mate.css`:
- Six photos on screen by default (`fs-mate-en2` defaults to 6, not 1).
- **The photos stay put.** The set of the edit screen is decided when it opens (`eSet`): the marked photos, or all of them. ✓ marks on the edit screen no longer shrink the grid. Before, ticking a photo turned the list into only the ticked ones on the next rebuild, which broke paging and the arrow keys. "📚 כל התמונות" (`#mt-eall`) appears when the screen opened with only the marked photos.
- **What a change reaches** (`targets()`):
  1. the photos with ✓ (on any page);
  2. else, with "🔗 כל המסך יחד", the whole screen;
  3. else the focused photo.
  The live redraw follows the same list, and `#mt-target` says which one applies.
- **The selection bar** in the edit bar (`.mt-sel`): the count "✓ N מסומנות", "✓ המסך", "✓ הכל" (Ctrl+A) and "✕ ניקוי" (Esc). The bottom strip shows a gold ✓ on marked photos (`.mt-pj.sel`), so marks on other pages are visible.
- **Paging** reads "1–6 מתוך 12".
- **Keyboard on the edit screen** (`FS.mateKeys`):
  - ←/→ move between photos, on to the next or previous page (right to left: ← is next);
  - ↑/↓ move by a row; Home/End go to the first or last photo;
  - Space marks or unmarks the focused photo; Enter opens it in the full editor;
  - PageUp/PageDown turn pages.
- The bar stays on one line: the labels are shorter ("🔗 כל המסך יחד", "◧ לפני|אחרי"), and the grid has less padding so the photos are bigger.

## An AI style is no longer thrown away when the people are small or drawn (Nov 1, v92)

The owner's case: a full-length couple, far away (small faces), in a drawn style. The guard (v63) found no faces in the answer, tried every engine and refused with 'lost-people' every time. The drawn faces and small faces fooled the face finder; the people were there.

`js/styles.js` `guarded()` now:
- counts faces in the answer with `FS.countFaces(im, true)` (loose: +0.2 on each detection's score, for drawn faces);
- before calling an answer "lost", looks for the people as bodies (`bodiesKept`): `FS.personCover(answer)` must be ≥ max(1 %, 35 % of the original's cover). If so, the answer is applied;
- when the last try still looks wrong and it is not a batch, shows the answer in a dialog: "🤔 לא בטוח שהאנשים נשמרו" with "✔ להחיל בכל זאת" / "✕ לא להחיל". A batch still skips it as before. Only the last try asks.

`js/ai.js`: new `FS.personCover(im)` (person-mask share, segmenter at 512 px); `FS.countFaces(im, loose)`.

Checked on a synthetic far couple:
- the original: 0 faces strict, 1 loose, cover 0.05;
- posterised "drawn": cover 0.081, so it is kept;
- an empty scene: cover 0, so it is caught.

## Printing: the computer's printers in the desktop program, magnet sizes, real-size preview (Nov 1, v93)

The owner could not print "4 on a sheet" at 7.5×10, did not see his printer, and wanted a true preview.

**Desktop program** (`desktop/main.js`, `desktop/preload.js`):
- `FSDesktop.print.printers()` (`print:printers`) returns {name, label, default} from `webContents.getPrintersAsync()`.
- `FSDesktop.print.run({deviceName, wMm, hMm})` (`print:run`) calls `webContents.print` with these settings:
  - silent to the named printer;
  - `pageSize` in microns from the sheet's size, margins `none`, 300 dpi, `printBackground`.
  - With no printer named, Windows' own print window opens.

**`js/printlog.js`:** in the desktop program the printer list comes from `FSDesktop.print`, so no helper is needed (`FS.printers()` and the `mp-printer` select fill themselves). `FS.directPrint` hands the job to `FS.doPrint(plan, true)`.

**`js/output.js`:**
- `FS.doPrint(plan, viaDesktop)` lays the sheets out in `#print-root`, then calls `FSDesktop.print.run` with `FS.printerChoice()` (the same `frame-studio-printer-sel` key as printlog). Otherwise it calls `window.print()`.
- `FS.planPrint(job)`:
  - `job.size` = [w, h] mm forces the magnet's printed size; the photo fills it (`cover`);
  - the grid layouts (2/4/6/9) print at the real size whenever it fits the cell;
  - each item carries `want` (the wanted size).
- The preview's `plan.labels` draws "7.5×10 ס״מ" on each item, and "⚠️ מוקטן" in red when it came out smaller than wanted.
- The print planner (`FS.printPreview`) has:
  - ready magnet layouts (`MAGNET_PRESETS`): 4 × 7.5×10 on 15×20; 2 × 7.5×10 on 10×15; 4 × 7.5×10 on A4; 4 × 5×7.5 on 10×15;
  - a 🖨️ printer select (desktop only; in a browser, a note that the computer's print window chooses).

**Quick workspace print** (`js/mate.js` `openPrint`):
- "🧲 פריסה מוכנה" buttons (`MPRESETS`).
- "גודל המגנט בהדפסה" (`PS.msize`: 7.5×10, 5×7.5, 6×9, 10×15, 10×10, or the photo's own size), passed to `planPrint` as `size`.
- The preview labels each item's real size, and the summary names the paper and the magnet size.

Checked: 4 photos sized 10×15 with "4 × 7.5×10 on 15×20" plan as 1 sheet of 4, each 75×100 mm; the same photos on 10×15 paper make 2 sheets of 2.

## The business line ("LMagnet · 054-…") only when the owner adds it (Nov 1, v94)

The owner saw his name and phone on every framed or printed photo without having asked for it.

**Cause:** the business details loaded from the site (`business.js`, `design.js`, `site.js`, which merge `b.credit`) carried `credit.on` from the published data, and switched the line back on after the local v1 reset turned it off.

**Fix** (`js/events.js`):
- `FS.creditOn()` reads the local key `fs-credit-on` ('1' only when the owner turned it on on this computer). `FS.BIZ.credit.on` starts from it.
- `FS.saveBiz` writes it.
- All three merges now force `credit.on` from `FS.creditOn()`. The site's other details (name, phone, items, position) still come through.
- `FS.applyCredit` still removes `biz` layers when the line is off, so new photos and frame changes come out clean.
- The quick workspace's "🏷️ הוספת הפרטים" (explicit, on chosen photos) works as before.

Checked: an old saved setting that was on, with no local choice, gives no line; turning it on adds the line; turning it off and reloading removes it.

## The full editor: tools on the right, photos along the bottom (Nov 1, v95)

The owner asked, in the quick workspace's "🖌️ עורך מלא", to swap the photo browser and the tools: the photos go down, the editing goes to the right side.

`js/mate.js`: right after the workspace is built, an IIFE moves `.mt-dtools` (the tabs כללי / עצמים / חיתוך / כלים AI, the buttons, the sliders, save / print / undo) into a new `aside.mt-dside`, placed first in the design view (the right side in RTL). The `.mt-browser` (folder, tree, files, the "בעבודה" photos `#mt-proj`) moves to the end of `.mt-dz`, under the canvas and the info bar, as `.mt-bstrip`. No ids or handlers changed.

`css/mate.css` (v95 block):
- `.mt-dside` is 330 px wide, scrolls, has a 2-column button grid, sliders one per row, and the actions sticky at the bottom.
- `.mt-bstrip` is a horizontal scrolling strip of 86 px thumbnails, with the "בעבודה" title hidden and room left for the version label.
- Below 900 px the panel goes under the canvas.

Checked: clicking the 3rd photo in the strip shows "3/12"; a slider in the side panel edits and enables undo.

## ⚡ Instant print, and the first opening (Nov 2, v96)

**⚡ Instant print** (`js/mate.js`):
- The buttons `#mt-qprint` "⚡ הדפסה מיידית" and `#mt-qset` ⚙ sit in the workspace header.
- The profile `fs-qprint` holds {printer, paper, msize}. It is chosen once in `qpSetup` (the computer's printers through `FS.printers()`, the `MPRESETS` layouts), and the setup can print right away.
- `qpRun` prints the marked photos (or the focused one) through `FS.planPrint({ layout: 'fill', margin: 0, gap: 0, size: msize })`, then `FS.choosePrinter(printer)`, then `FS.doPrint`. In the desktop program that goes straight to the printer through `FSDesktop.print.run` (silent, exact sheet size); in a browser the print window opens.
- Ctrl+P runs the instant print once a profile exists; Ctrl+Shift+P opens the print window.
- "Straight to the printer" still goes through the printer's Windows driver, as in any professional program; only the dialogs are skipped.
- Checked with a simulated desktop program: the setup listed DNP / HP with the default chosen; save sent `{deviceName: 'DNP DS620', wMm: 152, hMm: 203}`; Ctrl+P printed again with no dialog.

**✨ The first opening** (`js/firstrun.js` + `css/firstrun.css`, `FS.showWow()` replays it):
- It shows once (`fs-wow-v1`), after the logo splash `#op-splash` has gone (it polls up to about 9 s).
- The sequence:
  1. gold sparks gather, then a soft flash;
  2. a white wedding magnet appears, and the couple steps out of it over the top and the sides (MagicCore layers built from the prepared `media/demo/couple.jpg` + `couple-mask.png`, made once with the studio's own mask, so nothing has to load);
  3. "אופטימוס" in moving gold with "התמונה שלכם. חיה.";
  4. five feature cards fly in; "✨ בואו נתחיל" pulses.
- Enter / Esc / Space / either button closes it. "Reduce motion" shows the end state.
- `css/gate.css`: `body.gated` no longer hides `#wow1` (it was hidden behind the sign-in at first).

## ✨ Stunning effects offline, and a preview before printing (Nov 3, v97)
- `FS.AI_WOW` in `js/styles.js`: 26 eye-catching styles (fantasy portrait, galaxy, double exposure, crystal, ice, fire, steampunk, art deco, renaissance, aurora, holographic, vaporwave, paper cut, embroidery, ink wash, low poly, storybook, comic, enamel, neon sign, chalk, candy, balloons, gold dust, oil painting, cinematic). Same `[id, name, icon, prompt]` shape as `AI_STYLES`; the prompt gets `FS.AI_KEEP`. They go through `FS.runAI`/`FS.askServer`, so with the local engine installed (🖥️ מנוע מקומי, FLUX.2 klein) they run with no internet. Shown in the quick workspace's AI view (`#mt-ai-wow`, key `wo`) and in the studio's AI pane (`#ai-wow`, built in `ai-studio.js`'s pane template, not in studio.html, because the pane is rebuilt from JS).
- Instant print (`mate.js`): `qpRun(direct)` now opens `qpPreview(q, list)` first unless the profile has `noPreview`. The preview (`.qv-dlg` on `#dlg-body`, removed on close) draws each sheet with `drawPv` (sizes labelled), page nav (◀ ▶ and arrow keys), the layout chips (`MPRESETS`; choosing one saves the profile), copies − / +, a summary (magnets, sheets, paper, magnet size), "להדפיס מעכשיו בלי התצוגה הזו", and Enter prints. `qpSend(q, plan)` does the actual send; `qpPlan(q, list, copies)` builds the plan. The setup dialog has "תצוגה מקדימה לפני כל הדפסה" (`#qp-pv`) to turn it back on.

## The last size and the print settings are remembered (Nov 3, v98)
- Quick workspace, size bar: applying a size ("החל על המסומנות/כולן") also sets `FS.prefs.fmt` (the `my:` size id) and `FS.prefs.fitNew` (cover/contain). `core.js` already brings new photos in at `FS.prefs.fmt`; an `FS.afterAdd` hook in `mate.js` fits them when `fitNew` is 'contain'. `#mt-snew` shows "📌 תמונות חדשות נכנסות ב־…". It survives a reload.
- Print window (`openPrint`): every change is saved to 'fs-mate-print' as it happens (in `paint()`), so it opens the next time exactly as it was left. "⭐ ההגדרות השמורות שלי" (`#mp-my`, 'fs-mate-print-my', up to 12): a name in `#mp-name` + "⭐ שמירה בשם" saves the whole form plus the printer; one click on a chip puts it all back (`setForm`), × deletes it.

## ⚡ Instant effects, faster local AI, saved settings in instant print, and "Shine" (Nov 3, v99)
- `js/instant-fx.js`: `FS.INSTANT_FX` = 35 effects `[id, name, icon, group, fn(canvas)]` in three groups (light / magic / retro): colour grades, split tones, duotones, glow, bokeh, sparkles, hearts, snow, confetti, flare, light leaks, stars, fireworks, halo, VHS, pencil, comic, pop-art dots… Canvas only (ctx.filter blur when the browser has it, else a down/up-scale blur), seeded particles in units of the long side, so the small preview matches the photo. About 0.05–0.25 s for 900×1350. Pixels never move, so faces, masks and the crop stay.
  - `FS.applyFx(list, id, strength, done)` works from `p.fxBase` (the photo before the last effect), so trying effects never stacks; keeps `origSrc` / `aiPrev` like the AI ("↩ ביטול AI").
  - `FS.fxPanel(box, {list, preview, done})` draws the panel: group tabs, a strength slider ('fs-fx-strength'), and every effect previewed live on the current photo (chunked, redrawn on 'doc').
  - It is in the studio's AI pane (`#ax-fx`) and the quick workspace AI view (`#mt-ifx`; `#mt-fx` was already taken by the edit view's presets).
  - Don't put `overflow:hidden` on a card in `.mt-ai`: the before/after card spans every row, and the card collapses.
- Local engine (`desktop/local-ai.js`): `--diffusion-fa` (flash attention) on graphics cards. If the engine build rejects the flag, it runs once more without it and stays off (`faOk`). Out of memory keeps it on and goes to the offload retry. Tested with the fake sd-cli (`FAKE_SD_NO_FA`). Without a graphics card the default size is now 512 (was 768).
- Instant print: the print window's ⭐ saved settings ('fs-mate-print-my') show as chips in the instant-print preview (`#qv-my`) and setup (`#qp-my`). A click sets paper, magnet size and printer, and saves the profile.
- The studio / quick switch (`#mt-switch`) now sits in `.mt-swslot` inside the quick workspace's top bar (it used to cover "⚡ הדפסה מיידית"); in the studio it floats as before (`sw()` moves it).
- `css/shine.css` + `js/shine.js` (index.html and studio.html):
  - The light under the pointer on cards (`.sh`, only on cards whose `::after` is free), a soft 3D tilt (`.sh-tilt`), a gold sweep on the main buttons, and a gold scrollbar.
  - On the site only: a scroll line (`#sh-progress`), the gold line under section titles, and in the hero a moving aurora plus a stardust canvas. These are placed after `.hero-light`, which is opaque; the dust pauses off screen. The hero pictures also follow the pointer.
  - All of it is off with reduce-motion or on touch screens.

## 🎨 Fast AI paintings on the computer, and the "flash & paper" site design (Nov 3, v100)
- The 35 canvas effects (instant-fx.js) were removed at the owner's request ("זוועה").
- Replaced by `js/ai-art.js`: Google Magenta's arbitrary style transfer (Apache 2.0) in TensorFlow.js 4.22 (`vendor/tfjs/tf.min.js`), WebGL first, CPU fallback.
  - **Models.** `models/art/{predictor,transformer}`. These are the old tfjs 0.x frozen checkpoints from storage.googleapis.com/magentadata/js/checkpoints/style/arbitrary, converted to graph-model `model.json` (the GraphDef decoded with protobufjs; scratchpad convert.js, same shards).
  - **Paintings.** 28 public-domain works in `media/styles/<id>.jpg` with `credits.json`, fetched by `.github/workflows/frame-art-styles.yml` (`tools/art-styles.py`, Wikimedia API; run it on main, a branch run conflicts on push).
  - **Style vectors.** Each painting's 100-d style bottleneck is precomputed in `media/styles/vectors.json`, so a photo needs one predictor pass (its own style, for "עוצמה") plus one transformer pass.
  - **API.**
    - `FS.AI_ART` is a list of `[id, name, artist]`.
    - `FS.artCanvas(img, id, size, strength)` returns a canvas.
    - `FS.applyArt(list, id, strength, done)`: 1024 px on the GPU (640 otherwise), then drawn back at the photo's own size. It works from `p.artBase` (re-basing like the effects did) and keeps origSrc / aiPrev.
    - `FS.artPanel(box, {list, preview, done})`: each tile shows the painting, then the network's own preview on the photo, with the painting as a chip. Strength is stored in 'fs-art-strength' (default 80).
  - **Where.** Studio `#ax-fx`, quick workspace `#mt-ifx`.
  - **Testing.** Headless Chromium has only SwiftShader, so it is far too slow to judge speed; check correctness at 96 px by wrapping `FS.artCanvas`.
- Site (index.html): `css/atelier.css` + `js/atelier.js` replace shine on the site (the studio keeps shine).
  - **Tokens.** Night blue `#0F1528`, flash white `#F8F7F4`, paper `#ECEBF1`, quartz `#EDB6BE`, a gold thread `#CFAE74`. Fonts: Karantina for the big words, Assistant for body text, IBM Plex Sans Hebrew for small print.
  - **The opening.** `.hero-art.dev`: a magnet print develops from the flash white while a clock counts to 00:47.
  - **Light sections.** #videos, #how and #faq are paper; the ticker is quartz.
  - **Packages.** The ⭐ package is a white card.
  - **CSS gotcha.** A colour may only be the last background layer; `.pk.star` broke on that once.

## 🎨 The AI paintings in a worker, 41 paintings, ready examples (Nov 3, v101)
- The owner reported "the neural network doesn't work, the system gets stuck". The cause: v100 ran the network on the main thread and drew 28 previews on opening; without a strong graphics card that froze the program.
- `js/ai-art-worker.js` now runs the network in a Web Worker. Order of engines:
  1. WebGL through OffscreenCanvas, unless the card is software (SwiftShader, llvmpipe, basic render), and only after a warm-up plus a timed 128 px pass under 700 ms, raced against 8 s.
  2. Otherwise WebAssembly (`vendor/tfjs/tf-backend-wasm.min.js` and three .wasm files; `tf.wasm.setWasmPaths`).
  3. Then CPU.
- Measured in Chromium here with WebAssembly: engine start plus first preview 3.7 s, a 224 px preview 1.1 s, a 768 px painting 8.8 s. The longest main-thread frame gap was 150 ms while painting.
- `ai-art.js` talks to the worker:
  - `FS.artRun(img, id, size, strength)` sends RGBA buffers as transferables.
  - Timeouts: 90 s on WebGL, 180 s on WebAssembly, 400 s on CPU. A timeout resets the worker.
  - `FS.artStop()` terminates the worker and is wired to ⏹. `FS.artBackend()` reports which engine runs.
  - Sizes: 1024 px on WebGL, 768 px on WebAssembly, 448 px on CPU.
- Nothing runs when the panel opens. Each tile shows `media/styles/pv/<id>.jpg`, made offline by the same network (WebAssembly in Node, on show/p-original.webp at 320 px, strength 0.8). Hovering for 300 ms draws the live preview on your own photo, one at a time, and the last tile hovered wins.
- 41 paintings: 51 fetched (workflow), minus nudity (Danaë, Venus, Gauguin), weak sources (Lautrec, Seurat's Circus, The Night Watch) and four that ruin faces (Malevich, Mondrian, the Chartres glass, Hiroshige's shower).
- To rebuild `vectors.json` and `pv/`, use the scratchpad `build.js` pattern: `@tensorflow/tfjs` 4.22 with tfjs-backend-wasm in Node, a fileIO handler, the predictor at 256 px, and the transformer.

## 🧩 Puzzles and cubes; the paintings removed; the program in the atelier identity (Nov 3, v102)
- The owner said the AI paintings are not relevant to magnets, so they were removed entirely: ai-art.js and its worker, models/art, media/styles, vendor/tfjs, tools/art-styles.py and the frame-art-styles workflow. AI_WOW and AI_STYLES (the AI prompt styles) stay.
- `js/crafts.js` is the "🧩 פאזלים וקוביות" card in both AI tabs: `#mt-crafts` in the quick workspace (photos = aiList) and `#ax-crafts` in the studio (photos = marked, else targets). It offers three things:
  - `FS.openPuzzle(p)` — a puzzle from one photo:
    - 6 to 108 pieces on A4, 20×30, 15×20, 10×15 or A3. The page turns to the photo's direction and the photo covers it (centred a little high, for faces).
    - Pieces are classic (three cubic curves per edge, seeded by `o.seed`, "🔀 צורה אחרת" changes it) or straight squares.
    - Cut lines in white, gold, dark, or none. Options: a gentle 3D bevel per piece, one "lifted" piece for display, and a separate cutting template page with crop marks.
    - Settings in 'fs-puzzle'.
  - `FS.openCube(list)` — cubes from up to 6 photos:
    - A photo cube: a cross net with glue tabs on the middle row (6 edges plus back's right edge), cut lines solid, fold lines dashed. 5–6 cm fits A4; 7–9 cm needs A3, and it switches to A3 by itself.
    - A picture-block puzzle, 3×3 or 4×3 cubes: every photo is cropped to the grid's shape and split; cube (i,j) gets tile (i,j) of each photo.
    - Each face's picture is turned so it stands upright when every cube is rolled the same way: `BLOCK_Q` = {top 0, front 0, bottom 0, back 2, left 3 (90° counter-clockwise), right 1}.
    - Nets are packed per page (they turn 90° when that fits more), each numbered with its row and column. Settings in 'fs-cube'.
  - Pages are drawn at 300 dpi at the paper's true size. "➕ הוספה להדפסה" adds each page as a project photo with doc 'cm' = the paper (no frame, no layers, `p.craft = 1`), then emits 'photos-added'. "⬇️ הורדה" saves JPGs.
  - `FS.crafts` exposes drawPuzzle, cubeSets and netPages for tests.
- `css/atelier-studio.css` (loaded last in studio.html; shine.css and shine.js are no longer used in the studio) gives the program the site's identity:
  - **Tokens.** Night `#0A0F1F`→`#26324F` re-points `--pro-*`, `#mt --g0..g4`, and `--gold`→quartz `#EDB6BE`; primary buttons get dark text.
  - **Fonts.** Karantina for card titles, the dialog title and the empty state; IBM Plex Sans Hebrew for numbers.
  - **The signature.** Grid photos look like printed magnets: a white border, deeper at the bottom, a shadow, and a slight tilt on hover.

## 🔒 Lock and keep-in, foldable categories, 56 stunning effects, the magnet wall, no live event, minutes not seconds, live prices (Nov 3, v103)
- `FS.keepIn(doc, img)` (core.js) keeps the photo inside its window. At least cover size, it always covers the window, also when turned (it pushes the centre where a window corner sticks out, in the photo's turned frame). Smaller ("כל התמונה"), it stays whole inside.
  - It is on unless `FS.prefs.keepIn === false`.
  - It is called on drag, wheel, pinch, the zoom and straighten sliders (studio ui.js) and on drag and wheel in the quick designer (mate.js).
  - The toggle is "📐 התמונה לא יוצאת מגבולות הדף" (`#ph-keep`) in the studio, and 📐 `#mt-dkeep` in the designer.
- `doc.photo.lock` and `FS.photoLocked(p)`: a locked photo ignores hand moves, zoom and straighten, and `FS.lockToast()` says why. The toggles are "🔒 נעילת התמונה" (`#ph-lock`, applies to the targets) and 🔒 `#mt-dlock` (applies to the marked photos).
- `js/fold.js`: `FS.foldify(root, scope, skip)` closes every category of the AI tabs, and a click on the heading opens it. Open categories are remembered in 'fs-fold'. It works on cards (.mt-card / .card) and on h3 runs in the studio pane. `FS.foldCount` shows how many buttons are inside.
- `FS.AI_WOW` now has 56 effects. The 30 new ones are event-oriented: petals, fireworks, Paris, beach, Santorini, Jerusalem, ballroom, red carpet, magazine cover, studio, B&W fashion, black-gold, clouds, butterflies, snow globe, underwater, hot-air balloons, disco, concert, carnival, luna park, Hanukkah, flower wreath, castle, prince and princess, city night, rain-neon, vintage wedding, golden hour, sparkle frame. Without internet they run only through the local engine.
- **The site:**
  - The hero magnets are real event photos: `media/real` wedding-1, henna-3 and birthday-3.
  - `#mwall` "קיר המגנטים" (drawn by atelier.js) shows two rows of all 19 real photos as printed magnets drifting opposite ways; it stops on hover and is still with reduce-motion.
  - The clock counts to 03:00, "כמה דקות". The owner: a magnet takes a few minutes, not 60 seconds; all such claims became "כמה דקות" in index, show, business.json, l/*.html and js texts. Server-side texts published in the admin may still say otherwise.
- **Program:** atelier-studio.css is now neutral graphite (#0F0F11 → #2E2E33, three tiers, no tinted glows), as pro editors do, so a tinted interface does not skew colours. Quartz is kept only for actions and selection.
- **The live event (אירוע חי) is off:** live.js and live-studio.css are out of studio.html, and the home page's guest-photo, big-screen, guestbook and album features were removed. The files remain.
- **Prices are live:**
  - The admin publishes packages, extras and the packages note to the server (`site-save`, on top of the published base) 1.5 s after the last change, so other drafts stay drafts.
  - The studio's 💰 editor publishes with `FS.publishLive` (it reads FS.siteData, applies the change, and calls site-save), falling back to GitHub.
  - The home page and l/*.html read /frame-site on every visit.

## 🧮 How many to print (copies by the people in the photo), and print from anywhere (Nov 3, v104)
- `js/copies.js` works on the face landmarker of faces.js (`FaceSig.detect`: 478 points plus blink blendshapes), on this computer. `FS.judgeFaces(faces)` judges one photo:
  - **Front faces only.** Faces with height under 45% of the biggest face are guests far behind and do not count.
  - **Closed eyes.** Closed = blink average > 0.5 or both eye openings < 0.12. Any closed front face → verdict 'closed', 0 copies. A 0.4–0.5 blink → `doubt` (👀 "כדאי לבדוק"); it still prints.
  - **Child.** A front face that is not the biggest one, with rel < 0.6, or rel < 0.9 and lower in the frame (eye line > 0.18·h below the biggest face) and eye/face proportion ≥ 0.58. Calibrated on media/real: the mother and daughter photo gives a child, and a 5-adult group photo gives 5 adults. Children add no copies.
  - **Facing.** Facing = nose within 0.32 interocular of the eyes' middle; faces turned away do not count.
  - **Copies** = adults facing; at least 1 when anyone is there.
- `FS.copiesAdvice(list)` looks for a replacement for a 'closed' photo: up to 6 photos either side, the same scene (9×8 difference hash, ≤ 16 bits apart), ±1 people, everyone open and no doubt.
- `FS.openCopiesAdvisor(list, done)` shows the advice window: per photo, the reason, the number and the replacement. "✔ להחיל" sets `p.copies` (closed → 0; the replacement gets its copies and is marked).
- In the quick workspace:
  - "🧮 כמה להדפיס?" sits in the sub row, and "🧮 המלצה לפי האנשים בתמונה" in the 🧾 copies bar. Both work on the marked photos, else all.
  - Tiles show `p.cadv`: 👥 n, 👀 n, or 😑 עיניים עצומות.
- `#mt-fab` "🖨️ להדפסה · N מגנטים" floats in every view of the quick workspace and runs `qpRun()` (instant print with the preview) on the marked photos or the one in focus.

## 🎉 The live event is back, with a main QR (Nov 3, v105)
- live.js and live-studio.css are back in studio.html (the rail tab "אירוע חי"); the owner asked for it back after v103. The home page's guest features stay off unless asked.
- 🔁 Main QR: one printed code per studio for every event.
  - **Server** (cloudflare/src/live.mjs):
    - The owner's `main-get` makes the key once ('lmainOf:<email>' → 20-hex `m`; 'lmain:<m>' → {owner, e}). `main-set {e}` points it at one of the owner's own events (404 on someone else's).
    - Public `main-info {m}` returns that event's guest key {e, k, title}, never the viewing key, and 404 when nothing is set.
    - Tests are in test/live.test.mjs.
  - **Studio tab:** a "🔁 קוד QR ראשי" card at the top shows where it leads now, "⭐ להפנות … לאירוע הזה", "🖨️ שלט עם הקוד הראשי" (`sign(true)`, the same sign with the business name) and "🔗 העתקה".
  - **Guests:** live.html?m=… (FL.m in live-common.js) asks main-info and replaces itself with live.html?e=…&k=….

## 🔗 A QR to the event's photos on every photo, bottom left (Nov 3, v106)
- `FS.albumTag(p, e)` (live.js) puts an image layer (`albumQr: true`) with a QR for album.html?e=…&v=… (the event's album, viewing key) at the bottom left. `qrSpot(d, right)` chooses where: in the margin under or beside the frame's window when there is one, else inside the photo's corner. The QR is at least 14 mm wide (15% of the short side).
  - A living magnet's QR (`magicQr`) moves to the bottom right when both are on, and `magicTag` itself goes right when an album QR is there.
  - `p.albumEv` marks the photo: when it is printed it goes up to the album (studio-up) even with the station off or the album option off, so the code always finds it.
  - `FS.albumUntag(p)` removes it.
- The live tab has "🔗 QR לתמונות האירוע על כל תמונה (שמאל למטה)" (cfg.albumQr):
  - the station's magnets get it;
  - an `FS.afterAdd` hook gives it to new photos as they come in (not to puzzle or cube pages);
  - "➕ להוסיף לתמונות שבפרויקט" and "✖ להסיר" act on the marked photos, else all.

## 📒 The record of events and clients, each event's own codes (Nov 3, v107)
- In the live tab, "📒 תיעוד" (next to "➕ חדש") opens `eventLog()`.
  - **🎉 Events table:** date, the event (⭐ when the main QR leads to it), client (name, tel link, email), photos from guests and greetings, magnets, price, profit, and "🔳 הקודים".
  - **👥 Clients:** gathered from the events by phone (digits only), else email, else name; it lists their events, the total and the last date, with a 💬 WhatsApp button.
  - Search works over title, date, name, phone and email.
  - "⬇️ הכול לאקסל" exports `FS.xlsx` with two sheets, "אירועים" (including both links and the id) and "לקוחות". The file is named events-and-clients-<date>.xlsx: Hebrew download names are dropped.
- `codes(e)` shows the event's two QRs side by side:
  - 📸 for guests (live.html?e&k): they send photos to the station;
  - 🔗 the event's photos (album.html?e&v): the code printed on the photos.
  - It can print, download both PNGs, or copy both links.
- xlsx-lite.js is now loaded in studio.html too.

## 📍 The QR where the owner wants it, guests' details for future events (Nov 3, v108)
- **Where the QR goes, per event** (`cfg.qrAt[eventId]` = {at, x, y, mm}):
  - `placeQr(d, e)` puts the QR in a corner: ↙ bl (default), ↘ br, ↖ tl, ↗ tr. A top corner goes in the margin above the window when there is one.
  - '📌 כמו בתמונה שעל המסך' takes the position and size of the QR the owner dragged on the photo on screen, as a share of the page, and applies it to every photo.
  - Sizes: 12, 14, 18 or 24 mm.
  - Changing either one updates every photo of that event (`p.albumEv`). The living magnet's QR goes to the other side.
- **Guests' details, only with explicit consent:**
  - **The form.** `FL.lead` (live-common.js) draws the card: phone, "יש לכם אירוע בקרוב?" (type), month, and a consent checkbox naming the business. It sits on live.html (sent after the photo) and on album.html (its own "שליחה" button).
  - **The server** (live.mjs `lead`):
    - It needs the guests' key or the album key, `consent: true` and a 9–15 digit phone.
    - One record per phone per event ('ll:<e>:<digits>'), up to 3000 per event; `ev.n.leads` counts them.
    - `guest-info` counts entries (`ev.n.scans`).
    - The owner's `leads` returns all of their events' records (or one event's), and `lead-del` removes one; deleting an event removes its records.
    - Tests are in test/live.test.mjs.
- **📒 The record:**
  - Events show entries (כניסות) and phones (טלפונים).
  - A "📞 פוטנציאל" tab lists name, phone, their own event and when, where they came from (the table code or the album) and the date. Rows with a coming event are marked.
  - 💬 opens WhatsApp with a ready opening line; 🗑 deletes on the guest's request.
  - The Excel file has a third sheet, "פוטנציאל".

## The Optimus promo film (media/promo/optimus*.mp4)

- Built from `videos/promo-src/build.py` (`FILMS['pro']`): `python3 build.py pro`, then `npx --yes hyperframes@0.9.8 render` in `videos/promo-pro` and `videos/promo-pro-v` (1920×1080 and 1080×1920, about 92 s).
- The screens come from `capture/cap3.cjs` (pro-*) and `capture/cap4.cjs` (how-*), with a static server on :8765.
- The film walks through the work in 5 steps (מכניסים תמונות, בוחרים גודל, עורכים הכול יחד, כמה להדפיס?, מדפיסים), then the features: instant print, the full editor, event frames, smart tools, 56 effects, puzzle, QR on every magnet, the live event, the guest's phone page, the site.
- The owner asked to leave out his Excel record, the photo cube and the "כל אורח הוא הלקוח הבא" scene. Keep them out.
- Music: Kevin MacLeod "Upbeat Forever" (CC BY 4.0), credited on the end card.
- v110 cut (~113 s, 25 scenes, music cut to 117 s). Added scenes:
  - the event hub's automatic line and live board (focus without the money panel)
  - the new AI on one photo (`cap/ai-*.jpg`: lens, hall light, precise cut-out)
  - the summary film on a phone (`cap/hub-film.webp`)
  - Ctrl+K
  These come from `capture/cap5.cjs`.
- The owner also asked to keep out the hub's premium-offers panel, the money and profit, the leads and potential customers, the Excel record and the cubes.

## מרכז האירוע (js/hub.js, css/hub.css) · v109

A tab of its own in the quick workspace (after "הדפסה"), with three panels:

- **⚡ קו אוטומטי (hot folder):**
  - The owner picks the folder the camera saves into (`showDirectoryPicker`, works in the desktop program and Chrome/Edge). The folder is polled every 1.5 s.
  - A file is taken only when its size and time stayed the same between two looks, so a file the camera is still writing is skipped.
  - Each photo comes in through `FS.addPhotoFile` plus `photos-added`, so the event frame and the QR hooks apply as usual.
  - Then `FS.copiesAdvice([p])` runs. Closed eyes are held, with the alternative from the same moment (⇄) when there is one. Nobody facing the camera (0 copies) is held. No faces found keeps the copies as they were.
  - Print mode is "באישור שלי" or "אוטומטית". Automatic waits N seconds (3–40) for more photos and prints them together, to save paper.
  - Printing goes through `FS.mate.printList(list)`, which uses the instant print's printer and layout, each photo with its own copies. It returns false and opens the instant-print setup when that isn't set.
  - Settings are stored in `fs-hub-auto`.
- **📡 לוח בקרה:**
  - Gauges for magnets out of the guests, magnets per hour (last 30 min), waiting to print, paper left and when it runs out, ink %, and when every guest will have a magnet.
  - A bar chart of magnets per quarter hour (last 4 h), alerts, and money: income, materials, extra costs and net profit (`fs-hub-money`).
  - It reads `frame-studio-printlog` and `frame-studio-printer` (printlog.js) read-only.
- **🎁 אחרי האירוע:**
  - A highlights film made on the computer: canvas + `MediaRecorder` (MP4 with H.264 where available, as in the desktop program; otherwise WEBM), 30/60/90 s, portrait or landscape.
  - The photos are the marked ones (3 or more), or else the best by `FS.scoreAll` (no duplicates, no closed eyes) in event order. It adds a title, an end card and the owner's own music file (fades in and out).
  - Premium products with editable prices (`fs-hub-prods`) and an offer to the couple through a `wa.me` link (free) or copied text.

**Command bar:**
- Ctrl+K, or the "⌘ פקודות" button, opens a bar listing every action. Typing filters it, ↑↓ moves and Enter runs.
- mate.js's window key handler lets Ctrl+K, and keys typed inside `#cmdk`, pass through.

**mate.js now exposes:** `FS.mate.show(v)`, `FS.mate.view()`, `FS.mate.root`, `FS.mate.printList`, `FS.mate.quickReady`, and the `mate-view` event.

## Faster AI and new built-in effects (v110)

**Speed:**
- **onnxruntime-web 1.31.1** (`vendor/ort/ort.webgpu.min.js` + `ort-wasm-simd-threaded.asyncify.{mjs,wasm}`; 1.31 loads the *asyncify* file, not *jsep*).
  - `FS.ortSession(path)` uses WebGPU only when `navigator.gpu.requestAdapter()` returns an adapter; otherwise it uses WASM. `FS.ortInfo()` reports `{gpu, threads, isolated}`.
- **Threads need cross-origin isolation.** desktop/main.js sends `COOP: same-origin` + `COEP: credentialless` for studio.html **and every .js/.mjs**.
  - The worker scripts must carry COEP too. Without it, the threaded worker is blocked (ERR_BLOCKED_BY_RESPONSE) and the session never resolves.
  - A plain browser tab (GitHub Pages) stays on 1 thread.
  - Measured on 4 cores: candy style 10.2 s → 6.7 s.
- **Ahead of time:** `FS.restyleOffline` makes the same design for the next 2 photos (the marked ones, or the following ones) in the background. They are kept by design and source, at most 6. Measured: next photo 10 s → 2–3 s.
- **Local FLUX engine warm-up:** `engine.warm()` in desktop/local-ai.js runs 30 s after start.
  - It reads the model files once into the OS file cache, in 4 MB steps.
  - It runs only if RAM ≥ 1.6× the files, and it pauses while a picture runs.
  - Its 10-minute reset timer is unref'd (the tests hang otherwise). A test is in test/local-ai.test.js.

**New buttons in "🖥️ מיד, על המחשב"** (`js/ai-plus.js`, `FS.LOCAL_PLUS` + `FS.localPlus`; mate.js `local()` calls them; `{single, run}` takes one photo):
- **🔍 חדות ×2 (AI):**
  - `FS.upscale2x`: UpscalerJS esrgan-medium x2 (RDN, MIT) on TensorFlow.js WebGL (`vendor/tfjs`, `SOFTWARE_WEBGL_ENABLED` on).
  - Input up to 1800 px (900 on the plain CPU path), output ×2, 192 px tiles.
  - Slow on a software GPU (a 480×640 photo took ~4 min in the headless test).
- **💡 תאורת אולם:** grey-world white balance on the mid-tones (75%), face exposure toward 0.58 measured on `FS.findFaces`, highlights protected, and a wide unsharp mask (0.22).
- **📸 עדשה מקצועית:** person sharp; a near and a far blur mixed by a spread of the mask; round bokeh lights from bright background spots; a vignette.
- **✂️ הסרת רקע מדויקת:** `FS.maskPro(p)` with MODNet (`models/modnet/modnet-q.onnx`, Apache-2.0). It replaces `p.mask`, so the other background tools use it too.
- **🎞️ תמונה חיה 3D:** opens wow.js `FS.livingPhoto(p)`, after a MODNet mask.

**Also:** 8 more local-engine looks in `FS.AI_WOW`, now 64 in total: פולארויד, צבעי מים, קריקטורה, פחם, פופ־ארט, ויטראז׳, פלסטלינה, פסל זהב.
- **Hebrew voice-over (woman's voice):**
  - Run `GOOGLE_TTS_API_KEY=… python3 videos/promo-src/voice.py`. The key comes from the environment settings; never put it in chat or code.
  - It reads `videos/promo-src/NARRATION.md` (25 timed lines) and makes each line with Google Text-to-Speech, trying he-IL Chirp3-HD Aoede, then Wavenet-A, then Standard-A.
  - Each line goes at its scene time, sped up by at most 15% when it runs long.
  - The music (Beauty Flow from 0:17) is ducked under the voice with a side-chain.
  - It replaces the audio of `frame-studio/media/promo/optimus*.mp4`; the picture is untouched. The voice alone is kept in `music/voice.m4a`.
  - `--test` checks the mix with tones, without a key.
- **Captions instead of a voice (the owner's choice):**
  - `FILMS['pro']['captions']` holds the 25 narration lines, and `caption()` in build.py draws each one as a dark pill.
  - Placement: in landscape at the bottom right, clear of the AI labels on the left. In portrait at the bottom, or over the foot of the picture in AI scenes so their label stays visible.
  - There are no captions on the fan and end scenes.
  - The music is Beauty Flow.
- **On the home page (v111):** the film opens the "רואים בעיניים" section (`#videos`), as `#optimus-film`, full width above the grid.
  - It plays lighter web cuts: `media/promo/optimus-web.mp4` (1280 px, about 6 MB) and `optimus-v-web.mp4` (720 px). An inline script picks the vertical one on a phone held upright, because Chromium ignores `<source media>`.
  - The posters are `optimus.jpg` and `optimus-v.jpg`.
  - The hero has a "▶ סרטון התדמית" button that jumps to it (`scroll-margin-top: 96px` keeps it clear of the menu).
  - After re-rendering the film, remake the web cuts: `ffmpeg -vf scale=1280:-2 -crf 24 -movflags +faststart`.

## Speed and a clearer print window (v112)

**Speed (home page measured locally):** 9.6 MB → 2.3 MB per load; first paint ~0.3 s without third parties.
- **Google Fonts** in index.html and studio.html are loaded as `media="print" onload="this.media='all'"` (+ `<noscript>`), and fonts.gstatic.com is preconnected, so they no longer block the first paint. Text shows at once in the fallback font (display=swap).
- **Magnet wall** (atelier.js) uses `media/real/thumb/*.webp` (480×720, 588 KB for all 19 instead of 1.8 MB).
- **Site magnet previews** (site.js `magnet()`, sizes 250/360 drawn at ×2) use the thumb copy too.
- **The home film** is `preload="none"`.
- **New sample photos:** remake their thumbs the same way (PIL, 480 px wide, WEBP q80).

**Print window (mate.js `openPrint`):**
- Top to bottom:
  - the summary card, sticky: prints / pages / per page, paper, magnet size, printer
  - a big "🖨️ הדפסה · N דפים" button and "הדף הזה בלבד"
  - ⭐ my saved settings
  - three numbered steps: 1 what to print (`#mp-which`), 2 printer, 3 size and layout (presets, with the active one highlighted, plus paper and magnet)
  - "⚙️ הגדרות מתקדמות" in a `<details>`: placement (real size with margins and cut marks, or whole page fit/cover), DPI, and save-as
- Every element id is unchanged.

## Funny effects, a real-editing mirror, automatic copies, sharper thumbnails (v113)

**😜 Funny effects (`js/fun-fx.js`):**
- `FS.funFx(id, img)` returns a canvas. It works on every face, using FaceSig landmarks scaled back to the picture, at most 2400 px. Each effect runs in 0.1–0.4 s.
- The effects:
  - bighead: an even zoom ×1.38 inside 58% of a circle of 1.45 × face height, with a Hermite blend to the edge
  - bigeyes: a lens bulge p 2.1
  - carica: head zoom, then eyes and mouth bulged at their zoomed spots
  - swap: the two largest faces. Similarity transform on the eyes, the inner face oval feathered, colour matched by the oval means.
  - disguise: drawn glasses and mustache on the eye line
  - crown: a drawn crown
  - clown: a red nose and blush
- A plain "tiny head" was dropped: shrinking smears the background.
- Errors: `no-face` and `two-faces`, with Hebrew text from `FS.funFxMsg`.
- **In the quick workspace:**
  - The AI screen has a "😜 אפקטים מצחיקים" card (`#mt-ai-fun`).
  - The full editor's "כלים AI" tab holds the same effects (`[data-fun]`), after the local tools.
  - `fun()` in mate.js applies an effect through `FS.putCanvas` (ai-plus.js), so undo and "back to the original" work.

**Magic mirror (mirror.html):**
- After the 3-2-1 a `#looks` bar offers "כמו שזה", the funny effects, and the built-in styles anime, candy, rain and mosaic (`FS.offlineStyleCanvas`).
- The edits work on `shot0`, and the chosen result is what is sent.
- The page loads faces.js, offline-ai.js and fun-fx.js after a tiny `window.FS = { canvas }` shim.

**Full editor "כלים AI":**
- It used to be filled only by the AI screen (`buildAI`), so it was empty when the editor was opened first.
- Now `localChips()` fills it in `buildDesign` too.

**Automatic copies (copies.js):**
- On `photos-added`, new photos are queued and run through `FS.copiesAdvice` in the background.
  - Copies are set only if they are still the default 1: an `ok` verdict gives its count, `closed` gives 0.
  - A toast at the end shows how many photos were set.
- The switch is "אוטומטי לכל תמונה חדשה" in the copies bar (`#mt-cauto`, `fs-auto-copies`, on by default).

**Sharper thumbnails:**
- `pageCanvas` and `origCanvas` draw at devicePixelRatio (up to 2) and set the CSS size.
- The tiles, before/after, the big view and the print preview are sharp on 125–200% screens.

## Accessibility, privacy and security (v114)

**Accessibility (IS 5568 / WCAG 2.1 AA):**
- The audit is axe-core 4.10.3 over every public page plus each quick-workspace view, the print window, the hub and Ctrl+K. Result: 0 violations.
- `js/a11y.js` is on every page. It ties `.field` labels to their control, and names unnamed controls (title / placeholder / the text beside them) and icon-only buttons (their title). It gives `alt=""` to images without one. A MutationObserver covers windows that open later.
- Fixes:
  - show.html: inactive steps' opacity .38 → .74 (contrast).
  - `.mt-tabs`: dropped role=tablist (its buttons aren't tabs).
  - `.cr-h small`: opacity .82.
- accessibility.html now covers the program and the guest pages, says how it was tested (axe + keyboard), and is dated November 2026.

**Privacy (the Privacy Protection Law, Amendment 13):**
- `privacy.html` covers:
  - who is responsible
  - what is collected and why: booking, event photos, "find me" face signatures (sensitive data; the selfie is processed on the device and its signature is not kept), leads with consent, capsules, first-party statistics, licensing, cloud AI
  - how long it is kept: photos and face signatures 60 days, living magnets 400 days, capsules 120 days after opening, leads 2 years
  - who it is shared with: Cloudflare, GitHub Pages, n8n, Google Fonts, external AI
  - security, and the people's rights (respond within 30 days)
- Links to it:
  - every legal footer (index, show, agreement, download, accessibility)
  - the lead consent box (live-common.js)
  - a short notice under live.html and album.html

**Server (cloudflare/src):**
- Leads are deleted by `liveCron` after `LEAD_KEEP_DAYS = 730`, at most once a day per event (`ev.leadsAt`). A test was added.
- `lead` joined the strict per-IP limit (with guest-up, capsule-put, find).
- `npm test` live and frame pass. worker.test needs `wrangler dev` on :8787.

**Security checks done:**
- No keys or tokens in the repo (pattern scan).
- Every `_blank` link has rel=noopener.
- Electron: contextIsolation, sandbox, no nodeIntegration, will-navigate guard.
- A hostile-guest test: a script payload in every guest text (studio record and leads, album, guest page, wall, magnet). Nothing ran; the payload shows as text.

## אופטימוס as a phone app (v115)

**Installable (PWA):**
- manifest.webmanifest:
  - id `optimus-studio`, start_url studio.html, standalone, theme #151517
  - PNG icons optimus-192/512, a maskable 512 with a 20% safe zone, and the SVG
  - shortcuts
- studio.html:
  - apple-touch-icon optimus-apple-180.png
  - apple-mobile-web-app-capable / title / status-bar meta
- The icons are rendered from optimus.svg on #151517 (the scratchpad icons.js approach: Playwright screenshot of the SVG).
- `js/pwa.js` adds a "📲 התקנה" button in the top bar:
  - Android/Chrome: the browser's own prompt (beforeinstallprompt).
  - iPhone/iPad: a two-step guide (Share → Add to Home Screen).
  - Hidden when standalone and in the desktop program.

**Phone layout (`css/mobile-app.css`, ≤700 px, loaded last):**
- The `.mt-tabs` become a fixed bottom tab bar with icons (6 columns, safe-area padding).
- The top bar is one slim row: instant print, gear, install, photos, folder. Hidden on phones: stat, mark, the switch to the full studio, and the desktop extras (commands, help).
- `.mt-top` loses its backdrop-filter: it would trap the fixed tab bar inside it.
- Main:
  - the sub and option bars scroll sideways
  - 2 tiles per row
  - the size badge is hidden on tiles
- Edit: the photo on top (44vh), the tools under it. One photo per screen by default (`eN` = 1 under 700 px unless chosen).
- Other screens:
  - AI: 2 per row
  - hub: one column
  - dialogs: full screen
  - print window: the preview first
  - Ctrl+K: full width
- `#fs-ver` moves above the tab bar. The FAB sits above it too.
- **The full design studio on a phone (v116, mobile-app.css, `body:not(.mt-on)`, ≤700 px):**
  - `.tools` is a fixed bottom bar that slides sideways (66 px buttons, snap, a fade at the end that hints there is more).
  - `.stage` is sticky at the top (not in grid-mode), so the photo stays in view while the panel scrolls under it. `.stage .canvas-wrap` gets an explicit height of 36vh (with !important: a desktop flex rule shrank it to ~98 px).
  - `#mt-switch` becomes a small "⚡ עבודה מהירה" corner button at the top left. The studio button is hidden, since we're in the studio.
  - `#fs-ver` and `.pl-bar` sit above the tool bar.
  - Testing gotcha: `body.intro-on` sets `overflow: hidden`, which breaks sticky until the opening ends. Remove that class in tests.

## Install on the phone, for every phone (v117)
- `js/install-help.js` (loaded before `app-install.js` in app.html / admin.html and before `pwa.js` in studio.html; also in sw.js FILES):
  - `FS.installEnv` = `{ ios, android, inApp, samsung, firefox, phone }` from the user agent.
  - `FS.installHelp(name)` opens a bottom sheet (`.ih`, its own CSS `#ih-css`) with the exact steps for that phone:
    - inside WhatsApp / Instagram / Facebook / Telegram / TikTok: open in the real browser first (Android: an `intent://…package=com.android.chrome` button; iOS: "open in Safari" steps), plus copy-link;
    - iPhone Safari: Share ⬆ → "הוספה למסך הבית" → "הוסף"; iPhone Chrome etc.: the same Share, or Safari;
    - Samsung Internet ≡ → "הוספת דף אל" → "מסך הבית"; Firefox ⋮ → "התקנה"; Android Chrome ⋮ → "התקנת אפליקציה";
    - computer: the ⊕ icon at the end of the address bar.
- When the browser sent `beforeinstallprompt`, the button still installs in one tap; the sheet is the fallback everywhere else.
- `app-install.js`: `install()` no longer reloads app.html on Android without a prompt (the old "nothing happens" bug); app.html's status line names the in-app-browser case.
- `pwa.js`: on every phone (not only iPhone) the `#mt-install` button is there from the start, and the studio start screen gets an `#ia-install` card.
- `gate.js`: a `.gate-install` button ("📲 התקנה כאפליקציה בטלפון") on the entry gate, phones only (CSS max-width 760px, hidden in standalone).
- Gotcha: `body.gated > :not(#gate)…` hides every other body child; `.ih` is exempted there, or the sheet opens invisible behind the gate.

## Customers: everyone in one list (v119)
- The admin "👥 לקוחות" screen (`V.customers` in `js/admin-biz.js`) now merges every source into one list, matched by email, else by phone (`phoneKey`: digits, 972→0):
  - Optimus sign-ups (download page / trial in the program) and licenses: loaded with `FS.license.admin('lic-list')` (`leads`, `licenses`), the same call the licenses screen uses;
  - people who came in to the customer screen (`c.visitors()`), accounts in the frame editor (`c.accounts()`), booking requests, deals.
- Each row shows where the person came from (`.cu-tags`), and chips above the list filter by source (`#cu-src`) with counts.
- "🆕 חדשים מאז הביקור הקודם": people whose first arrival is after the admin's previous visit to this screen (`localStorage['fs-cu-seen']`, per browser).
- The single-customer card adds the Optimus state (registered / installed / verified), the license code, visits and first arrival.
- Before v119 Optimus sign-ups appeared only under "🔑 רישיונות סטודיו", which is why the customers screen looked empty.

## Booking requests: Optimus sign-ups too (v120)
- The admin "📥 בקשות הזמנה" screen (`V.requests` in `js/admin-biz.js`) has a card `#rq-opt` under the title, above the bookings: "🎁 אופטימוס: נרשמים, ניסיון ובקשות שדרוג".
  - Loaded with `FS.license.admin('lic-list')` (leads + licenses), merged by email.
  - Each person's state: 📩 asked to upgrade (planReq, highlighted, always on top), 💰 paying, 🎁 in a free trial (with events used), 💻 installed and signed in, ⬇ registered on the download page (verified or not).
  - Shows the last 30 days plus every pending upgrade request; "הצגת כולם" shows everyone. WhatsApp / call / email per row, and a button to the licenses screen.
  - Reloads with the screen's refresh and the admin's auto-refresh.
- They are not date bookings, so they are not mixed into the approve/decline list.
- The phone admin app (app.html → admin.html?app=1) gets every change at once: sw.js is network-first for the site's own files.

## WhatsApp to the owner, and the studio on the phone admin (v121)
- **WhatsApp (CallMeBot, free):** `cloudflare/src/notify.mjs` exports `callMeBot(env, msg)` and `waNote(sd, body, now, ADMIN_EMAIL)`.
  - `worker.mjs` calls `waNote` after every successful sign-in action (before the state is saved) and sends in the background (`this.ctx.waitUntil`).
  - Messages for:
    - `trial-code` (new / repeat Optimus registration) and `trial-verify`;
    - `lic-activate` (sign-in to Optimus);
    - `frame-visit` / `frame-code` (customer screen, new or returning) and `frame-code-verify`;
    - `signup` and `login` of frame customers (other sites' accounts are skipped), and the owner's own admin login.
  - The same person and kind is sent at most once in 20 minutes (`sd.waSent`).
  - Each message ends with a link to `admin.html?app=1#requests` or `#customers`.
  - Booking requests use the same sender.
  - Needs the GitHub secrets `CALLMEBOT_APIKEY` and `CALLMEBOT_PHONE` (already wired in cloudflare-deploy). Without them nothing is sent.
  - The admin's notifications screen has a "💬 הודעות וואטסאפ אליך" card with the status (`waReady` from the `all` call), a test button (`wa-test`, owner only, handled in worker.mjs) and the setup steps.
  - Test: `cloudflare/test/wa.test.mjs` (part of `npm test`).
- **Studio → phone admin:** `js/studio-sync.js` (studio.html, after printlog.js; in sw.js FILES).
  - When the owner is signed in (`FS.account.isAdmin()`), it sends `studio-sync` with names, dates and counts only: device id/kind/version, open event, photos in work, prints today and in this event (print log jobs use `t` for time), printer ink/paper estimates, saved events. No photos or logos.
  - Sent on change (at most once a minute), every 15 minutes, after prints, and when the page is hidden.
  - Server: `frame.mjs` `studio-sync` keeps the last 5 devices in storage `studios`; `all` returns `studios`.
  - Admin home: `studiosCard()` in `js/admin.js` ("🖥️ מה קורה בתוכנה"), redrawn on the 90-second refresh.

## The admin as a phone app (v122)
- `body.adm-app` at ≤ 820 px (matchMedia in `js/admin.js`, "the phone app" block near the end; styles in `css/admin-app.css`, linked from admin.html and in sw.js FILES). The computer layout is unchanged.
- Thin sticky top bar: name, 📷 camera (opens the existing `#adm-cam` menu: receipt / document; the round FAB is hidden in app mode), 🔔 bell with the pending-requests count (→ requests), and an initial avatar (→ account). The desktop save / publish / preview bar (`.dz-nav`) is hidden.
- Bottom tabs `#adm-tabs`: בית, בקשות (badge), לקוחות, עסקאות, עוד. "עוד" opens `#adm-more`: every SECTIONS screen as tiles, plus מסך לקוח / תצוגה מקדימה / שמירת טיוטה / פרסום / יציאה (they click the hidden desktop buttons).
- Unsaved site changes: a pill `#adm-dirty` above the tabs with "פרסום באתר" (`APP.dirty(n)` from `state()`).
- Home (`APP.home(m)`, called from `VIEWS.home` in app mode):
  - a greeting and the date;
  - a gold hero: the studio working now (from `STUDIOS`, live < 20 min: event, photos, printed today, ink, paper), else the next held event (when, venue, balance, WhatsApp, to the deal), else a calm card;
  - "מחכה לך": pending requests, balances due within 7 days, a late backup, and Optimus sign-ups / upgrade requests (lic-list, cached 5 minutes);
  - the stats become one sideways-scrolling row with line icons; the desktop studio card is hidden on the phone.
- One set of inline line icons (`P` / `ic(k)`, `SEC_IC` per section); screen titles get their section's icon in app mode (`APP.shown`).
- Feel: screens slide in (`.adm-enter`), numbers count up, pull down to refresh (`#adm-pull`), a light vibration on taps, an opening screen once a session (`#adm-splash`, sessionStorage `adm-splash`). All honour prefers-reduced-motion.
- The app install bar (`#app-bar`, app-install.js) sits above the tabs in app mode, not over the top bar.
- Hooks in admin.js: `show()` → `APP.shown(s)`, `badge()` → `APP.badge(n)`, `state()` → `APP.dirty(n)`, stats icons → `APP.statIcon`.

## 🎨 עיצוב מסגרת in the admin (v123)
- `js/frame-auto.js` → `FS.frameAuto(m, ctx)`, the admin view `framer` (SECTIONS "העסק", after deals; a tile in the phone's "עוד"; the home hero's "מסגרת" button sets `FS.frameAutoPick = deal id`). admin.html also loads `js/inv-frame.js` and the fonts Amatic SC + Secular One.
- Steps:
  1. Pick the event: upcoming deals (`d-<id>`) and open booking requests without a deal (`r-<id>`), or type it in. Fields: names, date, event type (FS.EVENTS), greeting line (from the type's `greet`).
  2. Optional invitation photo: `FS.invitePalette` gives the first palette ("מההזמנה"), and adds the design `invite` (`FS.frameFromInvite`, names and date drawn in the band it leaves).
  3. Eight designs drawn in code (no AI): classic gold, modern, evening black-gold, floral arch, party, polaroid, magazine, from the invitation. They are previewed at 0.32 scale over `media/demo/couple.jpg`, one per frame tick.
- Palettes: from the invitation, from the event type, gold, blush, navy, sage.
- Sizes: 10×15, 15×10, 13×18 at 300 dpi.
- Open one: window shape (rectangle / arch / oval, per design), show date / greeting, then:
  - "🖼️ שליחה לסטודיו": `design-save` (id `fa-<event key>`, one per event, so it is replaced) then `design-approve` with the full PNG (scaled down only if over ~4 MB) and a preview. It appears in the studio under "🎉 אירוע חי" ← "🎨 עיצובים מאושרים של לקוחות". No server change was needed.
  - "💬 שליחה ללקוח": Web Share with the JPEG preview; else it downloads and opens WhatsApp to the client's phone.
  - "⬇ הורדה PNG": 300 dpi with a see-through window.
- Gotcha: `cut()` must set an opaque fillStyle; destination-out uses the source alpha (a gradient fill left the window half-white).
- Also fixed: in the phone app, the tabs, the top-bar buttons and the publish pill are hidden while signed out (`body.adm-app:has(#app[hidden])`).

## 👥 Customer photos from the Regaim app (Nov 9, v124)
- `js/customers.js` (loaded after `hub.js`) adds "👥 תמונות לקוחות" in both places: a tab in the quick workspace's top bar (`.mt-cutab`, view `customers` in `FS.mate.root`) and a rail tab in the design studio (`[data-tab=customers]`). One screen (`.cu-box`) moves to whichever is open.
- It signs in to the Regaim server (events-hub, `https://regaim-events.devopsdevopshaim.workers.dev`) with the admin password (`POST /api/admin/login`); the token and choices are in `localStorage` `fs-regaim` {token, api, src, st, auto, print, seen}.
- `GET /api/admin/customer-photos` lists every photo to print: guests' event photos (`id: ph:<photo>`) and photos in paid shop orders (`id: oi:<order>:<item>`), with name, phone, event/order, city, product, size (`6x9`), qty, status and date. Filters: source (event/shop), waiting/printed, search by name, phone, event or product.
- "📥 לעריכה" downloads the photo into the project as a page of the customer's size (`FS.applyFormat(doc, 'cm', …)` + `FS.matchOrient`), named "name · phone · size", `p.copies = qty`, `p.regaim = {id, name, phone, …}`, and sets the status to printing. In the quick workspace it then shows the main grid.
- On `print-job`, every printed photo with `p.regaim` is marked `printed` (`PATCH /api/admin/customer-photos/:id`), which the customer sees in the app.
- Automatic mode polls every 20s; new waiting photos come into the project by themselves, and can print at once (`FS.printNow`, layout fill, the paper in `#paper`).
- The tab shows a dot with the number of waiting photos. The Regaim login is rate limited (10 per 15 min per address).

## Who sent each photo, in order (Nov 9, v125)
- Live event → "🗂️ ניהול התמונות" (`managePhotos` in `js/live.js`): every guest photo is numbered by send order (`at`; #1 came first) with the sender's name and time. Two views (`mp.view`): "🕒 לפי סדר השליחה" and "👥 לפי אורח" (one group per name, with the count and first–last time; studio magnets in their own group). A guest select, a status select (waiting / printed / hidden) and a search over names and greetings. The choices stay while the dialog is reopened (`mp`).
- Customer photos tab (`js/customers.js`): the same idea for the Frame Events app. `cfg.view` 'order' | 'who' (grouped by phone, else name, with "📥 כל התמונות של הלקוח"), `cfg.where` filters one event or order, every photo carries its send number per event (`it.no`), and photos always come into the project oldest first.
- Frame Events (events-hub) now lets the admin upload a PNG frame per print option of an event (`printOptions[].frame`); the guest edits inside it (`PhotoEditor` `overlay`), so the photos that reach this tab already carry the event's frame.

## 🔳 QR codes for the tasks (v124)
- Admin view `qr` (`VIEWS.qr` in `js/admin.js`; SECTIONS "העסק", after framer; a tile in the phone's "עוד").
  - One QR per task (`QR_TASKS`): the app page, then the admin screens through `admin.html?app=1#<view>` (home, requests, framer, customers, deals, calendar, expenses, docs, licenses, reports, notify, backup), then studio.html, the site, download.html.
  - Links open the screen on first load (`location.hash`) and while the app is open (`hashchange`).
  - QR drawn with `vendor/qrcode.js` (loaded on demand).
  - "🖨️ הדפסה": prints only the sheet (`body.qr-printing`, @media print, 4 columns).
  - "⬇ הורדה כתמונה": an A4 PNG drawn on a canvas.
- A ready sheet in the repo: `frame-studio/media/qr/qr-tasks-a4.pdf` and `.png`, with the live site's addresses. Made from a scratchpad script with Playwright; every code was decoded with jsQR (16/16).

## One licence, two computers, one at a time; the printer doctor (v127)
- **Licence (server, `n8n/snippets/access-handle.js` → `python3 n8n/build-access-workflow.py` → `cloudflare/node build.mjs`):**
  - A *paid* licence binds up to two computers: `L.machine` and `L.machine2` (the backup, bound on its first activation). A trial stays on one computer.
  - `L.activeMh` / `L.activeAt` say which computer works now; it counts as working for `ACTIVE_MS` = 4 minutes after its last `lic-check`.
  - `lic-check` from the other computer answers `license-elsewhere` (409), unless `takeover=1`, which moves the work there and writes it to the history.
  - `lic-activate` no longer drops the other computer's session (only this computer's).
  - `lic-release` / `lic-rotate` clear both computers.
  - The admin view gives `bound2`, `boundAt2`, `activeOn` (1/2), `activeAt`.
  - Test: `cloudflare/test/license.test.mjs`, run in the deploy workflow and `npm test`.
- **Program:**
  - `FS.license.check` keeps the licence on `license-elsewhere`; `FS.license.takeover()` calls lic-check with takeover.
  - `gate.js`: `licWatch()` checks every 90 seconds; `away()` shows a modal `<dialog id="lic-away">` "אופטימוס פעיל עכשיו במחשב השני" with "💻 להפעיל כאן". It closes any other open `<dialog>` every 400 ms, since a modal opened later would take the clicks unseen. Escape is blocked.
  - Admin licenses row: "➕ מחשב גיבוי" and "🟢 עובד עכשיו ב...".
- **Printer doctor (`js/print-doctor.js`, studio.html after printlog.js; sw.js):** after every desktop print, `FS.printDoctor.watch(dev, result, retry)` reads the Windows queue for ~20 s. A job or printer in error, or a failed print, opens a window explaining it: for photo printers, the driver paper size must match the ribbon (Mitsubishi "Paper size of printer driver and Ink Ribbon type do not match"). Its buttons:
  - ⚙️ הגדרות המדפסת: Windows printing preferences, `rundll32 printui.dll,PrintUIEntry /e /n <printer>`;
  - 🧹 ניקוי תור;
  - 🖨️ שוב לפי הדרייבר: prints without a forced pageSize, remembered per printer in `localStorage['fs-prn-driver-size']`;
  - 🖨️ שוב.
  The print preview has the same settings button and the "גודל הנייר לפי הדרייבר" checkbox.
- **Desktop (`desktop/main.js`, `preload.js`):** `print:settings`, `print:queue` (PowerShell Get-Printer/Get-PrintJob; the printer name passes in env `FS_PRN`, never in the command), `print:clear`, and `driverSize` on `print:run`. The printer must be one of the installed printers. Older installs still get the explanation, without the queue or the settings button.

## Printer doctor: every common error, and a check before printing (v128)
- `js/print-doctor.js` `KINDS`: mismatch (paper size ≠ ribbon), paperout, ribbon (NoToner/TonerLow), jam, door, offline (Offline/NotAvailable), busy, error, failed. Each has a title, the cause, numbered steps and a tip; photo printers (Mitsubishi/DNP/Citizen) get the "paper and ribbon are one kit" line. "לפי הדרייבר" shows only for mismatch.
- `classify(text, dev)` maps Windows' PrinterStatus / JobStatus words to a kind ('' = fine: Normal, Printing, Spooling, Paused…). A plain Error/Blocked on a Mitsubishi counts as mismatch.
- `precheck(dev, go)` before every desktop print (output.js) reads the queue (4 s limit). Off, out of paper or ribbon, jammed or open stops the print and opens the window, and "להדפיס שוב" there sends it. A plain error does not stop it; `watch()` after the print catches it.

## Self-service move, printers that connect by themselves, ink and paper from the printer (v129)
- **Move the licence (server `lic-move-code` / `lic-move` in `n8n/snippets/access-handle.js`):**
  - The email and the licence code prove the licence; a 6-digit code to the licence email (15 minutes, 5 tries) proves the person.
  - The place given up: a free slot, else the computer not working now / bound longest ago. Its sessions end.
  - At most once in 30 days (`L.moves`; `move-limit` gives the date of the next one). The owner's 🔓 release clears it.
  - The owner gets an alert mail on every move.
  - In the program (`gate.js` `moveOffer`): after `license-in-use`, "🔄 החלפת מחשב?" → code to the mail → move → activate. `FS.license.moveCode` / `move`.
  - Tested in `cloudflare/test/license.test.mjs`.
- **Printer status (desktop `print:status`, up to 4 printers in one PowerShell pass; names in env `FS_PRN`, one per line):** Get-Printer status, WMI `DetectedErrorState` (3 low paper … 11 output full), WorkOffline, driver, port, `PrinterPaperNames`, and `Get-PrinterProperty` entries matching ribbon/media/paper/ink/remain/count/life/kit. It answers `{state, error, papers, props}`.
- **printlog.js:**
  - The desktop poll reads the status of the chosen printer and the photo printers every ~10 s.
  - `plugged()`: a printer new to Windows' list (`fs-prn-known`), or one back from offline, is chosen at once when it is a photo printer, or when the current one is missing or offline (toast). With nothing chosen, a photo printer is preferred over the default.
  - `kitWatch()`: on no-paper/no-ink after ≥30 sheets, the sheets counted become the kit size (`pr.learned`); ready again after running out → new kit, the counters reset (`pr.kitAt`).
  - "⚙️ דיו ונייר" shows "מה המדפסת מדווחת עכשיו" (state, learnt kit, driver properties, paper names). `FS.printerMedia()`.
  - Models: Mitsubishi CP-D90DW and CP-M1 added (400 until learnt).

## The tutorial film "אופטימוס · המדריך" (v130)
- Sources in `videos/promo-src/`:
  - `capture/cap-guide.cjs` → `optimus-guide/cap/*.webp`: the start screen; the quick workspace views main / edit / design / ai / print / hub; the 11 studio tabs (photos, adjust, filters, frames, styles, ai, live, collage, curate, customers, output), with event photos loaded.
  - `optimus-guide/script.json`: 22 scenes of Hebrew narration.
  - `guide.py`: the builder, reusing tutorial.py's screen box, text column and captions. It adds a chip naming the part of the program, example cards (cap/fun-*, e2e/*, cap/ai-*, cap/collage-*, cap/pro-guest) and the tips card.
- Voice: `.github/workflows/frame-tts.yml` (workflow_dispatch, `film=optimus-guide`) runs on GitHub, where the voices are reachable (the sandbox blocks them). The clips land on the branch `ci-tts` under `optimus-guide/` and are copied to `optimus-guide/voice/`.
  - `script.json` sets `providers: ["edge"]`, `voices.edge.he = he-IL-HilaNeural` (free, Microsoft, female; not Google) and `langs: ["he"]`; `frame-tts.mjs` reads these three keys.
  - Cancel the push-triggered run (it speaks app-tutorial into the same branch).
- Build and render: `python3 videos/promo-src/guide.py`, then in `videos/promo-optimus-guide`: `npx --yes hyperframes@0.8.185 render --quality looks --output renders/guide.mp4` (~262 s, 7868 frames). The web copy is `frame-studio/media/promo/guide.mp4` (720p) with the poster `guide.jpg`.
- Shown in:
  - the program's ❓ guide: "▶ סרטון הדרכה" → `FS.helpFilm()`;
  - download.html, a `.dl-film` section;
  - the admin's promo films (PROMOS `guide`).
- Fixed: `build.py copy_assets` copies files only (media/real/thumb is a folder and broke every film build). download.html now states the two-computer licence and the self-service move.

- v131: a "🎬 סרטון הדרכה" button (`#film-btn`, help.js `button()`) beside "❓ עזרה" in the top bar of the program (quick workspace and studio) opens `FS.helpFilm()`.

## Faces more accurate and faster; copies made quick; light mode (v132)
- **`js/faces.js`:**
  - The landmarker runs on the GPU (`delegate: 'GPU'`, CPU fallback; `FaceSig.engine`), with numFaces 20 and detection/presence confidence 0.4.
  - The model shrinks its input to a small square, so small faces in a wide group are lost: a test group photo of 15 event photos on 4500 px found 0 of 26 faces in one pass.
  - Now, when the picture is ≥1600 px and its faces are small (smallest eye distance ≤34 px), none were found, or there are ≥6, it is looked at again at ≤2880 px in 720 px parts overlapping by a fifth. The same test now finds 28.
  - A face cut by a part's inner edge is skipped (it is whole in the neighbour), and duplicates are merged by eye centre (<0.6 × eye distance).
  - One pass takes ~70 ms; the parts pass runs only in that case.
- **`js/copies.js`:** "closed eyes" needs *both* eyes closed (the min of eyeBlinkLeft/Right, not the average), with a higher cut when the person laughs (mouthSmile > 0.6). A wink or a squinting smile is no longer a rejected photo.
- **Copies in the quick workspace (`js/mate.js`):**
  - Click the number on a tile to type it (`.mt-cpin`; Enter / Escape / blur).
  - 0–9, + and − set the photo under the mouse (or in focus), via `copyKey()` called from the workspace's capture-phase key handler. That handler stops every key; the copies field is let through.
  - − / + on a *marked* tile change all the marked ones (`group()`).
  - The "👥 N" tag (`data-advset`) sets the photo back to the people count.
  - The copies bar has the tips.
- **🪶 Light mode (`js/lite.js`, `css/lite.css`, studio.html; sw.js):** `html.fs-lite` turns off animations, transitions, backdrop blur, the heavy shadows and the intro wall. It turns on by itself once on a weak computer (≤4 threads or ≤4 GB), and the "🪶 קליל" button beside Help toggles it (`fs-lite`). Bigger −/+ and a visible keyboard focus in the workspace.

## Lighter and more professional: bundles, smaller images, one icon language (v133)
- **Bundles at publish (`frame-studio/tools/bundle.mjs`, run by vacation-hub-pages.yml on the published copy `/tmp/site/frame-studio`):**
  - Every run of consecutive `<script src="js/…">` tags in studio.html becomes one file, and every run of consecutive local `<link rel="stylesheet" href="css/…">` too, in the same order and place. Runs only: an outside link or inline style between them keeps its place, so the cascade is unchanged.
  - Minified by esbuild (whitespace and syntax only; names stay, the scripts share globals), else just joined.
  - Named by content (`dist/studio-N-<hash>.js|css`) and added to sw.js FILES.
  - The repository keeps the separate files; on failure the deploy publishes them as they are (a ::warning).
  - Measured: 75 → 11 js/css requests, with the same behaviour in a full walk (both views, every tab, no errors).
- **Opening wall:** `show/thumb/*.webp` (420 px), used by intro.js. 19 images, 1211 → 500 KB.
- **One icon language in the top bar (mate.js):** `iconize()` turns a leading emoji into the line icon set (`ICON`/`EMOJI`: bolt, palette, help, film, feather, phone, target, users, gear, save, camera, frame, search, cmd, calc…), also on buttons added later (MutationObserver on `.mt-top`), on emoji-only buttons and on an emoji `<span>` (⌘). `FS.lineIcon(name)`.

## v134 — tutorial film with the Gemini voice

- **Narration:** `videos/promo-src/optimus-guide/voice/` now holds the Gemini clips (voice Sulafat, slug `optimus-guide-v2` on ci-tts, 22/22, 332 s of speech). They replace the Microsoft Hila clips. `guide.py` reads them unchanged (same report format).
- **Free-tier quota:** Gemini allows only a few clips per run. Re-run `frame-tts.yml -f film=optimus-guide` until the report has every scene; finished clips are kept between runs.
- **Film:** 352 s, rendered 1080p, encoded to `media/promo/guide.mp4` at 720p (crf 30, aac 112k, faststart, 9.6 MB) + `guide.jpg`.
- **Cache-busting:** `help.js` and `download.html` link it with `?v=2`, so the old film is not served from a cache. Bump this number when the film changes.

## v135: who pays for program updates, approval and payment in the program, receipt by mail

- **Who pays (server `updWho`/`updFor`):**
  - `full`: the licence bought for good (`paid` with no `paidUntil`). Only this one pays for an update.
  - `sub`: a running monthly or yearly subscription. Every update is included.
  - `free`: trial, event pass, free tier. Updates are included too.
  - When an update is included, `L.appVer` follows the running version, so it is kept if the licence later becomes a full one.
  - `upd` now carries `who` and `incl`.
- **`upd-request`:**
  - `agree=1`: "✔ מאשר/ת עדכון ותשלום". Stores `updReq.agreed`, `price` and a reference `UPD-<code4>-<N>`. Returns `pay` (amount, ref, bank details from `licSettings.bankInfo`), mails the same details to the licence holder (`mail`) and alerts the owner (`mail2`). With no bank details saved, the owner is told to send them on WhatsApp.
  - `paid=1&method&ref`: "💰 שילמתי". Stores `updReq.paid` and alerts the owner with the method and reference.
  - Rate limit: 6 a day.
- **`upd-grant` with an amount:** records the payment (`kind: 'update'`) and sends a receipt through the shared `makeReceipt()` (also used by `lic-pay`): the original to the customer, a copy to the owner. The reference falls back to the one the customer gave.
- **Fix:** undoing a payment no longer counts update payments as buying the licence.
- **Program (`js/updates.js`):**
  - A newer published version opens the update dialog by itself once per version (`fs-upd-asked`), and again when it opens after the payment.
  - Included: "⬇️ עדכון עכשיו".
  - Full licence: a confirm checkbox, then "✔ מאשר/ת עדכון ותשלום", then the payment box (kept in `fs-upd-pay`), then method + reference and "💰 שילמתי", then waiting for the owner.
  - CSS: `.upd-agree`, `.upd-pay`, `.upd-paid` in mate.css.
- **Admin:**
  - The task and the licence row show "💰 שילם" with the method and reference.
  - "✔ אישור עדכון" fills in the amount, method and reference, and confirms the receipt number.
- **Note:** the studio itself loads live from the site, so its web features reach every licence. Paid updates are installer versions (1.0.N: the printer connection and the desktop parts).
- **Tests:** cloudflare/test/license.test.mjs (subscriber included, full locked, agree → pay mail, paid → alert, grant → receipt + copy, unlock).

## v136: a more impressive business homepage (showcase layer)

- **Files:** `css/showcase.css` + `js/showcase.js` (deferred), loaded last on index.html after atelier.css / atelier.js.
- **Top bar:**
  - Five links (עבודות, איך זה עובד, חבילות, שאלות, צור קשר) + 👤 כניסה. Frames, "עצבו בעצמכם" and the download stay in the page and the footer.
  - Tightens into glass on scroll (`.nav.sc-tight`) and marks the current section (`a.sc-on`, gold underline).
- **Opening:**
  - Drifting hall lights (`.sc-lights`) and a light under the pointer (`.sc-spot`).
  - The headline rises line by line; the second line is in moving foil.
  - The text, buttons and badges come in staggered, with a shine on the main button.
  - The prints tilt in 3D with the pointer: showcase.js wraps the `.hero-art.dev` children in `.sc-tilt`, and atelier.js still finds them.
  - A scroll cue.
- **Phone:**
  - The magnet comes first (`.hero-art` order −1, 74vw high), then the headline. Main button full width, two secondary buttons side by side, badges in three columns.
  - The chat button is hidden on the opening screen (`body.sc-past`).
  - A bottom bar (`.sc-bar`) appears after the opening and hides at the contact form: "📅 בדיקת תאריך פנוי" goes to #contact, and WhatsApp clicks the top bar's `[data-wa]` button.
- **Between sections:** a hairline of light; steps and tech cards lift on hover. The headings' rise-in stays site.js `.reveal`.
- **Quiet modes:** everything stops with "reduce motion" and in light mode (`html.fs-lite`). No horizontal overflow (checked at 1440 and 390).

## v137: animated tabs and sliding markers on the business homepage

- **Tabs (showcase.js):**
  - `#work` (סגנונות), `#gallery` (מסגרות), `#events` (אירועים) and `#designer` (עצבו בעצמכם) are moved into one `<section class="sc-tabwrap" id="explore">` with a sticky glass tab bar (`.sc-tabs`, ARIA tablist; arrow, Home and End keys, RTL-aware).
  - The sections keep their ids and content (`.sc-pane`; the one shown is `.sc-cur`). The page is about 3,500 px shorter on a computer.
  - The events tab shows only when site.js shows `#events` (it has albums).
  - A link to any of the four (the opening's buttons, the menu, the footer, an address with #gallery…) opens its tab and scrolls to the tab bar.
  - Panes fade in, and their cards come in staggered.
  - On a switch a `resize` event is fired, so the markers inside the shown pane are measured again.
- **Sliding marker (`slider(box, activeSel)`):**
  - A gradient pill (`.sc-ind`) slides under the active button: the gallery, events and packages filters (`button.on`), the tabs (`[aria-selected=true]`), and the top bar on a computer (`a.sc-on`, which replaces the underline).
  - A MutationObserver follows the active class. The marker is re-inserted when site.js rebuilds a row with innerHTML.
  - On a phone the menu's marker is hidden, and `.nav .links` stays unpositioned there, because it is the dropdown.
- **Quiet modes:** no movement with "reduce motion" or light mode.

## v138: landscape photos are turned, not cropped (frames and printing)

- **The cause:** `FS.setFrame` gives the page a PNG frame's shape. With a portrait frame, a landscape photo was cut to the portrait window (the owner's 7.5×10 magnets with a "Talya ♡ Aviv" frame).
- **`FS.fitPhoto` (core.js):**
  - When the photo is wide and the window tall (or the other way round, by more than 8%), the photo turns 90° (`photo.r = 90`, `photo.autoTurn`) and is fitted whole (`contain`, unless 'cover' is asked for explicitly).
  - It touches only a photo standing straight, or one it turned itself. When the shapes match again, its own turn is undone.
  - Off with `FS.prefs.autoTurn === false`: the switch "🔄 סיבוב אוטומטי במסגרת" next to "לפי כיוון התמונה" in the workspace (mate.js). Toggling it refits the photos already in.
- **Printing (`FS.planPrint`):**
  - Edge to edge (layout "one" with no margin, or a preset print size) still covers, but only when the picture's real shape (`mmOf(p.doc)`) is within 3% of the slot.
  - Otherwise the whole picture is fitted inside the slot, turned when the slot is the other way round.
- **Tested in a browser:** a 3:2 landscape photo in a 3:4 PNG frame turns, and both of its edges show. On 10×15 "one" with no margin the whole picture prints.

## v139: rotation modes in the print window (🔄 אוטומטי / רגיל)

- **Why v138 was not enough:** pictures already in the program kept their old crop, because `fitPhoto` runs only when a picture is fitted again.
- **`FS.turnNeeded(d, img)`:** does the photo stand the other way from its window (more than 8%)?
- **`FS.applyTurn(list)` (core.js) puts the mode on pictures already in:**
  - On: a straight photo that stands the other way from its window turns and is fitted whole.
  - Off: a photo turned automatically goes back upright.
  - Pictures that need nothing keep their place and zoom.
  - It returns how many pictures changed.
- **The print window (mate.js `openPrint`):** a "סיבוב התמונות: 🔄 אוטומטי | רגיל" switch (`.mp-turn`, `[data-turn]`) under size and layout.
  - It is one setting (`FS.prefs.autoTurn`) shared with the workspace switch "🔄 סיבוב אוטומטי במסגרת".
  - Opening the window applies the mode to all pictures, and a click applies it at once, with the preview redrawn and a toast saying how many turned.
- **Turning the whole picture on the sheet** (`planPrint` for a magnet or print size, `pagePlan` for a whole page) happens only in auto mode. In normal mode pictures stay upright as designed.
- **Tested:** two landscape photos cut into a portrait PNG frame, 4 × 7.5×10 on a 15×20 sheet. In auto mode they turn and are whole; in normal mode they are upright as before.

## v140: a settings tab in the print window: directions, printers and drivers

- **Tabs:** the print window (mate.js `openPrint`) has "🖨️ הדפסה | ⚙️ הגדרות" (`.mp-tabs`, `[data-mptab]`). The existing form is `.mp-main`, the new tab is `.mp-set`.
- **↕️ Directions:**
  - Photo rotation, auto or normal (`FS.prefs.autoTurn`; the same buttons as in step 3).
  - Which way photos turn: `FS.prefs.turnDir`, 1 clockwise (default) or -1 counter-clockwise, read through `FS.turnSign()`. `fitPhoto` sets `photo.r = ±90`, and `applyTurn` re-turns photos already turned when the direction changes. The sheet-level turn (`rotated()`, `drawPage`, the `drawPv` preview) follows it too.
  - Paper orientation: `FS.prefs.paperOrient`, portrait (default) or landscape, through `FS.orientPaper(paper)` in `planPrint` and `pagePlan`. The desktop print gets `plan.paper` with its sides swapped.
- **🧩 Printers and drivers** (the desktop program, new IPC in desktop/main.js + preload.js):
  - `print:drivers`: PowerShell `Get-PrinterDriver` + `Get-Printer` → drivers (name, maker, version decoded from the 64-bit number) and printers with their driver.
  - `print:tool(kind)` runs fixed commands only:
    - `add-printer`: `printui /il`.
    - `add-driver`: `printui /id`, the Add Printer Driver wizard.
    - `drivers`: `printui /s /t2`, Print Server Properties on the Drivers tab.
    - `settings`: `ms-settings:printers`.
    - `file`: an open dialog. An `.inf` is installed with `pnputil /add-driver … /install` through `Start-Process -Verb RunAs`, so Windows asks for permission; the path goes in env `FS_DRV`, never into the command. An `.exe` or `.msi` is opened with `shell.openPath`.
  - The tab lists each printer with its driver and version, with a 🔎 search for a newer driver, plus links by maker (Mitsubishi, DNP, Citizen, HiTi, Canon SELPHY, Epson) and the advice to download only from the official site.
  - In a browser it explains that this works in the desktop program. On an older installer (no `print.drivers`) it offers the download.
- **Tested in a browser** with a mocked FSDesktop: the tab, the directions taking effect in the preview (a landscape 20×15 sheet), and the tool call. desktop/main.js and preload.js pass `node --check`.

## v141: the print settings are reachable from everywhere

- The settings tab (directions, printers and drivers) was only inside the workspace print window, so the owner could not find it. It now opens from three places:
  - "⚙️ הגדרות הדפסה: כיוונים, מדפסות ודרייברים" (`#print-settings`) in the "שמירה והדפסה" tab, under the print button.
  - "⚙️ כיוונים, מדפסות ודרייברים" (`#qp-dirs`) in the instant-print setup (the ⚙️ gear next to "הדפסה מיידית").
  - The tab inside the print window.
- `FS.mate.print({ tab: "set" })` and `openPrint(only, opt)` open the window on its settings tab.

## v142: colour calibration of the screen, the printer and the camera

- **The owner's ask:** "directions" meant the screen's colour against the printer (and the camera), with a reset. The settings tab of the print window now opens with "🎨 כיול צבע: מסך, מדפסת ומצלמה" (js/colorcal.js, `FS.colorCalPanel`).
- **🖥️ The screen:**
  - Windows tools through `print:tool`: `calibrate` (dccw.exe, Display Color Calibration), `colormgmt` (colorcpl.exe, Color Management) and `display` (ms-settings:display). These need the new installer.
  - "👁️ דף בדיקה על המסך": `FS.colorChart(w,h)` draws 11 grey steps, primaries and secondaries, six skin tones, a spectrum, a grey ramp and brand colours.
- **🖨️ The printer:**
  - `FS.printCal.get/set/reset(printer)` keeps brightness, contrast, saturation, warmth and tint (each −50..50) per printer in localStorage `fs-printcal`.
  - `FS.printCorrect(canvas, printer)` puts it on every printed sheet: a canvas filter for brightness, contrast and saturation, then soft-light washes for warmth and tint. It is called in `FS.pageCanvas` (direct print) and in `doPrint`'s rendered images. `plan.printer` comes from the print window.
  - A live sample on the chart, quick presets (prints dark / too warm / faded), a reset, and "🧪 הדפסת דף בדיקה": `FS.printChart` prints the corrected chart at the window's paper size, straight to the printer in the desktop program or through the print window.
- **📷 The camera:**
  - `FS.cameraCal` (localStorage `fs-camcal`) keeps exposure, warmth, tint, contrast and saturation.
  - With "להחיל על כל תמונה חדשה" on, every new photo gets it in its own adjustments (`FS.afterAdd`). `p.camCal` remembers what was added, so applying again replaces it rather than adding twice.
  - "להחיל על התמונות שכבר בתוכנה", and a reset.
- Photo rotation and paper orientation moved under "🔄 סיבוב התמונות וכיוון הדף".

## v143: downloads and installs in the admin

- **Server (`track`):** `ev: "install"` with `app` set to studio, phone, live or site counts in `sd.installs = { total: {kind: n}, days: {date: {kind: n}} }` (120 days). `lic-list` returns `installs`.
- **Program:** `FS.trackInstall(kind)` (account.js) is sent from the `appinstalled` handlers: pwa.js (studio), app-install.js (phone, the manager app) and live-app.js (live, the guests' app). It is never sent from an admin session.
- **Admin (licences, `#lic-dls` "⬇️ הורדות והתקנות"):**
  - Installer downloads from GitHub releases: total, latest version, and per version in a folded table (`builds[].n`).
  - The last 7 days, from a daily snapshot of the total kept in the admin's browser (`fs-dl-snaps`); "נספר מהיום" until a week of snapshots exists.
  - App installs by kind, total and this week.
  - Store downloads stay in the store's own console.
- **Test:** license.test.mjs, installs by kind seen by the admin.

## v144: the lifetime licence at 1500 ₪; an edited photo sent to its customer

- **Price:** the full licence (bought for good) defaults to 1500 ₪ in the server (lic-info, new licences, plan-request, pay-details, the settings default), admin-licenses.js, plan.js and download.html.
  - A one-time migration in access-handle.js (`sd.licSettings.price1500`) moves a saved price still at the old 990, and unpaid licences priced at 990, to 1500.
  - A price the owner set to anything else stays.
- **📨 Send to the customer (js/sendcust.js, `FS.sendToCustomer(p)`):** "📨 שליחה ללקוח" in "שמירה והדפסה" (`#send-cust`) and "📨 ללקוח" in the workspace photo drawer (`#mt-dsend`).
  - The photo is rendered as it is (a JPEG, at most 2400 px).
  - The name, email and phone come from the photo's customer: `p.regaim` from the customers tab. events-hub now also returns the order's email, and customers.js keeps it.
  - Otherwise they are typed and remembered: per photo, and the last 40 recipients as a list.
  - ✉️ Email: frame-biz `photo-mail` (frame.mjs), for the owner or a studio licence holder. One JPEG or PNG up to ~4 MB as an attachment, the business name and a note, the sender as reply-to, at most 80 a day per sender, card numbers refused.
  - The worker's Brevo and Resend and the SMTP mail now carry binary attachments (`f.b64`).
  - 💬 WhatsApp: the photo is copied to the clipboard as a PNG and wa.me opens the customer's chat with a message; one Ctrl+V. A link cannot carry a file.
  - 💾 Save.
- **Tests:** frame.test.mjs (photo-mail by a studio holder, refused for a customer, a bad address and a non-image), and a browser check of the dialog.

## v145: rights protection (proprietary licence) and a security pass

- **The finding:** the repository is public, and its root held webhint's Apache-2.0 LICENSE.txt (the repo began as the webhint monorepo), so GitHub showed the whole repository as Apache: free to copy and sell.
- **Now:**
  - Root `LICENSE` is proprietary: all rights reserved to the owner, no licence granted, no competing product, no AI training. It names the third-party parts.
  - webhint's licence is `LICENSE-webhint.txt` (root) and `packages/LICENSE.txt`, covering packages/, @types/, scripts/, release/, azure-pipelines*, the root package.json and tsconfig.json.
  - A short proprietary `LICENSE` in frame-studio/, desktop/, cloudflare/, events-hub/ and n8n/. cloudflare and events-hub package.json are `UNLICENSED` + private. The desktop copyright string is ASCII, kept that way for the installer build.
  - A notice at the top of the root README, and `SECURITY.md` (report privately through the site's contact form).
  - agreement.html §3 adds: no use of the code, designs or content, even though visible online, for a competing product or AI training.
  - `<meta name="copyright">` and `<meta name="robots" content="noai, noimageai">` on index, studio, download and agreement.
- **Checked:**
  - No real keys in the code: only deliberately wrong test passwords and placeholders. A self-signed test key exists inside webhint's packages.
  - The desktop program is hardened: contextIsolation, sandbox, no nodeIntegration, navigation and new windows restricted, fixed IPC commands only.
  - The server has admin-only actions with rate limits and security alerts.
- **Left to the owner:** 2FA on GitHub, Gmail and Cloudflare, checking collaborators, and deciding on a private repository.
  - A private repository needs GitHub Pro for Pages.
  - Installers would then need to be published to a separate public releases repository, because release downloads from a private repository need sign-in.

## v146: the ivory look (white and gold), green for marked, a blue tick, red for photos not worth editing

- **Ivory (css/ivory.css + js/ivory.js, `html.fs-ivory`, the default):** the program in white with gold touches.
  - It overrides the variables the dark layers read: `--at-night*`, `--bg`/`--panel`/`--ink`/`--dim`/`--line`, `--pro-*`, and the workspace's `--g0..g4`/`--ink`/`--hair`/`--shadow`.
  - It fixes the places that had a dark colour written in: selects, `.seg`, `.pro-status`, `#fs-ver`, `.pl-bar`, `#mt-switch`, the toast, `.mt-zoomb`, the stage, panels, buttons, dialogs, the print window and the opening screen with its buttons.
  - "🌙 כהה / ☀️ בהיר" (`#ivory-btn`, next to 🪶 in `.mt-acts`) switches the look, remembered in `fs-ivory`. `FS.ivory(on)`.
- **Marked (both looks):** `.mt-tile.sel` gets a green wrap around the photo and its frame (outline, ring and glow, a pale green tile) and a blue tick (`.mt-chk` #2563EB, white ✓).
- **Not worth editing:** `FS.photoWarn(p)` is set for closed eyes (`p.cadv.verdict` closed, or `p.quality.closed`) or nobody looking at the camera (faces, no adults facing, some turned away).
  - Such a tile gets `.warn`: a red tile and a red label at the top of the photo (`.mt-warn`). The copies advice's own closed-eyes tag is hidden there.
- **The face check runs by itself:** after the grid is built, `faceCheck()` in mate.js goes through the photos without `p.cadv`, one at a time in the background (FaceSig.detect 1280 + `FS.judgeFaces`), and refreshes a tile that turns red. Off with `FS.prefs.autoFaceCheck === false`.
- **Checked:** a scan for dark backgrounds left in the ivory look, and screenshots of the workspace, the studio and the opening, in ivory and in dark.

## v147: the desktop program updates itself from the site

- **Before:** the installed program served the studio only from the copy bundled in the installer (desktop/main.js protocol handler), so every change needed a new installer. The owner asked that it update by itself.
- **Now (`liveFile()` in main.js):** every GET/HEAD under /devops-hub/ on the site's host is fetched from the live site first.
  - `net.fetch` with `bypassCustomProtocolHandlers`; `cache: no-cache` for .html, .json and directories; a 6 s timeout.
  - The response keeps the site's origin. content-encoding and content-length are dropped, because the body is already decoded.
  - studio.html and scripts get the same COOP/COEP headers the bundled copy gets (cross-origin isolation for onnxruntime).
  - A 404 or a server error falls back to the bundled copy. A network failure or timeout also falls back, and leaves the network alone for 60 s, so working offline does not wait on every file.
  - `/frame-studio/(models|vendor|media|library)/` skip this: the AI stays bundled; videos and the library go to the network as before (range requests).
- **What still needs an installer:** desktop-level changes (main.js, preload: printers, drivers, colour tools).
- **Consequence the owner accepted:** studio features reach every licence for free, including licences bought for good. Paid updates now apply only to installer versions.
- **This change itself needs one install of the new installer.**

## v148: frames per orientation, people on each photo, edited copies saved to "ערוכות", clear tabs

- **Frames per orientation:** `FS.setFrame` remembers the last frame of a tall page (`FS.prefs.lastFramePort`) and of a wide one (`lastFrameLand`).
  - Every new photo (core.js `addPhotoFile`) gets the frame of its own orientation by itself, through `setFrame(..., { quiet, keepPrefs })` so the page takes a PNG frame's shape.
  - A drawn (gen) frame of the other orientation is used when there is none for this one, because it fits any shape.
  - Off with `FS.prefs.autoFrame === false`. The old "frame for all" stays as the fallback.
- **People:** `judgeFaces` (copies.js) now returns `looking` (front faces facing the camera with open eyes). Each tile shows "👥 people · 👀 looking" (`.mt-ppl`). The background face check refreshes every tile, and waits while the owner is working (`FS._lastInput` within 1.5 s).
- **"ערוכות" (js/autosave.js):**
  - 📁 תיקייה now opens the folder read-write. Each file remembers its folder (`file._dir` → `p.srcDir`, `p.srcName`).
  - After an edit settles (2.5 s after `FS.snap`), a photo that changed since it came in (`p._base`) is written as a JPEG (≤4000 px, q .93) into `<its folder>/ערוכות/<name>.jpg`.
  - The original is never touched, and "ערוכות" is skipped when folders are read. Off with `FS.prefs.autoSaveEdited === false`. `FS.saveEditedNow(list)`.
- **Tabs:** the workspace screens (`.mt-tabs [data-v]`), its sub-tabs (`.mt-sub [data-bar]`) and the segmented choices are buttons; the active one is gold with an underline. The studio's side rail marks its open tab.
- **Tested in a browser:** the frame per orientation, the write into ערוכות (a mock folder), the badges and the tabs.

## v149: copies follow the people by themselves, people counted more strictly, the last frame comes with its size

- **People (`judgeFaces`, copies.js):** a face counts as part of the photo only from 60% of the biggest face's height (was 45%), so a guest standing behind is no longer counted (the owner's photo of 4 counted 5).
  - Results carry `v: 2`. The background check (`faceCheck`) also re-runs photos checked by the older version.
- **Copies:** when the background check finishes, a photo's copies are set by the advice (one per adult looking at the camera; 0 for closed eyes), unless they were set by hand. `p.copiesHand` is set by −/+, typing a number, "החל" and the advice tag. Off with `FS.prefs.autoCopies === false`.
- **The last frame:**
  - With no frame kept per orientation yet (frames set before v148), `FS.prefs.lastFrame` itself goes on new photos.
  - `setFrame` keeps the page size with each orientation's frame (`lastFramePortMm` / `lastFrameLandMm`). A new photo of that orientation gets that size (long side the photo's way) before the frame, and is fitted into the frame's window.
- **Tested in a browser:** a new wide photo got the 10×7.5 frame with its size, and copies 4 from a stubbed check.

## v150: edited photos really saved, and a choice of where

- **Why nothing was saved:**
  - Photos chosen one by one have no folder.
  - The folder browser's "📁 פתיחת תיקייה" opened read-only.
  - A photo that only got its frame automatically did not count as edited.
- **Now (js/autosave.js, rewritten):**
  - Every photo with a frame, or changed since it came in, is written when its picture changed since the last write (`p._savedSig`). That includes photos framed on arrival (`FS.afterAdd`).
  - A background queue writes one photo at a time, only while the owner is not touching the program.
  - Photos without a folder: the first time, a dialog asks once to choose their folder (read-write), and every photo without one goes there.
  - Both folder openers are read-write. `p.srcName` is always the file name.
- **"💾 ערוכות" (button next to 🪶 in `.mt-acts`, `FS.editedSettings()`):**
  - `FS.prefs.editedMode` is `source` ("ערוכות" inside the photos' folder, the default), `custom` (a folder the owner picks; every edited photo goes straight into it) or `off`.
  - The picked folder handle is kept in IndexedDB (`fs-edited`). When Windows asks again after a restart, a one-click dialog re-grants it (`requestPermission`) or offers another folder.
  - "💾 לשמור עכשיו את כל הערוכות".
- **Tested in a browser** with mock folders: a photo framed on arrival written into its folder's ערוכות, the dialog for a folderless photo, and a chosen folder getting the edited photo. No page errors.

## v151: edited photos written by the desktop program itself, one file per copy, and saved before closing

- **Why v150 still saved nothing for the owner:** in the Electron program the browser folder API (showDirectoryPicker, read-write) is not reliable, and photos picked one by one have no folder.
- **Now, in the desktop program (new IPC, needs the new installer):**
  - preload `FSDesktop.files.pathOf(file)` (webUtils.getPathForFile): core.js keeps `p.srcPath`.
  - 📁 תיקייה in the desktop opens through Windows (`<input webkitdirectory>`), so files keep their paths. Files under a "ערוכות" folder are skipped.
  - `files:save-edited` {mode, srcPath, name, copies, data}: main writes JPEG data only.
    - Where: `<photo folder>/ערוכות` (source), or the folder chosen with `files:choose-dir` (custom, kept in userData `edited-dir.json`).
    - Files: "name.jpg", "name (2).jpg" … one per copy (at most 50); leftover higher copies are deleted.
  - A photo without a path asks once for a folder.
- **Before closing:** the window's `close` is held. Main sends `app:flush`, the page saves everything (`FS.saveAllEdited`) and answers `app:flushed` (25 s cap). It also cancels the pages still waiting to print (`js/print-close.js`, `FS.cancelPrints`, v298): only on printers used in this run, asking first when another program's pages wait in the same queue. Every new way of sending to a printer must go through `FS.printSend`.
- **The page (autosave.js, rewritten):**
  - The signature includes the copies, so a change of copies writes again.
  - A sweep every 15 s. The background queue never waits more than 15 s behind the owner's work.
  - "💾 לשמור עכשיו" saves everything at once.
  - The browser path (folder handles) stays, with copies too.
- **Tested:**
  - In a browser with a mocked FSDesktop: framed on arrival → saved; copies 4 → saved again; the close flush → `flushed`.
  - The browser path still writes ערוכות.
  - `node --check` on main and preload.

## v152: requests from the program to the owner's WhatsApp too

- **`waNote` (notify.mjs)** also speaks for:
  - `plan-request`: "📩 בקשת רכישה" with the plan.
  - `upd-request`: "⬆️ בקשת עדכון" / "אישר עדכון ותשלום", and "💰 דיווח תשלום" with the method and reference.
  - `lic-move`: "🔁 העביר רישיון למחשב חדש".
- Requests carry a session rather than an email, so the licence is found by its request from the last 2 minutes.
- Links go to the admin's licences. The 20-minute once-per-person-and-kind rule applies.
- Sign-ups, verifications, the program's sign-ins (`lic-activate`), customer sign-ins and booking requests were already sent.
- **All of it needs the two secrets `CALLMEBOT_APIKEY` and `CALLMEBOT_PHONE`** (GitHub Secrets, deployed to the Worker). The admin's "🔔 התראות" → "💬 הודעות וואטסאפ אליך" has the steps and "📲 שליחת הודעת בדיקה".
- **Tests:** wa.test.mjs (purchase, update, payment report, move, an old request silent).

## v153: automatic all the way (people retried, the page filled, auto enhance), and the owner gives the save place

- **The face check retries:** a photo whose check failed (the face model still loading) was left without a count and without copies, as with the owner's 5-person photos. It is tried again after 4, 8 and 12 s (`p._fcErr`).
- **The page filled:** an automatically framed photo is fitted with cover (`p.fit = "cover"`), unless it was turned to fit. The `fitNew === "contain"` hook skips `p._autoFramed` photos.
- **Automatic editing:** every new photo gets `FS.autoAdjust` (levels, white balance, a little colour) into its own adjustments (`p._autoEnhanced`), so a touch-up is still possible. Off with `FS.prefs.autoEnhance === false`.
- **Saving:** `FS.prefs.editedMode` now defaults to `custom`. The first time something is ready, "💾 איפה לשמור" opens once ("📍 לאן לשמור…"), and from then on it all goes to that folder. "ליד התמונות" stays a choice.
- **Closing:** the "לסגור? יש תמונות שעוד לא נשמרו" question (ui.js beforeunload) is skipped when `FS.allEditedSaved()`, which is the case after the close flush.
- **WhatsApp:** the deploy log shows `CALLMEBOT_APIKEY` and `CALLMEBOT_PHONE` empty, so no WhatsApp goes out until the owner adds them to GitHub Secrets and the Cloudflare deploy runs.
- **Tested in a browser** with a mocked FSDesktop: a failed first detection then 5 people and copies 5, cover, enhanced, the place asked.

## v154: a professional automatic edit (natural / cinematic), no more burnt photos

- **The owner:** the v153 automatic edit (`FS.autoAdjust` on every new photo) burnt event photos. It measured the whole frame, so a dark hall pushed exposure, whites and shadows up on flash-lit people. In a test, 10% of the faces and dress came out clipped.
- **`FS.proAdjust(p, look)` (core.js) measures like a photographer:**
  - The middle of the frame weighs four times the edges.
  - Exposure never goes up when the bright part is already near white, and is pulled back when skin or a dress is clipped (>1.5%).
  - Highlights −22…−38, gentle whites, shadows and blacks, contrast +6.
  - White balance corrected by a quarter, so the hall keeps its warmth.
  - Vibrance +8…14; clarity, texture and output sharpening.
- **`cinema`** adds: contrast 12, highlights ≤ −40, fade 6, saturation −6, warmer skin, a light vignette, and a grade (teal shadows 195°, warm highlights 36°).
- **`FS.applyAutoLook(p, look)`:** puts the look on or takes it off. It keeps the adjustments from before the look (`p._preAuto`) and touches only a photo whose adjustments are still what the look left (`p._postAuto`), so a hand edit stays.
- **New photos:** `FS.prefs.autoLook` (natural by default), or off with `autoEnhance === false`.
- **The workspace size bar:** "✨ עריכה: טבעי מקצועי | 🎬 קולנועי | בלי" (`#mt-look`) switches the look and re-applies it to the photos already in.
- The ✨ button's `FS.autoAdjust` is unchanged.
- **Measured** on two dark-hall flash photos (the middle of the frame): old 3.6% / 10.3% clipped, natural 1.5% / 1.5%, cinema 1.5% / 1.4%.

## v155: save with a click (the owner's choice)

- **"💾 שמירה"** (`#as-btn`, primary, in `.mt-acts`; ⚙ beside it for the settings) → `FS.saveEditedByClick()`:
  - Windows' folder window opens (`files:choose-dir`, "שמירה כאן", the last folder offered first). In a browser, showDirectoryPicker.
  - Every edited photo (frame or edit), or only the marked ones, is written there, one file per copy.
  - Then "✔ נשמרו N תמונות (M קבצים)" with "📂 פתיחת התיקייה" (`files:open-dir`, shell.openPath of the chosen folder only).
- **`editedMode` defaults to `manual`.** A one-time migration (`editedClickV`) moves an earlier automatic choice to manual. The automatic modes stay in ⚙.
- **Closing in manual mode** with unsaved edits: "💾 לשמור לפני יציאה?" with save-and-exit / exit / cancel. Otherwise it closes at once (`FS.savedOnce` stops the old question).
- **Tested in a browser** with a mocked FSDesktop: no saving in the background, a click saved 2 photos as 4 files, and the close question.

## v156: the face check never stalls; "💾 שמירה" makes a new ערוכות folder

- **Copies missing on the owner's wide photos:** a detection that never answered kept `fcBusy` set, so every photo after it stayed unchecked (no count, copies 1).
  - Each detection now races a 25 s timeout. A failure is retried (4, 8, 12 s), from the third try at 960 px.
  - Tiles show "👥 …" while waiting (pulsing `.mt-ppl.wait`), "👥 ?" after four failures, and "👥 0" when there are no faces.
- **Saving by click:** the Windows window opens at the photos' own folder (`files:choose-dir {defaultPath}`, the first photo's `srcPath` folder).
  - The chosen place gets a new folder "ערוכות" (`save-edited {sub:true}`; in a browser, `getDirectoryHandle("ערוכות", {create})`).
  - "📂 פתיחת התיקייה" opens it (`files:open-dir {sub:true}`).
- **Tested in a browser:** a first photo that never answers, then all three photos got copies 3. The save window offered `C:\Events\Tal` and wrote with `sub`.

## v157: send edited photos from anywhere: several at once, WhatsApp always at hand

- **`FS.sendToCustomer(p | list)` (sendcust.js, rewritten):** one photo or several (the marked ones).
  - ✉️ Email: a few photos per mail (≤8, about 4.2 MB per mail), through frame-biz `photo-mail` with `images[]`. The server takes up to 8 images, ~5.6 MB in all, named photo-1.jpg…
  - 💬 WhatsApp: the chat opens, the customer's if there is a phone, otherwise WhatsApp's contact list (wa.me with no number). Each photo then goes to the clipboard in turn ("📋 התמונה הבאה (2/5)").
  - 💾 Save: every JPEG to this computer.
- **Ways in:**
  - "📤 שליחה" in the workspace top bar (`#send-btn`): the marked photos, or the one in focus.
  - "📨 ללקוח" in the photo panel, and "📨 שליחה ללקוח" in "שמירה והדפסה".
  - A green round WhatsApp button always on screen (`#wa-fab`, bottom left): with photos at hand it opens the send window, without any it opens WhatsApp. Hidden while signed out or printing.
- **Tests:** frame.test.mjs (three photos in one mail); a browser check (3 photos in 1 mail, the WhatsApp steps, the button).

## v158: the installer about 110 MB lighter

- **The bug:** desktop/scripts/copy-app.mjs's SKIP list did not work on the Windows build. `relative(src, p)` between the paths cpSync passes did not give a frame-studio-relative path there, so nothing matched.
  - The bundle carried media/promo (96 MB of films), media/explainer.mp4 and the 16 MB tflite: 225.5 MB / 322 files on CI, against 107.7 MB / 298 locally.
- **Now:**
  - The relative path is taken after the last `/frame-studio/` (case-insensitive, `/` everywhere).
  - SKIP also leaves out media/flyer (12 MB).
  - The build fails if a skipped path is still in the bundle.
  - Locally the copy is 95.8 MB / 296 files.
- The program loads from the site when online (v147), and skipped files fall back to the network.

## v159 — site design upgrade (couture) and floating buttons step aside while designing
- New `css/couture.css`, loaded last on index.html (after showcase.css).
  - Paper bands (#videos, #how, #faq) float as rounded sheets on the night.
  - The hero's second line keeps showcase's rise and foil sweep; only the foil changed (quartz to gold, `--cx-shine`).
  - Buttons get a passing flash on hover; outline buttons get glass.
  - Work grid and frames lift on hover.
  - Tech: separate cards, and the first spans 2 columns, so 5 cards fill the 3-column grid with no empty cell.
  - How it works: white cards, numbered circles, and a dashed line joining them (vertical on a phone).
  - The featured package glows with a turning conic ring (`@property --cx-a`).
  - FAQ: cards; the open one is marked.
  - Designer preview is sticky on a computer.
  - The contact form gets a glow; the footer gets a gold thread.
  - A reading-progress line (`.cx-progress`) runs along the top.
  - All of it is quiet with reduced motion and in fs-lite.
- `.cx-card` (tech, packages) adds a lit edge (masked gradient) and a light under the pointer (`--mx/--my`). It uses ::before/::after, so it must NOT go on `.steps li`, whose ::before is the number.
- `js/showcase.js`: `body.cx-busy` is on while #d-form, #d-canvas or #c-form is in the middle 40% of the screen.
  - It hides `.sc-bar`, the chat button, the chat nudge and `.wa-fab`.
  - It is measured on scroll/resize/click and looks the elements up by id each time.
  - It does not use IntersectionObserver, which missed the designer after its tab opened, and keeps no stored element (the designer replaces its canvas).

## v160: 15×20 is the default sheet (DNP)
- **Problem:** a DNP loaded with 6×8 (15×20) media got 10×15 pages. Two 10×15 photos came out as 2 sheets plus 2 black prints.
- **Change:** the default sheet is now 15×20. Two 10×15 photos (true size) fit on one sheet, turned as needed.
  - The workspace print window (`mate.js` `PS.paper`) defaults to '15x20'.
  - A stored '10x15' moves to 15×20 once (`localStorage fs-paper-15x20`). Choosing 10×15 again afterwards is kept.
  - The studio's output tab (`output.js` `#paper`) defaults the same way, once, via `FS.prefs.paper15x20`.
  - The quick print already defaulted to 15x20.
- **Print CSS** (`studio.css` @media print): html and body are white with no margin, and `.pp` is white. With `printBackground`, a dark page colour must never reach a sheet.
- **Check:** a Chromium PDF of 2 photos on 15x20 gives 1 page (152×203) with both photos.

## v161: AI filter. An AI edit that isn't the same people is never applied
- **Why:** at an event about 60 of 100 AI edits came back with other faces, or a picture that didn't match the shot.
- **`js/ai-guard.js`** (studio.html after face-keep.js; in sw FILES):
  - `FS.aiCheck(orig, res, {photo})` runs on this computer with no internet, using `FS.getLandmarker`, on a copy of at most 768px (~100 ms).
    - Every clear face of the original (w ≥ 4.5% of the image and ≥ 40% of the largest) must be found in the result at the same place and size.
    - Face shape: the mean relative difference of the distances between 19 rigid landmarks, over the inter-ocular distance.
    - For photographic looks also: the face upright at 40×40 in grey (NCC) and the scene (64px edge map, NCC).
    - In a drawn look, a face the landmarker can't see does not fail; the people count covers it.
  - **Limits** (strict, the default / normal):
    - Photo: shape .085/.11, face NCC .5/.38, scene .45/.32.
    - Drawn: shape .12/.14.
  - **Calibration** (show/p-original against its 12 looks, other people's faces swapped on via keepFaces, and other photos):
    - Same people, photo looks: shape ≤ .061 (graded about .01).
    - Swaps: .143–.159. Other people: .14–.47, or the faces are missing.
    - The rain painting's bride is .134: it fails strict and passes normal.
  - **Settings and health:**
    - `FS.aiGuardOn()` ('fs-ai-guard') and `FS.aiGuardLevel()` ('fs-ai-guard-level').
    - `FS.aiHealth(list, onStep)` sets `p.aiBad` on edits already applied; `FS.aiRevertBad()` puts the original back.
  - **Warm-up:** the landmarker loads at idle 1.5 s after load, so the first check doesn't wait. Models are shipped and cached by sw, so the check works offline.
- **`styles.js` `guarded()`:**
  - After the people count, `same(im, i)` runs aiCheck. Photo look = the prompt mentions very same people / Keep everything else / photograph / photo-realistic.
  - A fail goes to the next engine. When every engine fails, `ask(im, false, chk)` shows "🛡️ העריכה לא נראית כמו המקור"; in a batch it rejects 'not-same'.
  - `applyAI` stores `p.aiPhoto` and `p.aiScore` and clears `p.aiBad`; `unstyle` clears them.
- **`ai-studio.js` batch:**
  - not-same / lost-people / extra-people no longer stop the event. That photo stays as shot and gets `p.aiBad`, and the count shows "🛡️ N נשארו מקור".
  - Other errors still stop the batch.
- **`ai.js` aiError:** a message for 'not-same'.
- **Workspace (`mate.js`):**
  - In the AI view, the card "🛡️ סינון AI" has the on/off switch, the level, "🩺 לבדוק את כל עריכות ה־AI" and "↩ להחזיר למקור את הלא תקינות".
  - `warnOf` shows `p.aiBad` first, as a red tile.

## v162: one undo for everything (↶ ביטול · ↷ חזרה)
- **Why:** the owner could not find the AI undo. It lived only in the old studio (shell.js #ai-undo) and in the workspace AI view (#mt-ai-orig), and the main screen had no undo at all.
- **`js/undo-all.js`** (last script in studio.html; in sw FILES) keeps one journal of actions, in order:
  - `FS.snap` → 'doc'
  - `FS.applyAI` → 'ai'
  - `FS.unstyle` / `FS.unstyleStep` → 'back'
  - `FS.resetEdits` → 'reset'
- **Journal entries:**
  - Each entry keeps, per photo id, the state before it: doc JSON, src, origSrc, aiPrev.
  - Same-kind actions within 600 ms merge into one step: a slider drag, or a batch on many photos.
  - At most 80 steps; a new action clears redo.
  - Undo restores the before state and saves the current state for redo, then emits 'doc', 'history', 'undo-all' and 'undo-step'.
- **Baseline:** a new photo gets a quiet snap in afterAdd, with the frame and auto look already on, so its first edit is undoable. If `p.undo` is empty, `p._base` is used.
- **API:** `FS.undo` and `FS.redo` now point at `FS.undoAll` and `FS.redoAll`. The old per-photo `stepAll` is no longer reached from the buttons or keys.
- **UI:**
  - Workspace top bar: `.mt-undo` (#mt-undo "↶ ביטול", #mt-redo "↷") before `.mt-qp`, on every screen. The button title names the step.
  - Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z in mate.js call `undoAll` / `redoAll`. ui.js skips Ctrl+Z/Y while body.mt-on, so a step isn't taken twice.
  - mate.js redraws on 'undo-step': the design view via dsliders + drawDesign, the others via refreshAll.
- **Tested:**
  - A slider 0→86 was undone to 0.
  - AI on 2 photos was undone in one step.
  - unstyle was undoable.
  - Redo chains worked.
  - The buttons were visible on all 5 screens.

## v163: AI designs sharp, in place, and no longer blocked by the filter
- **Blocked edits (a v161 regression):** aiCheck compared the whole scene for every "photograph" prompt, so looks that change the clothes or the place (on the real person, heroes) were rejected.
  - Now `photo` (face NCC, missing faces fail) applies only to keepFaces looks (/very same people|Keep everything else exactly as it is/).
  - The new `scene` option is only for "Keep everything else exactly as it is" (smart edits).
  - `p.aiScene` is stored for aiHealth.
- **Sharpness:** `styles.js crisp(im, orig, keep)` runs after keepFaces and onlyPerson. Engines answer at ~1024px and matchShape enlarges to the photo's size (≤3000).
  - keep looks: the original's high frequencies (orig − blur(orig, up·0.7)) are added ×0.68, under a mask of where the AI picture still matches the photo in light (1/8 size, 10–40 levels, blurred up), then a light unsharp mask (0.08 + (up−1)·0.06, ≤ 0.25).
  - Other looks: unsharp mask only (0.35 + (up−1)·0.25, ≤ 0.9), radius up·0.55.
  - It is skipped when up < 1.25. Off with localStorage 'fs-ai-crisp' = '0'.
  - **Test** (a 1600×2400 photo, a 683×1024 graded answer):
    - Laplacian variance: original 47, enlarged 21, crisp 50.
    - Mean difference to the original: 6.3 (enlarged 6.2).
    - About 1.4 s.
- **Place in the frame:** `applyAI`, `unstyle` and `unstyleStep` keep `p.doc.photo` (crop, zoom, turn, position) when the new picture has the same shape (`keepPlace` / `sameShape`, aspect within 0.02), instead of `FS.fitPhoto` refitting it.
- **Engines on 16 Nov** (frame-ai-health):
  - Cloudflare FLUX: daily 10k neurons used up (an event of ~100 photos uses it).
  - Gemini: 429, no free image tier.
  - OpenAI: off.
  - Pollinations gptimage works (5–44 s).
  - POLLINATIONS_TOKEN is empty in the deploy. A free key (enter.pollinations.ai; auth.pollinations.ai no longer resolves) opens kontext, nanobanana and seedream and lifts the speed limit; the owner adds it as a GitHub secret.

## v164: 🧸 kids and 🐉 fantasy packs, and "📶 what works without internet"
- **`ai-studio.js`: `FS.AI_KIDS` (20) and `FS.AI_FANTASY` (16).**
  - Entries are `[name, emoji, prompt]`, or `[name, emoji, 'd', prompt]` for drawn looks: 3D animated film, picture book, claymation, brick toy, kids comic, fantasy oil, fantasy anime.
  - `magic(e)`:
    - Photo looks get `MAGIC_KEEP` + `REAL_KEEP`, so keepFaces and the guard's face check apply.
    - Drawn looks get `MAGIC_KEEP` + `KEEP_FREE`.
  - `MAGIC_KEEP` asks for original designs only: no existing characters, films, brands or logos.
- **`mate.js` AI view:**
  - New cards `#mt-ai-kids` (kind 'ki') and `#mt-ai-fantasy` ('fa').
  - `#mt-ai-offline` (`offlineCard`) says what works offline:
    - The built-in designs (`FS.OFFLINE_AI` + LOCAL + LOCAL_PLUS + FUN_FX, 30 today) always.
    - All the card designs (262 today) only with the desktop's local engine (`FS.localAI.isReady()`).
  - In the desktop program the card shows "⬇️ התקנת מנוע ה־AI המקומי" → `FS.localAI.open()`.
  - The card redraws on online/offline.

## v165: editing speed at events (measured on 20 camera photos, 24MP)
- **Profile before:**
  - Load: ~0.17 s a photo; the photo is kept at 2400px.
  - People check: ~0.8 s a photo, in the background, one at a time.
  - Print or save: ~1–2 s a photo; printing 20 photos took 19.1 s.
  - ~95% of the print/save time was the detail stages of the automatic look (texture, clarity, sharpen) in JS box blurs: 3 s of 3.1 s on 1600×2400. The colour pass is ~0.1 s.
- **`core.js` `gBlur(px, w, h, sigma)`:** the canvas's own gaussian (`ctx.filter = 'blur()'`), with sigma matched to the box passes it replaces: n passes of radius b give σ² = n·((2b+1)² − 1)/12 (`boxSigma`).
  - Used for texture (2 passes), sharpen (1 pass) and `FS.blur` (3 passes: clarity, skin, background blur).
  - It falls back to the box passes when canvas filters are missing, or when `FS._noGBlur` is set (for tests).
  - Edges: outside the picture is transparent, and the read-back un-premultiplies.
  - Output against the old code on strong settings: mean difference 0.3/255, max 9.
- **Results:**
  - adjustPixels 2.2–2.6 s → 0.55–0.6 s (software GPU in CI; faster on a real card).
  - Print of 20 photos 19.1 s → 5.8 s; renderFull 2.0 s → 0.46 s.
- **`FS.processed` cache key** now includes `p.src`. A second cache slot was tried and dropped: it doubled the memory per photo and didn't speed up batch print.
- **Server (`n8n/build-hubs-workflow.py`):** `IMG_IP_HOUR` 120 → 300. With the guard's retries, a batch of ~100 photos could hit the hourly cap mid-event.

## Pollinations keys (16 Nov)
- auth.pollinations.ai is closed (NXDOMAIN). Keys come from enter.pollinations.ai and look like "sk_…" (server) or "pk_…".
- The hubs server (`n8n/build-hubs-workflow.py`) sends a new-style key to `https://gen.pollinations.ai/image/<prompt>?…&key=…` (plus Bearer).
  - On a network error, 404 or 5xx it falls back to `image.pollinations.ai/prompt/…`.
  - An old token, or no key, goes to the old address as before.
- Some editing models (kontext, seedream, nanobanana) may need purchased "pollen". The order still ends with gptimage.

## v166: owner alerts on Telegram, direct
- **Why:** the CallMeBot WhatsApp bot is full (its number is hidden on its site), so the owner couldn't get a key.
- **`notify.mjs`:**
  - `tgApi(env, method, body)` calls api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/… directly. Maton isn't needed.
  - `tgFindChat` returns the newest private chat from getUpdates. `tgSendText` sends text cut to 4000.
- **`worker.mjs`:**
  - `phoneReady(env)` → `{wa, tg}`.
  - `ownerPing(env, text, chat?)` sends to WhatsApp and/or Telegram, whichever is set.
  - `tgChatOf(env)` looks for the chat in this order: `TELEGRAM_CHAT_ID`, the main object's stored 'tgChat' (`State.tgChat` / `tgChatSet`), then `tgFindChat` (and stores it).
  - Inside the main object (the waNote path) the chat is looked up in its own storage and passed in, so the object never calls itself.
  - These all go through ownerPing: 'wa-test', booking requests (frameNotify) and waNote.
  - 'all' returns `waReady` (wa or tg) and `phoneReady`.
- **Deploy:**
  - Secrets `TELEGRAM_BOT_TOKEN` (the part matching `\d{6,12}:[A-Za-z0-9_-]{30,50}` is kept; it is masked) and the optional `TELEGRAM_CHAT_ID`, wired in the workflow and the script.
- **Admin (admin-notify.js):** the card "💬 הודעות לטלפון שלך (טלגרם / וואטסאפ)" has the Telegram steps, open by default:
  - @BotFather → /newbot → the token → the GitHub secret → send the bot any message → redeploy → test.
  - The test result says which channel got it, and what to do when the bot has had no message yet.
- **Test:** `cloudflare/test/tg.test.mjs` (fake fetch).
- **v166 follow-ups (summaries and the deploy check):**
  - `notifyOwner(env, n, msg, sendMail, f, tgChat)` also sends to the owner's own bot when `TELEGRAM_BOT_TOKEN` and a chat are given (`res.tgbot`), unless `n.telegram === false`.
  - The mail still goes out: `any` ignores tgbot.
  - `frameWatch` (the morning message and the Saturday summary, in the frame object) looks the chat up with `tgChatOf` (the main object) and passes it on.
  - The deploy (`cloudflare-deploy.mjs`) runs `getMe`, finds the chat (`getUpdates`) and sends a test line. The result goes to the summary.

## v167: an AI batch always finishes (phone report: 5 photos, "ה־AI לא הצליח הפעם", the batch stopped)
- **What the owner saw:** the generic message with no detail. That means a client-side exception, not a server code.
- **Likely cause:** `crisp()` (v163) working at full size on a phone (getImageData out of memory), or another throw in the chain. One failure set `failed` and stopped every lane.
- **`ai-studio.js` batch lanes:**
  - A failed photo is tried once more on the next engine (`eng = undefined`).
  - After that, only 'offline' or 'cancelled' stop the event. Any other failure leaves that photo as shot with `p.aiBad`, counts in `kept`, and the batch goes on.
  - The final toast says how many stayed as shot.
- **`styles.js` `crisp()`:** wraps `crisp0()` in try/catch (sync and async), so a sharpen error never fails a design.
  - It skips pictures over 9.5 MP, or over 4.2 MP on a phone or a ≤4 GB device (`navigator.deviceMemory`, `pointer: coarse`).
- **`ai.js` `aiError`:** an unknown non-code message (an exception) is shown in parentheses, so a report says what failed.
- **`mate.js` guard card:** "🔴 לסמן רק את האדומות (לנסות שוב)" marks the `p.aiBad` photos, so the next design runs only on them.
- **Test:** Pixel 7 emulation, 5 photos, one server failure and one thrown error → 4 applied, 1 red, and the batch finished.
- **Open risk:** `aiCheck` fails open (`ok:true`, skipped) when the landmarker can't load, as can happen on some phones. Then a different face can pass. Seen once in the report's screenshot.
- **Pollinations with a key (16 Nov, later):** kontext answered "Insufficient balance (~$0.03)", and nanobanana and seedream answered "requires Paid Pollen". The key's free credit is small.
  - The server remembers such models for 12 h (`sd.polPaid`) and skips them with the key.
  - When every keyed model answers 402, it tries `gptimage` once more without the key (`anon`), as before the key.

## v168: photos never squashed in tiles (phone report: thin, stretched before | after pairs)
- **Cause:**
  - JS sets the tile canvas's inline width and height.
  - `.mt-tile .mt-th canvas` caps them with `max-width` / `max-height: 100%` while absolutely positioned. When only one cap applies, the aspect breaks.
  - On a phone, `#mt .mt-aiba` (the later rule, `repeat(var(--n,3), minmax(0,460px))`) still put 3 pairs in a row, and the fixed `.mt-th` height squashed them.
- **`mate.css` (end):**
  - `#mt .mt-th canvas, img { object-fit: contain }` everywhere.
  - ≤760px: `.mt-aiba` is one column (`!important`), and `.mt-aiba .mt-th` is `aspect-ratio: 4/3` (two upright pages side by side).
- **Checked:** Pixel 7 emulation with 4 marked photos. The canvases are 171×262 against 429×644 pixels, the same shape.

## v169: the free AI capacity, measured (16 Nov), and no more junk fallbacks
- **frame-ai-compare** (the studio's own prompts for portal, dragon and princess, on an upright and a wide photo):
  - Cloudflare FLUX's free 10k neurons/day ran out after a few dozen designs (the owner's tests), so every engine answered 'quota'.
  - Pollinations gptimage without a key took 45–50 s and sometimes 503. It **ignored the photo**: a castle landscape, dolls in a hall, a portal with no people, plus a pollinations.ai mark. The guard rightly rejected them, which is why "3 stayed as shot" at the owner's test.
- **Server:** a photo edit asks Pollinations only with a key, and only the models that read the photo (kontext, nanobanana, seedream; paid credit). gptimage and the no-key fallback are gone from edits. Tests updated (hubs-cloudflare 28/28).
- **Client:**
  - 'quota' now says the daily free allowance ran out (it resets every night), and points to the built-in offline designs and the desktop's local engine.
  - A batch where every photo hit the quota shows that message.
- **Options for events (the owner decides; nothing was bought):**
  - Cloudflare Workers Paid ($5/month; FLUX beyond 10k neurons costs about $0.011 per 1k neurons, a few agorot a design).
  - Pollinations paid credit (~$0.03 a design).
  - Gemini billing (~$0.04 a design).
  - The local engine on a computer with a 6 GB+ graphics card (free, unlimited, offline).

## v170: 📡 the phone's AI designs made by the studio's computer (free, through the server)
- **Why:** a phone has no AI engine, and the cloud's free allowance runs out at an event. The owner's computer has a good card and the local engine.
- **Server `cloudflare/src/relay.mjs` (`relayCall`):** a per-account job queue in the frame object, reached through `/frame-biz`.
  - Actions:
    - `relay-beat` / `relay-take` (the computer, with `{name, ready}`; take also beats)
    - `relay-state` (online = a beat within 20 s and ready)
    - `relay-put {body}` (restyle/image only, ≤ 6.5 MB, ≤ 24 waiting)
    - `relay-done {id, result}` (≤ 9 MB; source becomes "המחשב בעמדה")
    - `relay-get {id}` (the answer once there; then the job and its payloads are removed)
  - Payloads go through FrameStore putBig/getBig (100 KB chunks).
  - Jobs live 15 min; a job taken but unanswered for 6 min is offered again.
  - Admin or studio role only.
  - `worker.mjs` `bizCall` handles `relay-*` before the usual limit: its own 1500 per 10 min, serialized on `this.q`.
  - Test: `cloudflare/test/relay.test.mjs` (21 checks).
- **Client `js/ai-relay.js`** (after undo-all.js; in sw FILES):
  - **Computer** (FSDesktop + FS.localAI, signed in): `hostLoop` runs `relay-take` every 3 s while the engine is ready, then `FS.localAI.run(body)` → `relay-done`. One job at a time. `FS.relayHostOn()` ('fs-relay-host').
  - **Phone** (no ready local engine): `FS.askServer` is wrapped.
    - 'auto' (default): the cloud first; on quota / no-free-tier / rate-limited / ai-failed / engine-off / timeout / 5xx, the computer if it's online. After a quota, the computer goes first for 30 min.
    - 'computer': always the computer when online. The engine 'local' chosen on a phone means the computer too.
    - 'off': cloud only.
  - `FS.relayRun` polls `relay-get` every 2.5 s for up to 14 min, and gives up if the computer is quiet for ~50 s.
  - `aiError` texts: relay-offline, relay-busy, relay-timeout, relay-failed.
- **UI:** `FS.relayCard` / `relayBind` add a line to "📶 מה עובד בלי אינטרנט" (mate.js `offlineCard`):
  - On the computer, the on/off switch and how many it has served.
  - On the phone, online/offline with the computer's name, and the mode select.
- **E2E** (Playwright: a phone context and a desktop context with a fake local engine, sharing a route that runs `relayCall`): the cloud answered quota, both photos were made by the "computer" and applied on the phone in ~9 s, with no page errors.
- **v171:** on a phone, when the cloud's quota stops a design and the studio's computer isn't online, the 'quota' message (`ai-relay.js` `aiError`) says why: when the computer was last seen (or never), and what to do (open v170+ on the same account, install the local engine). The owner's first try didn't reach the computer, most likely because the local engine wasn't installed yet, so it beat as not ready.
- **v172:** the phone's 'auto' relay mode (the default) is now "the studio's computer first whenever it is online, else the cloud". A cloud engine chosen by name still goes to the cloud. If the computer fails (relay-offline / relay-failed / relay-busy), the cloud is asked; with the computer off, cloud-then-computer as before. The free cloud allowance is kept as the backup. E2E: with the computer online, no restyle reached the cloud, and both photos were made by the computer.

## v173: 🧍 the real people kept (on by default)
- **Why:** an owner report of a bat-mitzvah photo with three girls. The castle design came back with a man, two girls and none of the faces. Image models redraw people, and in a group they swap them.
- **`styles.js`:**
  - `FS.aiKeepPeople()` ('fs-ai-keep-people', on unless '0').
  - When on and the photo has faces, the prompt is prefixed with "Keep the people exactly where and how they are… change only the background and the surroundings…".
  - After the answer (matchShape, keepFaces), `keepPeople(orig, im)` lays the original's people over the AI picture:
    - the mask comes from `FS.ensureMask({src: orig.src})` (MediaPipe multiclass, on this computer), blurred ≈ max/900 px;
    - the people are moved 30% of the way to the scene's colour cast and 15% of its light;
    - then crisp.
  - The guard then passes, since the faces are the original's.
- **`mate.js`:** the guard card has "🧍 לשמור את האנשים המקוריים…" (`#mt-keep-ppl`). Off lets the AI dress the people (costumes) with the guard as before.
- **Test:** a group of 3 on a wide photo, a mock answer of a palace hall with no people.
  - With keep: applied, aiCheck ok (2 clear faces, 89).
  - Without keep: rejected 'lost-people'.

## v174: nobody may go missing (owner report: 2 girls → 1 in a drawn fantasy look, accepted)
- **The count rule in `guarded()` was too loose:** `lost = !(n >= 1 && (n0 < 3 || n >= n0*0.5))` accepted any n ≥ 1 for one or two people.
  - Now `lost = n0 <= 5 ? n < n0 : n < n0 - 1`.
  - `bodiesKept` (person-mask coverage) stands in only when no face at all was found (n === 0); fewer faces than people counts as a person missing.
- **When the face finder sees nobody in the original,** `FS.countFacesLm(orig)` (ai-guard.js; landmarker, clear faces ≥ 4% of width and ≥ 40% of the largest) supplies n0. Fake boxes are marked `fake`, so one-person mode is skipped.
- **`keepPeople` (v173) now applies only to photographic looks** (very same people / Keep everything else). Drawn looks draw the people, and the count guards them.
- **Test:** the couple, a drawn fantasy look.
  - An answer with only the bride → rejected 'lost-people'.
  - An answer with both → applied.

## v175: only the people posing are edited; people behind them are removed and never stop a design (the owner's rule)
- **`ai.js` `FS.mainFaces`:** clear faces (score ≥ 0.6) at least **50%** as wide as the largest (was 40%). Smaller faces are the background.
  - `ai-guard.js` uses the same 50% in `aiCheck`'s "big" faces and in `countFacesLm`.
  - The count and extra-people checks therefore look only at the people posing.
- **The prompt** (restyleOnce): when faces > 0, "Remove every bystander and every person in the background…; only the N people posing in front stay."
- **`keepPeople`:** the original's person mask is split into connected pieces (a quarter-size copy, threshold 90, BFS labels). Only the pieces under a few points of each posing face (`FS.detectFaces` → `mainFaces`) are laid back, blurred up to full size and capped by the soft mask. Without a face found, the whole mask is used as before.
- **Test:** the couple in front and a small girl pasted apart on the left. FS.detectFaces → 2 posing. The design was applied with n0 = 2, the prompt asks to remove bystanders, and the output has the couple in the palace without the girl.

## v176: local designs no longer time out (owner: "nothing happened, it's local on the computer")
- **Cause:** `plan.js` wraps `FS.askServer` with a race against `AI_WAIT` = 150 s.
  - The local engine runs one picture at a time (desktop/local-ai.js queues).
  - The first run loads the model, and the batch's 3–4 lanes queue behind each other.
  - So every local design came back 'timeout' and was retried, and that retry timed out too. Every photo stayed as shot while the engine kept working.
  - The phone's relay (it polls for up to 14 min) was cut the same way.
- **Fix:** picture calls get 25 min when `FS.localAI` is ready or the relay mode isn't 'off'. Cloud calls keep their own 115 s fetch abort.

## v177: costumes first, a clean scene as the fallback (owner: "where is the AI? leftovers of drawn figures around the people")
- **What went wrong in v173–176:** with keep-people, the prompt asked to change only the surroundings, but the model still drew costumed figures. The real people were pasted over them, and red suits and fire hands showed around them. The people weren't dressed either.
- **Now:**
  1. **The look as written:** costumes; for photographic looks keepFaces puts each real face back. The guard checks count, faces and the scene for smart edits. If it passes, that's the result.
  2. **The plate:** on lost-people, extra-people or not-same with `FS.aiKeepPeople()` and people in the photo, `restyleTry` catches the error and calls `plate(p, prompt, orig)`.
     - The request is an 'image' action (a new picture: FLUX schnell on Cloudflare, cheap): "An empty background scene with no people…: <the look's scene words>".
     - Then matchShape → `keepPeople` (posing people only) → crisp. `im.aiPlate = true`.
  - The `ask()` dialog ("apply anyway?") is skipped when the plate will follow.
- **The keep-people prefix is gone** (`keepPpl = false`).
- **mate.js label:** "🧍 אף אחד לא נעלם: …".
- **Test:**
  - A good costume answer → one restyle call, no plate.
  - An answer with one person of two → restyle ×2 (the engines) and then image; applied as a plate with both real people.

## v178: the full editor works on the marked photos
- **`mate.js` `dlist()`:** the marked photos when any are marked, else all.
- **`dcur()`:** the focused photo if it's in the list, else the list's first.
- **`proj()`:** the strip shows only `dlist()`, with a "✓ N המסומנות מתוך M" note.
- **`step()` and the ‹ › buttons:** move within `dlist()`.
- **Test:** 5 photos, 2 marked → the strip shows those 2, › goes to the second, and unmarking shows all 5 again.
- **Gemini (16 Nov):** the owner put a new key in `GEMINI_API_KEY`. Images still answer 429 "exceeded your current quota, check your plan and billing", so billing isn't on for that key's project yet.
  - The hubs server now skips Gemini after such a refusal for 20 min (was 6 h), and only for the same key (`sd.gemImgOffKey` = a hash, never the key).
  - A new key, or billing turned on, is tried at once.

## v179: new clothes, real heads (owner: "change the clothes too, but don't distort")
- **`ai.js` `FS.peopleParts(im, max)`:** from selfie_multiclass, head = hair + face-skin and person = 1 − background, as Float32 w×h. null with the plain model.
- **`styles.js` `keepHeads(orig, im)`** (`FS._keepHeads` for tests), for photographic looks with people (not "Keep everything else" smart edits):
  1. The people's outlines must overlap (IoU of person > 0.5, ≥ 0.55).
  2. Every posing face of the photo must have a face in the answer within 0.35 face-widths and 0.7–1.4× its size (`FS.detectFaces`). Else null, and keepFaces then the guard and the plate.
  3. The original's head mask is widened (≥ 0.35 → full), blurred ≈ max/400 px, and laid back at the same place, not moved and not stretched. `im.headsKept`.
  - crisp carries `headsKept`.
  - `same()` skips aiCheck for `headsKept` (faces are the original pixels; the people count has already run), as does `FS.aiHealth` (`p.aiHeads`).
- **Order in restyleOnce:** keepHeads → keepFaces → (onlyPerson) → crisp.
- **Tests:**
  - wedding-1 with a graded, slightly shifted and blurred answer → applied with `headsKept`.
  - engagement-2 with an answer missing one person → lost-people, then the plate (both real people).
  - A good costume answer → one call.

## v180: people further back count as posing; the plate never outputs an invented person
- `FS.mainFaces` (ai.js) and the big-face thresholds in `aiCheck` / `countFacesLm` (ai-guard.js) take faces from a third of the biggest face (was a half). At a table, the people sitting further back were counted as background, so a group of 7 counted as 1 and an answer with one invented figure passed the count.
- `plate()` (styles.js): strips person/clothing words from the look and asks for an empty place; if the answer draws people it asks once more, then fails `not-same`. `keepPeople` sets `_peopleLaid`; without the real people laid in, the plate fails (never the place alone, never an invented person). On failure the photo stays as shot (red mark).

## v181: the people check reads the AI's own figures
- `restyleOnce` runs `FS.detectFaces` on the raw answer (after matchShape, before keepHeads/keepFaces) and carries it as `im.aiRaw`. Before this, a real face pasted onto one invented figure made a 2-person photo count as 2 (owner report: a woman with the man's face and a second head).
- `guarded()` → `placedMiss(im)`: for 2+ posing faces (`p._main`, set in restyleTry), each needs a raw face within 0.6 face-widths and 0.5–2× size. Misses (more than 1 when the group is over 5) count as lost and skip the bodies-kept rescue. Then the next engine, then the plate.
- Prompt: with 2+ people, "portrait" becomes "group portrait", plus "shows all N people… never one figure" (the ✨ fantasy portrait drew one woman for 7 people).

## v182: faces of a table group are found (tiled face finder)
- `FS.detectFaces` (ai.js): BlazeFace short-range reads a 128px copy, so the small faces of a table group were missed: 6 of 14 in a test mosaic. The owner's 7-person table was counted as 1, so one invented figure passed every check. Now the whole picture plus overlapping half-step tiles at 0.5 / 0.3 / 0.18 of the long side. A tile-only face needs score ≥ 0.75 and a second sighting in another tile (a dress pattern was a "face"). Overlaps merge as before. The test mosaic now gives 14 of 14 with no false faces.
- Results are memoised per `im.src` (blob/file urls under 200 chars), and copies are returned. About 2.5 s for a 24 MP photo in headless; cached after that.

## v183: posing vs further back; the plate goes only behind the people
- `FS.posingFaces` (ai.js): of the main faces (⅓+), those ≥ 45% of the widest. `restyleTry` checks and prompts with the posing faces (`p._main`, n0) and keeps `p._nAll` = every main face. The AI may keep or drop the people further back: `extra` allows up to `_nAll + 1`. keepPeople lays back only the posing faces' pieces.
- `keepGround(orig, im)` replaces keepPeople in `plate()`. Everything from the top of the people down stays from the photo: the people, the table, the chairs. The top line is taken from the person mask per column; columns with no person take the higher-numbered (lower) of the nearest people's tops, then a min-filter and a smoothing, so no head is ever cut. A soft seam, and the kept part gets 25% of the plate's colour cast and 10% of its light. Before this, a table group was cut out and floated over an empty place (owner report, DSC05791).

## v184: no added person; the backdrop line follows the heads
- `extra` is checked against `max(n0, _nAll)` again, with no +1 for groups of 4 or fewer. v183's +1 let an invented woman stand beside a couple and their baby (owner report, DSC05777).
- `placedExtra(im)`: a posing-size face in the raw answer with no original face (`p._all`) within 0.8 face-widths is an added person. Allowed: 0 for 5 people or fewer, else 1.
- `keepGround`: the cut line is also capped by a line through the top of the hair of each main face (face top − 0.55·h), joined straight from face to face and flat past the ends. A column holding only a hand or legs low down made a deep notch, and the place showed through the table as a "flame column" (DSC05791).

## v185: home screen with six modes (js/home.js, js/booth.js, js/strips.js, css/home.css)
- **🏠 Home** (`#fs-home`, `FS.home.show/go/mode`): the studio opens on six tiles. Keys 1–6 choose a tile, and Home (or the fixed `#fs-home-btn`, bottom right, which shows the current mode) comes back. Photos and marks are `FS.state`, so switching modes loses nothing. The mode is kept in `fs-home-mode` and set as `body[data-mode]`.
  1. `magnets`: the workspace on 'main'; CSS hides the AI tab.
  2. `ai`: the workspace on 'ai'.
  3. `booth`: `FS.booth` (below).
  4. `qr`: a dialog with `FS.liveLinks()` / `FS.liveMainGet()` (added in live.js). It shows the main QR, or else this event's guests' page. Buttons: full screen (`.hm-qrfull`), an A5 sign in a print window, copy, and the live tab.
  5. `strips`: `FS.strips.open()`.
  6. `settings`: tiles that call the existing functions: `FS.printerSetup`, `FS.mate.qpSetup` (new export), `FS.printDoctor.show`, the size bar, `FS.printSummary`, the business bar, the AI tab, and the full studio.
- **📸 Booth** (`#booth`, z 46): the guest's screen.
  - Photo: the camera with a 3-2-1 (mirrored capture), the photographer's latest photo (not booth/collage/strip), or a file. It goes in with `FS.addPhotoFile` and is tagged `p.booth`. It does not emit 'photos-added', because that opens the workspace over the booth.
  - Designs, as tabs: ✨ AI_WOW, 🐉 AI_FANTASY, 🧸 AI_KIDS, 🦸 AI_HEROES, 🎨 AI_STYLES, 🔥 AI_VIRAL. The prompts are built the same way mate builds them. They run through `FS.restyle` under `FS.aiBatch(true)`, so the people checks apply and no dialog opens. A rejection shows a toast and asks the guest to choose another design.
  - "⚡ מהירים": 5 ONNX + 15 instant styles, with live thumbnails.
  - Copies 1–10, then print. That uses `FS.mate.printList` when instant print is set up, else `FS.printNow` on `FS.prefs.paper`. A thank-you screen follows, and the booth resets after 6 s.
  - Exit: hold ✕ for 1.5 s, or Esc. "↺ צילום חוזר" removes the booth photo (the new `FS.removePhoto(i)` in ui.js).
- **🎞️ Strips**: 75×200 mm, 2 or 3 cells (`fs-strip-n`).
  - Photos: the marked ones, else all. A short last strip repeats its own photos.
  - Each cell is a cover crop centred on the faces (`FS.mainFaces` box).
  - Background swatches (`fs-strip-bg`); a caption line (default: the live event's title) and the date.
  - "➕ כדפים" adds the strips as pages (`p.strip`, `p.collage`, no frame or layers). "🖨️" adds them, then `FS.printNow({paper:'15x20', layout:'fill', margin:0, gap:0, size:[75,200]})`, two side by side, each twice by default (`fs-strip-twice`).

## v186: the booth shows what will print
- **Size chips** (`#bo-sizes`): the instant print's magnet size (`fs-qprint.msize`) first, then 5×7.5, 7.5×10, 10×15, 13×18 and 15×20, limited to what fits the paper.
  - A chip calls `FS.applyFormat(p.doc, 'cm', …)` in the photo's own direction, so the page on screen is what prints. The choice is kept in `fs-booth-size` and applied to the next guest.
  - On "the photographer's latest photo", this changes that photo's page size too.
- **Live line** (`#bo-info`): size in cm, how many photos, paper, how many per sheet, sheets. It comes from `FS.planPrint({list:[p], paper, layout:'fill', margin:0, gap:0, size: mmOf(p.doc)})` with `p.copies = n`.
- **"🖨️ להדפסה"** now opens `data-s="check"` ("🧾 לפני ההדפסה"), which shows:
  - the summary (design, size of each photo, how many, paper and its cm, per sheet, sheets, printer);
  - the sheet itself (`FS.pageCanvas(plan, page, 60)`, with dashed cut lines and page navigation).
  - "✔ להדפיס" chooses the instant print's printer on the desktop, then `FS.doPrint(plan)`. "↩ חזרה לשינויים" goes back. The paper is `fs-qprint.paper`, else `FS.prefs.paper`.

## v187: the modes bar on top
- `#fs-modebar` (home.js): a fixed 44 px bar at the top with "🏠 ראשי" and the six modes; the current mode is lit (`lit()`, called from setMode). Owner report: he could not find the way back to home or between the modes.
- With the bar shown (`body.has-modebar`): `#mt` starts at `top: 44px`; the studio gets `padding-top: 44px`; the floating `#fs-home-btn` is hidden. The bar is hidden while the home screen, the booth, the gate or the intro is up.
- On phones only the icons show.
- Booth: the exit is now a labelled pill, "🏠 יציאה לראשי · להחזיק". You still hold it for 1.5 s.

## v188: the kept heads take the design's light (keepHeads → pasteHeads)
- `FS.peopleParts` also returns `face` and `hair` separately. The paste mask is the face at full strength and the hair at 0.85. It is pulled in about a grid pixel (blur, then threshold) and blurred by max(W,H)/320. The alpha is M itself (it was M×1.25). Before this, a halo of the photo's old background showed around the hair.
- Colour transfer inside the mask: each channel's mean moves to the AI head's mean, and its spread moves 35% of the way to the AI's. Blended at 0.72, so the real head takes the design's light and colour instead of looking pasted. Owner report: superheroes with photo-real heads.

## v189: the home screen's QR works
- `FS.qrCanvas` (grow.js) returns a Promise of a canvas, because it loads qrcode-generator lazily. home.js had used it as a canvas, so "📱 QR לאפליקציה" threw on `appendChild`. Now `draw`, `full` and `sign` wait for it, and if the library cannot load the dialog says so.

## v190: a failed AI photo says why
- ai-studio.js `runAI` lane: when an error is not not-same, lost-people or extra-people, `p.aiBad` is now "ה־AI לא הצליח: " plus the first 150 characters of `FS.aiError(m)`, plus `[code]`. For the local engine that includes `FS.lastAiDetail`. It was a blanket "ה־AI לא הצליח בתמונה הזאת (נשארה כמו שצולמה)", which hid whether the cause was the local engine (local-failed, local-missing, timeout) or something else. The owner reported three photos failing on the local engine.
- The console gets `AI failed on <photo>: <code> · <detail>`.

## v191: the local engine fits the graphics card's memory
- Owner report: an RTX 4050 laptop (6 GB) failed every local edit with "failed during allocated capacity check --- execution_engine.cpp:59". That is video memory at 1024, even with offload and VAE tiling on. desktop/local-ai.js did not flag it as a GPU error, so it did not retry.
- `frame-studio/js/local-ai.js`:
  - `localSize()`: with no size chosen, a card under 8 GB (`gpu.best.vramMB`, now loaded 1.5 s after start) starts at 768. Otherwise 1024, or 512 for the CPU build.
  - `runBody` → `runSized`: a failed run that is not cancelled, a timeout, missing or on the CPU build steps down (1024 → 768 → 512). The reference photo is refitted from its original. The step is kept in `fs-ai-local-cap`, so the rest of the event starts at a size that works.
  - Choosing a size by hand in the panel clears the cap.
- Tested with a fake `FSDesktop.localAI`: a 6 GB card runs [768] the first time; a card that fails at 1024 and 768 runs [1024, 768, 512] and keeps 512.

## v192: a photo the local engine cannot make goes to the cloud
- ai-studio.js `runAI` lane: when the first try of a photo fails with a `local-*` or `relay-*` error, the retry uses engine `'free'` (the cloud) if the machine is online, else the local engine again. Owner report: on the RTX 4050 laptop (6 GB), a photo stayed red with "allocated capacity check". The retry had gone back to the chosen local engine, while the same batch's cloud photo came out fine. The 768 → 512 step-down (v191) did not make it fit, so the card cannot hold the FLUX.2 klein model as installed. A smaller quantized model or the CUDA build (desktop/local-ai.js) is the open fix.

## Desktop: a video memory budget for the local engine (sd.cpp graph-cut executor)
- The "failed during allocated capacity check --- execution_engine.cpp:59" error comes from current stable-diffusion.cpp's graph-cut executor. Without a budget it plans for the whole card, and on a 6 GB laptop RTX 4050 it fails. unsloth's studio handles the same error with `--max-vram <GiB>` (free memory minus 2 GiB, 0.75× on retry) and `--stream-layers`.
- `desktop/local-ai.js`:
  - `buildArgs` takes `maxVram` and `stream`. `--stream-layers` is added only with `--offload-to-cpu`.
  - `run()`: on a GPU build the budget is `vramMB/1024 − 2` (at least 1 GiB, or −1 = the driver's free memory when the card is unknown), with stream layers on.
  - GPU errors now include `capacity check`, `workspace allocation`, `weight preparation` and `not enough memory`. After one, it runs again with offload, VAE tiling and the budget ×0.75, then ×0.5.
  - An engine build that refuses `--max-vram` / `--stream-layers` (unknown argument) drops them for good (`cutOk`).
- Tests: `test/fake-sd-cli.js` has `FAKE_SD_CAP_GIB`. Case 5c checks a 6 GB card: budget 4, then 3.
- Reaches the owner only through a new desktop build ("⬆️ עדכון גרסה"). The page side (v191 step-down, v192 cloud fallback) covers him until then.
- Follow-up (owner report on 1.0.178): his engine build printed its usage, so it had refused an argument. The tail showed only usage lines, which the old check did not recognise. `runOnce` now also keeps the first 3000 characters of output (`head`). On "unknown/invalid/unrecognized argument <flag>", or a usage text, it sets `res.argError` and puts the error line first in `detail`. `run()` then drops `--stream-layers` first (`streamOk = false`), then `--max-vram` (`cutOk = false`; also when the refused token is a number such as "-1"), and runs again. Test 5d (`FAKE_SD_NO_STREAM`).

## v193: speed first: a slow local engine hands over to the cloud
- Owner report: a local edit ran 15 minutes on the RTX 4050 laptop. The weights stream in from RAM at each step, and failed runs and step-downs add up.
- ai.js `askLocalFast(body)`: online, a local run not done within `LOCAL_FAST` (100 s; `fs-ai-local-fast` overrides it, for tests) is cancelled (`FS.localAI.cancel`), and the picture goes to `askCloud`. A run over 100 s, or a successful one over 60 s, sets `slowUntil` = now + 60 min. While `FS.localSlow()` holds (online), the 'local' mode and the engine 'local' ask the cloud first and fall back to the computer only if the cloud fails. Offline the computer always runs, with no time cap.
- ai-studio.js: batches add no local lane while `FS.localSlow()`.
- local-ai.js: a card under 8 GB now starts at 512 (was 768).
- Test (fake engine, 4 s per run, cap 1.5 s): the first picture is cancelled at 1.5 s and comes from the cloud; the second goes straight to the cloud; size 512.
- **Speed (desktop 1.0.180+):** a card under 10 GB used to get `--offload-to-cpu`. In current sd.cpp that means `--params-backend '*=cpu'`: every weight stays in RAM and streams to the card at each step, about 15 minutes a picture on the owner's laptop. A card under 10 GB now starts with the fast placement: `--clip-on-cpu` (the Qwen3 text encoder runs once on the processor), no offload, VAE tiling, flash attention and the `--max-vram` budget. That lets auto-fit keep the image model on the card. Only a GPU memory error switches to the slow placement (offload plus stream layers), and `slowOnly` keeps it that way for the session. `clipOk` drops `--clip-on-cpu` if a build refuses it. Tests 3 and 5c were updated: 5c now runs the fast placement at 4 GiB, then the slow one at 4, then 3.

## v194: anime goes to the built-in anime when the computer would draw it
- Owner report: 5 photos sent to "אנימה" and 1 came out, after a long wait. The cloud's free allowance was used up, so `cloudOff` was set and every photo went to the local FLUX engine, which takes minutes a photo on the 6 GB laptop card.
- `FS.runAI` (ai-studio.js) switches to the built-in anime when the prompt matches /anime|animated film/ and the computer would make it. "The computer would make it" means any of: offline, `FS.cloudOff()`, `FS.localSlow()`, engine 'local', or local mode. In that case the batch runs `runOffline('anime', label, list)` (AnimeGANv2 in offline-ai.js): seconds a photo on WebGPU, with every person kept by construction. The batch starts with a toast. `fs-ai-twin` = '0' turns this off.
- `runOffline(id, label, given)` now takes a list.
- Test (headless, CPU WASM, mode local, cloud answering quota): both photos came out in anime, with 0 local FLUX runs.

## v195: built-in styles run one at a time, and a stuck photo never holds a batch
- Owner report: a batch of 6 in the built-in anime stood at "תמונה 2 מתוך 6" for 25 minutes. The cause: the "ahead" prefetch for the next photos (setTimeout after each result) and the batch's own call for the same photo ran on the same onnxruntime session at once, and on WebGPU that hung.
- offline-ai.js:
  - `FS.offlineStyleCanvas` runs behind a `gate` promise, one model run at a time.
  - `FS.offlineBatch(v)` turns prefetch off during a batch.
  - `FS.offlineReset()` drops the sessions, the gate and the prefetch queue.
- ai-studio.js `runOffline`: each photo races a 3-minute cap. A failure or timeout sets `p.aiBad` and the batch goes on (it used to stop the whole batch). A timeout also calls `FS.offlineReset()`. The closing toast counts done and failed photos.
- Test (headless, CPU WASM): 3 photos via the anime twin, all done in 161 s, with 0 local FLUX runs.

## v196: the built-in anime twin is off by default
- The owner found the AnimeGANv2 results on event photos ugly: faces bent, and small faces in a group smeared. A per-face pass with partial blending was tried and not shipped. The twin of v194 now needs `fs-ai-twin` = '1'; by default an anime look goes the usual way (cloud first, then the local engine).
- The limits: the free cloud allowance is a few dozen edits a day, and the local FLUX.2 klein on a 6 GB laptop card takes minutes a picture. Fast, good-looking and unlimited needs a paid cloud engine or a 12 GB+ card. That decision is the owner's.

## v197: six photos at once in the cloud
- The owner moved the Cloudflare account to a paid plan (Workers Paid), which removes the daily Workers AI allowance stop. `runAI` lanes for the cloud go from 3 to 6 at once. The server caps stay (IMG_DAY 800, IMG_IP_HOUR 300).
- `.github/workflows/local-turbo-test.yml` + `.github/scripts/turbo-test.sh` try SDXL Turbo and DreamShaper XL Lightning in stable-diffusion.cpp on a runner (CPU): the engine's help, 2 photos × 4 looks each, with timings, pushed to branch `ci-turbo`. This is groundwork for a fast local model on 6 GB cards.

## v198: online, the cloud always first
- Owner report: on v197, 5 photos ran 15 minutes on "AI מקומי". The mode was "auto", but the cloud had failed with quota before the paid plan, so `cloudOff` was set and every picture went to the computer for 30 minutes.
- ai.js `FS.cloudFirst()` is true when online and `fs-ai-cloud-first` is not '0'. Then `askServer` sends every restyle or image to the cloud first, with a chosen 'local' engine dropped to the cloud. The computer (`askLocal`) runs only when the cloud fails for that picture. The old routing (cloudOff, local mode, slow guard) applies only offline or with the switch off.
- ai-studio.js: online, `local` is false (6 cloud lanes) and there is no extra local lane.
- Test: mode and engine set to local, a local engine that never answers, a cloud answering in 2 s. 5 photos done in 15 s, 0 local runs, 8 cloud calls (incl. the people checks' retries).

## v199: three tries on the good cloud engine
- Owner report on v198: 3 of 5 anime photos came out beautifully, and 2 stayed as shot. The people check turned the first answer down, and `guarded()`'s next engines were `'free'` (Pollinations, which ignores the photo) and then the local engine.
- styles.js `guarded()`: with `FS.cloudFirst()` on and no chosen 'local' engine, `plan = [engine, engine, engine]`, so there are 3 calls to the same cloud engine. Cloudflare FLUX draws with a new seed each call. After that the plate fallback applies as before. Offline, or with the switch off, the old plan stays.
- Test: a first answer that loses a person and a second that keeps both: applied after 2 calls.

## AI allowance per licence (v200)

- AI designs in the cloud (`restyle` / `image` on `/hasadna-hubs`) cost the owner's Cloudflare account, so the worker counts them per licence: `cloudflare/src/ai-quota.mjs`, kept in the main object (`aiUse`) next to the sessions and licences. Only a design that came back counts.
- The studio sends its sign-in with every picture request (`FS.aiToken()` in `ai.js`: the licence token in a licensed studio, else the account session).
- Allowances (`AI_PLANS`):
  - the owner (an admin session, or a licence with `owner: true`): no limit, not even the hubs IP/day caps (`ENV.AI_GATE = 'owner'`);
  - free: 15 a day;
  - trial: 150 for the whole trial;
  - pass: 300 for the pass;
  - pro (month / year / full): 1500 a month.
  - A licence field `aiMax` overrides its number (0 stops it).
- Signed-out callers share one pool of 300 a day (`AI_ANON_DAY`) plus the old `IMG_DAY`. A licence skips `IMG_DAY`, so customers can't use up each other's designs or the owner's.
- When an allowance is used up, the server answers `429 quota-plan` with `ai: {tier, max, used, left, per}`. The studio explains it and the designs go on with the on-computer engines.
- `action: 'ai-left'` tells how many are left. The AI tab shows "☁️ נשארו X מתוך Y" next to the engine bar (`#ax-left`), and nothing for the owner.
- Tests: `cloudflare/test/ai-quota.test.mjs`.
- **The owner sets it per licence (v201):**
  - In the admin's licences, 🤖 on a row asks how many cloud AI designs a month that licence gets. Empty means the plan's number, and 0 means no cloud AI (the on-computer designs still work).
  - It's the server action `lic-ai` (`aiMax`, admin only), which writes the licence field `aiMax`. A licence with its own number counts by the month (`ai-quota.mjs`).
  - The row shows "🤖 used / max" (`aiLine`) from the licence view's `ai: {max, use}`.
- **AI packages, cost and events (v202):**
  - Packages: `licSettings.aiPacks`, a list of `{id, name, designs, price}` that the owner edits in admin → licences → 💰 מחיר ותנאים. The defaults are `AI_PACKS` in `access-handle.js`:
    - בסיסי: 1500 a month, included;
    - פרו: 4000, +49;
    - עסקי: 10000, +119.
  - `lic-info` sends the packages, and the customer's upgrade dialog lists them (`aiPackLine` in `plan.js`).
  - 🤖 on a licence opens a small window (`popup`): pick a package (`lic-ai` `pack` sets `aiPack` + `aiMax`) or type a number.
  - Each licence row shows three lines (`aiLine`):
    - this month's designs out of its allowance;
    - an estimated cost: `AI_COST` = $0.0012 × 3.7 per cloud design (≈110 neurons of FLUX.2 klein 4B), shown this month and in all;
    - the events.
  - The live view adds three tiles (`aiTiles`): designs this month, AI cost this month, events this month.
  - The worker keeps by-month history in `aiUse[key].m` (13 months) and the total in `.t`. An entry is kept 400 days.
  - Events: a day with 20+ prints. `trial-event` is now sent on every plan (`plan.js` `report`), and the server keeps `L.evDays` (last 500). The licence view merges it with the trial's events.

## ⚡ The fast local engine and AI Horde (v203)

- **The fast local model** (desktop `local-ai.js`) is DreamShaper XL Lightning: one SDXL file from `Lykon/dreamshaper-xl-lightning` (SOURCES `fast`, ~7 GB, CreativeML Open RAIL++-M).
  - It has its own install, `installFast` (the engine too, when missing), and its own removal, `removeFast`. The manifest keeps it under `fast`, and the FLUX install keeps it.
  - Run: `run({..., fast: true})` → `runFast` → `buildFastArgs`, with `-m file -i photo --strength 0.6 --steps 6 --cfg-scale 1.5 --sampling-method euler_a` (the values tested in `.github/scripts/turbo-test.sh`).
    - On a card under 10 GB it adds `--type q8_0 --clip-on-cpu --max-vram`.
    - Out of memory: again with `--offload-to-cpu`.
  - IPC: `local-ai:install-fast` and `local-ai:remove-fast`; `run` passes `fast`.
  - Tests: `desktop/test/local-ai.test.js`, 18 pass. The fake sd-cli accepts `-m` / `-i`.
- **The studio side** (`frame-studio/js/local-ai.js`):
  - The panel has a "⚡ מנוע מקומי מהיר" card: install, test, remove, and a choice between ⚡ מהיר and 🎨 FLUX (`fs-ai-local-model`).
  - When the fast model is installed, it is used for every local edit at 768 px, and `FS.localAI.isReady()` is true with it alone.
  - An older desktop program (no `installFast`) is told to update.
- **AI Horde** (`n8n/build-hubs-workflow.py`) is the hubs server's last free fallback.
  - It is used only when everything else failed with time left, and only with the `AI_HORDE_KEY` secret (a free key from aihorde.net).
  - It sends the photo as img2img (`shared: false`), polls for up to ~110 s, and cancels a request still in the queue. Engine `horde`.
  - Tested anonymously on CI (`.github/workflows/horde-test.yml`): the request was accepted, but the anonymous queue took longer than 110 s. A registered key goes before anonymous requests.

## 📸 HDR מקצועי: the default automatic edit (v204)

- `FS.proAdjust(p, 'hdr')` in `core.js`:
  - The exposure is set from the people's skin. Skin tones are found by YCbCr, and their median is aimed at ~150 of 255. A face brighter than 168 is brought down. Without faces it falls back to the frame's middle, and holds when the photo is already bright.
  - The other adjustments:
    - shadows +18..42 (more on a dark photo);
    - highlights −24..−55 (more when clipped);
    - whites lowered near white;
    - blacks −4/−10;
    - clarity 16, texture 8, dehaze 3/8;
    - vibrance 8/14, sharpen 16.
- Tuned on test photos. The first, stronger version (highlights −42..−75, clarity 24, vibrance 14+) made faces darker and orange, so keep the pull on highlights soft.
- It is the new default for every new photo (`FS.prefs.autoLook || 'hdr'`).
  - A one-time migration (`prefs.lookV204`) turns the old default 'natural' into 'hdr'; a choice made after that stays.
  - The quick-work bar (`mate.js` `#mt-look`): 📸 HDR מקצועי · טבעי · 🎬 קולנועי · בלי.
- **AI Horde, measured with the owner's key (v205):**
  - A real run (19 Nov) with `.github/scripts/horde-probe.mjs`: 20 image workers for 1051 queued requests, SDXL ETA 169–587 s. The new account has 25 kudos.
  - Both test photos were still in the queue after ~108 s.
  - So it is never an automatic fallback: only `engine: 'horde'`, chosen by hand in the engine bar ("AI Horde (חינם, איטי מאוד)").
  - Polling skips dropped connections (6 in a row end it), and the result and the picture are fetched again when a connection drops.

## 🔍 Real-ESRGAN and 🙂 GFPGAN (v206)

- `js/ai-restore.js` adds three buttons to the quick workspace's "🖥️ מיד, על המחשב" row (`FS.LOCAL_PLUS`; the old `sharp2x` button is hidden, its function stays):
  - 🖨️ איכות הדפסה (faces, then ×4);
  - 🔍 הגדלה מקצועית ×4;
  - 🙂 שחזור פנים.
- **Real-ESRGAN** (`FS.realEsrgan`): realesr-general-x4v3 (4.9 MB, BSD-3, `models/realesrgan/`), in tiles of 192 (GPU) or 128 (CPU) with a 12 px pad.
  - The result is about 4000 px (at least ×2). A photo of 3000 px or more is left as it is.
  - CPU test: a 300 px photo → 2400 px in 32 s.
- **GFPGAN 1.4** (`FS.restoreFaces`):
  - The model is 340 MB from `facefusion/models-3.0.0` on HF. It is downloaded after a confirm and kept in Cache Storage `fs-models-v1`.
  - Faces come from `FaceSig.detect` (MediaPipe 478 points). Five points (eye centres 33/133 and 362/263, nose 4, mouth corners 61/291) are fitted to FFHQ-512 by a least-squares similarity.
  - The restored face goes back with an elliptic feathered mask at 85%.
  - It skips eyes under 10 px or over 190 px apart.
  - One ORT run at a time (`serial`).
- CI tests:
  - `.github/workflows/gfpgan-test.yml`: the real download and three photos on a CPU runner (15–56 s; pictures on branch `ci-gfpgan`).
  - `models-probe.yml`: lists and describes the ONNX candidates.
- Known: on a very blurry face with half-closed eyes, GFPGAN may open the eyes a little.

## 🟩 NVIDIA CUDA engine (v207)

- **Desktop** (`desktop/local-ai.js`):
  - Engine variant `cuda`: `ASSET_PATTERNS.win32.cuda` picks `sd-master-…-bin-win-cuda12-x64.zip` (~0.41 GB). `CUDART.win32` picks `cudart-sd-bin-win-cu12-x64.zip` (~0.56 GB: cublas64_12, cublasLt64_12, cudart64_12). The runtime DLLs are extracted next to sd-cli.
  - After the install, `--list-devices` must show CUDA. If not (an old driver or no NVIDIA card), the Vulkan build is installed instead (`engine.cudaFellBack`). A CUDA run that fails sets `suggestGeneral`.
  - IPC `local-ai:install` takes `variant: 'cuda'`. The preload exposes `localAI.variants = ['cpu','vulkan','cuda']`, which is how the page knows the program can do it.
- **Studio** (`frame-studio/js/local-ai.js`):
  - Before the install, an NVIDIA card (`gpu.best.name` ~ nvidia/geforce/rtx/quadro) and a program that can do it get a choice: 🟩 NVIDIA CUDA (recommended, default), 🎮 Vulkan, 🐢 CPU (`varPick`, `chosenVariant`).
  - The first-run automatic install also picks `cuda` for an NVIDIA card (it waits for `gpuInfo`).
  - Installed on Vulkan with an NVIDIA card: a "🟩 לעבור למנוע NVIDIA" card (`data-la=cuda`; the models stay).
  - Installed on CUDA: "לחזור למנוע הכללי (Vulkan)".
  - The first test picture failing on CUDA → Vulkan.
- Tests: `desktop/test/local-ai.test.js`, 20 pass. The new ones: picking the assets, and an install with the runtime next to sd-cli plus the fallback to Vulkan (`FAKE_SD_CUDA`).
- `.github/workflows/sd-assets.yml` lists the release files (run by hand).

## 🎁 Gifts and offers (v208)

- **Server** (`n8n/snippets/access-handle.js`, admin only):
  - `lic-gift {days 1-365, to: 'all' | JSON emails, note}`: sets `L.giftUntil` (added after a gift or a paid month still running). `planOf` gives `{tier:'pro', gift:true, until}` until then. A lifetime licence is skipped. Kept in `L.gifts` and the history.
  - `lic-offer`:
    - add: `{kind:'1+1'|'percent', plan:month|year|pass|full|any (1+1 only month/year/pass), pct 1-90, to, until, title}`;
    - `op:'stop'|'delete'` with an `id`;
    - stored in `licSettings.offers`.
  - `offersFor(L)` gives the live offers meant for a licence and not used yet. It is sent in `usage` replies and in the licence view (`offers`).
  - `lic-pay` for a month, a year or a pass with a 1+1 for that plan gives the period twice, and marks `L.offersUsed[id]` (once).
  - `cloudflare/src/ai-quota.mjs` `tierOf`: `giftUntil` counts as pro.
- **Admin** (`admin-licenses.js`): the "🎁 מבצעים ומתנות" card.
  - למי: כל הלקוחות / לקוחות שאבחר (a checkbox list with "בחירת כולם").
  - Gifts: שבוע / שבועיים / חודש / N ימים.
  - An offer: type, plan, %, until, title; the list has ⏹ stop and 🗑 delete.
  - The licence row shows "🎁 מתנה" and the 🏷️ offers.
- **Customer** (`plan.js`):
  - `usage` → `offersNews`, kept in `fs-offers`, with a toast once per new offer.
  - The upgrade window shows the % price (the old price struck through) and a 1+1 tag on the plan's card.
  - The pill: "🎁 מתנה: אופטימוס המלא עוד N ימים".
- Tests: `n8n/test/promos.test.mjs` (19). It signs in the owner by a seeded session; the owner's address comes from the workflow code, not the test file.

## 👨‍👩‍👧 The "big head" family caricature style (v209)

- `FS.AI_WOW` has `big-head` (ציור משפחתי – ראש גדול), the popular event illustration style the owner showed:
  - big heads on small bodies, glossy eyes, coloured-pencil and marker texture;
  - a white-flowers, drapes and golden-light backdrop.
- The prompt names no accessories. The first version listed "glasses, beards and hats" to keep, and FLUX added them (a boy became two bearded men with glasses). It now says: each person as they are (age, gender, only what they wear), every person once, nobody added.
- Tested live with `.github/workflows/style-test.yml` (`STYLE=<id>`; pictures on branch `ci-style`):
  - the bar mitzvah photo came out right;
  - a person half out of the frame can lend features to a neighbour.
- It is a drawn look, so no face-keeping. The people check (`aiCheck`) still runs.

## 👥 Nobody added, nobody left out (v210)

- The owner's rule: everyone in the photo is in the design, nobody added and nobody left out.
- `FS.restyleTry` counts every main face (`FS.mainFaces`, a third of the largest and up), not only the posing ones.
- The prompt no longer tells the AI to remove bystanders. It now says:
  - keep everyone, also people at the edges or partly cut off; only a far blurry crowd may become scenery;
  - each person keeps their own age, gender, face, hair and clothes.
- **who-is-who** (`whoIsWho`), for looks that redraw people (not `very same people` / `Keep everything else`):
  - Once per photo it asks the `ai` action with the photo (640 px) for one line per person, left to right (gender, age, hair, only what they really wear on the head or face). Cached in `p._who`, 12 s at most.
  - The answer is added as "The people of the photo, from left to right: … nobody turned into someone else".
- A design turned down is drawn again on the server by `fluxModel` `klein-9b` (2nd try), then `dev` (3rd).
- The restyle prompt limit is now 4000 on the server (it was 2000 and the who-line went over). The client trims at 3900.
- `big-head` no longer says "very same people", which had made it a photo look: real faces were pasted onto the drawing.
- End-to-end test: `.github/workflows/people-test.yml`.
  - It runs the studio page in Chromium against the live worker: `FS.restyleTry`, the counts, before/after pictures on branch `ci-people`.
  - On 3 event photos the counts were exact. One answer that added a person was turned down and drawn again.
- v211: who-is-who waits up to 20 s and accepts any list that names people (man, woman, boy, girl, child, teen, baby, person). It had answered after 12 s, or not as "1.", and was dropped.
  - Live run on 5 photos: bar mitzvah, birthday and company came out with exact counts.
  - The wedding was turned down by the face check after 3 tries and stays as shot, which is the intended safe end.

## 🖨️ 4 × 7.5×10 on 15×20, filled (v212)

- The owner's default for every studio: a 15×20 sheet with 4 magnets of 7.5×10. Customers had printed one photo per sheet or on 10×15.
  - Once (`fs-print-v212`), the quick-work print window (`PS`) and the instant print (`fs-qprint`) are set to `15x20` + `75x100`, real size, no margin.
  - Once (`prefs.printV212`), the studio print tab is set to 15×20, `fill`, margin 0. No margin now also means no gap (`jobFromPanel`).
- **Full sheet** (`output.js`):
  - `cellsFor` `fill` with no margin and no gap shares the whole sheet among the cells (`bleed`; 4 × 7.6×10.15 on 15×20). No white edges; a hair of bleed for the cutter.
  - A set magnet size (`job.size`) is always covered: cropped, never shrunk inside with white strips. The crop sits at `FS.CROP_Y` = 0.4, a little above the middle, where the faces are. This is used by `pageCanvas`, the HTML print (`object-position`), `drawPage` (it used to stretch a covered item) and the mate preview.
- The print windows say which paper to choose in the printer's driver (`paperTip`): 15×20 = 6x8, borderless. A sheet sent to a printer set to 10×15 comes out shrunk or cut.
- Checked in a browser: 6 mixed photos → 2 sheets (4 + 2), each cell 76×101.5 mm, covered, 0.09% white pixels.
- **v213: framed photos are never cropped.** In v212 the "always fill the magnet" rule cut the frame of framed photos (the owner's screenshot).
  - Now `planPrint` covers only photos without a frame (`!p.doc.frame`), and a framed photo is not scaled into the bleed cell.
  - A frame made for the magnet's shape prints at exactly 7.5×10. A frame of another shape (10×15) prints whole, fitted, with white at the sides.
  - The print windows warn about it (`frameTip`): "בעריכה בוחרים לה גודל 7.5×10".
  - Checked: plain 10×15 → 76×101.5 filled; framed 10×15 → 66.7×100 whole; framed 7.5×10 → 75×100.

## 🔁 Every photo of a batch is edited (v214)

- The owner's report: 7 photos, 2 edited. Two were marked "פנים שונות", three were never sent.
- **A dropped answer no longer stops the batch** (`FS.runAI` lane).
  - "offline" while `navigator.onLine` is true is a dropped answer from a busy server, not the internet gone. It had set `failed` and every lane stopped taking photos.
  - Now only `cancelled`, or offline with the computer really offline, stops the batch. An `offline` or `timeout` photo goes to `retryLater`.
- **A second round** (`secondRound`): after the lanes, every photo with `aiBad` or in `retryLater` is tried once more, one at a time, with its own 3 tries (9B and dev on retries).
- **Caricatures** (`/caricature|oversized heads|chibi|cartoon/`, not a photo look):
  - `aiCheck` gets `loose`, so the face-shape ratios are not compared (exaggerated on purpose). `p.aiLoose` is kept for `aiHealth`.
  - The people count also takes `countFacesLm` (the face finder misses drawn faces), and `placedMiss` is skipped (big heads sit a little off).
  - The plate fallback (real people pasted into a scene) is never used for drawn looks.
- Live test (`people-test.yml`, `STYLE=caricature`): 5 of 5 event photos, every person kept, no crash on a dropped connection.
- Every design's prompt now says "No Christmas trees or Christmas decorations" (a brit came back with Christmas trees).

## Removed: each person apart and the hero team (v216)

- v215 (✂️ כל אחד בנפרד, 🦸 צוות גיבורים – לכל אחד גיבור אחר) was reverted in full.
- The owner's test and a reproduction through `FS.runAI` on the live server showed:
  - a person could be left out of the split (the man beside two women disappeared);
  - the real face laid onto a hero body came out smeared and blurry;
  - a couple in profile failed both split photos.
- Judging AI results by the people count alone is not enough: look at every result as the owner will, before calling it good.

## The people as the photo shows them, drawn looks not turned down, two premium looks (v217)
- The owner could not edit a photo. Reproduced on the live server (people-test, 5 event photos): an anime design of 3 people was turned down by the face-shape check ("צורת פנים אחרת", score 44-49) though it was good, and the who-is-who list (a vision model's words: "1. woman, short brown hair") was wrong often enough that the drawing followed it over the photo: the young man at the left of the bar mitzvah came out a woman, dark curls came out blonde.
- Now: the who-is-who list is off (`WHO_LIST = false` in styles.js); every prompt with people asks to copy each person from the photo itself (gender, age, face, skin tone, hair colour, length and style, clothes, and nothing on a face or head the photo does not show). Every drawn look (`DRAWN` regex: anime, manga, comic, illustration, painting, watercolour…) is checked by the people count, not by the face shape or exact place, as caricatures were since v214.
- "No Christmas trees" was dropped: FLUX does not read "no …", and naming them drew them (a brit came back with a Christmas tree and snow). A look without snow or winter of its own now says "The season is a warm, sunny Israeli spring."
- Two premium looks at the top of ✨ (FS.AI_WOW): 🖼️ ציור דיגיטלי יוקרתי (premium-paint) and 📕 איור ספר מעוצב (gouache-story), each run on 5 photos and looked at: every person kept and recognisable. Crochet dolls and vinyl figures were tried and left out: naming "glasses, beard or kippah" in a prompt lays them on everyone (every person a bearded man with glasses). Never list such details in a prompt; say "nothing the photo does not show".
- `.github/scripts/people-test.cjs` keeps a turned-down answer too (it clicks "apply anyway") and prints why, so the picture shows whether the check or the AI was wrong.

## The guests' QR photos come in by themselves on the event's day, and show in "תמונות לקוחות"; two more premium looks (v218)
- The owner sent a photo from his phone through the QR and it did not appear: the station (js/live.js) takes guests' photos only while it runs ("▶ הפעלת העמדה"), and the "👥 תמונות לקוחות" tab showed only the Regaim app's photos.
- Now `autoRun()` in live.js starts the station by itself when the studio opens (and every 5 minutes while stopped) if there is an open event dated today: the one the main QR points to (main.e) first, else the chosen one, else any of today's. Off with the checkbox (cfg.autoRun = false). Only on the event's day, so a computer at home does not take the event's photos from the station in the hall.
- live.js exposes FS.liveState / FS.liveRun / FS.liveAuto and emits 'live-got' (a photo came in) and 'live-state'. customers.js draws a "🎉 אורחים מה־QR" card at the top of the tab (signed in or not to Regaim): receiving or not, how many came and wait, start/stop, the auto checkbox, a warning when the main QR points to another event, and every guest photo, newest first; a click opens it.
- Premium looks added after the five-photo test, looked at one by one: 🪙 ציור עם עלי זהב (gold-art) and 👗 איור אופנה (fashion-illus). Cinematic anime (older women came out young and blonde) and soft pastel (too pale for a printed magnet) were left out.

## The guests choose a product, greetings by name, the guests' benefit after the event (v219)
- Per event (✏️ פרטי האירוע → "🛍️ מה האורחים בוחרים להדפיס"): up to 3 products, each with an icon, a name and a size in cm (a magnet 7.5×10, a wooden block 10×15, a cardboard frame 13×18). Server: `ev.products` (cleanProducts in cloudflare/src/live.mjs), sent in guest-info. With 2-3 products the guest must pick one (live.html "מה להדפיס?", guest-up `product`, else 400 `no-product`); with one it is taken. The photo keeps `m.product` {id,name,w,h}; the station (take() in js/live.js) lays the photo at the product's size when the design's size differs, and names it.
- "🎁 הטבה לאורחים אחרי האירוע": percent, on what, from how many days after the event, for how many days, a link (empty = the store of guest-app.json) and a code. Server `ev.offer` (cleanOffer) and `offerNow(ev)` gives guest-info `offer {pct, what, url, code, from, to, live}`. The guests' app (live.html, also opened from the home screen and when uploads are closed) shows the card only while live, with a button to the link (?promo=CODE). The price itself comes down only by a matching promotion in the store (events-hub promotions apply to everyone, not by code).
- The install bar of the guests' app comes up after 1.2s (was 2.5s) and mentions the benefits; after the first photo the install steps open by themselves (as before). A browser never installs an app by itself: the guest taps once.
- "👥 תמונות לקוחות" → the live card has "💌 הברכות לפי שם": every guest of the event from the server (FS.liveGet = ev-get), by name: photos, voice greetings, products, and each written greeting.
- Tests: cloudflare/test/live-products.test.mjs (12 checks, in npm test).

## 🎬 The event owners' screen (v221)
- `wall.html?host=1&e=…&v=…` (`js/host-wall.js` + `css/host-wall.css`; wall.js and mosaic.js step aside when `host=1`). The top of the screen runs the owners' photos (the couple, the bar or bat mitzvah child) as a large slideshow: blurred fill, contain, Ken Burns, fade / zoom / slide / rise. There is no blur transition and no drop-shadow, because a filter on a big moving layer drew blank in a software-GPU test.
- **The strip** (`--strip`, 16–38% of the height, default 26%): every guest photo from the QR (feed `src: 'guest'`, optionally also the station's magnets) travels across, to the right by default.
  - Photos come out from behind the QR at the entry end. A new photo goes ahead of the loop queue (`newQ` before `loopQ`) and enters next, with a gold glow and "✨ חדש" for 30 s.
  - Photos that leave the far end go back to the loop, so it runs all evening.
  - It polls `feed` every 5 s. The animation is rAF with translate3d, and only the photos on screen are in the DOM.
- **The owners' photos** stay on that computer only: IndexedDB `fs-host-wall`, store `p` {id, ev, n, name, blob}, shrunk to 2560 px JPEG. They come in from:
  - ⚙️ הגדרות (files or a whole folder), or drag and drop;
  - the studio: live tab → "🎬 מסך בעלי השמחה" (`hostScreen` in live.js) opens the window and sends the marked photos with `postMessage({hostPhotos, title, batch})`, after the screen's `hostReady` (5 s fallback). The screen accepts messages only from `window.opener`, and dedupes by batch and name.
- **Settings** (`fs-hostwall`; the title per event in `fs-hostwall-title-<e>`): title and its toggle, seconds per photo, order (in sequence / mixed), strip height, speed, direction, sender's name, the QR, the station's magnets.
- **Controls:** keys Space (pause), ← → (next / previous), F (fullscreen), S (settings). The controls and the cursor hide after 3.5 s idle, and a screen wake lock keeps the display on. Without `e`/`v` it still runs the owners' slideshow and says how to open it from the studio. `window.FSHost` is exposed for tests.

## The event's frame, closing at 23:00, the guest's own photos and upgrades after the event, shipping on every order (v220)
- **The event's frame**: ✏️ event details → "🖼️ המסגרת של האירוע": a PNG file or the PNG frame of the photo on screen (framePng: long side ≤2000, under 1.65M base64). Server `ev-frame` (PNG only, 'lfr:'+e, ev.frame = time), served by `frame-live-img?e=&fr=1&v=` with the guests' key or the viewing key. Every station loads it on start (loadEventFrame → FS.addUserFrame, cached per event in 'fs-live-evfr') and take() puts it on each guest photo. Order: the design chosen at this station for this event (cfg.tpl with cfg.tplEv), else the event's frame, else the customer's approved design. The guests see their photo inside the frame on the preview (live.html).
- **Closing at night**: `ev.closeAt` (default '23:00', '' = never), `nightClosed(ev)` in Israel time (Intl Asia/Jerusalem): closed from that hour on the event's day and on every later day; open before the event's day (try-outs). guest-info gives `night`, guest-up answers 403 `night`; the guests' page then says uploads closed and that tomorrow they can order through the app.
- **The guest's own photos**: guest-up returns `gk` (the photo's own key, never in metaOf). The phone keeps { id, gk } per event ('fs-live-mine'); `frame-live-img?e=&p=&v=<gk>` gives that photo only. The QR's guests' key opens no photo.
- **After the event** (closed or night): "📸 התמונות ששלחתם" with the live offer's lines: enlargement 15×20 magnet or block (`offer.enlarge` {pct, code}), an album of the guest's N photos (offer.pct/code), more albums (`offer.extra`). "⬆️ להגדלה" / "📖 לאלבום" upload the photo to the store (events-hub /api/uploads) and open it with `?photo=/img/…&promo=CODE#store`; events-hub puts ?promo= into the coupon. The codes must exist as coupons in the store (admin → promotions) for the price to come down.
- **Leads**: a 🎁 button sends the guest on WhatsApp the link to their event's guests' app (their photos and the benefits).
- **events-hub**: "משלוח חינם מעל" 0 = shipping on every order (pricing.quote). Test in events-hub/test/api.test.js.
- Tests: cloudflare/test/live-products.test.mjs (night closing in winter and summer time, frame, the photo's own key).

## 📺 The hall's TV run from Optimus (v222)
- **Pairing:** the TV (any browser: a smart TV, a TV stick, a computer on a projector) opens `tv.html` (`js/tv-pair.js`, `css/tv.css`), which shows a 6-digit code.
  - Server `tv-pair-new` → `ltv:<code>` = {at, secret}, valid 20 minutes. The page renews it by itself.
  - The owner types the code in Optimus: `screen` op `pair` sets {e, v} on it. The TV's `tv-pair-get` (code + secret) gets {e, v} once and moves to `wall.html?host=1`.
  - The last event is kept in `fs-tv-last` and offered for 3 days ("↩ חזרה").
- **The TV listens** (`js/tv-remote.js`, loaded in wall.html *before* host-wall.js, so `FLTV.on` exists when host-wall subscribes):
  - action `tv` {e, v, seq, name} every 2 s (6 s while hidden). It answers `same` when nothing changed; otherwise {seq, set, cmd, cmds, owners, tvAt}. The TV's name is kept in `fs-tv-name`, and `ev.screen.tvAt` is written at most every 20 s.
  - It switches between the three screens by `set.mode` (host / wall / mosaic) and reloads on the `reload` command.
  - Commands run from `cmds`, the server's last 12, so two commands sent within the 2 s are both applied. Commands sent before the screen opened are not replayed.
- **Server** (`cloudflare/src/live.mjs`, owner action `screen` {e, op}):
  - `state`, `set` (merged and cleaned by `cleanScreenSet`: mode, sec 3–30, order, strip 0–40 (0 = no strip), speed, dir, names, qr, studio, title, local, text = the screen's title), `cmd` (pause, play, next, prev, reload, say {text, sec}, unsay, show {p, sec}), `owner-put` {img} / `owner-del` {id | '*'} and `pair` {code}.
  - The owners' photos live in `lo:<e>:<id>` (putBig), at most 150. The TV loads them with `frame-live-img?…&o=1`, and only with the viewing key. Deleting the event deletes them.
  - Tests: `cloudflare/test/live-screen.test.mjs` (23), in `npm test` and the deploy.
- **The owners' screen** (`host-wall.js`): it applies `set` (saved like its own settings), puts the server's owners' photos after the local ones (`local: false` hides the local ones), and runs the commands:
  - `say`: a large message across the screen (`.hw-say`);
  - `show`: one guest's photo large, with the name and greeting (`.hw-big`);
  - next / prev, pause / play.
- **Optimus:** 🎉 אירוע חי → "📺 שליטה במסך" (`js/tv-control.js`, `FS.tvControl()`; live.js exposes `FS.liveApi` and `FS.liveSiteBase`). The panel:
  - TV status, refreshed every 5 s ("🟢 מסך מחובר: name");
  - the tv.html address with copy, and the code box;
  - "🖥️ open on this computer";
  - what runs (3 buttons); ⏮ ⏸/▶ ⏭ 🔄;
  - a message with seconds and 4 quick messages;
  - sending the marked photos (each ≤ 2000 px JPEG, ≤ 1.65 MB) and removing them;
  - the latest 18 guest photos (a click shows one large for 15 s);
  - the settings.
  - Settings send only the changes (`pend`, debounced 350 ms), so a status answer in between never undoes a change.
- Tested end to end in Chromium against the real `frameLive` in memory: pairing, sending 2 photos, the title, a message, hiding it and showing a photo right after, and switching to mosaic and back.
## One guests' app: three steps, the print followed live, "פריים אירועים" only the store (v223)
- The owner asked for one guest feature, no duplicates. Decided: the guest's only app is live.html (Optimus "🎉 אירוע חי"); events-hub ("פריים אירועים") is only the store after the event. Its admin no longer opens new events ("➕ אירוע חדש (באופטימוס)" links to the studio, with a note); events already open there keep working. Its own QR flow, products and frames were the duplicates of v219-220.
- live.html (js/live-guest.js, rewritten): a header with "📸 התמונות שלי (n)", steps ① מה מדפיסים (only with 2-3 products; a tap moves on) ② התמונה (camera / gallery, then "ככה זה ייצא": the photo cropped to the print's shape, the frame's when there is one, else the product's turned like the photo, with the frame over it; "✓ מעולה, ממשיכים" / "↻ תמונה אחרת") ③ ברכה ושליחה (name remembered, quick greetings, words, voice, phone for WhatsApp). After sending: the photo and its live state, polled every 5s up to 15 minutes ("⏳ בתור" → "🖨️ מודפס עכשיו בעמדה" → "✅ הודפס! מחכה לכם בעמדה").
- Server `guest-status` {e, k, items: [{id, gk}]}: each photo's state only with its own key (new / claimed / printed / hidden). "התמונות שלי" shows a badge on each photo.
- Step classes are lv-s-on / lv-s-done (pay.css has its own .done).

## 📲 אופטימוס מסך: the screen app for TVs, sticks and USB (v224)
- **`screen-app/`: an Android app** (Java, no libraries; package `il.framemagnets.screen`, minSdk 21; a LEANBACK launcher and a 320×180 banner, so it shows on the Android TV / Google TV / Fire TV home screen).
  - A full-screen WebView of `tv.html?app=1`, locked to the site: any other address is refused.
  - `FLAG_KEEP_SCREEN_ON` and immersive mode. Without the internet, `assets/offline.html`, retried every 5 s.
  - The remote: OK → Enter, which pauses and resumes the owners' screen (host-wall now takes Enter as well as Space); Menu → `tv.html?app=1&pair=1` for a new code; Back twice → leave.
  - `BootReceiver` opens it when the device starts (on unless the page calls `OptimusScreen.setAutostart(false)`). `window.OptimusScreen` = {version, autostart, setAutostart}.
- **Back to the last event:** with `?app=1` and an event from the last 3 days (`fs-tv-last`), tv.html goes back to it by itself after a 10 s countdown. OK, Space or Backspace stays on the code page. `tv-ver` shows the app's version.
- **The build:** `.github/workflows/screen-app.yml`, on a push under `screen-app/**`, `frame-studio/screen.html` or the workflow file. Gradle 8.11.1, AGP 8.7.3, JDK 17, versionCode = the run number.
  - It checks the signature (`apksigner`) and the badging, and builds `OptimusScreen-USB.zip` (the APK, `Optimus-Screen-Windows.cmd`, `Optimus-Screen-Mac.command`, `Install-Guide.html` = screen.html).
  - On main it publishes both to the release `screen-latest` (stable links). On other branches they are only the run's artifact.
- **Signing:** the `SCREEN_KEYSTORE` (base64) + `SCREEN_KEYSTORE_PASS` secrets when set, else `screen-app/optimus-screen.keystore` from the repository (alias `screen`, password `optimus-screen`).
  - Updates install over an older version only with the same key, so don't change keys once devices have the app.
  - A key in a public repository lets anyone sign an APK with this name. The fix is to move it to the secret before the app is spread widely.
- **USB launchers:**
  - Windows `.cmd` (CRLF): finds Edge by its install path, else Chrome, else the default browser. It runs `--kiosk` with its own profile `%LOCALAPPDATA%\OptimusScreen` (the last event is kept), and sets the screen and sleep timeouts to 0 on mains power.
  - Mac `.command`: Chrome or Edge `--kiosk`, else Safari, with `caffeinate`.
- **`frame-studio/screen.html`:** the download and installation page, self-contained, because it is also the guide on the stick. It covers:
  - per device: Android TV from USB (File Commander, unknown sources, Play Protect), sticks through Downloader, Fire TV (developer options), and a computer with the USB launchers;
  - Samsung / LG / Hisense VIDAA: no installs outside their stores, so a stick or the built-in browser.
- **In Optimus:** the panel "📺 שליטה במסך" links to screen.html.

## 🖼️ Three layouts for the guests' photos on the owners' screen; the "pop" figures cut out (v225)
- `cfg.layout` (host-wall.js; server `cleanScreenSet` also takes `layout` and `popOld`; set from Optimus in "📺 שליטה במסך" → "בעלי השמחה: איפה מופיעות תמונות האורחים", or in the screen's ⚙️):
  - `strip`: the bottom strip (as before).
  - `sides`: the owners in the middle (`.hw-main` inset 0 23vw) and two columns of 2 cards each (`.hw-slot`). They change one at a time every 3.5 s, in the order 0, 3, 1, 2. New photos go first (`sideNew`) with a gold "✨ חדש" for 20 s. The QR is under the left column, the count under the right.
  - `pop`: the owners' photos on the whole screen. Each guest photo's people, cut out with no frame and no background, pulse in at a random spot at the sides: in with a springy scale, a heartbeat `hwbeat` 1.8 s, a gold light `hw-glow` breathing behind them, then fade.
    - New photos (`popQ`) stay 10 s, older ones 7.5 s; up to 3 at once.
    - When nothing new comes for 7 s and `popOld` is on, an older one pops.
    - The QR sits in the bottom-left corner. No CSS filter on the figures (weak TV graphics).
  - `.hw-img` is now sized in % of `.hw-main`, so the centre column fits.
- **`js/cutout.js`** (`window.FLCut`, loaded in wall.html before host-wall.js; in sw FILES):
  - MediaPipe `selfie_multiclass_256x256` (else `selfie_segmenter`) from `vendor/mediapipe` + `models/`, on the screen itself, offline, one photo at a time, cached by address. About 0.45 s a photo on a CPU in headless Chromium; the first one about 1.4 s while the model loads.
  - Alpha = (p − 0.35) / 0.4. Connected pieces of the mask under a fifth of the biggest are dropped (balloons, specks, a stranger at the edge); soft pixels stay only within 3 mask pixels of a kept piece.
  - Where the photo's own edge cuts a person (more than 6% of that edge), the cut fades out over 16% (8% at the top), so the figure floats. The result is cropped to the people with a 3% margin, as a PNG data URL.
  - With nobody in the photo (under 3%), `FLCut.soft` gives the whole photo with a radial, frameless edge (`.hw-fig.soft`).
  - host-wall cuts ahead of time while `pop` runs (one every 2.5 s, the queue first). The guest photos load with `crossOrigin='anonymous'` (the worker sends ACAO for the site).
- Tests: `cloudflare/test/live-screen.test.mjs` (the layout is kept; an unknown layout is ignored).
  - Browser, against the real `frameLive` in memory: Optimus switches the TV to sides (4 cards, a new one marked), to pop (cut figures, a new one marked, the QR shown) and back to the strip.
  - A grid of 12 sample photos was cut and looked at.

## The store is the owner's alone, AI designs sharpened for print, three painting looks (v226)
- **The store and the guests' benefits are only the business owner's.** A licensed studio's guests get the printing app only. `ev.shop` is set at ev-save from the saving account (`who.role === 'admin'`); a licensee's `ev.offer` is always null. guest-info gives `shop` and an offer only when shop. live-app.js `FLApp.setShop(v)`: the 🛍️ button on the install bar, `storeHtml()` and `store()` only when shop (the bar no longer promises benefits). The guests' night message without the store: "תודה… התמונות ששלחתם שמורות כאן". The studio's event form shows "🎁 הטבה לאורחים" only to the owner (isAdmin), and the leads' 🎁 WhatsApp message mentions benefits only on a shop event. Test: cloudflare/test/live-products.test.mjs.
- **Prints were soft** (owner: "התמונות בהדפסה יוצאים לא ברורים"). The AI draws at about 1024 px, and matchShape stretched the design to the photo's size (up to 3000 px) with plain smoothing. Now js/ai-restore.js wraps FS.applyAI. The design shows at once; in the background, one at a time, the design is taken at 2000 px and Real-ESRGAN redraws it at about 4000 px. The model works from 1000 px, which is the AI's own detail. The result is blended over the stretched design (60% for a photo look, 85% for a drawn one) so skin and hair don't turn waxy. It then replaces p.src in the same place on the page (`photo.s *= oldW / newW`). A design changed or undone meanwhile is left alone. FS.doPrint waits for designs still being sharpened, at most a minute. Measured in headless Chromium without a GPU, one thread: about 80 s per design. It is much faster on WebGPU, or in the desktop program with all threads. Off with `FS.prefs.aiSharp = false`.
- **New painting looks.** Each was run on 5 event photos and looked at:
  - Added: 🎨 ציור בסכין (impasto), ✏️ עפרונות צבעוניים (color-pencil), 🖋️ קו דיו וצבעי מים (ink-water).
  - Left out: swirling post-impressionist strokes, because the skin came out yellow-green.
  - Brit-1 was turned down in three looks (2 of 3 faces found): the sleeping baby in profile is not found as a face once drawn. A known limit; the owner's "apply anyway" window decides.

## The event batch tested end to end, ✕ on every photo, the AI diary, a retry bar (v227)
- The owner: at an event "many AI designs did not work", with no record of why. `.github/scripts/batch-test.cjs` runs the studio's own FS.runAI (6 at once, the people check, the second round) on all 19 photos of media/real through the live server. It prints how many came out, why the rest did not, the time and the server calls, and saves a sheet (red edge = left as shot). It runs through people-test.yml with style `batch:<id>` (people-test.cjs hands over). Results, Dec 1:
  - big-head: 16 of 19 in 437 s; the two brits with a baby and a group of six were "added people".
  - anime: 18 of 19 in 244 s; only brit-3, the man kissing the baby, was turned down.
- **Tried and taken back:** a new face inside the original's person mask (a baby held) was let pass. In two runs it let through a brit photo with an added man and the grandmother drawn young. The rule was removed: a photo left as shot is better than a wrong one. Look at every sheet; counts alone hid this.
- **📋 יומן ה־AI** (the AI card in the AI tab): every batch on this computer, kept in 'fs-ai-log', last 80. Each entry has the time, the look, how many came out of how many, the seconds, and why the rest did not (by reason). It also notes a stop, no internet, and the engine. A copy button, for sending after an event. FS.aiLogAdd / FS.aiLogShow.
- **The retry bar:** after a batch with photos left as shot, a bar "🛡️ N תמונות לא יצאו · 🔁 עוד ניסיון ל־N" runs the same look on those photos only (30 s, or ✕).
- **✕ on every photo:** in the quick workspace's grid (.mt-del, top corner, the zoom moved under it) and in the strip (.th .x, now always shown, not only on hover). FS.deletePhoto(p) removes the photo at once, with "↩ ביטול" for 8 seconds back in its place (.fs-undo).

## The hall screen on old TV browsers (v228)
- **Report:** paired to a TV, the owners' screen showed neither the owners' photos nor the guests' strip; on the computer it worked.
- **Likely cause:** `inset` (Chrome 87+) and `clamp()` (79+). A TV's Android System WebView is often older. There, `.hw-main` / `.hw-strip`, which were placed only with `inset`, got no size at all, so nothing showed.
- **The fix:**
  - wall.css, host-wall.css and tv.css have no `inset` / `inset-inline` any more; they use top / right / bottom / left.
  - Every declaration with clamp(), min() or max() has a plain fallback line before it (the middle value of clamp, the first of min / max).
  - The converter is a one-off script (scratchpad oldcss.py). Write new CSS for these pages the same way: no `inset`, and a fallback before any clamp/min/max. aspect-ratio and flex `gap` only decorate there.
- **Tested:** in Chromium, every clamp/min/max value, inset and aspect-ratio was removed through CSSOM (36 rules). The owners' area stayed 1600×666 and the strip 234 high, and the photos and the strip showed.
- **The TV reports its browser:** tv-remote.js sends `ua` ("Chrome NN"), the server keeps `screen.tvUa`, and `screenOut` returns `tvUa`.
- **Optimus' panel** (`stLine` in tv-control.js) shows the version. Below Chrome 70 it says to update Android System WebView or use a stick. When a TV is connected but no owners' photos were sent, it explains that the screen's own ⚙️ photos stay on that device only, and to use "⬆️ שליחת המסומנות למסך".

## Brighter automatic edit, no white strips, faces in the window, the quick editor's full set (v229)
- Customers' feedback (passed on by the owner, a video sent that did not reach the session): the photos came out dark even after editing, the frame did not sit well, white strips at the sides, "a messy photo".
- **Brighter HDR auto look** (FS.proAdjust 'hdr'): faces aim at ~162 (was 150, divisor 2.6), the exposure may rise to 32 (the cap of 18 was hit by 15 of 19 test photos), and the shadows go 20–50 (was 18–42). Measured on the 19 event photos of media/real: the centre's brightness went from 72–116 to 106–164 (it was 95–147), with faces not burnt. A print is darker than the screen.
- **No turning a photo on its side to fit** by default: a one-time migration (`prefs.turnV228`) sets `autoTurn` false. A turned photo was laid sideways in the frame, and 'contain' left white strips. When turning is on (חבר "מסתובבת לבד"), a turned photo fills its window too.
- **No white strips at all.** blurFill in FS.draw: a photo that does not fill its window gets the same photo behind it, enlarged to fill and blurred (64 px copy, `filter: blur`, brightness 0.92), clipped to the window. Off with `FS.prefs.blurFill = false`.
- **Faces in the window** (FS.centerFaces in ai.js): after the quick workspace's face check, a photo cut to fill (p.fit 'cover') is moved, without zooming, so the faces sit in the window (42% down). When the people are wider or taller than the window (94%), it becomes the whole photo ('contain') with the blurred fill, so nobody is cut out. Once per photo (p._centered). Off with `FS.prefs.autoCenter = false`. Checked: a wide photo of three people in a 7.5×10 magnet used to be turned on its side; then cut to one woman; now all three, with soft blurred bands.
- **The quick editor's full set** (mate.js SLG): ☀️ אור (exposure, contrast, highlights, shadows, whites, blacks, brightness), 🎨 צבע (temperature, tint, vibrance, saturation, hue, black and white), 🔍 נוכחות (texture, clarity, dehaze, sharpen), ✨ אפקטים (vignette, grain, fade), and 🌈 ערוצי צבע. Folding groups, each a FS.ADJ0 key, so copy/paste, "כמו הקודמת", saved edit states ("מצבי עריכה שמורים") and the buttons carry all of them. A new "✓ החל על המסומנות" sits beside "החל על כל התמונות". The studio's full editor (curve, mixer, grading) is unchanged.

## The photo booth: an external camera, the guests' screen, the photographer's monitor (v230)
- The owner wants an external camera instead of the computer's, the booth on a separate screen, and a monitor beside the computer showing live what is shot and which photos were taken.
- **⚙️ מצלמה ומסכים** in the booth (js/booth.js). The gear is at the top corner, held for a second so a guest's tap does not open it. It has:
  - the camera chooser (enumerateDevices), kept in 'fs-booth-cam'. External: a USB webcam, or a DSLR / mirrorless through a capture card or the maker's webcam program; asked at up to 3840×2160, the default camera if the chosen one is gone;
  - 🪞 a mirror on the screen only ('fs-booth-mirror'). The photo itself is now taken straight: it was mirrored, writing came out backwards;
  - 📺 "העמדה למסך השני": the booth full screen on the other screen (Window Management API: getScreenDetails, then requestFullscreen({screen})). Electron grants it (no permission handler). Without the API: drag the window there and press F11;
  - 🖥️ "מוניטור לצלם": opens booth-monitor.html in its own window.
- **booth-monitor.html + js/booth-monitor.js + css/booth-monitor.css.** It shows:
  - the same camera live;
  - the booth's step, the countdown and the design;
  - counters (shot, printed, copies);
  - every photo taken (a green edge once printed) and a log.
  - Buttons: "📸 צילום מכאן" (starts the booth's 3-2-1) and "↺ העמדה להתחלה".
  - Messages go through BroadcastChannel('fs-booth'): the booth tells opened / closed / step / count / cam / shot (360 px thumb) / design / print. The monitor sends hello, shoot and restart.
  - Test: Chromium with a fake camera. A photo started from the monitor is taken by the booth and shows on the monitor.
- Two CSS traps fixed on the way: `.bo-set` and `.bm-nocam` have display set, so `[hidden]` needs its own rule.

## The print checked, guests' photos sharp enough for 15×20 (v231)
- The owner asked if what goes to print is clear. I measured a 15×20 sheet of four 7.5×10 magnets built by FS.pageCanvas at 300 dpi, using photos of media/real and the HDR auto look.
  - **The sheet:** 1795×2398 px, each magnet 898×1199 px.
  - **Sharpness:** the variance of the Laplacian on the printed patch was at least that of the photo drawn straight at that size (209/191, 99/86, 214/139, 10/5). The pipeline adds no blur, and the auto look's sharpening shows.
  - **Times on this machine:** 50 ms to add a photo, 3 ms for the auto look, 100 ms a preview, 0.85 s for the sheet.
- **Guests' QR photos** (live-guest.js take) now go at 2400 px on the long side (300 dpi on 20 cm), at JPEG 0.88, 0.82 or 0.76, whichever first fits under 1.65M characters. Then 2000 px, then 1600 px, which was the earlier size (200 dpi at 20 cm). The server takes 1.7M (MAX_IMG), and the route 2.6M with a voice message.
- What still limits a print: the photo's own pixels (under about 1200 px is soft on a 7.5×10), AI designs drawn at 1024 (sharpened since v226, slow without a graphics card), and the printer's own settings (paper type, quality).

## Editing the hall screen from Optimus: the pop-ups, the couple's photos, the screen's direction, a live preview (v232)
- **Server** (`cleanScreenSet`, clamped):
  - numbers: popSize 15–85 (% of screen height), popEvery 1–60 s, popStay 3–60 s, popMax 1–8, mainZoom 40–200 %, mainX / mainY −50…50 %;
  - choices: popWhere sides / all / corners, mainFit contain / cover, mainBg blur / dark / gold, mainFrame none / gold / white, mainFx mix / fade / zoom / slide, orient auto / land / portR / portL;
  - switches: popBeat, popGlow, popVary, mainKb.
  - `tv` with `preview` never counts as the connected TV.
- **host-wall.js**:
  - `applyCfg` sets classes (fit-cover, no-kb, bg-dark / gold, frame-gold / white, no-beat, no-glow, rot, rot-r / rot-l, portrait) and `--mz / --mx / --my`.
  - The couple's photo sits in `.hw-pic` (zoom and position there; the Ken Burns stays on the img).
  - `fitImg` sizes a framed photo to its shown size, so the frame hugs the photo (contain only).
  - The pop-ups follow popEvery, popStay and popMax. New photos come sooner (min(every, 1.5 s)) and stay 2 s longer.
  - `spot()` places them by popWhere, ±25 % size when popVary. In portrait they go to bands above and below.
  - `freeSpot()` tries 8 spots and keeps the least covered one, and a photo already on screen is never popped again.
- **Portrait without touching the TV:**
  - host-wall.css sizes use `calc(N * var(--vw, 1vw))` / `var(--vh)` (converted from vw / vh).
  - `.hw.rot` swaps the two units, takes 100vh × 100vw, and rotates (portR: rotate(90deg) translateY(−100%); portL: rotate(−90deg) translateX(−100%)).
  - In portrait, 'sides' puts the guests' cards above and below the couple. JS sets `--strip` and the pop-up positions with the same vars.
  - Write new CSS for this page with the vars, not raw vw / vh.
- **Optimus' panel** (tv-control.js):
  - "👁 תצוגה חיה": an iframe of `wall.html?…&host=1&preview=1`, 1600×900 (900×1600 for portrait), scaled into the panel. In preview, portR / portL show unrotated in the portrait frame, and the buttons are hidden.
  - "🎨 סגנון מוכן": LOOKS elegant / party / calm / album / reset set several values at once.
  - "📐 כיוון המסך".
  - "💞 התמונות המרכזיות": size, X, Y, "⊙ למרכז", fit, frame, background, transition, slow zoom.
  - "✨ התמונות הקופצות": size, time between, time on screen, how many together, where, varied sizes, beat, glow.
  - Sliders are `rng()` with `data-rng`, sent with `set()` as they move.
- **Tests:**
  - `live-screen.test.mjs`: the clamping, and a preview not counted as the TV.
  - Browser: the elegant look (gold frame hugging the photo); zoom 140 % and X 20 %; party with popSize 70 / every 1 s / 5 together (5 figures, no repeats); portrait portR with sides (rotated, cards above and below); the preview iframe 900×1600; back to landscape and strip.

## AI fast again: the print sharpening only with a graphics card and after the batch (v233)
- The owner: "העריכות AI נורא איטיות". The batch test, now with timing (each server call logs "AI timing: server Ns, model, try n"; batch-test prints the average per model and try), anime on 19 photos:
  - with v226's sharpening running: 585 s;
  - without it: 163 s.
  - The server was not the slow part (klein-4b about 7 s, klein-9b 8 s, dev 16 s). Real-ESRGAN on the processor (about 80 s a design, on the page's own thread) starved the batch's people checks.
- **The fix (ai-restore.js):** the print sharpening runs only where WebGPU has a real adapter (gpuHere, once), and waits while an AI batch runs (FS.aiBatchOn, counted by FS.runAI; at most 20 minutes). Printing waits for it at most 15 s (was 60). Without a graphics card a design keeps the auto look's own sharpening, as before v226.
- After the fix the same batch took 101 s (18 of 19; only brit-3 turned down), with 32 server calls.
- `batch:<id>:nosharp` in people-test.yml runs the batch with the sharpening off, for a comparison.

## Groups drawn bigger by the AI (v234)
- The owner: AI designs of group photos come out "zוועה", not sharp, not the real people. At 1024 px each face of a six-person photo had about 100 px; FLUX drew them smudged and alike (a dark-haired woman came out blonde, premium-paint, company-3).
- restyleOnce asks for a bigger picture when there are more people: 3 and more 1536, two 1280, one 1024 (the local engine keeps 1024), and sends the photo at that size too (photoB64(p, L)). The hubs server (n8n/build-hubs-workflow.py, FLUX on Cloudflare) takes `b.hd` (1024–1536) for the longest side, never more. The cost and time grow with the pixels, about 2.25× for a group.
- media/real photos are only 900×1350, so a full-size check there tops at that size.

## The print sharpening off (v235)
- The owner's screenshot (the desktop program 1.0.206 with the site v234): after an AI batch of two pencil drawings the program was stuck for about 5 minutes, twice. The only work left after a batch is v226's Real-ESRGAN at 4000 px. On his laptop's graphics card it holds the page.
- Now it runs only with `FS.prefs.aiSharp === true` (was: unless false). This is the second regression from it (v233: 3.6× slower batches on the processor). Since v234 the AI draws groups at 1536 and pairs at 1280, and "🔍 הגדלה מקצועית ×4" stays by hand for one photo.
- Lesson: no heavy model may run by itself in the background of an event program. A tool the owner starts, with a progress bar, is fine.

## With internet the local engine never holds a photo (v236)
- The owner: "ה־AI המקומי לוקח מלא זמן לערוך… גרוע באירועים". With internet the cloud comes first (v198), but any cloud answer that failed was handed to the local engine (FS.askServer, the cloud-first branch). On a laptop that takes minutes a photo, and the batch waited on it.
- Now, online:
  - a failed cloud answer goes back to the batch, which asks the cloud again itself (three tries on bigger models, then the second round and the retry bar);
  - in the old order ('fs-ai-cloud-first' = '0'), only a shut cloud (quota, no-free-tier, rate-limited, engine-off) sends pictures to the computer.
  - The computer draws only with no internet (navigator.onLine === false).
  - A chosen local engine with internet gives up after 40 s (was 100) and the picture goes to the cloud.
- Without internet the local FLUX stays slow on a laptop (minutes, or about 10–40 s on a strong NVIDIA with CUDA). The built-in styles ("🖥️ מובנה בתוכנה") take seconds.

## The photo's full size kept for saving and printing (v237)
- The owner: "I don't want it to lose its original size". FS.addPhotoFile has made every photo over FS.PHOTO_MAX (2400 px) a 2400 px work copy since early versions. A 6000 px camera photo was saved at 2400.
- Now a plain JPEG / PNG / WEBP that was made smaller keeps `p.full = { file, w, h }`, the file itself (a disk-backed File costs no memory). A RAW keeps its developed copy only.
- **FS.withFull(list, fn)** (output.js) loads the full-size images only for a job (p._fullIm), and lets them go right after. FS.processed uses p._fullIm (when there is no AI design: `!p.origSrc`), drawn in the same place, because the page uses the work copy's size. Hand edits' places (blurs, skin) are scaled by w / work width. FS.renderFull asks up to the full size: `need = min(fullTop, max(800, top × s × scale × 1.05))`.
- **Used by:** the saved files and the PDF (fileOf, makePdf), the event folder (folders.js rendered), and FS.doPrint for photos that print bigger than the work copy gives at 300 dpi (`plan._full`, busy "מכין את התמונות בגודל המלא…").
- **"המקור" as a page** (fmt 'orig') of such a photo is its full size, up to 6000 px (was 2400).
- **Test:** a 6000×4000 JPEG of fine lines. The work copy is 2400×1600; the saved file is 6000×4000 at Laplacian variance 23274, against 2064 for the work copy enlarged. A 7.5×10 magnet is unchanged (1181×886).
- An AI design still has the AI's size (1024–1536, at most 3000 after matchShape). The original's pixels are not used under a design.

## Desktop prints as one 300 dpi picture per sheet (v238)
- The owner's printed magnets ("Michal & Asaf") came out blocky, with stair-step edges. The studio's sheet itself is right: printed to PDF through Chromium, each 7.5×10 magnet holds 886×1181 px (300 ppi). The loss is after it: the desktop program printed the sheet as a web page (#print-root + webContents.print), and on Windows photo printer drivers Chromium's page→EMF path scaled the photos with no smoothing. Inference, not seen on a Windows machine here.
- Now `FS.doPrint(plan, true)` in the desktop program, when `FSDesktop.print.sheet` exists, sends each sheet as one 300 dpi JPEG (`FS.pageCanvas`, the same sheet the print helper sends), and `print:sheet` in desktop/main.js draws it with System.Drawing (HighQualityBicubic, edge to edge, the printer's paper closest to the sheet or the driver's own with "לפי הדרייבר"; rotated when the page and the sheet differ). Printer and file go to PowerShell in environment variables.
- If the way itself fails on the first sheet (PowerShell blocked, older program: no `sheet`), it prints the old way once. A printer error goes to the print doctor as before.
- The fix needs the new desktop program (⬆️ עדכון גרסה), not only the site.

## Soft photos caught before printing; a dead venue network goes to the computer (v239)
- The owner (after v238): the magnets were "לא ברור ומטושטש, עם פיקסלים" (not the flash), 150 magnets to the bin; and the local AI is slower than at first.
- `FS.printDpi(p, it)`: the real detail on the print, in dpi. The photo's own pixels (`p.full` when kept, else the work copy; for an AI design `p.aiPx`, the size the AI drew before matchShape enlarged it) over the printed size of the drawn photo. `FS.doPrint` lists every photo under `FS.PRINT_DPI_LOW` (180) before anything prints: "להדפיס בלי התמונות האלה" (re-planned from `plan.job`, now kept on the plan), "להדפיס הכול בכל זאת", or cancel. Once per job (`plan._dpiOk`).
- `p.aiPx` is set by restyleOnce (`im.aiPx`) through applyAI, cleared by unstyle and by the ESRGAN sharpen. The local engine draws 512 or 768 (sizeFor in js/local-ai.js), so its designs on a 7.5×10 magnet are 130 to 195 dpi; the cloud draws 1024 to 1536.
- The local engine itself has not changed since v207 (Nov 21). What did change: v236 stopped handing a failed cloud answer to the computer while online, so on a venue's weak internet every photo waited up to 115 s per cloud try. Now an answer that never came (`offline` / `timeout`) sends that photo to the computer and sets `cloudOff` for 5 minutes, so the next ones go straight there. A design the cloud answered but got wrong still goes back to the cloud (v236).
- Tests: scratchpad dpitest.cjs (a 600 px photo 150 dpi and a 512 px local design 128 dpi listed, the 2400 px photo printed alone), nettest.cjs (cloud unreachable: three photos on the computer, cloudOff on).

## Photos drawn at their printed size; 1 / 2 / 4 on 15×20 (v240)
- The owner: photos without AI also printed soft and blocky. Cause: FS.pageCanvas and the HTML print drew each photo at most at the size it was designed at (`min(1, 3600/doc)`). A photo designed as a 7.5×10 magnet (886×1181) printed alone on 15×20 was drawn at 886 px and stretched twice. Test (scratchpad bigtest.cjs, a 3000×4000 photo): sharpness of the same patch 687 before, 23219 after; 4 per sheet unchanged (4766).
- `FS.printScale(it, dpi)`: the scale for the printed place (300 dpi), from the photo's own pixels (renderFull asks the source for that many; the full-size original when kept), capped at 5200 px; a need within 3% of 1 stays 1 (resampling a hair off 1 blurs fine detail).
- The print window (mate.js): the first three presets are "1 בדף · 15×20" (msize 150x200, new in MSIZES), "2 בדף · 10×15", "4 בדף · 7.5×10", bigger buttons, the step called "כמה תמונות בדף". 15×20 stays the default paper.

## Licence agreement (v241)
- The owner asked for an agreement before use: no copying, no building similar software, 500,000 NIS. One text, frame-studio/legal/eula-he.txt (UTF-8 with BOM, version "1.0"): the Windows installer shows it as its licence page (desktop/package.json build.nsis.license = app/devops-hub/frame-studio/legal/eula-he.txt, copied there by scripts/copy-app.mjs before the build), and js/license.js shows it over studio.html until accepted (localStorage 'fs-eula' = {v, at}; also above the login gate, gate.css excludes .eula). Declined: the desktop program closes. Skipped under navigator.webdriver (tests) and ?noeula=1.
- A new agreement text: change VER in js/license.js and the version line in the text, so everyone accepts it again.
- Legal notes given to the owner: an idea alone is not protected in Israel (copyright protects expression; section 5 of the Copyright Law); the agreement protects by contract, trade secrets and copyright. Liquidated damages can be reduced by a court (section 15 of the Remedies law) if far from the expected damage. The non-compete is limited to the use period plus 24 months. A lawyer should review it; the acceptance is kept only on the user's computer (no server record yet).

## Photo booth on a tablet (v242)
- Studio → live event → "📸 עמדת צילום בטאבלט" calls owner action `ev-booth` (creates `ev.bk`, `reset:true` makes a new one and cuts off the old tablet) and shows a QR to `mirror.html?e=…&bk=…`.
- `mirror.js` booth mode: the pair is kept in localStorage `fs-booth-pair`; the home-screen app (`booth.webmanifest`, start `mirror.html?booth=1`) reopens it. Settings in `fs-booth-tab` (camera, countdown, mirror, product), opened by long-pressing ⚙️ for 1.5 s.
- Server: public `booth-info` / `booth-up` (key `bk`); photos land in the event queue as `{src:'guest', booth:true, name:'📸 עמדת צילום'}` so the station prints them like guest photos. `guest-status` accepts `bk` for the ⏳/🖨️/✅ strip. The frame file is served for `v === ev.bk`.
- Capture: real background at the camera's native size; sent at up to 2400 px. Tests: `cloudflare/test/live-booth.test.mjs`.
- Limits: the computer must have the event open with auto-print running; the tablet needs internet.

## The couple on AI backgrounds, cut out; never a black background (v243)
- **Black behind the couple (the owner's TV):**
  - The blurred background was a CSS `filter: blur()`, which draws black on weak TV graphics.
  - Now `.hw-bg`, `.w-bg` (wall.js) and the large guest photo (`showBig`) get a 32 px copy of the photo, stretched (`tinyOf` in host-wall.js, `tiny()` in wall.js; crossOrigin, the worker sends ACAO), with a veil `::after` and a warm gradient underneath while it loads.
  - No filter on any background now.
- **`mainBg`** (server enum): blur / dark / gold, plus:
  - `ai`: the event's AI backgrounds, a new one with every photo of the couple, with a slow drift (`.hw-aiimg`). With none uploaded yet it falls back to `live`.
  - `live`: five built-in moving backgrounds in CSS, one per photo (`LIVE` = aurora, bokeh, royal, stars, blush). Only transforms and opacity move.
- **`mainCut`**: the couple cut out of their own photo (`FLCut.cut(src, 1400)`; cutout.js now takes a size and caches by src and size) stands on the background with a soft shadow at their feet (`.hw-pic.cut::after`).
  - `precut()` cuts the slides one after another ahead of time; until a photo is cut, it shows as it is.
  - Only with a background other than blur. A framed photo is never cut.
- **Server** (`screen` op): `bg-put` {img} / `bg-del` {id | '*'}, `lbg:<e>:<id>`, at most 40 (`MAX_BGS`), `screenOut.bgs`; the TV loads them with `frame-live-img?…&b=1` (viewing key only). Deleting the event deletes them.
- **Optimus' panel** (tv-control.js):
  - "רקע מאחורי הזוג": 🤖 AI / ✨ live / blurred / gold / dark, and "הזוג חתוך ועומד על הרקע".
  - "🤖 רקעים ב־AI" section: 12 style chips (`AIBG`; the choice kept in `fs-tv-aibg`).
    - "🤖 ליצור N רקעים" asks `FS.askServer({action: 'image', prompt, w: 1600, h: 896})` once per style (896 × 1600 in portrait). That is one AI design per style from the quota. Each is shrunk to a JPEG ≤ 1920 px and sent with `bg-put`.
    - "📁 רקע משלי" uploads the owner's own pictures; thumbnails with ✕; "🗑 למחוק את כל הרקעים".
    - The first upload switches the screen to `ai`.
  - The look "🤖 קסם AI" = AI backgrounds + the couple cut out + pop-ups.
- **Tests:**
  - `live-screen.test.mjs`: bg-put, the TV's key, the guests' key refused, `mainBg ai` with `mainCut`, bg-del.
  - Browser with a stand-in for the AI: 4 backgrounds made and shown in the panel; the magic look puts the cut couple on an AI background; live shows `live-aurora`; the blurred background has no filter.

## The AI never stands still (v244)
- "🎯 3 גרסאות" (`runVariants`, ai-studio.js) waited on `Promise.all` of three engines with no time limit, and each engine's "not sure" dialog (`ask` in styles.js) opened over the others. Now `FS._aiQuiet` keeps those dialogs out during the run, the run ends after 3 minutes at most (40 s more once one version is ready), ⏹ ends it at once, whatever is ready is offered, and the engines still running are stopped.
- `FS.aiCheck` (ai-guard.js) waits at most 25 s for the face model; without it the check is skipped instead of hanging.

## Coloring pages and a coloring book (v245)
- `js/coloring.js` (loaded before mate.js, listed in sw.js). The AI view's card "📖 חוברת צביעה": "🖍️ להפוך לדף צביעה (AI)" runs `FS.COLOR_PROMPT` on the chosen photos (no `FS.AI_KEEP`: its "highly detailed" adds lines); "📖 חוברת PDF" opens `FS.coloringBook(list)`.
- `FS.isInk(p)` tells a coloring page (almost no colour, mostly white). Only those go into the book; the dialog offers to turn the rest first.
- `FS.makeColoringBook(list, {title, sub, size:'a4'|'a5', free})`: 300 dpi pages through `FS.pdf`: a cover with the event's name in hollow letters, balloons and stars to color and a line for the child's name, one page per drawing (cleaned to pure black and white so the printer gives no grey), and a free drawing page. The last choices are kept in `fs-cbook`.

## Coloring pages by AI, fast (v246)
- Owner: "לוקח לו המון זמן". Three causes, all keyed on /coloring book/ in the prompt (`inkP` / `ink`):
  - `guarded` (styles.js): the face finder does not see faces in line art, so every good page was turned down and asked again (3 tries, then slower engines). Now one try, no people check.
  - `restyleOnce`: no "Israeli spring" and no "High-end professional result… magazine cover" ending (it asked for detail and colour); a coloring-book ending instead, and 1024 px (line art needs no group HD).
  - `FS.runAI` (ai-studio.js): online, coloring pages never take a lane on this computer's engine (minutes a photo).
- The owner rejected a non-AI line filter ("ממש לא מקצועי"): coloring pages are AI only. After the AI run from the book dialog, the book dialog opens again by itself.

## A professional coloring book and games from the photos (v247)
- Compared on the sample photos with `.github/scripts/frame-ai-compare.mjs` (now coloring prompts; results on branch ci-ai-compare). The server answers in about 5 s (FLUX klein 4B) or 15 s (FLUX dev).
  - Naming "glasses" or "beard" in the prompt made every engine draw glasses on people without them: never name them.
  - `FS.COLOR_PROMPT` is the "published coloring book" prompt (thick uniform outlines, big closed shapes, a background of balloons, stars, hearts and flowers).
  - `FS.colorStyle()` ('fs-color-style'): 'simple' (default) sends `fluxModel: 'dev'` (looks like a bought coloring book); 'detail' stays on the quick 4B (closer faces, more lines). Chosen in the book dialog.
- Games (`FS.COLOR_GAMES`, drawn on this computer from the coloring page, no AI): trace (the lines thinned with Zhang-Suen and dashed grey), copy by squares (lettered grid + empty grid), complete the half, find 5 differences (3 erased in busy cells, 2 shapes added in empty ones), a jigsaw to color and cut. In the book each photo gets its coloring page and then one game in turn, or every game with "כל המשחקים לכל תמונה".

## v248: faster coloring pages, two free versions to pick from
- Tested on the server (frame-ai-compare.yml): Gemini's key is on the free tier (no image quota, 429) and OpenAI has no key, so FLUX is the only working image engine. Pollinations edits need paid credit; AI Horde is free but queued and slow. On the server a coloring page takes about 7 s (klein-4b) or 15 s (dev).
- One photo → coloring page (`FS.runAI` with the coloring prompt): `runVariants(p, prompt, label, ['flux:dev','flux:klein-4b'])` draws both at once; the owner picks "🖍️ פשוט, קווים עבים" or "✏️ מפורט, דומה יותר". It is logged to "📋 יומן ה־AI" as "(2 גרסאות)".
- An engine 'flux:<model>' in `restyleOnce` sends engine flux with that fluxModel.
- Coloring path skips the client work that does nothing for line art: the face finder waits at most 4 s (`restyleTry`), with no landmarker recount. There is no face detection on the answer, no keepPeople, no crisp. `inkShape()` enlarges to the photo's shape (≤2400 px, white margins) and makes the result pure black and white (the same threshold as coloring.js inkInto), saved as PNG.
- Batches keep one version per photo (dev, or klein for "מפורט").

## v249: faster AI at events
- Measured on the server (frame-ai-compare.yml, 3D look). Time per request:
  - klein-4b: 5.8 s at 1024, 7.3 s at 1536
  - klein-9b: 8.8 s at 1536
  - dev: 14.4 s at 1024, 19.8 s at 1536
- The slow part was the retries and waits around the request, not the first answer.
- Retry change: the third cloud try (`restyleOnce` tryN 2) is klein-9b again, with a new seed. It used to be dev.
  - Worst case drops from about 36 s to about 25 s a photo.
  - Set `'fs-ai-dev-retry' = '1'` to get dev back.
- Request limit: a picture request to the cloud (`askCloud`) is cut after 60 s instead of 115 s (horde keeps 115 s). An answer that late is stuck, and the batch asks again.
- `FS.runAI` starts loading the people check's face model (`FS.getLandmarker`) when a run starts, in parallel with the first cloud request.
  - This happens only when the guard is on and a run was started. Nothing loads in the background on its own.

## v250: messages show inside an open window; Google links are not "card numbers"
- `FS.toast` (core.js) moves `#toast` into the open `dialog[open]`, or back to body when none is open.
- A modal dialog sits in the top layer and hid every message behind it. The owner reported "לא נותן לי לפתוח אירוע" without ever seeing the reason.
- In live.mjs ev-save, the card-number check (`hasCard`) now runs after URLs are stripped from the event. A Google reviews or maps link carries long numbers that can pass the Luhn check.

## v251: copies per photo; the 🌿 light look (opt-in)
- Copies on a tile in the workspace (mate.js):
  - `group(p)` now returns `[p]` only. The tile's − / +, the typed number and the 0–9 / + / − keys change only that photo, even when it is marked.
  - Before, a marked photo changed all the marked ones (owner bug report).
  - Setting copies for all marked photos together is the bar "🧾 הדפסים" → "הדפסים למסומנות".
- `css/air.css`, `html.fs-air` on top of fs-ivory:
  - Flat white surfaces, hairlines instead of shadows.
  - Gold only for the chosen tab or switch and the primary action.
  - Tile labels (size, copies) are small white pills.
  - The duplicate people/looking label `.mt-ppl` is hidden; the 👥 copies advice stays.
- Toggle: the button "🌿 מראה קליל" / "✨ מראה זהב" beside ☀️/🌙 (ivory.js `FS.air(v)`, localStorage `'fs-air'`). Off by default.
- air.css is in the sw.js FILES list.

## v252: one compact top row, big photos in "ערוך תמונה", edit many in "עורך מלא"
- `js/topbar.js` (after mate.js; in sw.js FILES): the buttons other modules add to `#mt .mt-acts` go into one "⋯ עוד" menu (`.mt-more-pop`).
  - Kept in the row: `label.mt-btn` (📂 photos), `#as-btn`, `#send-btn`, `#plan-pill`, `.upd-new`.
  - A MutationObserver moves late buttons. It only re-appends the menu when it is not already last; an unconditional append looped forever and hung the page.
- "ערוך תמונה" grid:
  - `eCols()` picks the column count that gives each photo the most area, using the photos' mean aspect on the page (4 tall photos go in one row on a wide screen).
  - `#mt .mt-egrid` padding-bottom drops from 120 to 14 px.
  - The tile canvas uses auto size with max 100%, so it keeps the photo's shape (no white beside the photo).
- Slider rows: `.mt-sli:empty` is display:none, which pushed the name into the 24 px dot column and broke it into letters. `.mt-sl:has(> .mt-sli:empty)` gets its own columns.
- "עורך מלא":
  - "✏️ לערוך את כל המסומנות ביחד (N)" (`#mt-dall`, localStorage 'fs-mate-dall', on by default, shown when 2+ are marked).
  - `dtargets()` returns the photo on screen plus the marked ones. `dchange(fn, one)` applies fn to each of them; lock/keep run once.
  - The DSL sliders set the value on all targets.
- Ivory: the full editor's side panel (`.mt-dside`) is white now; it stayed dark, with text unreadable on it. Range tracks are visible.

## v253: fixed edit grid as the owner wants
- `eCols()` is back to the fixed grid: 2 side by side, 4 = 2×2, 6 = 3×2, 9 = 3×3.
- v252 picked the column count by the photos' shape and put 4 photos in one row. The owner prefers 2 above 2, so the photos fill the page.
- Kept from v252: the bottom padding of 14 px and the canvas keeping its shape.

## v254: the "⋯ עוד" menu opens on top
- Bug: the menu opened behind the size bar. The top row `.mt-top` has a blur behind it, which makes it its own layer, so the bar below covered the menu. On a phone `overflow:hidden` also cut it.
- Fix: topbar.js moves the pop into `#mt` itself, `position: fixed`, z-index 200, placed under the button by `place()`, with max-height and scroll.
- The gear button shows "הגדרות שמירה" in the menu (CSS ::after). The 🪶 button is now "🪶 מצב מהיר" so it is not confused with "🌿 מראה קליל".

## v255: the modes bar merged into the workspace's main row
- The owner asked: "תאחד את השורה העליונה עם השורה הראשית".
- In the workspace (`body.mt-on`), `#fs-modebar` is hidden and `#mt` sits at top 0.
- home.js `pill()` adds `#mb-pill` next to the logo (`.mt-mark`). The pill shows the current mode and opens `.mb-pop`, which lists 🏠 ראשי and the six modes and goes through `show()` / `go()`.
- `lit()` updates both the pill and the menu.
- Below 1500 px the pill shows only the icon.
- `.mb-pop` lives inside `#mt` with `position: fixed`, the same as "⋯ עוד", so the size bar does not hide it.
- Outside the workspace the bar stays as it was.

## v256: the partners programme and the candidates list
- The owner wants about 35,000 ₪ a month and partners who sell for him. Commission: 30% to the partner, chosen by the owner.
- **Spam law:** sending ads by email, SMS or WhatsApp to people who did not agree is illegal in Israel (section 30A, 1,000 ₪ per message without proof of damage). So nothing is sent automatically to people who did not ask. A business may be asked once, personally, whether it wants to hear.

**Server** (n8n/snippets/access-handle.js; then run `python3 n8n/build-access-workflow.py` and `node cloudflare/build.mjs`):
- `partner-join` is public. It needs a full name, a phone, an email and `agree=1`, and is rate-limited. It creates `sd.partners[email]`:
  - `code`: 6 hex characters
  - `consent`
  - `payouts`

  It emails the partner the film (STUDIO_FILM, guide.mp4), the download page and the personal link `download.html?ref=CODE`, and alerts the owner (`mail2`).
- `trial-code` takes `ref`. The first link wins, nobody refers himself, and a stopped partner brings no new customers. `T0.ref` moves to `L.ref` when the trial starts. `lic-create` accepts `ref`.
- These are admin-only:
  - `partner-list`: per partner `regs`, `customers`, `paying`, `sales`, `earned` (= PARTNER_PCT × all of the customer's payments), `paidOut`, `owed`, plus `prospects`
  - `partner-payout`
  - `partner-set` (active, note)
  - `partner-delete`
  - `prospect-save` (status new / asked / yes / no / partner / customer)
  - `prospect-delete`
- Test: `cloudflare/test/partners.test.mjs`, also run in the deploy workflow and in npm test.

**Pages:**
- **partners.html, js/partners.js, css/partners.css:** the sign-up form with a consent checkbox, the earnings table, the rules (no spam), and the film. After joining, the link shows at once, with copy and WhatsApp buttons.
- **download.js:** `?ref=` is kept in localStorage `fs-ref` for 60 days and sent with `trial-code`. The download page footer links to partners.html.
- **Admin, "🤝 שותפים ומועמדים"** (js/admin-partners.js, `VIEWS.partners`):
  - The partners table, with a 💬 monthly summary, 💸 payout, pause and delete.
  - The candidates: "🔎" Google Maps and Facebook searches by city, adding one by hand, or pasting a list (name, phone, city per line; duplicates by phone are skipped).
  - Per candidate: "💬 לשאול" (the consent question only) → asked; "✔ אמר כן" (film, download, partners link) → yes; "✖ לא" → never asked again.

## v257: send, save and photos in the main row too
- The owner asked: "תכניס גם את שורת שליחה, שמירה ותמונות לשורה הראשית". Before this, `.mt-acts` (📤 שליחה, 💾 שמירה, 🖼️ תמונות, ⋯ עוד) wrapped onto a second row.
- topbar.js `label()` moves the words of these buttons into `span.mt-lbl`: the acts buttons, the "⋯ עוד" button, `#mt-switch` and `#mt-qprint`. A leading emoji or ⋯ stays outside the span. The title keeps the name.
- A MutationObserver on `.mt-top` and `#mt-switch` (characterData too) redoes the wrapping when a button changes its text.
- mate.css media rules:

| Width | What changes |
|---|---|
| ≤2050 | `.mt-stat` hidden, gap 10 |
| ≤1880 | acts and switch show icons only |
| ≤1560 | quick print shows its icon only; tabs padding 11 |
| ≤1360 | tabs padding 7, font 13.5 |

- The tabs rules use `html body #mt .mt-tabs button[data-v]` because ivory.css sets `button[data-v]` padding 16.
- Measured: one row at 1280, 1366, 1440, 1600 and 1920.

## v258: the size / photos row in the main row too
- The owner asked: "תכניס גם את שורת גודל ותמונות לשורה הראשית".
- topbar.js `subUp()` moves the main screen's `.mt-sub` element itself into `.mt-top`, right after the tabs, and adds the class `mt-sub-top`. Because the same element moves, its listeners and `setBar` keep working.
- A MutationObserver on the main view's `hidden` attribute hides the moved row on the other screens.
- Its `[data-go]` buttons (ערוך תמונה / עיצוב / הדפסה) are hidden, because they repeat the tabs. 🧮 כמה להדפיס? stays.
- The labels are wrapped in `.mt-lbl`, and `#mt-undo` is wrapped too (↶ ↷ stay outside the span).
- At ≤2400 px these show icons only, with the name as a tooltip: the moved row, `#mt-switch`, quick print, and the mode pill.
- At ≤1800 px the undo label is hidden and the tabs padding is 11. At ≤1500 px the tabs padding is 7 and the font 13.5.
- Measured: one row at 1440, 1600 and 1920. At 1366 and below the action buttons wrap to a second row, which is better than cutting buttons off.

## v259: where the registrations come from (📣)
- **download.js:** the source comes from, in order:
  1. `?src=` or `?utm_source=`
  2. the ad's own mark: fbclid → `facebook-ads`, gclid → `google-ads`, ttclid → `tiktok-ads`
  3. `document.referrer`: facebook, instagram, youtube, tiktok, whatsapp, google, bing, x, linkedin; any other site becomes `other`, and github.io is ignored

  It is kept in localStorage `fs-src` for 60 days (the first one wins) and sent as `src` with `trial-code`.
- **Server** (access-handle.js):
  - `T0.src` (first wins; `/^[a-z0-9][a-z0-9_-]{0,23}$/`, lower case) moves to `L.src` when the trial starts.
  - `leads()` returns `src` and `ref`; `view(L)` returns `src`.
  - `lic-list` returns `sources()`: per source `regs`, `verified`, `trials`, `paying`, `revenue`, `last`. A partner's customer counts as `partner`; no source counts as `direct`.
- **Admin, "📣 מאיפה הגיעו הנרשמים"** (js/admin-sources.js, `VIEWS.sources`, `FS.srcName`):
  - A copyable link per channel: facebook, instagram, tiktok, youtube, whatsapp, google, flyer, event.
  - Your own link name.
  - The results table per source, with conversion from registration to paying.
  - The last 30 registrations with their source.
  - The registrations list in "רישיונות" shows 📣 with the source.
- Tests: added to `cloudflare/test/partners.test.mjs`. 29 checks pass.

## v260 — the funnel, advertising spend and return (📈 💸)
- Download page (`js/download.js`): an anonymous visitor id `fs-vid` in localStorage (random, no personal details). It sends `track` `{ev:'funnel', step, src, vid}` once per step: `visit` on load, `video` on the film's play, `reg` after the code is sent, `verify`, and `download` (automatically on a computer, or on the button click).
- Partners page (`js/partners.js`): sends `pvisit` and `pjoin`, with `?src=`.
- Server (`access-handle.js`):
  - Counts go to `sd.funnel[day][src][step]`. Each visitor counts once a day per step (`sd.funnelSeen`, short hashes only). Kept 180 days, at most 60 sources a day.
  - Admin action `ad-spend` (op add/delete) stores `sd.adSpend` `{id, src, amount, date, note}`.
  - `lic-list` returns `funnel` (`bySrc[].d30/d7/all`, `daily`) and `adSpend`.
- Admin, "מאיפה הגיעו הנרשמים" screen (`js/admin-sources.js`):
  - The funnel table per source (entered, film, registered, verified, downloaded, entered→registered, partners page).
  - A per-day table.
  - An ad-spend form, and a table of cost per registration, cost per paying customer and the return on each ₪.
- Daily digest (`worker.mjs studioDigest`): a line with today's funnel totals plus up to 8 sources, and a link to `admin.html#sources`.
- Automatic posting to the platforms was not built (no API for Facebook groups or WhatsApp Status; Meta Page and Instagram need the owner's developer app and tokens kept as secrets).

## v261 — אופטימוס לאנדרואיד (Google Play) 📱
- `android-optimus/`: a Trusted Web Activity (androidbrowserhelper 2.7.4, AGP 8.11.1, Gradle 8.14.3, compile/target SDK 36, min 24).
  - Package `com.framemagnets.optimus` (permanent). It opens `studio.html?app=play&src=play` in Chrome, full screen, with a splash and an adaptive icon from `optimus-maskable-512.png`.
  - Site updates reach the app by themselves.
- `.github/workflows/android-optimus.yml` builds on push to main, on PRs and on dispatch, with versionCode = run_number.
  - With the secrets `ANDROID_KEYSTORE_B64` + `ANDROID_KEY_PASS` (PKCS12, alias `upload`): signed `Optimus.aab` + `Optimus.apk`.
  - Without them: a debug APK.
  - Published on the release `android-latest`.
- Upload key SHA-256: `A2:5D:06:3E:9B:66:F9:10:79:07:5F:B9:AA:9A:D6:64:4D:25:AD:2C:88:76:68:1A:70:67:D3:BD:81:53:19:9C`. The owner keeps the key files; they are not in the repo.
- Full screen needs `/.well-known/assetlinks.json` on the root site (`android-optimus/store/assetlinks.json`, plus Play's app signing SHA-256). Until then the app shows a thin address bar.
- Google Play's payments rule:
  - `studio.html` sets `window.FS_PLAY` (and `html.in-play`) from `?app=play`, kept in sessionStorage.
  - In `plan.js`, `FS.upgrade` shows a window with no prices, requests or payment details, and `offers()` stays hidden.
  - Do not add prices or payment links inside the app.
- Phone layout (mobile-app.css, at the end, with `html body #mt` specificity):
  - The bottom tab bar is one row (grid, auto columns), opaque, white in ivory.
  - The print pill and WhatsApp sit above it; the version badge and undo are hidden.
  - The sub row scrolls sideways.
  - `topbar.js subUp()` leaves `.mt-sub` in its screen at ≤700px (matchMedia, moves back on change).
- Download page: on Android, a block with the APK download (step `apk` in the funnel; admin column "אנדרואיד"). The `PLAY` constant in `download.js` gets the Play link once it is listed.
- privacy.html: a line about the Android app and `#delete-account` (Play's account deletion link).
- `android-optimus/store/`: listing.md (Hebrew texts), feature-1024x500.png, icon-512.png, phone-1/2.png, tablet-1/2.png.

## v262 — what to say to each registrant (📋 💬)
- `js/admin-licenses.js`: `SAY` and `sayFor(x)` give the task list (📋 משימות in "רישיונות סטודיו") a personal WhatsApp text per kind of task, by the key prefix: call, idle, end, free, renew, req, blocked.
- The kinds that have one also get a short call script (`details.lic-say`, "📋 מה להגיד בשיחה"). The code task keeps its code message.
- The texts are personal messages to one person who registered (service, not advertising), with no prices. The owner sends them himself.

## v263 — the local model stays loaded between pictures (🔁)
- `desktop/local-ai.js`: each picture used to start `sd-cli`, which read the whole model from the disk every time. Now the engine's server (`sd-server`, in the same release zip next to `sd-cli`) holds the model:
  - It starts with the first local picture. It gets the same model and placement flags, minus the per-picture ones (`serverArgs` drops `-p -n -W -H --seed -o -r -i --strength`).
  - It listens on 127.0.0.1 with a random port and a random key from `--api-key-file` (`<root>/server.key`, deleted once the server answers).
  - Each picture is a job on the native API: `POST /sdcpp/v1/img_gen` (`serverBody`: prompt, size, seed; `ref_images` for FLUX restyle, `init_image` + `strength` for the fast model). Then `GET /sdcpp/v1/jobs/{id}` (progress through `serverPct`) and `.../cancel` on ⏹.
  - It is restarted when the model or the flags change, and stopped after 10 minutes without a picture (`serverIdleMs`), on install, remove, removeFast, `release()` and on quit. No model stays loaded in the background on its own.
  - If anything goes wrong (an older engine without `/sdcpp/v1`, the server not answering in 60 s, a failed job), the server is stopped and the same picture runs with `sd-cli`, so the old retries still apply. After a server-unavailable error or two failures, `sd-cli` is used for the rest of the session.
  - `status().kept` is true while the model is loaded. A result from the server has `kept: true`, and `warm: true` when the model was already loaded.
- IPC `local-ai:release` / `FSDesktop.localAI.release()`. The panel ("🖥️ AI מקומי") shows the card "🔁 המודל טעון" with "🧹 לשחרר את הזיכרון עכשיו".
- Tests: `test/fake-sd-server.js` (a prompt that starts with "slow" makes a 3-second job). There are 3 new tests in `local-ai.test.js`: one start for two pictures, cancel, idle release, the button, fallback after a failed job, and an older engine → `sd-cli`.

## v264: languages (i18n), stage 1: the guest app

- Texts in `frame-studio/i18n/<lang>.json` (he, en, es, pt, fr, de). `tools/i18n-build.py` checks them and writes `i18n/dist/<lang>.js`. Never edit dist by hand. How-to: `frame-studio/i18n/README.md`.
- `js/i18n.js` loads during parsing (document.write) the current language plus en and he.
  - Choice: `?lang=` → localStorage `fs-lang` → phone/PC language → English.
  - `FS.t(key, vars)`, `{var}` fill, `_one` plural by `count`. Missing key → en → he, one `console.warn('[i18n] missing ...')`.
  - `FS.i18n.set(lang)` switches live (dir, `html.i18n-rtl/ltr`, `data-i18n*` attributes, `onChange`). `picker()`, `date/time/num`.
- Translated: `live.html` and `js/live-common.js`, `live-app.js`, `install-help.js`, `live-guest.js` (listed in `TRANSLATED`; the build fails on any Hebrew left in their code). Do not add Hebrew text in those files; add a key.
- `live-guest.js` keeps a `redraw` function for the current screen; on language change it keeps the typed name/text.
- Every other page has `<html data-i18n-fixed="he">`: Hebrew, RTL, as before. Next stage: the studio (studio.html + its JS), then the settings picker there.
- LTR CSS only under `html.i18n-ltr` (e.g. the step pills wrap for long German/Portuguese). Hebrew layout is unchanged.

## v265: languages (i18n), stage 2: the studio in auto mode

- Fix for v264: the root `.gitignore` rule `dist` kept `frame-studio/i18n/dist/` out of git, so the live guest app showed raw keys. `.gitignore` now has `!frame-studio/i18n/dist/`, and `i18n-build.py` fails when git ignores dist. After a build, commit dist.
- `studio.html` is `<html data-i18n-auto="studio">`. The studio code stays in Hebrew. In Hebrew nothing loads and nothing changes (checked: the same text in all 6 modes as v264).
  - In any other language `js/i18n.js` loads `i18n/dist/studio-{he,en,<lang>}.js` (from `i18n/studio/<lang>.json`) and translates text nodes plus placeholder/title/aria-label/alt/label, with a MutationObserver for what scripts add later. It also handles alert/confirm/prompt and `dir="rtl"` → ltr.
  - Lookup: the whole text, then without trailing punctuation, then its words alone (emoji in their own tag). Next the longest known run of pieces split at `· : ( ) , /`, then digits, then short runs of known words. A piece that is not fully known stays Hebrew. There are no half-translated sentences.
  - `FS.i18n.missing()` lists what stayed Hebrew; each one is warned once (`[i18n] missing text`). A language without a text shows English.
- Texts drawn on photos/pages (sample names, wishes, booklet and cube titles, the free version's strip) are wrapped `(window.FS_T || String)('...')`. They follow the language the studio opened in. Never wrap what the user typed.
- Logic that read Hebrew screen text now reads data: colorcal reset (`data-reset`), local-ai stop (`FS.i18n.tx('עוצר…')`). 33 `'he-IL'` became `(window.FS && FS.locale || 'he-IL')`.
- `css/i18n-ltr.css`: direction fixes under `html.i18n-ltr` only. Settings (⚙️ on home) starts with the language picker (`#hm-lang`).
- `tools/i18n_extract.py` lists every Hebrew text in studio.html and its scripts. It blanks regex literals; it matches an acorn parse of all studio JS. The build writes `i18n/studio/todo.txt` (texts without a key).
- Status: `studio/en.json` is full (4,703 keys). es/pt/fr/de are empty, so the studio shows English in them; their translation comes next.
- After changing a studio text in the code: run the build, then add the new Hebrew text and its translations to `i18n/studio/*.json` (`todo.txt` lists them).

## v266: languages (i18n), stage 3: the studio in Spanish

- `i18n/studio/es.json` is full (4,706 keys, the same keys as en). Event and photo-booth terms: imán, fotomatón, impresión, marco, dedicatoria, contrato (a deal), estación; informal "tú".
- A Hebrew word with two meanings gets one translation. Make the two texts differ in the Hebrew source, not in the translation. Example: the vibrance slider is now `'חיוּת'` (with a dot in the vav) in `mate.js` and `ui.js`; plain `'חיות'` stays the AI "animals" style.
- A Hebrew text joined to a number with a maqaf (`'נכנסות ב־' + size`) has no space before the number. Its translation ends with a space instead.
- Do not build a sentence around a number with words on both sides (`'כל ' + n + ' העיצובים'`): it translates word by word. Write `'כל העיצובים (' + n + ')'`.
- `css/i18n-ltr.css`: the slider label column is 84px wide in LTR languages, with `hyphens: auto` (no "Temperatu|ra"). Hebrew keeps 64px.
- Checked in a browser: es and en have 0 visible Hebrew and 0 missing in all 6 modes and their tabs. Hebrew is unchanged except the two texts above.
- Next: pt, fr, de, one language per version.

## v267: languages: menus in left-to-right languages

- The mode menu (`.mb-pop`, home.js) opened from the pill's right edge and went off screen in LTR. In LTR (`html[dir=ltr]`) it now opens from the pill's left edge, clamped to the screen. Hebrew keeps the old code path.
- Never put words in CSS `content: '...'`: the language layer cannot reach them. Put the words in a `data-lbl` attribute and use `content: attr(data-lbl)`. `data-lbl` is in `ATTRS` (js/i18n.js) and in the extractor. Done for: the save-settings item in the ⋯ menu, `.side-orig` ("מקור"), and the split view's "עריכה ←".
- The browser audit also opens `#mb-pill` and the ⋯ menu, flags `::before/::after` content with Hebrew, and flags a menu that sticks out of the screen.

## v268: languages: the studio in Portuguese

- `i18n/studio/pt.json`: all 4,708 texts, in Brazilian Portuguese (você) with photo-booth terms (ímã, cabine de fotos, impressão, moldura, dedicatória, contrato). The AI prompts (1332, 1369) stay in English, as in en and es. The WhatsApp quick-reply shortcuts are translated (/obrigado, /precos, /pagamento, /data, /reserva).
- `css/i18n-ltr.css`: the other slider lists get wider label columns in LTR too: `.mt-sl:has(> .mt-sli:empty)` (its own 70px rule beat the v266 one) and the full editor's `.mt-dsl` side panel ("Temperatu|ra").
- The audit's intro-skip regex needs each language's "To the studio" label (pt "Para o estúdio"), or the audit stays on the intro screen and reports nav 0.

## v269: languages: the studio in French

- `i18n/studio/fr.json`: all 4,708 texts, in formal French (vous) with photo-booth terms (aimant, photobooth, impression, cadre, retouche, faire-part, contrat). French spacing before `: ; ? !` inside a text; guillemets « » for quoted names. A fragment that starts with `?` or `!` (it follows a name or number) keeps no leading space.
- The AI prompts (1332, 1369) stay in English. WhatsApp shortcuts: /merci, /prix, /paiement, /date, /reservation.
- A label that does not fit its button gets a shorter translation, not a CSS change: "Auto level" is "Redressement auto" (the long form ran past the full editor's side panel).
- Audit regexes need the French labels: intro "Au studio" / "C'est parti", full editor "Éditeur complet".

## v270: languages: the studio in German

- `i18n/studio/de.json`: all 4,708 texts, in formal German (Sie) with photo-booth terms (Magnet, Fotobox, Station, Druck, Rahmen, Bearbeitung, Einladung, Auftrag for a deal, Glückwünsche, Paket, KI). German quotes „…“ inside one text. A fragment that opens or closes around a name or number keeps a straight `"`, so both sides match.
- German puts the verb at the end, so a Hebrew prefix like `'להסיר את "' + name + '" מהאתר?'` is translated with the verb in the first part (`Von der Website entfernen: "` … `"?`).
- The AI prompts (1332, 1369) stay in English. WhatsApp shortcuts: /danke, /preise, /zahlung, /termin, /buchung. The "Edited" folder is "Bearbeitet".
- Check every translation that ends with a space in Hebrew/English (690 "Neue Fotos kommen in "): a lost trailing space shows as "in10×15".
- Audit regexes need the German labels: intro "Ins Studio" / "Los geht's" / "Überspringen" / "Verstanden", full editor "Vollständiger Editor".

## v271: languages: the studio and guest app in Arabic

- `i18n/ar.json` (guest app, 152 keys) and `i18n/studio/ar.json` (studio, 4,708 texts), in Modern Standard Arabic with photo-booth terms (مغناطيس, محطة/كشك تصوير, طباعة, إطار, تعديل, دعوة, صفقة, تهنئة, باقة, الذكاء الاصطناعي, أصحاب المناسبة, العروسان).
- Arabic is RTL like Hebrew: `LANGS` entry `{ id: 'ar', dir: 'rtl', locale: 'ar-u-nu-latn' }`. The RTL layout is kept as in Hebrew (the dir-flip in `i18n.js` runs only for LTR targets). The locale forces Western digits; plain `ar-IL` would print Arabic-Indic digits in dates and numbers.
- Arrows follow the Hebrew text, not the English one (both RTL): after translating, a script copies the order of ←/→ from the Hebrew line (English "All my sites →" is Hebrew "←").
- `HE = /[\u0590-\u05FF]/` does not match Arabic letters, so translated Arabic is never re-processed as Hebrew, and the audit's "visible Hebrew" check still works.
- Keep the LRM (U+200E) before a file name in RTL text (175 `ملف \u200e.fstudio.json`).
- The AI prompts (1332, 1369) stay in English. WhatsApp shortcuts: /شكرا, /الأسعار, /الدفع, /التاريخ, /حجز. A `?` that is a keyboard key (4285) stays ASCII; a question mark that ends a sentence is `؟`.
- Audit regexes need the Arabic labels: intro "إلى الاستوديو" / "هيا نبدأ" / "تخطي" / "فهمت", full editor "المحرر الكامل".
- Bug fixed in `i18n.js` `core()`: it trimmed every character that was not Hebrew/A-Z/0-9 from the ends. When a page swaps a leading emoji for an icon after translation (mate.js `iconize`), the text comes back through `core()` and an Arabic label became empty (home "اختيار صور", the mode menu). It now keeps accented Latin, Greek, Cyrillic, Hebrew, Arabic and CJK letters, so German "Ü…"/French "…é" at a word's edge are safe too, and Chinese/Russian are ready.
- `st_undo_2` (Hebrew "חזרה" = Ctrl+Y and the ↷ button) means Redo, not Undo: fixed in every language. An ambiguous short Hebrew word needs its call sites checked before translating.


## v272: languages: the studio and guest app in Simplified Chinese
- New language `zh` (简体中文, LTR, locale `zh-CN`): `i18n/zh.json` (guest app) and `i18n/studio/zh.json` (all 4,708 studio keys), registered in `js/i18n.js` LANGS, `sw.js`, `tools/i18n-build.py` and the README table.
- Terms: magnet 冰箱贴, booth 拍照亭, station 打印站, frame 相框, deal 成交, invitation 请柬, wish 祝福, package 套餐, Redo 重做. Full-width punctuation （）：，。？！ and “” quotes; straight `"` stays where a fragment opens or closes an HTML attribute or a quoted variable.
- Kept as is: AI prompts 1332/1369 (English), `? 快捷键` (4285, the ASCII `?` key), the LRM before ".fstudio.json" (175), file prefixes `frame-` / `our_event` / `event-summary-`, "Frame Magnets". WhatsApp shortcuts: /谢谢 /价格 /付款 /日期 /预订. "Pixar style" became "3D 动画风格" (no trademark).
- Chinese has no spaces, so fragments that the code glues to a number read as counter words (张/个/份). Where Hebrew word order puts the verb first ("להסיר N …"), the fragment was rephrased so the sentence still reads.
- Audit regexes need the Chinese labels: intro "进入工作室" / "开始吧" / "跳过" / "知道了", full editor "完整编辑器". Audit: 0 errors, 0 missing, 0 visible Hebrew; clipping only on intro cards (as in every language).

## v273: languages: the studio and guest app in Russian
- New language `ru` (Русский, LTR, locale `ru-RU`): `i18n/ru.json` (guest app) and `i18n/studio/ru.json` (all 4,708 studio keys), registered in `js/i18n.js` LANGS, `sw.js`, `tools/i18n-build.py` and the README table.
- Terms: magnet магнит, booth фотобудка, station станция, frame рамка, deal сделка, invitation приглашение, wish пожелание, package пакет, AI ИИ, Undo/Redo Отменить/Повторить, before/after До/После. «» quotes for UI labels („“ inside them); straight `"` stays where a fragment opens or closes an HTML attribute or a quoted variable. "фото" is indeclinable, so counters read "N фото"; after numbers other nouns take the genitive plural (магнитов, страниц, деталей).
- Kept as is: AI prompts 1332/1369 (English), `? Сочетания клавиш` (4285, the ASCII `?` key), file prefixes `frame-` / `our_event` / `event-summary-`, "Frame Magnets", the "Edited in Optimus" print strip. No LRM before ".fstudio.json" (175) in LTR. WhatsApp shortcuts: /спасибо /цены /оплата /дата /бронь. Haim is "Хаим".
- Fragments glued after "Убрать N" (935/3504) read "слабых фото из проекта…" (3454/3488). 3025 is lowercase "только для репозитория" because it follows the permission name mid-sentence.
- Audit regexes need the Russian labels: intro "В студию" / "Начнём" / "Пропустить" / "Понятно", full editor "Полный редактор". Audit: 0 errors, 0 missing, 0 visible Hebrew; clipping only on intro cards (as in every language). Long Russian slider labels (Насыщенность) hyphenate in the editor panel; that is expected.

## v274: languages: the studio and guest app in Italian
- New language `it` (Italiano, LTR, locale `it-IT`): `i18n/it.json` (guest app) and `i18n/studio/it.json` (all 4,708 studio keys), registered in `js/i18n.js` LANGS, `sw.js`, `tools/i18n-build.py` and the README table.
- Terms: magnet calamita, booth photo booth, station postazione, frame cornice, deal contratto, invitation invito, wish dedica, package pacchetto, AI IA, Undo/Redo Annulla/Ripeti, before/after Prima/Dopo, hosts festeggiati, marked selezionate. Straight `"` quotes, as in English. "foto" is feminine and invariable, so counters read "N foto"; Hebrew plurals (הודפסו) stay plural (Stampate).
- Kept as is: AI prompts 1332/1369 (English), `? Scorciatoie` (4285), file prefixes `frame-` / `our_event` / `event-summary-`, "Frame Magnets", the "Edited in Optimus" print strip, sizes with a dot (7.5). WhatsApp shortcuts: /grazie /prezzi /pagamento /data /prenotazione. Haim is "Haim".
- Fragments: 3454/3488 follow "🗑 Rimuovi N" ("foto deboli dal progetto…"); 3025 is lowercase "solo per il repository" mid-sentence, then 3014 ". Creala su"; 3203 + N + 3212 reads "(visto l'ultima volta N minuti fa)"; 2565 is the counter label "con un loro evento a breve".
- Audit regexes include the Italian intro labels "Allo studio" / "Iniziamo" / "Salta" / "Ho capito"; "Editor completo" already matched. Audit: 0 errors, 0 missing, 0 visible Hebrew; clipping only on intro cards.

## v275: languages: the studio and guest app in Turkish
- New language `tr` (Türkçe, LTR, locale `tr-TR`): `i18n/tr.json` (guest app) and `i18n/studio/tr.json` (all 4,708 studio keys), registered in `js/i18n.js` LANGS, `sw.js`, `tools/i18n-build.py` and the README table.
- Terms: magnet magnet, booth fotoğraf kabini, station istasyon, frame çerçeve, deal anlaşma, invitation davetiye, wish dilek, package paket, AI YZ, Undo/Redo Geri al/Yinele, before/after Önce/Sonra, hosts ev sahipleri, marked seçili, guest konuk, full editor Tam editör. Straight `"` quotes. Percent reads "%{pct} indirim".
- Turkish word order is verb-last, so many fragments that end with a value use a colon ("… şuna uygulandı:", "Gönderiliyor:", "Kaldırılsın mı: \"").
- Kept as is: AI prompts 1332/1369 (English), `? Kısayollar` (4285), file prefixes, "Frame Magnets", the "Edited in Optimus" print strip (4238 keeps it plus "ücretsiz sürüm"), sizes with a dot (7.5). WhatsApp shortcuts: /tesekkurler /fiyatlar /odeme /tarih /rezervasyon (ASCII, easy to type). Haim is "Haim".
- Fragments: 2964 "Toplam" + N + 2979; 3007 is the tail of "Yayınla N fotoğraf … altında: \"title\"? …"; 3025 "yalnızca depo için" then 3014 ". Şurada oluşturun:"; 2598 "Duyduğumuza çok sevindik:" + event type + "çok yakında!".
- Audit regexes include the Turkish intro labels "Stüdyoya" / "Başlayalım" / "Atla" / "Anladım" and "Tam editör". Audit: 0 errors, 0 missing, 0 visible Hebrew; clipping only on intro cards.

## v276: phone sign-in gate fits long tab names
- `css/gate.css`: the gate tabs (free trial / activation code / admin) may shrink and wrap (`min-width:0`, `overflow-wrap:anywhere`, `hyphens:auto`), and under 420px they get smaller padding and 14px text. Before this, Russian and Italian tab names pushed the whole sign-in card past a phone screen's right edge.
- Checked on a Pixel 7 view with the phone's own language (no `?lang=`), all 11 languages: no overflow, no stray Hebrew, no JS errors. The full studio audit removes the gate, so the gate needs its own phone check.
- Known limit, not changed (sign-up rule, owner's call): the trial phone check in `js/gate.js` and the worker accepts only numbers that start with 0 (or 972), so most international numbers are refused.

## v277: the free trial takes phone numbers from abroad
- Server (`n8n/snippets/access-handle.js` → `python3 n8n/build-access-workflow.py` → `cloudflare/build.mjs`): `trial-code` uses `trialPhone()` / `trialPhoneOk()`. Israeli numbers (0…, +972…, 00972…) are stored as before (0…); a number written with `+` or `00` and another country code is stored as `+<digits>` (8–15 digits, no leading 0; one digit too many is refused, not cut). The one-trial-per-phone check works on the stored form, so "+39 333…" and "0039 333…" are the same phone.
- Client: `js/gate.js` (sign-in screen, also the Android app) and `js/download.js` accept the same forms. The gate's phone placeholder is `05X-XXXXXXX` in Hebrew and `+XX XXX XXX XXXX` in every other language. A local foreign number without the country code (e.g. Italian "333 1234567") is still refused with "A full phone number."
- Only the trial changed: partner sign-up, account sign-in by phone and licences keep the Israeli-only check. Admin WhatsApp links already work for `+<digits>` (they strip non-digits; there is no leading 0 to turn into 972).
- Test: `cloudflare/test/trial-phone.test.mjs` (in `npm test` and the deploy workflow).

## v278: the Windows installer in 11 languages, and the agreement in English
- `desktop/package.json` nsis: `installerLanguages` lists the program's 11 languages, `displayLanguageSelector: true` (a first dialog, preselected from the Windows language, so an Israeli on an English Windows can still pick עברית), `language: 1033` (English) for a Windows language not on the list. The single `license` entry is gone: electron-builder takes `desktop/build/license_he_IL.txt` and `license_en_US.txt` (the `_REGION` is needed; a bare `license_he.txt` fails the build with warning 7025), and shows the English one in every language without its own. `desktop/scripts/copy-app.mjs` copies them from `frame-studio/legal/eula-he.txt` / `eula-en.txt` (gitignored copies).
- `desktop/build/installer.nsh`: the two own messages (delete the AI engine on removal; what happens after install) are `LangString fsAskDelete` / `fsAfterInstall` in all 11 languages. The build runs makensis with -WX, so a language missing from a LangString breaks it.
- `frame-studio/legal/eula-en.txt`: an English translation whose opening says the Hebrew version binds. `js/license.js` shows it for every UI language but Hebrew; the agreement text keeps its own direction (LTR English inside an Arabic screen), the checkbox and buttons follow the UI language.
- Checked locally: a full `electron-builder --win` on Linux (wine64 installed, the uninstaller step stubbed in node_modules only, since wine crashes in the sandbox) builds the installer with -WX.
- Not translated: the desktop program's own Windows dialogs in `desktop/main.js` (close with unsaved photos, uninstall, save folder) and the shortcut name אופטימוס.

## v279: the desktop program's own Windows dialogs in 11 languages
- `desktop/dialogs-i18n.js` (new, in package.json `build.files`): the texts of main.js's own dialogs (close with unsaved photos, uninstall, Save as title, driver file picker, edited-photos folder picker, window title "Optimus") in the 11 languages; `L.t(key)` falls back to English with one warning.
- The language: `preload.js` sends `<html lang>` on load and on every switch (`ipcRenderer.send('ui:lang')`, accepted only from the app's own pages); before that, `app.getLocale()`. Unknown languages → English.
- Not translated on purpose: the folder name `ערוכות` and the default file name `תמונה` the program writes, because existing photos are already in those folders.
- Test: `desktop/test/dialogs-i18n.test.js` (every key in every language, no Hebrew outside he, no Hebrew dialog text left in main.js), run by the desktop build workflow before building. Checked live: Electron under xvfb, `--lang=de` → German, switching the studio's lang to tr/it/he switched the dialogs.

## v280: the hall's screens (tv.html, wall.html) in 11 languages
- A second auto-mode set, "screen" (`<html data-i18n-auto="screen">` on tv.html and wall.html): `i18n/screen/<lang>.json` → `i18n/dist/screen-<lang>.js` (about 5 KB each; the studio's 300 KB set is not loaded on a TV). The pages' code stays in Hebrew; the set translates by the Hebrew wording, like the studio.
- `tools/i18n-build.py`: `BUNDLES = {'studio': ..., 'screen': ...}`, each with its own coverage list (`i18n/<name>/todo.txt`). The screen's todo lists only extractor pieces of HTML strings; every text on screen is covered (checked in the browser in en, ar, zh, tr: no Hebrew left).
- The language is the TV's (its browser's), or `?lang=`. LTR fixes in each page's own css (`html.i18n-ltr .tv`, `.mz-bar`, `.hw-set`, `.hw-qr2`, `.hw-newb`; the arrow in tv.html's steps is mirrored, `.tv-arr`).
- host-wall.js: the "new photo" toast puts the sender's name after " · " so the sentence translates whole (it was "מ" + name in the middle).
- After changing a text in these pages: run the build and add the new text to `i18n/screen/*.json`.

## v281: the business site (index.html) and the download page in 11 languages
- Two more auto-mode sets, "site" and "download" (`<html data-i18n-auto="site|download" data-i18n-local="he">`): `i18n/site/<lang>.json`, `i18n/download/<lang>.json` → `i18n/dist/site-<lang>.js`, `download-<lang>.js`. `tools/i18n-build.py` builds them from the page and its js/ scripts (`page_files()`). Keys `dl_###` / `site_###` are page texts, `biz_*` are business.json values (packages, FAQ, hours), `site_w_*` are names and words the site builds at run time.
- `data-i18n-local="he"` (js/i18n.js): a supported browser language other than English wins; else Hebrew in the browser's languages or the Israel time zone → Hebrew; else the first match, or English. `?lang=` and the new language menus (`[data-i18n-picker]`: `.nav-pick` in the site's nav, `.dl-pick` in the download header) override it.
- js/chat.js: sentences with the owner's name or a date inside are keys (`L(key, he, vars)`, `site_chat_*`); in Hebrew the output is exactly as before. The AI chat answers in the customer's language. WhatsApp messages and booking requests sent TO the owner stay in Hebrew on purpose. Dates use `FS.locale`.
- LTR: the ticker and the magnet wall run the other way (`tick-ltr`, `mw-move-ltr`); download cards align left. Phones in other languages get a smaller hero title (long words).
- i18n.js now also translates a TEXTAREA's placeholder (it used to skip it with the element's text).
- Not translated: the promo videos and the guide video (Hebrew burned into the picture), the license/agreement/privacy pages.
- The flyers' first QR code now leads to `download.html?lang=<xx>&src=flyer` (Hebrew: `?src=flyer`).
- After changing a text on these pages: run the build, then add the new text to `i18n/site/*.json` or `i18n/download/*.json` (todo.txt lists what is left; the rest there are prompt or WhatsApp texts that stay Hebrew).

## v282: the complete written guide in 11 languages (guide/)
- `guide/<lang>.html` (25 parts: text, key points and the program's own screen in that language) and `media/guide/optimus-guide-<lang>.pdf` (A4, about 2.5 MB). `guide/index.html` sends the visitor to their language: `?lang=`, then the language chosen on the site (`fs-lang`), then the browser's (Hebrew in Israel).
- Texts: `guide/text/<lang>.json` (he/en from the guide film's script; the other 9 written for it). The same 9 translations are now in `videos/promo-src/optimus-guide-3/script.json` as narration for future films; `langs` is still he, en, so nothing new is spoken.
- Build: `node videos/promo-src/capture/cap-guide3.cjs <langs>` (the screens, ~8 min a language; now with each language's locale), then `python3 frame-studio/tools/guide-book.py`, then `node frame-studio/tools/guide-pdf.cjs` (server on :8765). The PDF tool redraws every image as JPEG first: Chromium stores a webp raw and the PDF was 26 MB.
- download.html: a "📘 the complete written guide" section above the film (keys `dl_guide_*` in `i18n/download/*.json`).

## v283: the narrated guide film in 11 languages
- `media/promo/guide-<lang>.mp4` (720p, 7 to 9 minutes) and `guide-<lang>.jpg` (poster), for he, en, es, pt, fr, de, ar, zh, ru, it, tr: the 25 parts of `videos/promo-src/optimus-guide-3/script.json`, on the program's own screens in that language (`optimus-guide-3/cap/<lang>/`), with subtitles.
- Voice: `videos/promo-src/voice_edge.py <film> <langs>` speaks the script locally with Microsoft's free Edge voices (no key, no daily quota; one native female voice a language, `VOICE`). It writes `voice/<lang>-edge/<id>.m4a` and `voice/report-edge.json`. In this sandbox it trusts the proxy's CA bundle. Delete a clip to speak it again. Check: every clip's mean volume is above −30 dB (a fade filter in the first trial silenced the Turkish clips).
- `guide3.py` takes the Gemini voice (`voice/<lang>/`, frame-tts.yml) when every scene has one, else the Edge voice. So he/en switch to Gemini on their own once that voice is complete; build again and render.
- The other 9 languages' screen texts: heads and points from `frame-studio/guide/text/<lang>.json`, the rest (title, end card, part chip, example labels, offline-AI label) from `optimus-guide-3/film-i18n.json`. Fonts: Noto Sans (Latin+, Cyrillic) and Noto Sans Arabic (`videos/frame-explainer/assets/fonts/`); Chinese uses the machine's WenQuanYi Zen Hei, so render on this sandbox or install it. Outside Israel the end card shows +972 54-497-9771.
- tutorial.py: `ltr()` is true for every language but he and ar; captions also split at Chinese and Arabic punctuation; in the 9 languages the heading and points sit in one column (`text_flow`), so a heading that wraps pushes the points down. A subtitle fades out before the next one comes (they overlapped for 0.1 s). he/en layout unchanged.
- Build and render: `python3 videos/promo-src/guide3.py <langs>`, then in `videos/promo-optimus-guide3-<lang>`: `npx --yes hyperframes@0.8.185 render --quality looks --output renders/guide.mp4` (about 11 minutes a film here), then ffmpeg to 1280×720 CRF 27.
- Shown in the visitor's language: download.html's film section (js/download.js `film()`, also on a language switch; texts dl_027/dl_028), each `guide/<lang>.html` above the parts (hidden in print/PDF), and the program's 🎬 button (help.js `FS.filmSrc`). partners.html and the partner messages use the Hebrew one. The old `media/promo/guide.mp4` stays for old links.

## v284: the Hebrew and English guide films in the Gemini voice
- `optimus-guide-3/voice/he/` is complete (Gemini, Sulafat), so `guide3.py he` took it over the Edge voice by itself; rendered again, 7:52. `media/promo/guide-he.mp4` and its poster are now this film (`?v=4` on download.html, partners.html, guide/he.html). download.js and help.js ask for `?v=4` for every language.
- English is complete as well (Dec 26), and its film was rendered again with it (7:07).
- Labels on the example cards and on the offline-AI card now wrap in every language (`T.WRAP`), because "On the guest's phone" and "בטלפון של האורח" were cut off. The film links ask for `?v=5`.
- Rebuilding a language's film after its Gemini voice changes: `guide3.py <lang>`, render, a 720p copy to `media/promo/guide-<lang>.mp4`, and a poster at 4 s.

## v285: local adjustments (brush, radial filter, graduated filter)
- The owner asked for more professional editing directions and picked local adjustments. Four ways in: 🌕 lighten brush (dodge), 🌑 darken brush (burn), ⭕ radial filter (soft light on a face), 🌅 graduated filter (a sky). Each local has its own exposure, contrast, highlights, shadows, temperature, tint, saturation, clarity and dehaze (`FS.LOCAL_KEYS`).
- Data: `p.doc.photo.local = [{ type: 'brush'|'radial'|'grad', adj, … }]`, in fractions of the photo (u of its width, v of its height; sizes of its longer side), so the same shape fits the preview, the full picture and the print. Brush strokes: `{ r, f (edge 0..100), er (erase), p: [[u, v], …] }`. Radial: `u, v, rx, ry, ang, f, inv`. Graduated: from `u, v` (full) to `u2, v2` (gone). Undo, autosave and print carry it as part of the doc. A local belongs to one photo; it is never copied to the marked photos or by "copy the edit".
- Engine (core.js): `FS.localMask(L, w, h)` draws the mask on a canvas (radial and linear gradients; brush strokes with the canvas's blur for the soft edge; erase with destination-out), keeps it while the shape stays the same (not for print-size masks), and `FS.applyLocal` runs the local's adjustment through `FS.adjustPixels` on the box the mask covers only, blended by the mask. `FS.processed` calls it after the global adjustments; its cache key includes the locals. `FS.docToUV` is the inverse of `FS.imgToDoc`. Speed: a 12 MP photo with three locals takes about 0.5 s more at print; the preview much less.
- UI: `js/local.js` `FS.localPanel(host)` builds the panel and handles the drawing on the photo for one editor: the full editor on the main screen (mate.js, tab "🎯 מקומי", `#la-mt`) and the classic studio's edit pane (a section under the sliders, `#la-st`, `FS.studioLocal`). While a local is open, a drag on the photo shapes it instead of moving the photo (the editors call `LP.ptr` first). The open local's area is shown in pink (`.la-show`, on by default); the handles of the radial and graduated filters are gold dots; the brush shows its size and soft edge under the pointer.
- Texts: 29 new studio texts in all 11 languages (`st_la_*` in `i18n/studio/*.json`).

## v290: heroes that stay the same people
- `js/face-keep.js`: faces are found first and then measured each in its own crop (the landmarker missed small faces in a whole picture);
  when the design moved the people, as many clear faces on both sides are paired left to right, and `allPlaced` lets the design through
  the people check. `crisp` no longer brings back the photo's detail where the place is new (ghost lines of the old background).
- `HERO_KEEP` keeps the framing, the hair and man/woman, no hats or face paint; costume looks use `klein-9b` from the first try.
- 27 original heroes; the last 11 are tight superhero suits with capes, each with its own colours and emblem (never a copy of a known character's suit). Test by hand only: workflow people-test, style `heroes` or `heroes:3,7` (one AI picture each, public
  sample photos only: its results go to a public branch).
- Costumes: `FS.keepFaces(orig, res, true)` bends the AI's head to the person's own face shape, lays the whole face, and tones the hair. A head
  turned another way than in the photo is refused (it came out smeared).
- Then the person's own hair, hairline, forehead and ears are laid in too (`headMask`: only where both the photo and the design have head, drawn
  in from the edge; the outline, bun, neck and collar stay the design's). Skin keeps its own colour: light changes brightness, about half the
  tint, no hot spots. Not for small faces behind (under 62% of the largest), nor where the photo's tint is neither the person's skin nor hair.
- Tried and left out: comparing the tint with the design's (brought back orange patches under warm light).
- Customers see the 12 heroes the owner picked; `fs-ai-suits` = `1` shows all 27. Close-ups of the faces (server: `refs` →
  `input_image_1..3`): see v291. A face out of focus in the photo still looks soft on a sharp costume.
- Tried and left out: cutting the photo's whole head and laying it on: no neck, looked pasted.
- Tried and left out: counting fingers with MediaPipe's hand model. It was wrong on real photos too; hands are still checked by eye.

## v289: the customer's frame link, faces lit by the design, heroes of our own
- **Customer frame link** (home screen tile "מסגרות מלקוחות", `js/frame-link.js`, `FS.frameLink.open('got'|'lib'|'send')`): a library
  by category per signed-in account (admin or studio), one secret link, and an inbox by customer name. The customer's page is
  `my-frame.html` + `js/my-frame.js` + `css/my-frame.css` (no sign-in, he/en): frame → words anywhere on a 10×15 page (drag, handle,
  two fingers, 34 Hebrew fonts, colours, outline, shadow, curve, logo) → details + approval. The draft stays in localStorage; the same
  browser sending again replaces its frame (by `sid`) and marks it new. The customer's own photo is only a preview and is never sent.
- Server: `cloudflare/src/framelink.mjs`, storage of the `frame` object. Public route `/frame-link` (fl-open, fl-frame, fl-send; 12 sends
  an hour per address, 300 a day); signed actions `fl-*` go through `/frame-biz`. Mail to the link's owner with the preview attached.
  A full inbox drops only frames marked as handled. Test: `cloudflare/test/framelink.test.mjs`.
- **Faces in costume designs** (`js/face-keep.js`): only the inside of the real face is laid on the AI's head, with the design's own light
  (blurred gain map); hair, ears and neck stay the AI's. When not all faces fit, `keepHeads` is still the fallback on a retry;
  `localStorage 'fs-ai-heads'='1'` brings the old whole-head method back.
- **Premium**: 12 original heroes (`OWN_HEROES` in `js/ai-studio.js`), each with its own name, shape and colours. No known characters.

## v288: the booth tablet over Wi-Fi, and the owner's 10 designs

- `desktop/booth-lan.js` (Node only, `test/booth-lan.test.js`): an HTTP server on port 8790, off until the owner turns it on; a random
  key in the QR code on every request; operations config / photo / design / print / retake. `main.js` passes them to the studio window
  (`booth-lan:req` / `booth-lan:res`), `preload.js` `FSDesktop.boothLan`. Needs a new desktop build.
- `js/booth-tab.js` answers in the studio: local engine first, the cloud when it fails, one design at a time. The print counts as
  sent only on the 'print-job' event (doPrint returns nothing); no printer chosen or a question open on the computer → the guest is
  told to call the photographer. The "not sharp" question is skipped for the tablet (`plan._dpiOk`).
- `booth-tab.html`: the tablet's page, self-contained, he + en (other languages get English). Over http the browser gives no live
  camera, so it opens the tablet's own camera app; the 3-2-1 works only on a secure page.
- 🎯 in the booth's ⚙️: up to 10 designs (`fs-booth-picks`, "family|name"), for the booth and the tablet.
- Not built yet: the internet backup. It needs its own server channel (relay.mjs asks for the owner's sign-in, which must not be on
  a guests' tablet), and then an https page, which also gives the live camera.
- `font: 700 24px inherit` is not valid CSS (the whole line is dropped): write font-family / weight / size apart.

## v287: AI categories "✨ פרימיום" and "🎮 משחקים וסרטים"

- `js/ai-studio.js`: `FS.AI_PREMIUM` (14 high-end looks: a photograph of the same people, `PREM_KEEP` + `REAL_KEEP`; 'd' = a fine-art
  painting, `KEEP_FREE`) and `FS.AI_GAMES` (14: the feel of a kind of game or film). Built by `pro(keep)`, same shape as `magic()`.
- Games and movies are original designs only (`ORIG_KEEP`): never a game's, film's or show's name, characters, logo or look in a
  label or a prompt. The owner asked for named franchises (GTA, Tekken, Simpsons, Avengers): those are trademarks, so the
  category gives the genre's feel instead (open-world cover art, an arcade versus screen, a prime-time cartoon family with
  natural skin tones, a superhero team shot in original armour). Keep it that way when adding designs.
- Shown in: the main AI view (mate.js, kinds `pr`/`gm`, before 🦸), the studio's AI pane (`#ax-premium`, `#ax-games`), the photo
  booth's tabs (booth.js) and the offline count. Free tier: the first 2 premium and 3 games (plan.js `FREE_PICK`), like the
  other families.
- Translations: 31 keys `st_*` in all 11 `i18n/studio/*.json`.

## v286: "Optimus · In depth", 14 English video lessons (series.html)
- The owner asked for an in-depth English film for every tab or area, with examples, several films and not one. 14 films of 3 to 4 minutes, Edge voice en-US-AvaMultilingualNeural: home and main screen, frames, edit photo, the full editor (with the v285 local adjustments), AI designs, AI on the computer, printing, save and send, the event center, photo booth and strips, guests' QR and hall screen, design studio and smart tools, collage/selection/slideshow, customer photos and the end of the evening.
- Narration and shots: `videos/promo-src/optimus-series/films.py` (`FILMS`, plus `MORE`, the depth scenes added before each film's closing cards). Screens: `capture/cap-series.cjs` → `optimus-series/cap/` (the guide film's screens plus every tool tab of Edit photo and the full editor, the local adjustments, the frame editor, and scrolled panes). Before/after examples of the local adjustments: `optimus-series/cap/ex-local-*.jpg`, made with `FS.processed` on media/real/wedding-1.
- `videos/promo-src/series.py`: `write` (each film's `optimus-series/<slug>/script.json` for voice_edge.py), `build [slug…]` (→ `videos/promo-optimus-series-<slug>/`, layout from tutorial.py/guide3.py, English screens are not mirrored, zoom capped at 2.2), `publish <slug…>` (720p CRF 27 → `media/promo/series/en-<slug>.mp4` + poster at 4 s), `page` (writes `frame-studio/series.html`: table of contents, a player and a download link for each film).
- Linked from download.html's film section (`dl_series_btn`, 11 languages). About 12 minutes to render a film here, two at a time.

## v291: close-ups of the faces for the costume looks
- `restyle` sends the photo and a close-up of each main face (up to 3) for looks with "Everyone wears the full costume". On by default;
  `fs-ai-refs` = `0` turns it off. The AI's own drawing already looks like the people, with a natural head size; `keepFaces` finishes it.
- Say in the prompt that the close-ups show only the faces and that camera, crop and pose are image 1's: without it the people were redrawn
  standing, full body.
- Live check on one couple photo: 10 of 12 answers kept, 2 refused by the guard (pose changed). About 5 s server, 11 to 14 s in all.
- Not checked live: groups of more than 3, children, the new wording of the star keepers and "no helmets".

## v292 — a sharp face when the photo's own face is small or soft

- Reported on a full-length phone photo: a 118 px face of a 2576 px photo, enlarged onto a sharp body, came out blurred (and in one
  picture half smeared). `face-keep.js` (`whole`) now measures the fine detail of the photo's face against the design's (log line
  `AI face detail: photo, design, soft`). A sharp photo (`soft 0`) is laid in as before. A soft one gives the features
  between 3% and 16% of the face width (0.9, three quarters without tint), the finest detail and most of the broad light are the
  design's. Rim light, a dark beard under the mouth, the hair, and eyes that look another way (`AI face gaze`) stay the design's:
  each of them left a grey or pink patch on live pictures.
- `REAL_LOOK` (styles.js): every look with "must stay a real photograph of the very same people" takes the way of the costumes
  (close-ups, the 9B, `whole`), not only the original heroes. Before, the real person / fantasy / premium looks got the old way.
- A largest face under a tenth of the photo's long side: the picture goes and comes back at 1536 and not 1024.
- The prompt says the head's tilt in degrees (from `kp`, now in `FS.detectFaces`), hands and arms where they are, eyes to the camera.
- Live, one full-length photo, 6 requests: 5 pictures (11 to 14 s), faces sharp. The pose was kept in 2 of the 4 drawn with the hands
  line. Cloudflare's content filter refused the 9B twice: once the 4B drew it (arms moved), once no picture at all (the techno suit).

## v293: new magnet designs from a description, and the style lists without repeats
- `js/ai-designs.js` + `css/ai-designs.css`, `FS.aiDesigns.open(text)`: the 🎨 window. Opened by `#mg-make` (the studio's AI tab) and any `[data-ad-open]` button (the workspace's AI view and frames panel). No invitation is needed. The text AI turns the description into the event, names, colours, a theme in English and four of `FS.DESIGN_DIRS` (50 directions, each marked with the events it suits); the text AI took 27 s and more when tried (30 Dec 2026, Gemini out of quota), so after 12 s `FS.readDescription` (words read here) is used. Then four frames are made, two at a time.
- Each frame is a `restyle` of a layout guide drawn here (the magnet's shape, paper colour, flat green window, a calm band for the names), so every engine answers in the right shape. `FS.keyGreenWindow` cuts the green; when the model painted over it, the guide's own window is cut. The names and date are text layers from `FS.buildMagnet`, never drawn by the AI, in `frame.ink` (measured on the band by `FS.inkOn`, saved with the user frame).
- Seen on the live server (FLUX.2 klein), so keep: `noGreen` cuts the dark green shadows that leaves throw on the window; `calmBand` lays the band's own colour softly over drawings where the names stand; `bare` finds a frame whose drawing went inside the window and asks once more (that try is one more from the allowance).
- "🔁 עוד 3 כמו זה" sends the finished frame back with the window green again: a close version, other colours, more delicate. One picture = one design of the licence's allowance; a run ends at the first quota answer.
- `event-studio.js` exposes `FS.eventForm` (read, write, save, greets, demo, local). `FS.addUserFrame(src, name, save, {ink, hole})`.
- `FS.AI_STYLES`: 22 looks that were in the lists twice are taken out by `TWICE` in `styles.js` (80 → 58; `AI_WOW` keeps its 72). A booth's own picks saved under an old name are found through `FS.AI_MOVED`. Add a new look to one list only.
- `.stagebar` on a phone was 15px wider than the screen and pushed every window sideways; capped in `ai-designs.css`.
- People looks (30 Dec 2026): 11 heroes in `HEROES_NEW` (shown in the heroes list), 6 cinema-kind heroes in `HEROES_FILM` (the kinds, never a known hero's suit, colours, emblem or name) and 9 looks at the end of `PREMIUM`. Each was tried once or twice on the live server on the AI-made sample photos of adults. Tried and left out: a desert hero (one orange tint, a doubled face), paper quilling (marks on the faces, refused by the people check), porcelain (half the picture stayed a photo), ink and roses (older faces). With four people in the photo a costume can lose them; the people check refuses it and asks again.
- Faces and sharpness (30 Dec 2026): every `REAL_LOOK` picture is asked at 1536 (was 1280 for two people). `face-keep.js`: the hue of the light follows the design (face, temples, hair), brightness 0.88 instead of 0.7, sunlit hair rims stay golden, and hair is never pushed to olive or violet. The photo's hair is laid in only when the head is tilted less than 0.1 rad and the hairline agrees (`AI head fit: hair` at least 0.83); a neighbour's head in the photo is masked out. A photo face of 220 px or more is never "soft" (mixing two faces gave a double eye) and is sharpened by up to 16 levels. A head turned more than 0.13 is refused and drawn again (0.152 left a second brow, 0.112 was clean).
- Say "in exactly the same pose, head position and facial expression as in the photo" in a prompt that invites acting (a party, a storm): without it the answers were refused.
- **Natural faces (v294, replaces laying the photo's face in for real-photo looks of up to 3 people with a face of 90 px or more at 1536):** the owner called the laid-in faces distorted. The head the AI drew stays, lit by the scene and joined to its body; and is not touched (`keepFaces(orig, res, 'natural')` only scores it; bending it with `reshape` pinched the mouth and skewed the face, removed in v296). `likeness()` scores every landmark plus mouth, eyes and brows (`im.faceOff`): up to 0.09 is good, above it the picture is drawn again and the closest stays, above 0.12 it is never shown (0.08 for both from the small 4B model, the local engine included). Judge by eye against the photo as well: hair colour, a bun lost and age are not in the score. Bigger groups still get the laid-in faces.
- `FS.AI_2027` ("🆕 חדש 2027") is the only home of the new designs: `COUNTRIES` (14 festive national dresses, half-body, v295), `GAMES_2027` (8 computer-game heroes, v297: own costumes, no game or character names, no weapons, real photographed faces), `HEROES_NEW`, `HEROES_FILM` and `LOOKS_NEW`. They are not in `AI_HEROES` or `AI_PREMIUM`. "כנפי הפניקס" was dropped (heads moved in every live run). A full day of live tests used up the shared AI allowance (429 `quota`) for customers too: keep a test day to about 40 pictures.
- **Two heads touching (v295):** the laid-in faces of the live version left a strip of the neighbour's face beside a head (owner's photo). With up to three people a costume look never falls back to `keepHeads`: when no answer is good, the photo stays as it was.
- A missing body part is not checked automatically: a test with the people mask refused a good dark suit and passed a body that was cut out on purpose. Look at the whole picture.
- **Groups of 4 and more, and small faces (v299):** costumes use the natural faces for any number of people; nothing is laid in or bent. The server takes three close-up pictures, so `groupRefs` (styles.js) sends sheets of 2 to 4 faces, each cut to an oval up to half way to its neighbour. `keepFaces` drops a ghost face the landmarker lays across two touching heads, looks again for a face it missed (`lookAt`), and a posing face that is somebody else's or cannot be matched sends the picture to be drawn again. No cut-out heads for costumes. Not yet drawn live when written.

## The big editor inside Optimus (`designer/`, js/designer.js)
- Home tile "🖌️ עורך מוגדל" (wide, on top, key 7), the modes bar and the workspace's mode menu open `designer/studio.html` in a full-window frame (`#fs-dz`). It stays loaded when closed, so an open design is kept.
- `FS.designer` is the bridge: `photos()` / `photo(id, max)` (the marked photos or all, as `FS.renderFull` draws them), `take([{blob, name, mm}])` (finished pages: real size, no studio frame, no automatic look, marked, then the magnets workspace), `mark(canvas)` (`FS.planBand`, the free tier's band), `ask(body)` (`FS.askServer`).
- The page must be called `studio.html`: desktop/main.js gives COOP/COEP only to that name, and without them the frame is blocked in the installed program.
- People tools use the studio's own models. Since v297 the installer carries the multiclass model and the people-studio engines too.
- `mate.js` keys: while the home screen is up (`hm-on`) only 1–7 and Escape go through. Before this, the number keys did nothing when the workspace was open behind it.
- AI designs of the editor's own (`designer/js/looks.js`, 24 looks `l1`–`l24`): a page built around the people of one photo, cut out on the device. `q.at` places the figure (where the photo's edge cuts the people, the cut goes to the page's edge or fades), `q.copy` puts an effect of it (tint, duo, dots, line, glow) behind, `q.fig` is the photo itself: never redraw or filter the front figure, faces must stay as photographed. Check a new look on a photo cut on one side, one cut on both sides, and a wide group.
- **People studio** (v297, `designer/js/people-studio.js` + `figures.js` + `pro-worker.js`): one photo, seven tools, a strip of versions. `F.splitAll` gives every person a layer: SlimSAM says who (its raw answers), the people finder gives the outline, and one label map gives each pixel one owner, grown slowly over changes of colour so borders fall on the clothes. A split layer has `of` (its photo's id): `E.order` never lets it go behind that photo. A layer is edited on a plain wall and cut out again (`F.keepHollow`).
- **Several photos in the people studio** (v297): `TZ.openPeople([{src, id, done, lift}])`, any number (v298). Only the open photo and the ones being worked on are canvases; `pack()` turns the rest into files (`v.b`), `get(v)` brings one back. Photos are added from inside (`TZ.ui.studioFiles/studioHost/studioRest`). A used-up allowance stops the batch at once and the rest stay ticked. What belongs to one photo is listed in `OWN` and swapped by `use(i)`; the tool, the words and the sliders are shared. `batch()` runs one edit on every ticked photo (`group()` decides): AI edits side by side (`TZ.host.lanes()`, 6), device edits one at a time; a failed photo stays ticked and the rest are unticked, so one more tap repeats only the failed ones. Uploaded photos after the first get a page each. Words edit and erase are for the open photo only; separate and widen work on all the ticked ones (v298).
- **Speed of a look** (v297): the people studio sends 1536 px, 1280 with the "מהיר יותר" tick (`p._L`; off since v298, the owner saw soft pictures), the body check starts beside the face work (`im.aiBody`) and is dropped after 9 s, and `TZ.host.warm()` loads the face model when the window opens. The server's own drawing time is the floor.
- **Looks** (v297): all 130 in `designer/js/figure-looks.js` (`window.FIGURE_LOOKS`), loaded by the big editor and by `studio.html`: the AI tab and the workspace show them as `FS.AI_FIGURES`, a fold per group (`FS.AI_FIGURE_CATS`). A card shows a colour gradient until its id is in `F.PICS` with `people/looks/<id>.webp`.
- **Saving from the people studio** (v298, tool `save`): to the device (a folder, a file each; else the share sheet or a ZIP), to Optimus (`TZ.host.take`, `photo: 1`), or into the design; the last version or every one. Always the full size. `TZ.host.photo(id, max, true)` gives the photo itself: the page rendered at print size has 590 px for a 5 cm magnet, which looked blurred.
- **Seconds** (v298): `FS.busy` and the studio's `wait()` show the time in the middle of the screen.
- **Blurred background**: `plate()` fills the people's places before blurring; a blur of the whole photo left a dark halo round everybody.
- Erase: `wall()` first (a plain studio wall is continued by a formula, no engine), LaMa otherwise. LaMa leaves a smear where a whole group stood in front of a busy hall; the AI finish is for that.
- **Hands** (`js/bodies.js`, v297): the vision AI lists each hand with its shoulder; the same shoulder twice, or a hand of nobody, turns the answer down (`bad-body`). Do not use its own "looks wrong" opinion, it flags good pictures. MediaPipe's hand and pose models were tried and miss half the hands in a hug.

## v299: sorting by the eyes (`js/eye-sort.js`)
- **Automatic:** photos loaded together (`photos-added` with `files: true`, 2 or more) are checked, and the ones where someone in front has closed eyes or does not look at the camera leave the program. A single photo, a finished design (`p.collage`) and photos that customers sent are not touched. Off with the tick in the window (`fs-eye-sort` = 0).
- **How:** `FS.findFaces`, each face cut from the original, 478 points for the head and the iris, and OCEC (`models/ocec-eyes.onnx`) for open or closed. A camera look is `gx = -0.005 * yaw`. What is not clearly good gets a second look (closer, mirrored). It goes out only when neither look found it good; a doubt stays and waits in the window.
- **Never lost:** files on the computer are untouched, and `FS.eyeSortOpen()` brings photos back until the program is closed. When the model does not load, nothing goes out.
- **Measured** on AI-made people: closed 59 of 60 out and 1 in doubt; open 57 of 62 stayed, 3 out (they do look away) and 2 in doubt. OCEC was trained on that same set, so real event photos may do a little worse.
- `copies.js` waits while the sorting runs, and trusts `p.eyeSort === 'good'` over its own closed-eyes guess.

## v305: what the live night check of the people studio found (Jan 1)
- 40 live pictures on AI-made people. Looks that passed took 11-18 s (server 4-8 s a drawing), 42 s with three drawings; four photos together 30 s.
- `js/ai.js` `sure()`: a face under 0.82 is checked by the landmarks and the face/hair mask. A bouquet, folded hands and flying hair were counted as people, so good answers were turned down. 44 real faces in 7 group pictures: none dropped.
- `js/bodies.js`: "person 3 right" is a place, not a right hand; a picture is turned down only when two looks agree. **Do not reword the question**: two clearer wordings missed every picture with a pasted extra hand (0 of 16), the present one caught all (24 of 24).
- `FS.lookWords` asks for an empty place behind the people (passers-by were counted as added people).
- Card pictures: `FIGURE_LOOKS.pics` + `designer/people/looks/<id>.webp` + sw.js. 12 of 130 so far, cut from sheets of six by flux-2-klein-4b. When the server falls to flux-1-schnell the sheets are broken: do not use them.
- Still open: groups of three (the test photo itself has an impossible hand), words edit and AI erase did not give a live result.

## v306: the living look (`css/vivid.css`, `js/vivid.js`, `media/home/`)
- Home: nine picture tiles (js/home.js ORDER); magnets and AI are 2×2; the AI tile wipes source → three looks → source (20 s). `FS.homeIn` deals the tiles after the opening film. Icons: `FS.modeIcon`.
- Tabs: one colour each through `--t` (`[data-v]`, `[data-tab]`, `[data-go]`); a new tab gets its colour there. The workspace tints itself with `--vt`.
- Examples: `FS.lookPic(v)` on every 130-look button, `#mt-exrow` at the top of the AI tab, pictures first in the people studio. Light mode and reduced motion drop the movement only.
- `.mt-ai` needs `grid-auto-rows: max-content`: without it a card with a scrolling row is squeezed.

## v307: the look of the big editor (`designer/css/stage.css`, over app.css)
- Dark plum frame (`#top`, `#rail`, `#ps header/nav`), one colour per tool (`body[data-tool]` sets `--t`), a neutral dotted table. app.css keeps the structure.
- Home: `wall()` (templates drifting behind the title, every column twice), details band, sizes with a real template inside (`data-ex`), `peopleBand()` (the looks that have a picture), templates, and the AI pages folded (`.lks.shut`).
- `shoot()` keeps one promise per template, so the same drawing is never made twice. `calm()` copies Optimus's light mode: no movement.

## v308: living photos from the phone (relay `animate` jobs)
- A phone cannot run Wan2GP. `FS.wanRemote` (js/ai-relay.js) has the same status / run / cancel as `FSDesktop.wan`; clip/js/host.js hands it to the film as `program` with `remote: true`. The installed program takes the jobs in `serveWan()`.
- Server: cloudflare/src/relay.mjs. `kinds` in relay-take keeps programs before v308 on pictures only. A clip stays until `relay-drop`, up to 3 hours, so closing the phone loses nothing (`pending()`, `fs-wan-jobs`).
- The film's source is event-video/ in project-2026-01-19: the same change is made there.

## v310: the owner chooses what is shown
- `FS.home.choose()` (js/home.js): home button "מה מופיע כאן" and the first item in settings. Hidden modes and workspace tabs are a list in localStorage `fs-hide` (tabs as `t-edit`, `t-design`, `t-customers`, `t-hub`). Only hiding, per device; photos, print and settings cannot be hidden. A new mode goes in MODES + ORDER, a new workspace tab in TABS.

## v311: open tabs that keep running (js/tabs.js, css/tabs.css)
- A bar at the bottom lists what is open: the workspace, the big editor, the film, strips, QR. Nothing is closed when the owner moves: the two frames are only hidden, strips and QR are `FS.win(key, title, html, again)` windows and no longer dialogs. The booth is not a tab.
- `FS.busy` is wrapped there: it times the work in the workspace, and a note (`#fs-took`) says how long it took, with the average for a photo when the message has "x מתוך y". The film and the editor are read from their own pages twice a second (`clipBusy()` in clip/js/main.js).
- `FS.whenFree(fn)`: anything that adds pages waits for a run over the photos. A new mode that should stay open gets a row in DEF.
- `--tb` is the height of the bar: a new full-screen layer must leave it free.

## v312: the event film as a commercial, exact living clips, own music (clip/)
- **Style** `P.style`: `'ad'` (new films) or `'fly'` (the older camera between hanging pictures; films without the field). `autoEdit` in ad style uses only people, full screen; a long film of few photos comes back to each, closer.
- **The move** is transition kind 10 (`walk`, `walkl`, `dive`; `stroll()` in shaders.js, 1.8 s). Three layers: the people of A, the people of B, and both places WITHOUT people. `PHOTO` writes the people into alpha (above .6 a person, below .4 the place) when `hasWho`. `js/people.js` makes `m.who` (MODNet + MediaPipe) and `m.place` (push-pull fill) for photos, `m.masks` (8 a second) for clips. A depth map alone cut necks and hair: do not go back to it.
- Motion blur in `stroll` is small on purpose (.0085): more doubles the eyes in every still frame. Petals never fall over a person in ad style (`calm`).
- **Living clips**: FastWan learned 704 on the short side. `animate_wan2gp.py` turns the shape 480x832 into 704x1216 (`SHARP`) and goes back to 480 for the rest of the run when the card is out of memory; `"fast": true` in jobs.json keeps 480. The size on the wire did not change, so the server and older computers need nothing. It ignores a negative prompt (guidance 1), so `EXACT` in live.js says what stays.
- **The check** `lookThrough(m)`: faces gone, added, melted, one eye changed, size; hands by the studio's `FS.checkBodies` when online. Good for 2.4 s or more: the clip is cut there (`m.good`). Less: made again once with `m.calm`, then the photo stays. Measured on 5 good clips (0 refused) and 10 damaged by hand (8 caught; the 2 missed were one slightly twisted eye). Not measured on fresh clips of a real card.
- Enlarging a clip: Catmull-Rom plus the photo's own detail where nothing moved (`living()` in shaders.js).
- **Own music**: on the start screen and first in the music tab; `best()` finds the strongest part, cuts fall on its tempo.

## v313: the installer asks what to install (desktop/parts.js, build/installer.nsh, js/parts.js)
- The installer carries the program without the heavy files of each kind of work (`PARTS` in desktop/scripts/copy-app.mjs: designer 236MB, clip 66, booth 34, guide 42). A page of its own (`fsPickPage`) writes the ticks to parts.ini beside the program; desktop/parts.js copies them to the profile (`%APPDATA%\Frame Studio\parts.ini`), downloads the ticked parts to `parts/files/` (pinned commit on raw.githubusercontent, or Hugging Face; SHA-256 checked; resumes) and main.js serves them before the network. Running the installer again shows the choice of now: that is how to add or remove. An update the program starts (`--updated`) skips the page.
- No parts.ini (an older program that updated, a silent installation) = everything, as before. After that first update the parts are downloaded once.
- js/parts.js (before home.js and local-ai.js) turns a new choice into `fs-hide` and `fs-ai-local-auto`, once per installer run (`fs-parts-stamp`). `FS.home.choose()` is "מה מותקן" in the program: a tick also downloads, no tick also deletes (5 s after the last change).
- A new heavy file: add its folder to `PARTS`, and change the size in the installer's texts (`fsPk_*`, 11 languages). A new mode: `KEYS` in parts.js, `KEYS` and a box in installer.nsh, `HOME` in js/parts.js.
- .github/workflows/desktop-test.yml builds the installer on Windows, clicks through it (test/installer.ps1) and keeps screenshots; it runs on pushes to claude/** too.
- The choice does not make the AI faster (that is the graphics card): it makes the download, the updates and the disk smaller.
- clip/studio.html keeps an early choice: files picked and the build button pressed before main.js has come are used when it does (`early`); `build()` waits for photos and a song that are still being read (`opening`).

## v314: example pictures for 127 of the 130 looks
- `designer/people/looks/<id>.webp` (264x330, AI-made people only), ids in `PICS` of figure-looks.js and in sw.js. The first 18 of `PICS` are the short row in the picture editing view (mate.js). Without one: f23, f67, f128 (writing in the picture, too close to a film hero, loose hands); they keep their sign on two colours.
- How they are made: a new picture on the server starts with flux-1-schnell, which cannot keep a sheet of six. So a good sheet of six AI-made people is *edited* (`restyle`, hd 1536): `fluxModel` klein-9b gives big clean faces, dev follows the words better but small faces come out worse. The model sometimes swaps neighbouring panels: look at every cell before naming it.
