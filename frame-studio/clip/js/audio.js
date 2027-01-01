// The soundtrack: music, sound of the clips, and soft effects on the cuts. Rendered once, used by preview and export.
import { starts, total, TRANS } from './model.js';
const SR = 48000, MUSIC = new URL('../assets/music/', import.meta.url).href;
let list; const bufs = new Map();
export const musicList = async () => (list ??= await fetch(MUSIC + 'music.json').then((r) => r.json()));
export async function musicOf(P, media) {
  if (P.music === 'none') return null;
  const own = media.get(P.music); if (own?.kind === 'audio') return own;
  const it = (await musicList()).find((x) => x.id === P.music); if (!it) return null;
  if (!bufs.has(it.id)) bufs.set(it.id, fetch(MUSIC + it.id + '.m4a').then((r) => r.arrayBuffer()).then((b) => new OfflineAudioContext(2, 1, SR).decodeAudioData(b)).catch(() => { bufs.delete(it.id); return null; }));
  return { ...it, audio: await bufs.get(it.id) };
}
export async function mix(P, media) {
  const T = total(P); if (!T) return null; const oc = new OfflineAudioContext(2, Math.ceil(T * SR), SR), lim = oc.createDynamicsCompressor(); lim.threshold.value = -4; lim.ratio.value = 12; lim.attack.value = .003; lim.connect(oc.destination);
  const st = starts(P), mu = await musicOf(P, media), g = oc.createGain(); g.connect(lim); g.gain.setValueAtTime(P.musicVol, 0);
  if (mu?.audio) { const D = mu.audio.duration, off = Math.min(P.musicFrom || 0, Math.max(0, D - 1)), bar = 240 / (mu.bpm || 100);
    // longer than the song: go back to its start on a whole bar, before the quiet ending, so the beat never stops
    const body = D - off >= T ? T : Math.max(bar, Math.floor((D - off - 3) / bar) * bar), x = .04; for (let a = 0; a < T; a += body) { const s = oc.createBufferSource(), v = oc.createGain(), last = a + body >= T; s.buffer = mu.audio; s.connect(v); v.connect(g); v.gain.setValueAtTime(a ? 0 : 1, a); if (a) v.gain.linearRampToValueAtTime(1, a + x); if (!last) { v.gain.setValueAtTime(1, a + body); v.gain.linearRampToValueAtTime(0, a + body + x); } s.start(a, off); if (!last) s.stop(a + body + x); }
    g.gain.setValueAtTime(P.musicVol, Math.max(0, T - 1.4)); g.gain.linearRampToValueAtTime(0, T); }
  P.shots.forEach((s, i) => { const m = media.get(s.media[0]); if (s.kind !== 'clip' || !m?.audio || s.mute || P.clipVol <= 0) return;
    const b = oc.createBufferSource(), c = oc.createGain(), a = st[i], d = Math.min(s.dur, m.audio.duration - (s.from || 0)); if (d <= .05) return; b.buffer = m.audio; b.connect(c); c.connect(lim); c.gain.setValueAtTime(0, a); c.gain.linearRampToValueAtTime(P.clipVol * 1.3, a + .15); c.gain.setValueAtTime(P.clipVol * 1.3, Math.max(a + .16, a + d - .2)); c.gain.linearRampToValueAtTime(0, a + d); b.start(a, s.from || 0, d);
    if (mu?.audio && a + d < T - 1.5) { const lo = P.musicVol * (1 - .6 * Math.min(1, P.clipVol)); g.gain.setValueAtTime(P.musicVol, Math.max(0, a - .2)); g.gain.linearRampToValueAtTime(lo, a + .15); g.gain.setValueAtTime(lo, Math.max(a + .16, a + d - .15)); g.gain.linearRampToValueAtTime(P.musicVol, a + d + .3); } });
  if (P.sfx) { const n = oc.createBuffer(2, SR, SR); for (let c = 0; c < 2; c++) { const d = n.getChannelData(c); for (let i = 0; i < SR; i++) d[i] = Math.random() * 2 - 1; }
    P.shots.forEach((s, i) => { if (!i || !['zoom', 'slide', 'flash', 'iris'].includes(s.trans)) return; const t = Math.max(0, st[i] - .12), b = oc.createBufferSource(), f = oc.createBiquadFilter(), v = oc.createGain(); b.buffer = n; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(3600, t + .28); f.frequency.exponentialRampToValueAtTime(500, t + .6); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(.13, t + .25); v.gain.exponentialRampToValueAtTime(.0001, t + .62); b.connect(f); f.connect(v); v.connect(lim); b.start(t, 0, .65); });
    // the air around a flying camera: low and soft, loudest half way, where the camera is fastest
    P.shots.forEach((s, i) => { if (!i || !(TRANS[s.trans]?.[1] >= 8)) return; const t = st[i], d = Math.min(TRANS[s.trans][1] === 9 ? 2.1 : TRANS[s.trans][1] === 10 ? 1.8 : 1.5, s.dur * .7, P.shots[i - 1].dur * .7), b = oc.createBufferSource(), f = oc.createBiquadFilter(), v = oc.createGain(); b.buffer = n; b.loop = true; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(140, t); f.frequency.exponentialRampToValueAtTime(1100, t + d * .5); f.frequency.exponentialRampToValueAtTime(180, t + d); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(.32, t + d * .5); v.gain.exponentialRampToValueAtTime(.0001, t + d); b.connect(f); f.connect(v); v.connect(lim); b.start(t); b.stop(t + d); }); }
  return oc.startRendering();
}
/** Tempo of a song the user brings: autocorrelation of the onset strength. */
export function tempo(buf) {
  const d = buf.getChannelData(0), hop = 512, n = Math.min(Math.floor(d.length / hop), Math.floor(60 * buf.sampleRate / hop)), e = new Float32Array(n); let prev = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < hop; j += 2) { const q = d[i * hop + j] - (d[i * hop + j - 2] || 0) * .9; s += q * q; } const l = Math.log(1e-6 + s); e[i] = Math.max(0, l - prev); prev = l; }
  const fr = buf.sampleRate / hop; let best = 100, bv = -1; for (let bpm = 70; bpm <= 150; bpm += .5) { const lag = fr * 60 / bpm; let s = 0; for (let i = 0; i + lag * 2 + 1 < n; i++) { const a = i + lag, k = Math.floor(a), u = a - k; s += e[i] * (e[k] * (1 - u) + e[k + 1] * u) + .5 * e[i] * e[Math.round(i + lag * 2)]; } s *= Math.exp(-.5 * (Math.log2(bpm / 105) / .6) ** 2); if (s > bv) { bv = s; best = bpm; } } return best;
}
/** Where the strongest part of a song starts, for a film of len seconds: on a whole bar, never so late that the song ends first. */
export function best(buf, len) {
  const d = buf.getChannelData(0), sr = buf.sampleRate, n = Math.floor(buf.duration), L = Math.round(len); if (n < L + 8) return 0; const e = []; for (let i = 0; i < n; i++) { let s = 0; for (let j = i * sr | 0, z = Math.min(d.length, (i + 1) * sr | 0); j < z; j += 16) s += d[j] * d[j]; e.push(Math.sqrt(s)); }
  let sum = 0, top = -1, at = 0; for (let i = 0; i < L; i++) sum += e[i]; for (let i = 0; i + L < n - 3; i++) { const jump = i > 1 ? Math.max(0, (e[i] + e[i + 1]) - (e[i - 1] + e[i - 2])) : 0, v = sum + jump * L * .12 - i * sum * .0006; if (v > top * 1.02) { top = v; at = i; } sum += e[i + L] - e[i]; } return at;
}
