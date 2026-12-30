#!/usr/bin/env python3
"""Builds n8n/hasadna-hubs.json: the server side of the standalone sites
(finance, marketing, AIA studio, wellness, torah, bills).

The sites run in the browser by themselves. Two things a browser cannot do are done here:
  POST /webhook/hasadna-hubs   (text/plain JSON)
    {action: 'status'}                    -> {ok, ai}
    {action: 'ai', prompt, tag}           -> {ok, text, source}     a text answer from Gemini (free tier)
    {action: 'ai', prompt, image, mime}   -> {ok, text, source}     the same about one picture or PDF (base64, up to ~4MB;
                                                                     the bills site reads a photographed or emailed bill)
    {action: 'ai', tag: 'wiring', prompt, images: [{data, mime}]}
                                          -> {ok, text, source}     a long JSON answer about up to 6 drawing pages
                                                                     (the cabinet-wiring site reads a wiring diagram page by page)
    {action: 'restyle', prompt, image, mime}
                                          -> {ok, image, mime}      one photo redrawn by Gemini's image model in a style
                                                                     (the frame studio: comic, anime, superheroes, animals...)
    {action: 'image', prompt}             -> {ok, image, mime}      a new picture from a description (the frame studio's
                                                                     backgrounds, stickers and frames); same caps as restyle
    {action: 'fetch', url}                -> {ok, status, body}     a GET of an allowed host (market quotes and headlines,
                                                                     which browsers may not read directly)
The Gemini key never lives in the repository: .github/scripts/n8n-deploy.mjs fills it in from the GEMINI_API_KEY secret.
Only the portfolio's own pages may call it, each address is rate limited, and daily caps keep it inside the free tier.

    python3 n8n/build-hubs-workflow.py
"""
import json
import uuid
from pathlib import Path

QUIET = {'executionOrder': 'v1', 'saveDataSuccessExecution': 'none', 'saveDataErrorExecution': 'none', 'saveManualExecutions': False, 'executionTimeout': 120}
NS = 'hasadna-hubs/'
SITE_ORIGIN = 'https://devopsdevopshaim-wq.github.io'
SNIP = Path(__file__).with_name('snippets')
SEC = (SNIP / 'security.js').read_text(encoding='utf-8')


def uid(name):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, NS + name))


def node(name, type_, version, params, pos, **extra):
    n = {'parameters': params, 'id': uid(name), 'name': name, 'type': type_, 'typeVersion': version, 'position': pos}
    n.update(extra)
    return n


SERVE = r"""// The server side of the standalone sites: answers from Gemini (text, or about one picture/PDF), and reads of a few market hosts.
__SEC__

const sd = $getWorkflowStaticData('global');
const now = Date.now();
sweep();
const GEMINI_KEY = '__GEMINI_API_KEY__';
const OPENAI_KEY = '__OPENAI_API_KEY__';
const set = (k) => k && !/^__/.test(k);
const TEXT_MODELS = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
const DAY_CAP = 1200, IP_HOUR = 30, FETCH_HOUR = 240, IMG_DAY = 800, IMG_IP_HOUR = 300;
const IMAGE_MODELS = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview', 'gemini-3-pro-image-preview', 'gemini-2.5-flash-image-preview'];
// the market data the finance site shows; nothing else may be read through here
const HOSTS = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com', 'feeds.finance.yahoo.com', 'www.globes.co.il'];

const out = (body, code = 200) => [{ json: { code, body } }];
const H = this.helpers;
// Workers AI, when this code runs in the Cloudflare Worker (cloudflare/build.mjs passes ENV); n8n has none
const WAI = (typeof ENV !== 'undefined' && ENV && ENV.AI && typeof ENV.AI.run === 'function') ? ENV.AI : null;
// why a Gemini call failed, short and without the key: "429 limit: 0 ..." / "404 models/x is not found"
const why = (e) => {
  let b = e && (e.response && e.response.body || e.cause && e.cause.response && e.cause.response.body);
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (x) { /* keep the text */ } }
  const msg = (b && b.error && b.error.message) || (e && (e.description || e.message)) || String(e);
  const code = (e && (e.httpCode || e.statusCode || (e.response && e.response.status))) || '';
  return (String(code) + ' ' + String(msg)).replace(/AIza[\w-]{20,}/g, '…').replace(/\s+/g, ' ').trim().slice(0, 180);
};
// Gemini refused pictures with this key (no billing yet): skipped for 20 minutes, and at once tried again with another key
const keyMark = (k) => { let h = 7; for (const c of String(k || '')) h = (h * 31 + c.charCodeAt(0)) | 0; return String(h); };
const gemOff = () => !!(sd.gemImgOff && sd.gemImgOff > now - 20 * 60000 && sd.gemImgOffKey === keyMark(GEMINI_KEY));
const failed = (errs) => {
  const all = errs.join(' | ');
  const error = /limit: 0|free[_ ]tier|billing|FreeTier/i.test(all) ? 'no-free-tier' : /quota|exhausted|429|neurons|allocation/i.test(all) ? 'quota' : 'ai-failed';
  return out({ ok: false, error, detail: all.slice(0, 500) }, 502);
};
// the image models this key can use, read from Gemini once every 6 hours (names change); the fixed list is the fallback
async function imageModels() {
  if (sd.imgModels && sd.imgModelsAt > now - 6 * 3600000) return sd.imgModels;
  let found = [];
  try {
    const r = await H.httpRequest({ method: 'GET', url: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', headers: { 'x-goog-api-key': GEMINI_KEY }, json: true, timeout: 10000 });
    found = ((r && r.models) || []).filter((m) => /image/i.test(m.name || '') && !/imagen|veo|tts|embed/i.test(m.name) && (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => String(m.name).replace(/^models\//, ''));
  } catch (e) { /* the fixed list */ }
  const rank = (m) => (IMAGE_MODELS.includes(m) ? 0 : 10) + (/flash/.test(m) ? 0 : 3) + (/preview|exp/.test(m) ? 1 : 0);
  const list = found.length ? found.sort((a, b) => rank(a) - rank(b)).slice(0, 4) : IMAGE_MODELS;
  if (found.length) { sd.imgModels = list; sd.imgModelsAt = now; }
  return list;
}
if (!ORIGIN || !ORIGIN_OK) return out({ ok: false, error: 'forbidden' }, 403);
let b = $json.body || {};
if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { return out({ ok: false, error: 'bad-json' }, 400); } }
const day = new Date(now).toISOString().slice(0, 10);
if (sd.day !== day) { sd.day = day; sd.asked = 0; }

if (b.action === 'status') return out({ ok: true, ai: set(GEMINI_KEY), left: Math.max(0, DAY_CAP - (sd.asked || 0)), imageModels: sd.imgModels || null });
// which picture engines this server has: the studio shows only these in its engine choice (free = Pollinations, always there)
if (b.action === 'engines') return out({ ok: true, engines: { gemini: set(GEMINI_KEY) && !gemOff(), openai: set(OPENAI_KEY), flux: !!WAI && !(sd.fluxOffUntil > Date.now()), free: typeof fetch === 'function', horde: !!((typeof ENV !== 'undefined' && ENV && ENV.AI_HORDE_KEY)) } });

if (b.action === 'fetch') {
  if (!hit('hubs-fetch', ipKey(), FETCH_HOUR, 3600000)) return out({ ok: false, error: 'rate-limited' }, 429);
  let u;
  try { u = new URL(String(b.url || '')); } catch (e) { return out({ ok: false, error: 'bad-url' }, 400); }
  if (u.protocol !== 'https:' || !HOSTS.includes(u.hostname) || u.username || u.password || String(b.url).length > 400) return out({ ok: false, error: 'host-not-allowed' }, 403);
  try {
    const r = await this.helpers.httpRequest({ method: 'GET', url: u.toString(), headers: { 'User-Agent': 'Mozilla/5.0', Accept: '*/*' }, json: false, returnFullResponse: true, ignoreHttpStatusErrors: true, timeout: 12000 });
    const body = typeof r.body === 'string' ? r.body : Buffer.from(r.body || '').toString('utf8');
    return out({ ok: true, status: r.statusCode || 200, body: body.slice(0, 400000) });
  } catch (e) { return out({ ok: false, error: 'fetch-failed' }, 502); }
}

if (b.action === 'ai') {
  if (!hit('hubs-ai-ip', ipKey(), IP_HOUR, 3600000)) return out({ ok: false, error: 'rate-limited' }, 429);
  if (!set(GEMINI_KEY) && !WAI) return out({ ok: false, error: 'no-key' }, 503);
  if ((sd.asked || 0) >= DAY_CAP) return out({ ok: false, error: 'quota' }, 429);
  const prompt = String(b.prompt || '').replace(/\u0000/g, ' ').trim();
  if (!prompt) return out({ ok: false, error: 'empty' }, 400);
  if (prompt.length > 24000) return out({ ok: false, error: 'too-big' }, 413);
  // one picture/PDF (image + mime), or a few drawing pages (images: [{data, mime}]) for the wiring site
  const list = Array.isArray(b.images) ? b.images : b.image ? [{ data: b.image, mime: b.mime }] : [];
  if (list.length > 6) return out({ ok: false, error: 'too-many' }, 413);
  const media = [];
  let total = 0;
  for (const im of list) {
    const mime = String((im && im.mime) || 'image/jpeg').toLowerCase();
    const data = String((im && im.data) || '').replace(/^data:[^,]{0,80},/, '').replace(/\s+/g, '');
    if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(mime)) return out({ ok: false, error: 'bad-image' }, 400);
    total += data.length;
    if (data.length > 5600000 || total > 5600000) return out({ ok: false, error: 'too-big' }, 413);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return out({ ok: false, error: 'bad-image' }, 400);
    media.push({ inline_data: { mime_type: mime, data } });
  }
  // a wiring diagram answers with a long JSON wire list
  const wiring = b.tag === 'wiring';
  const gen = wiring ? { temperature: 0.1, maxOutputTokens: 32768, responseMimeType: 'application/json' } : { temperature: media.length ? 0.1 : 0.7, maxOutputTokens: 4096 };
  sd.asked = (sd.asked || 0) + 1;
  const errs = [];
  for (const m of set(GEMINI_KEY) ? TEXT_MODELS : []) {
    // the whole run must end inside n8n's 120 s limit
    const left = 112000 - (Date.now() - now);
    if (left < 15000) break;
    try {
      const r = await this.helpers.httpRequest({
        method: 'POST',
        url: `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`,
        headers: { 'x-goog-api-key': GEMINI_KEY, 'Content-Type': 'application/json' },
        body: { contents: [{ role: 'user', parts: [...media, { text: prompt }] }], generationConfig: gen },
        json: true,
        timeout: Math.min(wiring ? 105000 : 90000, left)
      });
      const t = r && r.candidates && r.candidates[0] && r.candidates[0].content && (r.candidates[0].content.parts || []).map((p) => p.text || '').join('');
      if (t && t.trim()) return out({ ok: true, text: t.trim(), source: 'Gemini' });
      errs.push(m + ': empty answer');
    } catch (e) { errs.push(m + ': ' + why(e)); }
  }
  // on Cloudflare, when Gemini cannot: Workers AI (a vision model for a picture, Llama 3.3 for text), free up to the daily allowance
  if (WAI && !wiring && media.length <= 1) {
    const plan = media.length
      ? [['@cf/meta/llama-4-scout-17b-16e-instruct', { messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: 'data:' + media[0].inline_data.mime_type + ';base64,' + media[0].inline_data.data } }] }], max_tokens: 2048 }]]
      : [['@cf/meta/llama-3.3-70b-instruct-fp8-fast', { messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }], ['@cf/meta/llama-4-scout-17b-16e-instruct', { messages: [{ role: 'user', content: prompt }], max_tokens: 2048 }]];
    for (const [m, input] of plan) {
      try {
        const r = await WAI.run(m, input);
        const t = r && (typeof r.response === 'string' ? r.response : r.response && JSON.stringify(r.response));
        if (t && t.trim()) return out({ ok: true, text: t.trim(), source: 'Cloudflare', model: m.split('/').pop() });
        errs.push(m.split('/').pop() + ': empty answer');
      } catch (e) { errs.push(m.split('/').pop() + ': ' + why(e)); }
    }
  }
  return failed(errs);
}
if (b.action === 'restyle' || b.action === 'image') {
  const fresh = b.action === 'image';
  // on Cloudflare the worker counts each licence's own allowance first (cloudflare/src/ai-quota.mjs): the owner has no limit
  // here at all, a licence only the hourly one; the shared daily pool is left to callers who are not signed in (and n8n)
  const GATE = (typeof ENV !== 'undefined' && ENV && ENV.AI_GATE) || '';
  if (GATE !== 'owner' && !hit('hubs-img-ip', ipKey(), IMG_IP_HOUR, 3600000)) return out({ ok: false, error: 'rate-limited' }, 429);
  if (!WAI && !set(GEMINI_KEY) && typeof fetch !== 'function') return out({ ok: false, error: 'no-key' }, 503);
  if (sd.imgDay !== day) { sd.imgDay = day; sd.imgs = 0; }
  if (!GATE || GATE === 'anon') { if ((sd.imgs || 0) >= IMG_DAY) return out({ ok: false, error: 'quota' }, 429); }
  const prompt = String(b.prompt || '').replace(/\u0000/g, ' ').trim();
  if (!prompt) return out({ ok: false, error: 'empty' }, 400);
  if (prompt.length > 4000) return out({ ok: false, error: 'too-big' }, 413);   // v210: 4000 (the who-is-who line made 2000 too short)
  const mime = String(b.mime || 'image/jpeg').toLowerCase();
  const data = String(b.image || '').replace(/^data:[^,]{0,80},/, '').replace(/\s+/g, '');
  // the studio may send a big photo for Gemini and a small copy (under 512px) for FLUX
  const small = String(b.small || '').replace(/^data:[^,]{0,80},/, '').replace(/\s+/g, '');
  const fluxData = small && small.length < 1500000 && /^[A-Za-z0-9+/]+={0,2}$/.test(small) ? small : data;
  if (!fresh) {
    if (!/^image\/(jpeg|png|webp)$/.test(mime)) return out({ ok: false, error: 'bad-image' }, 400);
    if (!data || data.length > 5600000) return out({ ok: false, error: data ? 'too-big' : 'bad-image' }, data ? 413 : 400);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return out({ ok: false, error: 'bad-image' }, 400);
  }
  // b.engine picks one engine (gemini / openai / flux / free); empty = each in turn until one answers
  const ENG = String(b.engine || '').toLowerCase();
  if (ENG && !['gemini', 'openai', 'flux', 'free', 'horde'].includes(ENG)) return out({ ok: false, error: 'bad-engine' }, 400);
  const want = (k) => !ENG || ENG === k;
  sd.imgs = (sd.imgs || 0) + 1;
  const errs = [];
  // Gemini first when there is a key (it keeps faces and the scene best); a key with no image allowance is skipped for 6 hours
  if (want('gemini') && set(GEMINI_KEY) && !(ENG !== 'gemini' && gemOff())) {
    const gerrs = [];
    for (const m of await imageModels()) {
      const left = 112000 - (Date.now() - now);
      if (left < 20000) break;
      try {
        const r = await this.helpers.httpRequest({
          method: 'POST',
          url: `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`,
          headers: { 'x-goog-api-key': GEMINI_KEY, 'Content-Type': 'application/json' },
          body: { contents: [{ role: 'user', parts: fresh ? [{ text: prompt }] : [{ inline_data: { mime_type: mime, data } }, { text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } },
          json: true,
          timeout: Math.min(WAI ? 60000 : 100000, left)
        });
        const parts = (r && r.candidates && r.candidates[0] && r.candidates[0].content && r.candidates[0].content.parts) || [];
        const img = parts.map((p) => p.inlineData || p.inline_data).filter((x) => x && x.data)[0];
        if (img) return out({ ok: true, image: img.data, mime: img.mimeType || img.mime_type || 'image/png', source: 'Gemini', model: m });
        gerrs.push(m + ': no picture in the answer ' + parts.map((p) => p.text || '').join(' ').slice(0, 120));
      } catch (e) { gerrs.push(m + ': ' + why(e)); }
    }
    if (gerrs.length && gerrs.every((e) => /limit: 0|free[_ ]tier|billing|FreeTier|PERMISSION_DENIED|403|exceeded your current quota/i.test(e))) { sd.gemImgOff = now; sd.gemImgOffKey = keyMark(GEMINI_KEY); } else if (!gerrs.length) { sd.gemImgOff = 0; }
    errs.push(...gerrs);
  }
  // OpenAI's image model when its key is set (the same model ChatGPT draws with): an edit of the photo, or a new picture
  if (want('openai') && set(OPENAI_KEY) && typeof fetch === 'function' && typeof FormData === 'function') {
    const ow = Number(b.w) || 1024, oh = Number(b.h) || 1024;
    const size = ow > oh * 1.15 ? '1536x1024' : oh > ow * 1.15 ? '1024x1536' : '1024x1024';
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const tm = setTimeout(() => { if (ctl) ctl.abort(); }, Math.max(20000, 110000 - (Date.now() - now)));
    try {
      let res;
      if (fresh) {
        res = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', signal: ctl ? ctl.signal : undefined, headers: { Authorization: 'Bearer ' + OPENAI_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'gpt-image-1', prompt, size, n: 1 }) });
      } else {
        const bin = atob(data), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        const f = new FormData(); f.append('model', 'gpt-image-1'); f.append('prompt', prompt); f.append('size', size); f.append('n', '1');
        f.append('image', new Blob([u], { type: mime }), 'photo.' + (mime.split('/')[1] || 'jpg'));
        res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', signal: ctl ? ctl.signal : undefined, headers: { Authorization: 'Bearer ' + OPENAI_KEY }, body: f });
      }
      const j = await res.json().catch(() => ({}));
      const img = j && j.data && j.data[0] && j.data[0].b64_json;
      if (img) { clearTimeout(tm); return out({ ok: true, image: img, mime: 'image/png', source: 'OpenAI', model: 'gpt-image-1' }); }
      errs.push('gpt-image-1: ' + String(res.status) + ' ' + String((j && j.error && j.error.message) || 'no picture').slice(0, 160));
    } catch (e) { errs.push('gpt-image-1: ' + why(e)); }
    clearTimeout(tm);
  }
  // on Cloudflare (the Worker gives ENV.AI): FLUX models from Workers AI, free up to the daily allowance
  if (want('flux') && WAI) {
    const toB64 = async (r) => {
      if (r && typeof r.image === 'string' && r.image) return r.image;
      let u = null;
      if (r instanceof ArrayBuffer) u = new Uint8Array(r); else if (r instanceof Uint8Array) u = r; else if (r && typeof r.getReader === 'function') u = new Uint8Array(await new Response(r).arrayBuffer());
      if (!u || !u.length) throw new Error('no picture in the answer');
      let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      return btoa(s);
    };
    // the picture is made at most 1024px on its long side: FLUX's cost grows with the pixels, so the free daily allowance
    // makes about three times as many pictures as at 1920px (the studio enlarges the result for print)
    // v234: a sharper picture when the studio asks (b.hd: 1280 or 1536, for print and for groups, where each face got only a few
    // pixels at 1024 and came out smudged); never over 1536
    const FL = Math.max(1024, Math.min(1536, Number(b.hd) || 1024));
    const fk = FL / Math.max(Number(b.w) || FL, Number(b.h) || FL, 1);
    const dim = (v) => Math.max(256, Math.min(FL, Math.round(((Number(v) || FL) * Math.min(1, fk)) / 16) * 16));
    const W = dim(b.w), Hh = dim(b.h);
    const refs = (Array.isArray(b.refs) ? b.refs : []).filter((d) => typeof d === 'string' && d.length > 100 && d.length < 600000 && /^[A-Za-z0-9+/=]+$/.test(d)).slice(0, 3);
    // FLUX.2 takes a multipart form; the photo is input_image_0
    const form = () => {
      const f = new FormData(); f.append('prompt', prompt); f.append('width', String(W)); f.append('height', String(Hh));
      if (!fresh) { const bin = atob(fluxData), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); f.append('input_image_0', new Blob([u], { type: mime }));
        // close-ups of the people's faces (b.refs, JPEG, up to 3): in the whole photo a face has about 130 pixels, too few to draw the same person
        refs.forEach((d, n) => { const rb = atob(d), ru = new Uint8Array(rb.length); for (let i = 0; i < rb.length; i++) ru[i] = rb.charCodeAt(i); f.append('input_image_' + (n + 1), new Blob([ru], { type: 'image/jpeg' })); }); }
      const rq = new Response(f); return { multipart: { body: rq.body, contentType: rq.headers.get('content-type') } };
    };
    const plan = fresh
      ? [['@cf/black-forest-labs/flux-1-schnell', () => ({ prompt, steps: 6 })], ['@cf/black-forest-labs/flux-2-klein-4b', form]]
      : [['@cf/black-forest-labs/flux-2-klein-4b', form], ['@cf/black-forest-labs/flux-2-klein-9b', form], ['@cf/black-forest-labs/flux-2-dev', form]];
    // a chosen FLUX model goes first (fluxModel: klein-4b / klein-9b / dev): "dev" is the big one, the most lifelike on real people
    const fm = { 'klein-4b': 'flux-2-klein-4b', 'klein-9b': 'flux-2-klein-9b', dev: 'flux-2-dev' }[String(b.fluxModel || '')];
    if (fm && !fresh) plan.sort((x, y) => (y[0].endsWith(fm) ? 1 : 0) - (x[0].endsWith(fm) ? 1 : 0));
    for (const [m, input] of plan) {
      try { const img = await toB64(await WAI.run(m, input())); return out({ ok: true, image: img, mime: 'image/jpeg', source: 'Cloudflare', model: m.split('/').pop(), skipped: errs.length ? errs.join(' | ').slice(0, 400) : undefined }); }
      catch (e) { errs.push(m.split('/').pop() + ': ' + why(e)); if (/4006|neurons|allocation/i.test(String(e && e.message || e))) { sd.fluxOffUntil = Date.now() + 20 * 60000; break; }   /* the allowance ran out: 20 minutes, not the whole day (the account is on the paid plan since Nov 18; a free one gets 4006 again and waits again) */ }
    }
  }
  // free and with no daily allowance: Pollinations. A new picture is drawn by FLUX; a photo is edited by Kontext, which reads the
  // photo from a link that lives three minutes on this server (ENV.TMP_PUT, on Cloudflare). POLLINATIONS_TOKEN (free, from
  // enter.pollinations.ai, a key "sk_…") lifts the anonymous speed limit and opens the photo-editing models; without it, what is open
  // anonymously. A new key ("sk_" / "pk_") is sent to the new address gen.pollinations.ai/image/… (as ?key= and Bearer); an old
  // token, or no key, to image.pollinations.ai/prompt/…; when the new address does not answer, the old one is tried.
  if (want('free') && typeof fetch === 'function') {
    const pk = 1024 / Math.max(Number(b.w) || 1024, Number(b.h) || 1024, 1);
    const pd = (v) => Math.max(256, Math.round(((Number(v) || 1024) * Math.min(1, pk)) / 16) * 16);
    const PW = pd(b.w), PH = pd(b.h);
    const put = (typeof ENV !== 'undefined' && ENV && typeof ENV.TMP_PUT === 'function') ? ENV.TMP_PUT : null;
    const PTOK = (typeof ENV !== 'undefined' && ENV && ENV.POLLINATIONS_TOKEN) || '';
    let src = '';
    if (!fresh && put) { try { src = await put(data, mime); } catch (e) { errs.push('tmp: ' + why(e)); } }
    // without a key only some models answer ("isn't part of the Classic API" for the rest): those are remembered for 6 hours and skipped
    // (an old "classic" token does not open them either, so this is remembered with or without POLLINATIONS_TOKEN)
    const keyOnly = sd.polKeyOnly && sd.polKeyOnlyAt > now - 6 * 3600000 ? sd.polKeyOnly : [];
    // a photo edit only with the models that read the photo (kontext, nanobanana, seedream; they want a key with paid credit).
    // gptimage was dropped from edits (16 Nov): it ignored the photo and drew a new picture from the words, with no people.
    const all = fresh ? ['flux', 'turbo'] : src && PTOK ? ['kontext', 'nanobanana', 'seedream'] : [];
    // models that want paid credit with this key ("Insufficient balance", "requires Paid Pollen") are skipped for 12 hours
    const paidOnly = sd.polPaid && sd.polPaidAt > now - 12 * 3600000 ? sd.polPaid : [];
    let tries = all.filter((m) => !keyOnly.includes(m) && !(PTOK && paidOnly.includes(m)));
    // with a key, and every editing model wanting paid credit: the free model without the key, as before the key
    let anon = false;   // (no fallback without the key for edits: the open models do not read the photo)
    let waited = false;
    for (let ti = 0; ti < tries.length; ti++) {
      const model = tries[ti];
      const left = 118000 - (Date.now() - now);
      if (left < 15000) break;
      const q = new URLSearchParams({ width: String(PW), height: String(PH), model, nologo: 'true', private: 'true', enhance: 'false', safe: 'true', seed: String(Math.floor(Math.random() * 1e9)), referrer: 'frame-studio' });
      if (src) q.set('image', src);
      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const tm = setTimeout(() => { if (ctl) ctl.abort(); }, Math.min(left - 5000, 95000));
      try {
        const useKey = PTOK && !anon, newKey = useKey && /^(sk|pk)_/.test(PTOK), enc = encodeURIComponent(prompt.slice(0, 1600)), hdr = { signal: ctl ? ctl.signal : undefined, headers: useKey ? { Authorization: 'Bearer ' + PTOK } : {} };
        let r = null;
        if (newKey) {
          const q2 = new URLSearchParams(q); q2.set('key', PTOK);
          try { r = await fetch('https://gen.pollinations.ai/image/' + enc + '?' + q2.toString(), hdr); } catch (e) { r = null; errs.push('pollinations gen: ' + why(e)); }
          if (r && (r.status === 404 || r.status >= 500)) { errs.push('pollinations gen ' + model + ': ' + r.status); r = null; }
        }
        if (!r) r = await fetch('https://image.pollinations.ai/prompt/' + enc + '?' + q.toString(), hdr);
        const ct = (r.headers.get('content-type') || '').split(';')[0];
        if (r.ok && /^image\//.test(ct)) {
          const u = new Uint8Array(await r.arrayBuffer());
          if (u.length > 4000) {
            clearTimeout(tm);
            let s2 = ''; for (let i = 0; i < u.length; i += 0x8000) s2 += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
            return out({ ok: true, image: btoa(s2), mime: ct, source: 'Pollinations', model, skipped: errs.length ? errs.join(' | ').slice(0, 400) : undefined });
          }
        }
        const txt = String(await r.text().catch(() => ''));
        if (r.status === 403 && /Classic API|pollen key/i.test(txt)) { sd.polKeyOnly = Array.from(new Set((sd.polKeyOnly || []).concat(model))); sd.polKeyOnlyAt = now; }
        if (useKey && r.status === 402 && /Insufficient balance|Paid Pollen/i.test(txt)) { sd.polPaid = Array.from(new Set((sd.polPaid || []).concat(model))); sd.polPaidAt = now; }
        // the free speed limit (429, or 402 FREE_LIMIT "Retry after Ns"): one wait and the same model again
        const ra = Number((/Retry after (\d+)\s*s/i.exec(txt) || [])[1] || 8);
        if ((r.status === 429 || (r.status === 402 && /FREE_LIMIT/.test(txt))) && !waited && ra <= 50 && 118000 - (Date.now() - now) > (ra + 25) * 1000) { waited = true; clearTimeout(tm); await new Promise((ok) => setTimeout(ok, (ra + 1) * 1000)); ti--; continue; }
        errs.push('pollinations ' + model + (anon ? ' (no key)' : '') + ': ' + r.status + ' ' + txt.slice(0, 100));
      } catch (e) { errs.push('pollinations ' + model + ': ' + why(e)); }
      clearTimeout(tm);
      // the key's models all wanted paid credit: once more, the free model without the key
      // (no fallback without the key: see above)
    }
  }
  // AI Horde (aihorde.net), only when chosen by hand in the engine bar (engine 'horde'): measured 19 Nov, 20 cards for 1051
  // requests in the queue, 3-10 minutes for an SDXL picture with a new key (25 kudos), far too slow to be an automatic fallback.
  // Was meant as the last, free fallback:, a community of volunteers' graphics cards. Free with no allowance, but a queue
  // (seconds to minutes), so only when everything above failed and there is time left; only with the owner's free key
  // (AI_HORDE_KEY: a registered key goes before anonymous requests). The photo is sent for img2img and is not shared.
  const HKEY = (typeof ENV !== 'undefined' && ENV && ENV.AI_HORDE_KEY) || '';
  if (ENG === 'horde' && HKEY && typeof fetch === 'function' && (fresh || data) && Date.now() - now < 60000) {
    const HB = 'https://aihorde.net/api/v2', HH = { apikey: HKEY, 'Client-Agent': 'optimus-frame-studio:1:frame-magnets', 'Content-Type': 'application/json' };
    const hk = 1024 / Math.max(Number(b.w) || 1024, Number(b.h) || 1024, 1);
    const hd = (v) => Math.max(512, Math.min(1024, Math.round(((Number(v) || 1024) * Math.min(1, hk)) / 64) * 64));
    const end = now + 110000;
    let hid = '';
    try {
      const params = { sampler_name: 'k_euler_a', cfg_scale: 6, steps: 24, width: hd(b.w), height: hd(b.h), n: 1, karras: true };
      if (!fresh) params.denoising_strength = 0.55;
      const body = { prompt: prompt.slice(0, 900) + ' ### deformed, extra people, extra fingers, blurry, text, watermark', params, nsfw: false, censor_nsfw: true, r2: true, shared: false, models: (sd.hordeModels && sd.hordeModelsAt > now - 6 * 3600000) ? sd.hordeModels : ['AlbedoBase XL (SDXL)'] };
      if (!fresh) { body.source_image = data; body.source_processing = 'img2img'; }
      let r; try { r = await fetch(HB + '/generate/async', { method: 'POST', headers: HH, body: JSON.stringify(body) }); } catch (x) { throw new Error('horde send: ' + why(x) + (x && x.cause ? ' ' + String(x.cause.code || x.cause.message || '') : '')); }
      let j = await r.json().catch(() => ({}));
      // a model that has no workers now: any SDXL model that has (asked once, kept for 6 hours)
      if (!j.id && /model|worker/i.test(String(j.message || ''))) {
        const ms = await (await fetch(HB + '/status/models?type=image', { headers: HH })).json().catch(() => []);
        const xl = (Array.isArray(ms) ? ms : []).filter((m) => /XL|SDXL/i.test(m.name) && m.count > 0).sort((a, z) => z.count - a.count).slice(0, 3).map((m) => m.name);
        if (xl.length) { sd.hordeModels = xl; sd.hordeModelsAt = now; body.models = xl; r = await fetch(HB + '/generate/async', { method: 'POST', headers: HH, body: JSON.stringify(body) }); j = await r.json().catch(() => ({})); }
      }
      if (!j.id) throw new Error(r.status + ' ' + String(j.message || '').slice(0, 120));
      hid = j.id;
      // the queue is asked every 3 s; a dropped connection on the way is only skipped (6 in a row end it)
      let done = false, drops = 0;
      while (!done && Date.now() < end - 4000) {
        await new Promise((ok) => setTimeout(ok, 3000));
        let c = {};
        try { c = await (await fetch(HB + '/generate/check/' + hid, { headers: HH })).json(); drops = 0; } catch (x) { if (++drops >= 6) throw new Error('horde: connection lost while waiting'); continue; }
        if (c.faulted || c.is_possible === false) throw new Error('horde: ' + (c.faulted ? 'faulted' : 'no worker can do it'));
        done = !!c.done;
      }
      if (!done) throw new Error('horde: still waiting in the queue');
      let st = {};
      for (let k = 0; k < 3 && !(st.generations && st.generations.length); k++) {
        try { st = await (await fetch(HB + '/generate/status/' + hid, { headers: HH })).json(); } catch (x) { await new Promise((ok) => setTimeout(ok, 1500)); }
      }
      const g = (st.generations || [])[0]; hid = '';
      if (!g || !g.img || g.censored) throw new Error('horde: ' + (g && g.censored ? 'censored' : 'no image'));
      let b64 = g.img, mt = 'image/webp';
      if (/^https:\/\//.test(g.img)) {
        let ir = null; for (let k = 0; k < 3 && !(ir && ir.ok); k++) { try { ir = await fetch(g.img); } catch (x) { await new Promise((ok) => setTimeout(ok, 1500)); } }
        if (!ir || !ir.ok) throw new Error('horde: the picture could not be fetched'); mt = (ir.headers.get('content-type') || 'image/webp').split(';')[0];
        const u = new Uint8Array(await ir.arrayBuffer()); let s2 = ''; for (let i = 0; i < u.length; i += 0x8000) s2 += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); b64 = btoa(s2);
      }
      return out({ ok: true, image: b64, mime: mt, source: 'AI Horde', model: g.model || 'horde', skipped: errs.length ? errs.join(' | ').slice(0, 400) : undefined });
    } catch (e) {
      errs.push('horde: ' + why(e));
      // a request still in the queue is taken back, so it does not use the volunteers' cards for nothing
      if (hid) { try { await fetch(HB + '/generate/status/' + hid, { method: 'DELETE', headers: HH }); } catch (x) { /* gone */ } }
    }
  }
  if (ENG && !errs.length) return out({ ok: false, error: 'engine-off', detail: ENG }, 503);
  return failed(errs);
}
return out({ ok: false, error: 'unknown-action' }, 400);
"""

X, Y = 0, 0
nodes = [
    node('Note · Hubs', 'n8n-nodes-base.stickyNote', 1, {
        'content': '## השרת של חמשת האתרים העצמאיים\n`POST /webhook/hasadna-hubs` — עונה בטקסט מ־Gemini (חינם), קורא תכניות חיווט לארון־פלאן, וקורא נתוני שוק מכמה אתרים מותרים.\n\n'
                   'המפתח נכנס אוטומטית מהסוד GEMINI_API_KEY ב־GitHub. יש תקרה יומית ומגבלה לכל כתובת.',
        'height': 220, 'width': 460, 'color': 6}, [X - 500, Y - 180]),
    node('Hubs · Webhook', 'n8n-nodes-base.webhook', 2,
         {'httpMethod': 'POST', 'path': 'hasadna-hubs', 'responseMode': 'responseNode', 'options': {}},
         [X, Y], webhookId=uid('hasadna-hubs')),
    node('Hubs · Serve', 'n8n-nodes-base.code', 2, {'jsCode': SERVE.replace('__SEC__', SEC)}, [X + 240, Y]),
    node('Hubs · Respond', 'n8n-nodes-base.respondToWebhook', 1.1,
         {'respondWith': 'json', 'responseBody': '={{ JSON.stringify($json.body) }}',
          'options': {'responseCode': '={{ $json.code || 200 }}',
                      'responseHeaders': {'entries': [
                          {'name': 'Access-Control-Allow-Origin', 'value': SITE_ORIGIN},
                          {'name': 'Vary', 'value': 'Origin'},
                          {'name': 'X-Content-Type-Options', 'value': 'nosniff'},
                          {'name': 'Cache-Control', 'value': 'no-store'}]}}},
         [X + 480, Y]),
]
connections = {
    'Hubs · Webhook': {'main': [[{'node': 'Hubs · Serve', 'type': 'main', 'index': 0}]]},
    'Hubs · Serve': {'main': [[{'node': 'Hubs · Respond', 'type': 'main', 'index': 0}]]},
}
wf = {'name': 'SPIDER · השרת של האתרים העצמאיים', 'nodes': nodes, 'connections': connections,
      'active': False, 'settings': QUIET, 'pinData': {},
      'meta': {'templateCredsSetupCompleted': False}, 'tags': []}
out = Path(__file__).with_name('hasadna-hubs.json')
out.write_text(json.dumps(wf, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print('wrote', out, len(nodes), 'nodes')
