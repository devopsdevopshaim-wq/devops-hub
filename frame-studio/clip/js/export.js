// Writes the video file in the browser: frame by frame, so nothing is dropped even on a slow device.
import { MB } from './media.js';
import { Engine, outSize } from './engine.js';
import { total } from './model.js';
import { mix, musicOf } from './audio.js';

let aacTried;
async function audioCodec(wantMp4) {
  if (await MB.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 })) return 'aac';
  if (wantMp4) { aacTried ??= import('../vendor/mediabunny-aac-encoder.min.mjs').then((m) => m.registerAacEncoder()).catch(() => null); await aacTried; if (await MB.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 })) return 'aac'; }
  return (await MB.canEncodeAudio('opus')) ? 'opus' : null;
}
async function open(w, h, audio, fps) {
  if (!('VideoEncoder' in window)) throw new Error('הדפדפן לא תומך ביצירת וידאו. עדכנו את Chrome, Edge או Safari (גרסה 16.4 ומעלה) ונסו שוב.');
  const v = await MB.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1', 'vp8'], { width: w, height: h, bitrate: 8e6 }); if (!v) throw new Error('הדפדפן לא מצליח לקודד וידאו בגודל הזה. נסו איכות 720.');
  const mp4 = v !== 'vp8', a = audio ? await audioCodec(mp4) : null, target = new MB.BufferTarget(), out = new MB.Output({ format: mp4 ? new MB.Mp4OutputFormat({ fastStart: 'in-memory' }) : new MB.WebMOutputFormat(), target });
  return { v, a, mp4, target, out, bitrate: Math.round(w * h * fps * (v === 'avc' ? .16 : .1)) };
}
const pcm = (buf, a, b) => { const n = b - a, o = new AudioBuffer({ length: n, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate }); for (let c = 0; c < buf.numberOfChannels; c++) o.copyToChannel(buf.getChannelData(c).subarray(a, b), c); return o; };
async function addAudio(src, buf, stop) { const step = buf.sampleRate; for (let i = 0; i < buf.length; i += step) { if (stop?.aborted) return; await src.add(pcm(buf, i, Math.min(buf.length, i + step))); } src.close(); }

/** Renders project P to a file. onProgress(0..1). */
export async function exportVideo(P, media, { short = 1080, fps = 30, onProgress, signal } = {}) {
  const [W, H] = outSize(P, short), T = total(P), cv = document.createElement('canvas'), en = new Engine(cv); en.size(W, H);
  let o; try {
    await document.fonts.ready; const au = await mix(P, media), mu = await musicOf(P, media); o = await open(W, H, au, fps);
    const vs = new MB.CanvasSource(cv, { codec: o.v, bitrate: o.bitrate, keyFrameInterval: 2 }); o.out.addVideoTrack(vs, { frameRate: fps }); let as = null; if (o.a) { as = new MB.AudioBufferSource({ codec: o.a, bitrate: 192000 }); o.out.addAudioTrack(as); }
    o.out.setMetadataTags?.({ title: P.names || 'סרטון לאירוע' }); await o.out.start(); const N = Math.round(T * fps), ap = as ? addAudio(as, au, signal) : null;
    for (let i = 0; i < N; i++) { if (signal?.aborted) throw new DOMException('stop', 'AbortError'); const t = i / fps; await en.prepare(P, media, t); en.draw(P, media, t, mu?.bpm); await vs.add(t, 1 / fps); if (i % 5 === 0) { onProgress?.(i / N); await new Promise((r) => setTimeout(r)); } else if (!innerWidth) await new Promise((r) => setTimeout(r)); /* behind another tab of Optimus: that tab comes first */ }
    vs.close(); await ap; await o.out.finalize(); onProgress?.(1);
    return { blob: new Blob([o.target.buffer], { type: o.mp4 ? 'video/mp4' : 'video/webm' }), ext: o.mp4 ? 'mp4' : 'webm', codec: o.v, audio: o.a, W, H, dur: N / fps };
  } catch (e) { if (o?.out.state === 'started') await o.out.cancel().catch(() => {}); throw e; } finally { en.close(); en.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

/** Puts a finished clip into a longer event film: at the start, the end, or at a chosen second. */
export async function joinInto(long, clip, { at = 0, maxMinutes = 10, onProgress, signal } = {}) {
  const get = async (blob) => { const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS }), v = await input.getPrimaryVideoTrack(); if (!v || !(await v.canDecode())) throw new Error('הדפדפן לא מצליח לקרוא את הסרטון הזה. המירו אותו ל־MP4 רגיל ונסו שוב.'); const first = await v.getFirstTimestamp(); let audio = null; try { audio = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await blob.arrayBuffer()); } catch { /* no sound */ } return { v, first, dur: (await v.computeDuration()) - first, w: await v.getDisplayWidth(), h: await v.getDisplayHeight(), audio }; };
  const L = await get(long); if (L.dur > maxMinutes * 60) throw new Error(`הסרטון ארוך מ־${maxMinutes} דקות. בדפדפן אפשר לחבר עד האורך הזה; לסרטון ארוך יותר השתמשו ב־Lmovie שעל המחשב.`);
  const C = await get(clip), k = Math.min(1, 1920 / Math.max(L.w, L.h)), W = Math.round(L.w * k / 2) * 2, H = Math.round(L.h * k / 2) * 2, cut = Math.min(L.dur, Math.max(0, at)), T = L.dur + C.dur;
  const seg = [[L, 0, cut, 0], [C, 0, C.dur, cut], [L, cut, L.dur, cut + C.dur]].filter((s) => s[2] - s[1] > .02);
  const oc = new OfflineAudioContext(2, Math.ceil(T * 48000), 48000); let has = false; for (const [m, a, b, t0] of seg) if (m.audio) { has = true; const s = oc.createBufferSource(), g = oc.createGain(), d = Math.min(b, m.audio.duration) - a; if (d <= .02) continue; s.buffer = m.audio; s.connect(g); g.connect(oc.destination); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(1, t0 + .03); g.gain.setValueAtTime(1, Math.max(t0 + .031, t0 + d - .03)); g.gain.linearRampToValueAtTime(0, t0 + d); s.start(t0, a, d); }
  const au = has ? await oc.startRendering() : null, o = await open(W, H, au, 30), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d', { alpha: false }), vs = new MB.CanvasSource(cv, { codec: o.v, bitrate: o.bitrate, keyFrameInterval: 2 }); o.out.addVideoTrack(vs); let as; if (o.a) { as = new MB.AudioBufferSource({ codec: o.a, bitrate: 192000 }); o.out.addAudioTrack(as); }
  await o.out.start(); const ap = as ? addAudio(as, au, signal) : null; let last = -1;
  try { for (const [m, a, b, t0] of seg) { const s = Math.min(W / m.w, H / m.h), w = m.w * s, h = m.h * s, sink = new MB.VideoSampleSink(m.v);
    for await (const f of sink.samples(m.first + a, m.first + b)) { if (signal?.aborted) { f.close(); throw new DOMException('stop', 'AbortError'); } const t = Math.max(t0, t0 + f.timestamp - m.first - a);
      if (t > last + .004) { if (w < W - 1 || h < H - 1) { x.filter = 'blur(28px) brightness(.6)'; const z = Math.max(W / m.w, H / m.h) * 1.1; f.draw(x, (W - m.w * z) / 2, (H - m.h * z) / 2, m.w * z, m.h * z); x.filter = 'none'; } f.draw(x, (W - w) / 2, (H - h) / 2, w, h); await vs.add(t, f.duration || 1 / 30); last = t; onProgress?.(t / T); } f.close(); } }
    vs.close(); await ap; await o.out.finalize(); return { blob: new Blob([o.target.buffer], { type: o.mp4 ? 'video/mp4' : 'video/webm' }), ext: o.mp4 ? 'mp4' : 'webm', W, H, dur: T };
  } catch (e) { if (o.out.state === 'started') await o.out.cancel().catch(() => {}); throw e; }
}
