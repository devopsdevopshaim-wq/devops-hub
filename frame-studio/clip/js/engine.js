// WebGL2 compositor. One engine draws both the preview and the export, so they always match.
import { VERT, PHOTO, SCENE, FINAL } from './shaders.js';
import { ASPECTS, LOOKS, TRANS, WALKS, FX, plateAspect, starts, total } from './model.js';
import { FrameReader, MB, canvasOf, cropFor, focusOf, needsFit } from './media.js';
import { maskAt } from './people.js';
import { fly } from './camera.js';
import { drawText, textKey, layout } from './text.js';

const PLATES = new URL('../assets/plates/', import.meta.url).href;
const plates = new Map();
let codecExt;
async function plate(scene, asp) {        // {meta, track}
  const k = `${scene}_${asp}`;
  if (!plates.has(k)) plates.set(k, (async () => {
    codecExt ??= (await MB.canDecodeVideo('avc').catch(() => false)) ? 'mp4' : 'webm';
    const [meta, blob] = await Promise.all([fetch(PLATES + k + '.json').then((r) => { if (!r.ok) throw new Error('plate'); return r.json(); }), fetch(`${PLATES}${k}.${codecExt}`).then((r) => { if (!r.ok) throw new Error('plate'); return r.blob(); })]);
    const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS }); return { meta, track: await input.getPrimaryVideoTrack() };
  })().catch((e) => { plates.delete(k); throw new Error('סצנת התלת־ממד לא נטענה. בדקו את החיבור לאינטרנט ונסו שוב.'); }));
  return plates.get(k);
}

/** Matrix from screen to the unit square of a photo whose corners (TL, TR, BR, BL) are q. Column-major. */
export function screenToPhoto(q) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, D = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / D, h = (dx1 * sy - sx * dy1) / D, a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
  const A = e - f * h, B = f * g - d, C = d * h - e * g;
  return [A, B, C, c * h - b, a - c * g, b * g - a * h, b * f - c * e, c * d - a * f, a * e - b * d];
}

export class Engine {
  constructor(canvas) {
    this.cv = canvas; const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl) throw new Error('הדפדפן לא תומך ב־WebGL 2. פתחו את האתר ב־Chrome, Edge או Safari עדכני.');
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.pr = { photo: this.prog(PHOTO), scene: this.prog(SCENE), final: this.prog(FINAL) };
    this.tex = new Map(); this.readers = new Map(); this.txt = canvasOf(2, 2); this.tx = this.txt.getContext('2d'); this.tT = this.mk(); this.black = this.mk(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    this.W = this.H = 0; this.fb = [];
  }
  prog(fs) {
    const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, types = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); types[k] = a.type; } return { p, u, types };
  }
  use(pr, vals) {
    const gl = this.gl; gl.useProgram(pr.p); let unit = 0;
    for (const k in vals) { const l = pr.u[k], v = vals[k]; if (!l) continue;
      switch (pr.types[k]) { case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v || this.black); gl.uniform1i(l, unit++); break; case gl.INT: gl.uniform1i(l, v); break; case gl.FLOAT: gl.uniform1f(l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(l, false, v); break; } }
  }
  mk(mip) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; }
  up(t, src, mip) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; }
  /** Texture of a still canvas, uploaded once. */
  still(key, src) { if (!src) return null; let e = this.tex.get(key); if (!e || e.src !== src) { if (e) this.gl.deleteTexture(e.t); e = { t: this.up(this.mk(true), src, true), src }; this.tex.set(key, e); } e.used = this.tick; return e.t; }
  size(W, H) {
    if (W === this.W && H === this.H) return; const gl = this.gl; this.W = W; this.H = H; this.cv.width = W; this.cv.height = H; this.txt.width = W; this.txt.height = H; this.tk = null;
    this.fb.forEach((f) => { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); });
    this.fb = [0, 1].map(() => { const t = this.mk(true); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(W, H))) + 1, gl.RGBA8, W, H); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Which shots are on screen at t. */
  at(P, t) {
    const st = starts(P); let i = st.length - 1; while (i > 0 && st[i] > t + 1e-6) i--; const s = P.shots[i], lt = t - st[i], m = TRANS[s?.trans]?.[1], g = m === 9 ? 2.1 : m === 10 ? 1.8 : m === 8 ? 1.5 : 0, td = s?.trans === 'cut' ? 0 : Math.min(g || .7, s.dur * (g ? .7 : .4), i ? P.shots[i - 1].dur * (g ? .7 : .5) : 0), k = i && td > 0 ? Math.min(1, lt / td) : 1;
    return { i, s, lt, k, prev: k < 1 ? P.shots[i - 1] : null, plt: i ? lt + P.shots[i - 1].dur : 0, td };
  }
  /** Loads the video frames needed at t. Await it, then call draw(t). */
  async prepare(P, media, t) {
    if (!P.shots.length) return; const a = this.at(P, t), need = [[a.s, a.lt]]; if (a.prev) need.push([a.prev, a.plt]); if (a.s.dur - a.lt < .8 && P.shots[a.i + 1]) need.push([P.shots[a.i + 1], 0]);
    await Promise.all(need.map(([s, lt]) => this.load(P, media, s, lt)));
    for (const [id, r] of this.readers) if (!need.some(([s]) => s.id === id)) { r.r?.close(); if (r.m) this.gl.deleteTexture(r.m); this.gl.deleteTexture(r.a); this.gl.deleteTexture(r.b); this.readers.delete(id); }
  }
  async load(P, media, s, lt) {
    if (s.kind === 'photo') return; const gl = this.gl, m = media.get(s.media[0]), key = s.kind === 'scene' ? `${s.scene}_${plateAspect(P.aspect)}` : s.media[0]; let r = this.readers.get(s.id);
    if (r && r.key !== key) { r.r.close(); gl.deleteTexture(r.a); gl.deleteTexture(r.b); this.readers.delete(s.id); r = null; }
    if (!r) { const pl = s.kind === 'scene' ? await plate(s.scene, plateAspect(P.aspect)) : null; if (!pl && !m?.track) return; if (this.readers.has(s.id)) r = this.readers.get(s.id); else { r = { key, pl, r: new FrameReader(pl ? pl.track : m.track), a: this.mk(), b: this.mk(), va: -1, vb: -1 }; this.readers.set(s.id, r); } }
    if (r.pl) {      // stretch the four rendered seconds over the shot, but keep them near natural speed
      const M = r.pl.meta, len = (M.frames - 1) / M.fps, sp = Math.min(1.35, Math.max(.6, len / (s.dur + .35))), f = Math.min(M.frames - 1.001, Math.max(0, lt * sp * M.fps)); r.f = f;
      await r.r.at(Math.floor(f) / M.fps + .002);
      if (r.va !== r.r.v) { this.frame(r.a, r.r.cur); this.frame(r.b, r.r.next || r.r.cur); r.va = r.r.v; }
    } else { const T = m.first + Math.min(m.dur - .04, (s.from || 0) + lt); await r.r.at(T); if (r.va !== r.r.v && r.r.cur) { const q = r.r.cur, k = Math.min(1, 1920 / Math.max(m.w, m.h)); r.c ??= canvasOf(m.w * k, m.h * k); q.draw(r.c.getContext('2d'), 0, 0, r.c.width, r.c.height); this.gl.deleteTexture(r.a); r.a = this.mk(true); this.up(r.a, r.c, true); r.va = r.r.v; r.ok = true; } const k = maskAt(m, T - m.first); if (k && r.k !== k) { r.m ??= this.mk(true); this.up(r.m, k, true); r.k = k; } }
  }
  frame(t, sample) { if (!sample) return; const v = sample.toVideoFrame(); this.up(t, v); v.close(); }

  shot(P, media, s, lt, fb) {
    const gl = this.gl, { W, H } = this, asp = W / H, p = Math.min(1.12, lt / (s.dur || 1)), m = media.get(s.media[0]); gl.bindFramebuffer(gl.FRAMEBUFFER, fb.f); gl.viewport(0, 0, W, H);
    const done = () => { gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb.t); gl.generateMipmap(gl.TEXTURE_2D); };
    if (s.kind === 'scene') {
      const r = this.readers.get(s.id); if (!r?.pl) { gl.clearColor(.05, .05, .07, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
      const M = r.pl.meta, f = r.f, i = Math.floor(f), u = f - i, q0 = M.quads[i], q1 = M.quads[Math.min(i + 1, M.frames - 1)], pa = M.w / M.h, vw = asp > pa ? 1 : asp / pa, vh = asp > pa ? pa / asp : 1, n = M.slots.filter((x) => !x.refl).length, h = [], cr = [], tx = [];
      for (let j = 0; j < 4; j++) { const src = j < n ? j : j === 3 && M.slots[n]?.refl ? n : -1, q = src < 0 ? null : q0[src].map((v, z) => v + (q1[src][z] - v) * u); h.push(...(q ? screenToPhoto(q) : [0, 0, 0, 0, 0, 0, 0, 0, 0])); if (j < 3) { const mm = media.get(s.media[j % s.media.length]); cr.push(...(j < n && mm ? cropFor(mm, M.slots[j].aspect, 1 - .05 * p) : [.5, .5, 1, 1])); tx.push(mm ? this.still(mm.id, mm.src) : null); } else cr.push(0, 0, 0, 0); }
      this.use(this.pr.scene, { flip: 1, plate0: r.a, plate1: r.b, s0: tx[0], s1: tx[1], s2: tx[2], mixP: u, horiz: M.w < M.h ? 1 : 0, view: [(1 - vw) / 2, (1 - vh) / 2, vw, vh], h, cr, n, refl: M.slots[n]?.refl ? 0 : -1 }); done(); return;
    }
    if (!m) { gl.clearColor(.05, .05, .07, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const vid = s.kind === 'clip', r = vid ? this.readers.get(s.id) : null, tex = vid ? (r?.ok ? r.a : this.still(m.id, m.src)) : this.still(m.id, m.src), amt = s.amt ?? 1, fit = s.fit === 'fit' || (s.fit !== 'fill' && needsFit(m, asp)), mo = vid ? 'still' : s.motion;
    const e = p - .12 * Math.sin(p * Math.PI * 2) / Math.PI, k = e * 2 - 1; let z = .93, par = [0, 0, 0], foc = focusOf(m), a = [0, 0];
    if (mo === 'push') { z = 1 - .15 * amt * e; par = [0, .004 * k, -.13 * amt * e]; } else if (mo === 'pull') { z = 1 - .15 * amt * (1 - e); par = [0, 0, -.13 * amt * (1 - e)]; }
    else if (mo === 'left' || mo === 'right') { const d = mo === 'left' ? -1 : 1; z = 1 - .1 * amt; a = [.05 * amt * k * d, 0]; par = [.034 * amt * k * d, 0, -.03]; } else if (mo === 'rise') { z = 1 - .1 * amt; a = [0, -.05 * amt * k]; par = [0, -.034 * amt * k, -.03]; }
    else if (mo === 'orbit') { z = .9; const g = e * Math.PI * 1.5 - .6; par = [.036 * amt * Math.cos(g), .02 * amt * Math.sin(g), -.03]; } else if (mo === 'face') { const q = (m.faces || []).reduce((x, y) => (!x || y.w * y.h > x.w * x.h ? y : x), null); if (q && !m.focus) foc = { x: q.x + q.w / 2, y: q.y + q.h / 2 }; const full = cropFor(m, asp)[3], want = q ? Math.min(.82, Math.max(.42, q.h * 3.1 / full)) : .7; z = want + (1 - want) * .16 * (1 - e); par = [.02 * amt * k, 0, -.06 * e]; } else if (vid) z = P.style === 'ad' ? 1 - .05 * e : 1; else if (mo === 'paint') z = 1 - .07 * e;
    // faces stay in the picture: limit the zoom, then the pan
    const fs = !m.focus && mo !== 'face' && m.faces?.length ? m.faces : null, full = cropFor(m, asp), bx = fs && [Math.min(...fs.map((q) => q.x)), Math.min(...fs.map((q) => q.y)), Math.max(...fs.map((q) => q.x + q.w)), Math.max(...fs.map((q) => q.y + q.h))], mg = .05;
    if (bx) z = Math.max(z, Math.min(1, Math.max((bx[2] - bx[0]) / full[2], (bx[3] - bx[1]) / full[3]) + mg * 2));
    let crop, ft = [0, 0, 0, 0]; const b = m.w / m.h;
    if (fit) { const mw = .93, mh = .8, w = Math.min(mw, mh * b / asp), h = w * asp / b, z2 = mo === 'still' || vid ? 1 : 1 - (1 - Math.max(z, .8)) * .55; crop = [.5 + a[0] * .5 * (1 - z2), .5 + a[1] * .5 * (1 - z2), z2, z2]; if (z2 < 1) { const c = cropFor(m, b, z2, foc); crop[0] = .5 + (c[0] - .5) * e; crop[1] = .5 + (c[1] - .5) * e; } ft = [1, 0, w / 2, h / 2]; }
    else { crop = cropFor(m, asp, z, foc); const lim = (v, w) => Math.min(1 - w / 2, Math.max(w / 2, v)); crop[0] = lim(crop[0] + a[0] * crop[2], crop[2]); crop[1] = lim(crop[1] + a[1] * crop[3], crop[3]);
      if (bx) for (const i of [0, 1]) { const w = crop[2 + i], lo = bx[2 + i] + mg * w - w / 2, hi = bx[i] - mg * w + w / 2; crop[i] = lim(lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, crop[i])), w); } }
    fb.view = fit ? [crop[0], crop[1], crop[2] / (2 * ft[2]), crop[3] / (2 * ft[3])] : crop; par = [par[0] * crop[2] / .6, par[1] * crop[3] / .6, par[2]]; const bg = cropFor(m, asp, .9), dep = !vid && m.depth && !s.flat, src = vid && m.of && media.get(m.of), from = src?.depthReal ? src : null;
    this.use(this.pr.photo, { flip: 1, tex, dep: dep ? this.still(m.id + 'd', m.depth) : from ? this.still(from.id + 'd', from.depth) : null, art: m.art ? this.still(m.id + 'a', m.art) : null, crop, bgCrop: bg, fit: ft, par, hasDepth: dep ? 1 : 0, dcrop: from ? cropFor(from, b) : [0, 0, 0, 0], artMix: mo === 'paint' && m.art ? Math.min(1, Math.max(0, (p - .22) / .5)) : 0, blurAll: 0, tint: 0, W, H, bokeh: dep && m.depthReal ? (s.bokeh ?? .55) : 0, lodMax: Math.log2(Math.max(m.w, m.h)), tintCol: hex(P.pal[0]), who: vid ? r?.m : m.who ? this.still(m.id + 'w', m.who) : null, hasWho: P.style === 'ad' && (vid ? r?.k : m.who) ? 1 : 0,
      smoothUp: vid && r?.ok ? 1 : 0, tsz: [r?.c?.width || 1, r?.c?.height || 1], orig: src ? this.still(src.id, src.src) : null, ocrop: src && !needsFit(src, b) ? cropFor(src, b) : [0, 0, 0, 0], olod: src ? Math.max(0, Math.log2(cropFor(src, b)[2] * src.w / m.w)) : 0 }); done();
  }

  /** How near a point must be to belong to the people of a shot: see the alpha of PHOTO. 0: nobody to cut out. */
  line(media, s) {
    const m = s && s.kind !== 'scene' && !s.flat && media.get(s.media[0]); return m?.who || m?.masks ? .6 : 0;
  }
  /** Both places without their people, and the part of each that the shot shows. */
  places(media, a) {
    const o = { near_: [0, 0, 0, 0] }; [a.prev, a.s].forEach((s, i) => { const m = media.get(s.media[0]), n = this.line(media, s); if (!n || !m.place) return; o.near_[i] = n; o['P' + 'AB'[i]] = this.still(m.id + 'p', m.place); o['v' + 'AB'[i]] = this.fb[i].view; }); return o;
  }
  /** Up to three more pictures of the film, for the gallery the camera flies through. */
  others(P, media, a) {
    const busy = new Set([a.s, a.prev].flatMap((s) => s.media.flatMap((id) => [id, media.get(id)?.of]))), l = [...media.values()].filter((m) => m.kind === 'image' && m.src && !busy.has(m.id)), o = { nE: Math.min(3, l.length), aE: [1, 1, 1] };
    for (let i = 0; i < o.nE; i++) { const m = l[(a.i + i) % l.length]; o['E' + i] = this.still(m.id, m.src); o.aE[i] = m.w / m.h; } return o;
  }

  draw(P, media, t, bpm = 0) {
    const gl = this.gl, { W, H } = this; this.tick = (this.tick || 0) + 1; if (!P.shots.length) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(.05, .05, .07, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const a = this.at(P, t), T = total(P), L = LOOKS[P.look]; if (a.prev) this.shot(P, media, a.prev, a.plt, this.fb[0]); this.shot(P, media, a.s, a.lt, this.fb[1]);
    // the title of the shot; it waits for the camera to arrive
    const wait = a.i && TRANS[a.s.trans]?.[1] >= 8 ? a.td * .7 : 0, tl = a.lt - wait, td = a.s.dur - wait, key = tl >= 0 ? textKey(a.s, tl, td) : ''; let mid = .8, shade = 0;
    if (key) { if (key !== this.tk) { this.L = drawText(this.tx, W, H, a.s, tl, td, P); this.up(this.tT, this.txt); this.tk = key; } mid = this.L.mid; shade = .42 * Math.min(1, tl / .5, (td - tl) / .35); }
    if (this.tex.size > 24) for (const [k, e] of this.tex) if (e.used < this.tick - 200) { gl.deleteTexture(e.t); this.tex.delete(k); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); const beat = L.pulse && bpm ? Math.exp(-((t * bpm / 60) % 1) * 5) : 0, fo = Math.min(1, t / .25 + (a.s.trans === 'cut' ? .35 : 0), (T - t) / .5 + .02);
    this.use(this.pr.final, { flip: 1, A: this.fb[0].t, B: this.fb[1].t, T: this.tT, t, k: a.k, W, H, tr: TRANS[a.s.trans]?.[1] ?? 1, hasText: key ? 1 : 0, line_: P.style === 'ad' ? P.ribbon ?? .8 : 0, sweep: P.style === 'ad' ? 1 : 0, calm: P.style === 'ad' ? 1 : 0, ...(a.k < 1 && WALKS[a.s.trans] ? { ...this.places(media, a), walk: WALKS[a.s.trans] } : {}), shade: Math.max(0, shade), shadeY: mid, fade: Math.max(0, fo), beat, seed: 3.7, fxAmt: P.fxAmt, fx: FX[P.fx][1], look1: L.a, look2: L.b, pal: P.pal.flatMap(hex), glow: L.glow, leak: L.leak, ...(a.k < 1 && TRANS[a.s.trans]?.[1] === 9 ? { ...fly(a.s.trans, a.k, W / H, Math.min(.03, .02 / a.td)), ...this.others(P, media, a), relA: a.prev?.kind === 'photo' ? .26 : .1, relB: a.s.kind === 'photo' ? .26 : .1 } : {}), grain: L.grain, vig: L.vig, bars: 0 });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  close() { for (const r of this.readers.values()) r.r?.close(); this.readers.clear(); }
}
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export function outSize(P, short = 1080) { const [w, h] = ASPECTS[P.aspect], k = short / 1080; return [Math.round(w * k / 2) * 2, Math.round(h * k / 2) * 2]; }
export { layout };
