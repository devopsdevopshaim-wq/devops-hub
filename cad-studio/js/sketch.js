/* חרט — עורך שרטוט דו-ממדי (סקיצה): קו/מצולע, מלבן, עיגול, חריץ, עריכה במספרים, ואז שיחול או סיבוב לגוף.
 * צורה שנמצאת בתוך צורה אחרת הופכת לחור. בסיבוב — הציר הוא הקו האנכי x=0.
 */
import { entityPolygon, polyArea } from './model.js';

const TOOLS = [
  ['select', 'בחירה והזזה', 'V'], ['poly', 'קו / מצולע', 'L'], ['rect', 'מלבן', 'R'], ['circle', 'עיגול', 'C'], ['slot', 'חריץ', 'S']
];

export function openSketch(opts = {}) {
  return new Promise((resolve) => {
    const ents = JSON.parse(JSON.stringify(opts.entities || []));
    let mode = opts.mode || 'extrude', value = opts.value ?? (mode === 'revolve' ? 360 : 20), plane = opts.plane || 'front';
    const dlg = document.createElement('dialog');
    dlg.className = 'sketch-dlg';
    dlg.innerHTML = `
      <form method="dialog" class="sk-wrap">
        <header class="sk-head">
          <strong>${opts.title || 'שרטוט חדש'}</strong>
          <div class="sk-tools" role="toolbar" aria-label="כלי שרטוט">
            ${TOOLS.map(([k, l, s]) => `<button type="button" class="tool" data-tool="${k}" title="${l} (${s})">${l}</button>`).join('')}
            <button type="button" class="tool danger" data-act="del" title="מחיקת הצורה שנבחרה (Delete)">מחיקה</button>
            <button type="button" class="tool" data-act="clear">ניקוי</button>
          </div>
          <label class="sk-snap">הצמדה <select data-k="snap"><option value="0.5">0.5</option><option value="1">1</option><option value="5" selected>5</option><option value="10">10</option></select> מ״מ</label>
        </header>
        <div class="sk-body">
          <div class="sk-canvas"><canvas></canvas><div class="sk-coords"></div><div class="sk-hint"></div></div>
          <aside class="sk-side">
            <section>
              <h4>צורות מוכנות</h4>
              <div class="sk-quick">
                <button type="button" data-q="rect">מלבן 100×60</button>
                <button type="button" data-q="circle">עיגול Ø50</button>
                <button type="button" data-q="L">צורת L</button>
                <button type="button" data-q="T">צורת T</button>
                <button type="button" data-q="hex">משושה</button>
                <button type="button" data-q="flange">אוגן עם קדחים</button>
              </div>
            </section>
            <section class="sk-props"><h4>הצורה שנבחרה</h4><div class="sk-fields"><p class="muted">בחרו צורה כדי לערוך את המידות שלה.</p></div></section>
            <section>
              <h4>מה עושים עם השרטוט</h4>
              <div class="seg" role="radiogroup">
                <label><input type="radio" name="skmode" value="extrude" ${mode === 'extrude' ? 'checked' : ''}> שיחול (בליטה ישרה)</label>
                <label><input type="radio" name="skmode" value="revolve" ${mode === 'revolve' ? 'checked' : ''}> סיבוב סביב ציר</label>
              </div>
              <label class="field"><span class="lab-v">עומק שיחול (מ״מ)</span><input type="number" step="any" min="0.1" data-k="value" value="${value}"></label>
              <label class="field plane-f"><span>מישור השרטוט</span><select data-k="plane">
                <option value="front" ${plane === 'front' ? 'selected' : ''}>חזית (XY)</option>
                <option value="top" ${plane === 'top' ? 'selected' : ''}>על (XZ)</option>
                <option value="right" ${plane === 'right' ? 'selected' : ''}>ימין (YZ)</option></select></label>
            </section>
          </aside>
        </div>
        <footer class="sk-foot">
          <span class="sk-msg muted"></span>
          <button type="button" class="btn ghost" data-act="cancel">ביטול</button>
          <button type="button" class="btn primary" data-act="ok">יצירת הגוף</button>
        </footer>
      </form>`;
    document.body.appendChild(dlg);
    const $ = (s) => dlg.querySelector(s);
    const cv = $('canvas'), ctx = cv.getContext('2d');
    let tool = ents.length ? 'select' : 'rect', sel = -1, draft = null, drag = null;
    let scale = 2, ox = 0, oy = 0; // מ״מ → פיקסלים, היסט במסך
    const snap = () => +$('[data-k=snap]').value;
    const S = (v) => Math.round(v / snap()) * snap();

    const resize = () => {
      const r = cv.parentElement.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      cv.width = r.width * dpr; cv.height = r.height * dpr;
      cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!ox && !oy) { ox = r.width / 2; oy = r.height / 2; }
      draw();
    };
    const toW = (px, py) => [(px - ox) / scale, (oy - py) / scale];
    const toS = (x, y) => [ox + x * scale, oy - y * scale];

    const fit = () => {
      const pts = ents.flatMap(entityPolygon);
      const r = cv.getBoundingClientRect();
      if (!pts.length) { scale = 2; ox = r.width / 2; oy = r.height / 2; return draw(); }
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const w = Math.max(...xs) - Math.min(...xs) || 10, h = Math.max(...ys) - Math.min(...ys) || 10;
      scale = Math.min(r.width / w, r.height / h) * 0.7;
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
      ox = r.width / 2 - cx * scale; oy = r.height / 2 + cy * scale;
      draw();
    };

    function gridStep() {
      const target = 40 / scale; // ~40px
      const steps = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
      return steps.find((s) => s >= target) || 1000;
    }
    function draw() {
      const r = cv.getBoundingClientRect();
      ctx.clearRect(0, 0, r.width, r.height);
      ctx.fillStyle = '#fbfcfe'; ctx.fillRect(0, 0, r.width, r.height);
      const st = gridStep();
      const [x0, y1] = toW(0, 0), [x1, y0] = toW(r.width, r.height);
      ctx.lineWidth = 1;
      for (let x = Math.floor(x0 / st) * st; x <= x1; x += st) { const [sx] = toS(x, 0); ctx.strokeStyle = Math.abs(x) < 1e-9 ? '#c33' : (Math.round(x / st) % 5 ? '#eef1f6' : '#dde3ec'); ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, r.height); ctx.stroke(); }
      for (let y = Math.floor(y0 / st) * st; y <= y1; y += st) { const [, sy] = toS(0, y); ctx.strokeStyle = Math.abs(y) < 1e-9 ? '#2a7' : (Math.round(y / st) % 5 ? '#eef1f6' : '#dde3ec'); ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(r.width, sy); ctx.stroke(); }
      if (mode === 'revolve') {
        const [sx] = toS(0, 0);
        ctx.setLineDash([10, 4, 2, 4]); ctx.strokeStyle = '#c33'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, r.height); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#c33'; ctx.font = '12px Heebo, sans-serif'; ctx.fillText('ציר סיבוב', sx + 6, 16);
      }
      ctx.fillStyle = '#7a8699'; ctx.font = '11px IBM Plex Mono, monospace';
      ctx.fillText('רשת: ' + st + ' מ״מ', 10, r.height - 10);
      const polys = ents.map(entityPolygon);
      const holes = polys.map((p, i) => polys.some((q, j) => j !== i && Math.abs(polyArea(q)) > Math.abs(polyArea(p)) && inside(p[0], q)));
      ents.forEach((e, i) => {
        const p = polys[i];
        if (p.length < 2) return;
        ctx.beginPath();
        p.forEach(([x, y], k) => { const [sx, sy] = toS(x, y); k ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); });
        ctx.closePath();
        ctx.fillStyle = holes[i] ? 'rgba(255,255,255,0.9)' : 'rgba(37,99,235,0.10)';
        ctx.fill();
        ctx.lineWidth = i === sel ? 2.6 : 1.6;
        ctx.strokeStyle = i === sel ? '#f2711c' : '#1e3a8a';
        ctx.stroke();
        labelDims(e);
      });
      if (draft) {
        ctx.strokeStyle = '#f2711c'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
        const p = draft.t === 'poly' ? draft.pts.concat(draft.hover ? [draft.hover] : []) : entityPolygon(draft);
        ctx.beginPath();
        p.forEach(([x, y], k) => { const [sx, sy] = toS(x, y); k ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); });
        if (draft.t !== 'poly') ctx.closePath();
        ctx.stroke(); ctx.setLineDash([]);
        if (draft.t === 'poly') draft.pts.forEach(([x, y], k) => { const [sx, sy] = toS(x, y); ctx.fillStyle = k ? '#1e3a8a' : '#f2711c'; ctx.beginPath(); ctx.arc(sx, sy, k ? 3 : 5, 0, 7); ctx.fill(); });
        else labelDims(draft);
        if (draft.t === 'poly' && draft.hover && draft.pts.length) {
          const a = draft.pts[draft.pts.length - 1], b = draft.hover;
          const [sx, sy] = toS((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
          ctx.fillStyle = '#b45309'; ctx.font = '12px IBM Plex Mono, monospace';
          ctx.fillText(Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(1), sx + 6, sy - 6);
        }
      }
      $('.sk-hint').textContent = hintFor();
    }
    function labelDims(e) {
      ctx.fillStyle = '#b45309'; ctx.font = '12px IBM Plex Mono, monospace';
      const t = (s, x, y) => { const [sx, sy] = toS(x, y); ctx.fillText(s, sx, sy); };
      const f = (v) => (+v).toFixed(Math.abs(v - Math.round(v)) < 0.01 ? 0 : 1);
      if (e.t === 'rect') { t(f(Math.abs(e.w)), e.x + e.w / 2 - 6 / scale * 2, Math.min(e.y, e.y + e.h) - 14 / scale); t(f(Math.abs(e.h)), Math.max(e.x, e.x + e.w) + 6 / scale, e.y + e.h / 2); }
      if (e.t === 'circle') t('Ø' + f(e.r * 2), e.x + e.r + 4 / scale, e.y);
      if (e.t === 'slot') t(f(e.l) + ' / R' + f(e.r), e.x - e.l / 2, e.y + e.r + 6 / scale);
    }
    function inside(pt, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c; } return c; }
    function hintFor() {
      if (tool === 'poly') return draft ? 'לחצו להוספת נקודה. לחיצה על הנקודה הראשונה, לחיצה כפולה או Enter סוגרים את הצורה. Esc מבטל.' : 'לחצו כדי להתחיל קו. כל לחיצה מוסיפה פינה.';
      if (tool === 'rect') return 'גררו מפינה לפינה. אחר כך אפשר לתקן את המידות בצד.';
      if (tool === 'circle') return 'לחצו במרכז וגררו לרדיוס.';
      if (tool === 'slot') return 'לחצו במרכז וגררו לאורך החריץ.';
      return 'לחצו על צורה כדי לבחור ולגרור. גלגלת = זום, גרירה בכפתור ימני = הזזת התצוגה.';
    }
    function hit([x, y]) {
      for (let i = ents.length - 1; i >= 0; i--) {
        const p = entityPolygon(ents[i]);
        const tol = 6 / scale;
        for (let k = 0; k < p.length; k++) {
          const [ax, ay] = p[k], [bx, by] = p[(k + 1) % p.length];
          const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
          if (Math.hypot(x - ax - t * dx, y - ay - t * dy) < tol) return i;
        }
      }
      for (let i = ents.length - 1; i >= 0; i--) if (inside([x, y], entityPolygon(ents[i]))) return i;
      return -1;
    }
    function fields() {
      const box = $('.sk-fields');
      const e = ents[sel];
      if (!e) { box.innerHTML = '<p class="muted">בחרו צורה כדי לערוך את המידות שלה.</p>'; return; }
      const num = (k, l, v) => `<label class="field"><span>${l}</span><input type="number" step="any" data-f="${k}" value="${+(+v).toFixed(3)}"></label>`;
      let h = '';
      if (e.t === 'rect') h = num('x', 'X פינה', e.x) + num('y', 'Y פינה', e.y) + num('w', 'רוחב', e.w) + num('h', 'גובה', e.h);
      else if (e.t === 'circle') h = num('x', 'X מרכז', e.x) + num('y', 'Y מרכז', e.y) + num('d', 'קוטר', e.r * 2);
      else if (e.t === 'slot') h = num('x', 'X מרכז', e.x) + num('y', 'Y מרכז', e.y) + num('l', 'אורך בין מרכזים', e.l) + num('d', 'רוחב', e.r * 2);
      else if (e.t === 'poly') h = '<div class="pts">' + e.pts.map((p, i) => `<div class="pt-row"><span>${i + 1}</span><input type="number" step="any" data-p="${i}:0" value="${+p[0].toFixed(3)}" aria-label="X ${i + 1}"><input type="number" step="any" data-p="${i}:1" value="${+p[1].toFixed(3)}" aria-label="Y ${i + 1}"></div>`).join('') + '</div>';
      box.innerHTML = h;
      box.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', () => {
        const v = +inp.value; if (!Number.isFinite(v)) return;
        if (inp.dataset.p) { const [i, k] = inp.dataset.p.split(':').map(Number); e.pts[i][k] = v; }
        else if (inp.dataset.f === 'd') e.r = Math.max(v / 2, 0.01);
        else e[inp.dataset.f] = v;
        draw();
      }));
    }
    const setTool = (t) => { tool = t; draft = null; dlg.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t)); draw(); };
    const closePoly = () => { if (draft && draft.t === 'poly' && draft.pts.length >= 3) { ents.push({ t: 'poly', pts: draft.pts }); sel = ents.length - 1; fields(); } draft = null; draw(); };

    let panning = null;
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (ev) => {
      cv.setPointerCapture(ev.pointerId);
      const r = cv.getBoundingClientRect();
      const px = ev.clientX - r.left, py = ev.clientY - r.top;
      if (ev.button === 2 || ev.button === 1) { panning = [px, py, ox, oy]; return; }
      const [wx, wy] = toW(px, py), p = [S(wx), S(wy)];
      if (tool === 'select') {
        sel = hit([wx, wy]); fields();
        if (sel >= 0) drag = { start: p, orig: JSON.parse(JSON.stringify(ents[sel])) };
        draw(); return;
      }
      if (tool === 'poly') {
        if (!draft) draft = { t: 'poly', pts: [p] };
        else {
          const f = draft.pts[0];
          if (draft.pts.length >= 3 && Math.hypot(f[0] - p[0], f[1] - p[1]) * scale < 10) return closePoly();
          const last = draft.pts[draft.pts.length - 1];
          if (last[0] !== p[0] || last[1] !== p[1]) draft.pts.push(p);
        }
        draw(); return;
      }
      if (tool === 'rect') draft = { t: 'rect', x: p[0], y: p[1], w: 0, h: 0 };
      if (tool === 'circle') draft = { t: 'circle', x: p[0], y: p[1], r: 0 };
      if (tool === 'slot') draft = { t: 'slot', x: p[0], y: p[1], l: 0, r: 5 };
    });
    cv.addEventListener('pointermove', (ev) => {
      const r = cv.getBoundingClientRect();
      const px = ev.clientX - r.left, py = ev.clientY - r.top;
      const [wx, wy] = toW(px, py), p = [S(wx), S(wy)];
      $('.sk-coords').textContent = `X ${p[0]}   Y ${p[1]}`;
      if (panning) { ox = panning[2] + px - panning[0]; oy = panning[3] + py - panning[1]; return draw(); }
      if (drag && sel >= 0) {
        const dx = p[0] - drag.start[0], dy = p[1] - drag.start[1], e = ents[sel], o = drag.orig;
        if (e.t === 'poly') e.pts = o.pts.map(([x, y]) => [x + dx, y + dy]); else { e.x = o.x + dx; e.y = o.y + dy; }
        return draw();
      }
      if (!draft) return;
      if (draft.t === 'poly') draft.hover = p;
      else if (draft.t === 'rect') { draft.w = p[0] - draft.x; draft.h = p[1] - draft.y; }
      else if (draft.t === 'circle') draft.r = Math.hypot(p[0] - draft.x, p[1] - draft.y);
      else if (draft.t === 'slot') { draft.l = Math.abs(p[0] - draft.x) * 2; draft.r = Math.max(snap(), Math.abs(p[1] - draft.y) || draft.l / 6 || 5); }
      draw();
    });
    cv.addEventListener('pointerup', () => {
      panning = null;
      if (drag) { drag = null; fields(); return; }
      if (!draft || draft.t === 'poly') return;
      let ok = false;
      if (draft.t === 'rect' && Math.abs(draft.w) > 0 && Math.abs(draft.h) > 0) {
        if (draft.w < 0) { draft.x += draft.w; draft.w = -draft.w; }
        if (draft.h < 0) { draft.y += draft.h; draft.h = -draft.h; }
        ok = true;
      }
      if (draft.t === 'circle' && draft.r > 0) ok = true;
      if (draft.t === 'slot' && draft.l > 0) ok = true;
      if (ok) { ents.push(draft); sel = ents.length - 1; fields(); }
      draft = null; draw();
    });
    cv.addEventListener('dblclick', () => { if (tool === 'poly') closePoly(); });
    cv.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      const r = cv.getBoundingClientRect();
      const px = ev.clientX - r.left, py = ev.clientY - r.top;
      const [wx, wy] = toW(px, py);
      scale *= ev.deltaY < 0 ? 1.15 : 1 / 1.15;
      scale = Math.max(0.01, Math.min(200, scale));
      ox = px - wx * scale; oy = py + wy * scale;
      draw();
    }, { passive: false });

    const keys = (ev) => {
      if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT') return;
      const k = ev.key.toLowerCase();
      if (k === 'escape') { if (draft) { ev.preventDefault(); draft = null; draw(); } return; }
      if (k === 'enter') { ev.preventDefault(); closePoly(); return; }
      if ((k === 'delete' || k === 'backspace') && sel >= 0) { ents.splice(sel, 1); sel = -1; fields(); draw(); return; }
      const t = TOOLS.find((x) => x[2].toLowerCase() === k);
      if (t) setTool(t[0]);
    };
    dlg.addEventListener('keydown', keys);

    dlg.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
    $('[data-act=del]').addEventListener('click', () => { if (sel >= 0) { ents.splice(sel, 1); sel = -1; fields(); draw(); } });
    $('[data-act=clear]').addEventListener('click', () => { ents.length = 0; sel = -1; fields(); draw(); });
    const QUICK = {
      rect: () => [{ t: 'rect', x: -50, y: -30, w: 100, h: 60 }],
      circle: () => [{ t: 'circle', x: 0, y: 0, r: 25 }],
      L: () => [{ t: 'poly', pts: [[0, 0], [80, 0], [80, 10], [10, 10], [10, 60], [0, 60]] }],
      T: () => [{ t: 'poly', pts: [[-40, 60], [-40, 50], [-6, 50], [-6, 0], [6, 0], [6, 50], [40, 50], [40, 60]] }],
      hex: () => [{ t: 'poly', pts: Array.from({ length: 6 }, (_, i) => [30 * Math.cos(Math.PI / 6 + (i * Math.PI) / 3), 30 * Math.sin(Math.PI / 6 + (i * Math.PI) / 3)]) }],
      flange: () => [{ t: 'circle', x: 0, y: 0, r: 50 }, { t: 'circle', x: 0, y: 0, r: 15 }, ...Array.from({ length: 6 }, (_, i) => ({ t: 'circle', x: 36 * Math.cos((i * Math.PI) / 3), y: 36 * Math.sin((i * Math.PI) / 3), r: 4 }))]
    };
    dlg.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
      let add = QUICK[b.dataset.q]();
      if (mode === 'revolve') add = add.map((e) => (e.t === 'poly' ? { ...e, pts: e.pts.map(([x, y]) => [x + 20, y]) } : { ...e, x: e.x + (e.t === 'rect' ? 70 : 60) }));
      ents.push(...add); sel = ents.length - 1; fields(); fit();
    }));
    const syncMode = () => {
      mode = dlg.querySelector('[name=skmode]:checked').value;
      $('.lab-v').textContent = mode === 'revolve' ? 'זווית סיבוב (מעלות)' : 'עומק שיחול (מ״מ)';
      $('.plane-f').hidden = mode === 'revolve';
      draw();
    };
    dlg.querySelectorAll('[name=skmode]').forEach((r) => r.addEventListener('change', () => {
      syncMode();
      const v = $('[data-k=value]');
      if (mode === 'revolve' && +v.value < 30) v.value = 360;
      if (mode === 'extrude' && +v.value > 200) v.value = 20;
    }));
    $('[data-k=snap]').addEventListener('change', draw);

    const done = (res) => { window.removeEventListener('resize', resize); dlg.close(); dlg.remove(); resolve(res); };
    $('[data-act=cancel]').addEventListener('click', () => done(null));
    dlg.addEventListener('cancel', (e) => { if (draft) { e.preventDefault(); draft = null; draw(); return; } e.preventDefault(); done(null); });
    $('[data-act=ok]').addEventListener('click', () => {
      if (draft && draft.t === 'poly') closePoly();
      if (!ents.length) { $('.sk-msg').textContent = 'השרטוט ריק. ציירו צורה או בחרו צורה מוכנה.'; return; }
      if (mode === 'revolve' && ents.some((e) => entityPolygon(e).some(([x]) => x < -1e-6)) && ents.some((e) => entityPolygon(e).some(([x]) => x > 1e-6))) {
        $('.sk-msg').textContent = 'בסיבוב, הצורה צריכה להיות בצד אחד של הציר (x ≥ 0).'; return;
      }
      done({ entities: ents, mode, value: +$('[data-k=value]').value || (mode === 'revolve' ? 360 : 20), plane: $('[data-k=plane]').value });
    });

    dlg.showModal();
    window.addEventListener('resize', resize);
    requestAnimationFrame(() => { resize(); syncMode(); setTool(tool); if (ents.length) fit(); fields(); });
  });
}
