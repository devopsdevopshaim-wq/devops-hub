// Google Gemini API called straight from the browser with the user's own API key
// (kept only in this browser's localStorage). generativelanguage.googleapis.com
// answers browser requests (CORS) when the key is sent in the x-goog-api-key header.
// Images: Gemini image models ("Nano Banana"). Video: Veo via predictLongRunning.
const BASE = 'https://generativelanguage.googleapis.com/v1beta';

// Known models, best first. The list the key can really use is read from ListModels
// (discoverModels) and wins over this one; this is the fallback and the label source.
export const IMAGE_MODELS = [
  ['gemini-2.5-flash-image', 'Nano Banana – Gemini 2.5 Flash Image (יציב, מהיר וזול)'],
  ['gemini-3.1-flash-image-preview', 'Nano Banana 2 – Gemini 3.1 Flash Image (תצוגה מקדימה)'],
  ['gemini-3-pro-image-preview', 'Nano Banana Pro – Gemini 3 Pro Image (איכות מקסימלית)'],
];
export const VIDEO_MODELS = [
  ['veo-3.1-fast-generate-preview', 'Veo 3.1 Fast (מהיר)'],
  ['veo-3.1-generate-preview', 'Veo 3.1 (איכות מלאה)'],
  ['veo-3.0-fast-generate-001', 'Veo 3 Fast'],
  ['veo-3.0-generate-001', 'Veo 3'],
  ['veo-2.0-generate-001', 'Veo 2'],
];
// models that read a floor plan image and return structured JSON
export const PLAN_MODELS = [
  ['gemini-2.5-pro', 'Gemini 2.5 Pro (הכי מדויק לקריאת תוכניות)'],
  ['gemini-3-pro-preview', 'Gemini 3 Pro (תצוגה מקדימה)'],
  ['gemini-2.5-flash', 'Gemini 2.5 Flash (מהיר וזול)'],
  ['gemini-3-flash-preview', 'Gemini 3 Flash (תצוגה מקדימה)'],
];
// aspect ratios Gemini image models accept
export const IMAGE_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];

const LS = 'archi-studio-settings';
export function getSettings() {
  const d = { imageModel: IMAGE_MODELS[0][0], videoModel: VIDEO_MODELS[0][0], planModel: PLAN_MODELS[0][0] };
  try { return { ...d, ...JSON.parse(localStorage.getItem(LS) || '{}') }; } catch { return d; }
}
export function saveSettings(s) { localStorage.setItem(LS, JSON.stringify({ ...getSettings(), ...s })); }
export const hasKey = () => !!getSettings().apiKey;

export class AIError extends Error {
  /**
   * code: short id (nokey, badkey, denied, billing, quota, notfound, busy, blocked, net, timeout, ...)
   * extra: { status, reason, server (Google's own message), retryable, retryAfter (s), action ('settings'|'retry'|'model') }
   */
  constructor(msg, code, extra = {}) { super(msg); this.code = code; Object.assign(this, extra); }
}

function key() {
  const k = getSettings().apiKey;
  if (!k) throw new AIError('חסר מפתח API. הוסיפו מפתח Gemini בהגדרות (חינמי ב־Google AI Studio).', 'nokey', { action: 'settings' });
  return k;
}

// ---- errors: turn Google's error body into a clear Hebrew message, keeping the server's own text
function parseError(status, data, raw) {
  const e = data?.error || {};
  const server = e.message || (raw || '').slice(0, 300) || `HTTP ${status}`;
  const st = e.status || '';
  const details = e.details || [];
  const reason = details.find((d) => d.reason)?.reason || st;
  const retryInfo = details.find((d) => String(d['@type']).endsWith('RetryInfo'));
  const retryAfter = retryInfo?.retryDelay ? Math.ceil(parseFloat(retryInfo.retryDelay)) : undefined;
  const quotaIds = details.flatMap((d) => (d.violations || []).map((v) => v.quotaId || v.quotaMetric || '')).join(' ');
  const x = { status, reason, server };

  if (reason === 'API_KEY_INVALID' || (status === 400 && /api key/i.test(server)))
    return new AIError('מפתח ה־API לא תקין או בוטל. העתיקו מחדש את המפתח מ־Google AI Studio.', 'badkey', { ...x, action: 'settings' });
  if (reason === 'API_KEY_SERVICE_BLOCKED' || reason === 'API_KEY_HTTP_REFERRER_BLOCKED' || reason === 'SERVICE_DISABLED')
    return new AIError('המפתח חסום לשירות הזה (הגבלת מפתח, Referrer, או ש־Generative Language API לא מופעל בפרויקט). בדקו את הגבלות המפתח ב־Google Cloud Console.', 'denied', { ...x, action: 'settings' });
  if (st === 'FAILED_PRECONDITION' || /billing|not available in your country|location is not supported/i.test(server))
    return new AIError('המודל דורש חשבון עם חיוב פעיל, או שאינו זמין באזור שלכם. חברו חיוב ב־Google AI Studio או בחרו מודל אחר.', 'billing', { ...x, action: 'settings' });
  if (status === 429 || st === 'RESOURCE_EXHAUSTED') {
    const zero = /limit:\s*0\b/.test(server);
    const daily = /PerDay/i.test(quotaIds) || /per day/i.test(server);
    const msg = zero ? 'למפתח אין מכסה למודל הזה בכלל (במסלול החינמי חלק מהמודלים, בעיקר תמונה ווידאו, חסומים). חברו חיוב בחשבון או בחרו מודל אחר.'
      : daily ? 'נגמרה המכסה היומית של המפתח למודל הזה. היא מתאפסת מחר, או שאפשר לשדרג מכסה.'
        : `עברתם את מכסת הבקשות לדקה. ${retryAfter ? `אפשר לנסות שוב בעוד ${retryAfter} שניות.` : 'נסו שוב בעוד דקה.'}`;
    return new AIError(msg, 'quota', { ...x, retryAfter, retryable: !zero && !daily, action: zero ? 'settings' : 'retry' });
  }
  if (status === 403 || st === 'PERMISSION_DENIED')
    return new AIError('למפתח אין הרשאה למודל הזה. ייתכן שהמודל דורש חיוב או גישה מוקדמת.', 'denied', { ...x, action: 'model' });
  if (status === 404 || st === 'NOT_FOUND')
    return new AIError('המודל לא נמצא או הוצא משימוש. בחרו מודל אחר בהגדרות (או לחצו "בדיקת חיבור" לרענון הרשימה).', 'notfound', { ...x, action: 'model' });
  if (status === 400)
    return new AIError('הבקשה נדחתה על ידי השרת (פרמטר לא נתמך במודל הזה?).', 'badrequest', { ...x, action: 'retry' });
  if (status >= 500 || st === 'UNAVAILABLE' || st === 'INTERNAL' || st === 'DEADLINE_EXCEEDED')
    return new AIError('השרת של Google עמוס או לא זמין כרגע. נסו שוב בעוד רגע.', 'busy', { ...x, retryable: true, retryAfter: retryAfter || 5, action: 'retry' });
  return new AIError(`שגיאה ${status}.`, 'http', { ...x, action: 'retry' });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * One API call with automatic retries for temporary failures (503/500, and per-minute
 * 429 when the server asks for a short wait). onRetry(seconds, error) reports the wait.
 */
async function call(path, body, { method = 'POST', retries = 2, onRetry } = {}) {
  const url = path.startsWith('http') ? path : `${BASE}/${path}`;
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key() }, body: body ? JSON.stringify(body) : undefined });
    } catch (e) {
      if (e instanceof AIError) throw e;
      const err = new AIError('אין חיבור לשרת של Google: אין אינטרנט, או שחוסם פרסומות / רשת ארגונית חוסמים את generativelanguage.googleapis.com.', 'net', { server: String(e.message || e), retryable: true, action: 'retry' });
      if (attempt < retries) { onRetry?.(3, err); await sleep(3000); continue; }
      throw err;
    }
    const raw = await res.text();
    let data; try { data = JSON.parse(raw); } catch { data = null; }
    if (res.ok) return data ?? {};
    const err = parseError(res.status, data, raw);
    const wait = err.retryAfter ?? 4 * (attempt + 1);
    if (err.retryable && attempt < retries && wait <= 35) { onRetry?.(wait, err); await sleep(wait * 1000); continue; }
    throw err;
  }
}

// ---- model discovery
const label = (list, id, fallback) => list.find((m) => m[0] === id)?.[1] || fallback || id;
/**
 * Ask ListModels which image and video models this key can call.
 * Returns { image: [[id,label]], video: [[id,label]] } and caches it in settings.
 */
export async function discoverModels() {
  const all = [];
  let token = '';
  for (let i = 0; i < 5; i++) {
    const d = await call(`models?pageSize=200${token ? '&pageToken=' + encodeURIComponent(token) : ''}`, null, { method: 'GET', retries: 1 });
    all.push(...(d.models || []));
    if (!(token = d.nextPageToken)) break;
  }
  const id = (m) => m.name.replace(/^models\//, '');
  const methods = (m) => m.supportedGenerationMethods || [];
  const rank = (list) => (a, b) => {
    const ia = list.findIndex((m) => m[0] === a[0]), ib = list.findIndex((m) => m[0] === b[0]);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  };
  const image = all.filter((m) => /image/i.test(id(m)) && /gemini|nano/i.test(id(m)) && methods(m).includes('generateContent') && !/embedding/i.test(id(m)))
    .map((m) => [id(m), label(IMAGE_MODELS, id(m), m.displayName)]).sort(rank(IMAGE_MODELS));
  const video = all.filter((m) => /^veo/i.test(id(m)) && methods(m).includes('predictLongRunning'))
    .map((m) => [id(m), label(VIDEO_MODELS, id(m), m.displayName)]).sort(rank(VIDEO_MODELS));
  const text = all.filter((m) => /^gemini-[\d.]+-(pro|flash)(-preview|-latest|-\d+)?(-[\d-]+)?$/i.test(id(m)) && methods(m).includes('generateContent'))
    .map((m) => [id(m), label(PLAN_MODELS, id(m), m.displayName)]).sort(rank(PLAN_MODELS));
  const out = { image, video, text, at: Date.now() };
  saveSettings({ available: out });
  return out;
}
export function availableModels() {
  const a = getSettings().available;
  return { image: a?.image?.length ? a.image : IMAGE_MODELS, video: a?.video?.length ? a.video : VIDEO_MODELS, text: a?.text?.length ? a.text : PLAN_MODELS, discovered: !!a?.image };
}
// pick a usable replacement when a model is gone
async function fallbackModel(kind, bad) {
  let list;
  try { list = (await discoverModels())[kind]; } catch { list = kind === 'image' ? IMAGE_MODELS : kind === 'text' ? PLAN_MODELS : VIDEO_MODELS; }
  return list.map((m) => m[0]).find((m) => m !== bad) || null;
}

export function dataURLtoPart(url) {
  const [head, data] = url.split(',');
  const mime = head.match(/data:(.*?);/)[1];
  return { inlineData: { mimeType: mime, data } };
}
/** The supported aspect ratio closest to width/height. */
export function nearestRatio(w, h) {
  const r = Math.log(w / h);
  let best = '1:1', bestD = Infinity;
  for (const s of IMAGE_RATIOS) {
    const [a, b] = s.split(':').map(Number);
    const d = Math.abs(Math.log(a / b) - r);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

const BLOCKED = {
  SAFETY: 'מסנן הבטיחות של Google חסם את התוצאה.',
  IMAGE_SAFETY: 'מסנן הבטיחות של Google חסם את התמונה.',
  PROHIBITED_CONTENT: 'הבקשה סווגה כתוכן אסור.',
  IMAGE_PROHIBITED_CONTENT: 'התמונה סווגה כתוכן אסור.',
  BLOCKLIST: 'הבקשה מכילה מונח חסום.',
  RECITATION: 'התוצאה נחסמה כי דמתה מדי לחומר מוגן.',
  IMAGE_RECITATION: 'התמונה נחסמה כי דמתה מדי לחומר מוגן.',
  OTHER: 'המודל עצר בלי לנמק.',
};

/**
 * prompt + optional images (data URLs) -> { images: [dataURL], text, model }
 * If the chosen model no longer exists, a working one is picked automatically.
 */
export async function generateImage({ prompt, images = [], aspectRatio, model, onRetry }) {
  let m = model || getSettings().imageModel;
  const parts = [...images.map(dataURLtoPart), { text: prompt }];
  const body = { contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } };
  if (aspectRatio) body.generationConfig.imageConfig = { aspectRatio };
  let data, switched = null;
  for (let tries = 0; ; tries++) {
    try {
      data = await call(`models/${encodeURIComponent(m)}:generateContent`, body, { onRetry });
      break;
    } catch (e) {
      // the ratio option is newer than some models: retry once without it
      if (e.code === 'badrequest' && body.generationConfig.imageConfig && /imageConfig|aspect/i.test(e.server || '')) { delete body.generationConfig.imageConfig; continue; }
      if (e.code === 'notfound' && tries === 0) {
        const alt = await fallbackModel('image', m);
        if (alt) { switched = alt; m = alt; saveSettings({ imageModel: alt }); continue; }
      }
      throw e;
    }
  }
  const out = { images: [], text: '', model: m, switched };
  for (const c of data.candidates || []) for (const p of c.content?.parts || []) {
    if (p.inlineData) out.images.push(`data:${p.inlineData.mimeType};base64,${p.inlineData.data}`);
    else if (p.text && !p.thought) out.text += p.text;
  }
  if (!out.images.length) {
    const reason = data.promptFeedback?.blockReason || data.candidates?.[0]?.finishReason;
    if (reason && BLOCKED[reason]) throw new AIError(BLOCKED[reason] + ' נסו לנסח אחרת או להשתמש בתמונה אחרת.', 'blocked', { reason, server: out.text || reason, action: 'retry' });
    throw new AIError('המודל החזיר טקסט בלי תמונה' + (out.text ? ': "' + out.text.slice(0, 240) + '"' : '.') + ' נסו שוב – לפעמים זה עובר בניסיון נוסף.', 'noimage', { reason, server: out.text, action: 'retry', retryable: true });
  }
  return out;
}

// Veo: start a long-running job, poll until done, return a blob URL of the MP4.
export async function generateVideo({ prompt, image, aspectRatio = '16:9', model, negative, onProgress, onRetry }) {
  let m = model || getSettings().videoModel;
  const instance = { prompt };
  if (image) { const p = dataURLtoPart(image).inlineData; instance.image = { bytesBase64Encoded: p.data, mimeType: p.mimeType }; }
  const parameters = { aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9' };
  if (negative) parameters.negativePrompt = negative;
  let op;
  try {
    op = await call(`models/${encodeURIComponent(m)}:predictLongRunning`, { instances: [instance], parameters }, { onRetry });
  } catch (e) {
    if (e.code !== 'notfound') throw e;
    const alt = await fallbackModel('video', m);
    if (!alt) throw e;
    m = alt; saveSettings({ videoModel: alt });
    op = await call(`models/${encodeURIComponent(m)}:predictLongRunning`, { instances: [instance], parameters }, { onRetry });
  }
  const t0 = Date.now();
  while (!op.done) {
    onProgress?.(Math.round((Date.now() - t0) / 1000));
    await sleep(8000);
    op = await call(op.name, null, { method: 'GET', retries: 3 });
    if (Date.now() - t0 > 12 * 60 * 1000) throw new AIError('הווידאו לוקח יותר מ־12 דקות. נסו שוב מאוחר יותר.', 'timeout', { action: 'retry' });
  }
  if (op.error) throw new AIError('Veo נכשל: ' + op.error.message, 'veo', { server: op.error.message, status: op.error.code, action: 'retry' });
  const r = op.response || {};
  const sample = r.generateVideoResponse?.generatedSamples?.[0] || r.generatedVideos?.[0] || r.videos?.[0];
  const uri = sample?.video?.uri || sample?.uri;
  const b64 = sample?.video?.bytesBase64Encoded || sample?.bytesBase64Encoded;
  if (b64) return { url: `data:video/mp4;base64,${b64}`, model: m };
  if (!uri) {
    const filt = r.generateVideoResponse?.raiMediaFilteredReasons?.join(' ');
    throw new AIError('Veo לא החזיר וידאו' + (filt ? ' – מסנן הבטיחות: ' + filt : ''), 'blocked', { server: filt, action: 'retry' });
  }
  try {
    const res = await fetch(uri, { headers: { 'x-goog-api-key': key() } });
    if (!res.ok) throw new Error(res.status);
    const blob = await res.blob();
    return { url: URL.createObjectURL(blob), blob, model: m };
  } catch {
    // the browser could not download the file directly (CORS): give a link instead
    const sep = uri.includes('?') ? '&' : '?';
    return { url: null, link: `${uri}${sep}key=${encodeURIComponent(key())}`, model: m };
  }
}

/** Checks the key and refreshes the list of models it can use. */
export async function testKey() { return discoverModels(); }

// ---------------- floor plan reading ----------------
const ROOM_ENUM = ['living', 'kitchen', 'dining', 'master', 'bedroom', 'kids', 'safe', 'office', 'bath', 'wc', 'laundry', 'entry', 'hall', 'balcony', 'storage'];
const PLAN_SCHEMA = {
  type: 'OBJECT',
  properties: {
    image_width_m: { type: 'NUMBER', description: 'real-world width in meters covered by the full image width' },
    image_height_m: { type: 'NUMBER', description: 'real-world height in meters covered by the full image height' },
    scale_source: { type: 'STRING', description: 'how the scale was found: dimension strings, scale bar, door widths, or guess' },
    ceiling_height_m: { type: 'NUMBER' },
    rooms: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING', description: 'room name as written on the plan (keep the original language)' },
          type: { type: 'STRING', enum: ROOM_ENUM },
          x: { type: 'NUMBER', description: 'left edge, meters from the left edge of the image' },
          y: { type: 'NUMBER', description: 'top edge, meters from the top edge of the image' },
          width: { type: 'NUMBER', description: 'size along the image x axis, meters, measured between wall centerlines' },
          depth: { type: 'NUMBER', description: 'size along the image y axis, meters' },
        },
        required: ['name', 'type', 'x', 'y', 'width', 'depth'],
      },
    },
    openings: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          kind: { type: 'STRING', enum: ['door', 'entrance', 'opening', 'window', 'balcony_door'] },
          x: { type: 'NUMBER', description: 'center, meters from the left edge of the image' },
          y: { type: 'NUMBER', description: 'center, meters from the top edge of the image' },
          width: { type: 'NUMBER', description: 'clear width in meters' },
          orientation: { type: 'STRING', enum: ['horizontal', 'vertical'], description: 'direction the wall containing it runs in the image' },
        },
        required: ['kind', 'x', 'y', 'width', 'orientation'],
      },
    },
  },
  required: ['image_width_m', 'image_height_m', 'rooms', 'openings'],
};
const PLAN_PROMPT = `You are an architect reading an apartment floor plan image. Convert it to a precise rectangle model in meters.

Coordinate system: origin at the TOP-LEFT corner of the image, x to the right, y downward, all values in meters at real-world scale.
1. Find the scale first: use written dimension strings (e.g. 3.40 / 340 / 3,40), a scale bar, or as a last resort standard sizes (interior door 0.8–0.9 m, entrance door 1.0 m, single bed 0.9×2.0 m). Report image_width_m and image_height_m as the real size the whole image covers.
2. Rooms: every enclosed space, including hallways, entrance, bathrooms, toilets, storage, the safe room (ממ"ד / mamad) and balconies (מרפסת). Use the wall CENTERLINES as the rectangle edges so neighboring rooms share exactly the same edge coordinate. Rooms must not overlap. An L-shaped or irregular space is split into several rectangles with the same name and type, plus an "opening" between them as wide as their shared edge.
   Types: salon/living room (סלון) = living; kitchen (מטבח) = kitchen; dining (פינת אוכל) = dining only when it is a separate room; parents' bedroom (חדר הורים / שינה הורים) = master; other bedroom (חדר שינה / חדר) = bedroom; children's room (ילדים) = kids; ממ"ד = safe; study/office = office; bathroom with shower or bath (אמבטיה / מקלחת / רחצה) = bath; toilet only (שירותים / WC) = wc; laundry/service (שירות / כביסה) = laundry; entrance (כניסה / לובי) = entry; corridor (מסדרון / פרוזדור) = hall; balcony/terrace (מרפסת) = balcony; storage (מחסן) = storage. An open living + kitchen space may be two rectangles (living and kitchen) joined by an "opening".
3. Openings, each sitting ON a wall line: interior doors (door), the apartment's front door (entrance, exactly one), open passages without a door (opening), windows (window), and glazed doors to a balcony (balcony_door). orientation is the direction the wall runs: a door in a wall drawn left-to-right is "horizontal".
Be exact; measure, do not invent rooms that are not drawn. Ignore furniture drawn on the plan.`;

/**
 * Read a floor plan image with Gemini and return a raw plan for normalizePlan:
 * { plan: {h, rooms, openings}, image: {w, h} (meters), scaleSource, model }
 */
export async function analyzePlan({ image, model, onRetry, onNote }) {
  let m = model || getSettings().planModel || PLAN_MODELS[0][0];
  const body = {
    contents: [{ role: 'user', parts: [dataURLtoPart(image), { text: PLAN_PROMPT }] }],
    generationConfig: { temperature: 0.1, responseMimeType: 'application/json', responseSchema: PLAN_SCHEMA },
  };
  let data;
  const tried = new Set();
  for (;;) {
    tried.add(m);
    try { data = await call(`models/${encodeURIComponent(m)}:generateContent`, body, { onRetry }); break; } catch (e) {
      // a Pro model is often out of quota (or not allowed) on a free key: move on to the next model that can read images
      if (['notfound', 'quota', 'denied', 'billing'].includes(e.code) && tried.size < 4) {
        let list;
        try { list = (await discoverModels()).text; } catch { list = PLAN_MODELS; }
        const alt = list.map((x) => x[0]).find((x) => !tried.has(x));
        if (alt) { onNote?.(`המודל ${m} לא זמין כרגע למפתח הזה (${e.code === 'quota' ? 'מכסה' : 'הרשאה'}), מנסה עם ${alt}…`); m = alt; continue; }
      }
      throw e;
    }
  }
  if (m !== model) saveSettings({ planModel: m });
  const txt = (data.candidates?.[0]?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join('');
  let j;
  try { j = JSON.parse(txt.replace(/^```(json)?|```$/g, '').trim()); } catch {
    const reason = data.promptFeedback?.blockReason || data.candidates?.[0]?.finishReason;
    throw new AIError('המודל לא החזיר תוכנית תקינה' + (reason && reason !== 'STOP' ? ` (${reason})` : '') + '. נסו שוב, נסו מודל Pro, או שרטטו ידנית מעל התמונה.', 'badplan', { server: txt.slice(0, 300) || reason, action: 'retry', retryable: true });
  }
  const rooms = (j.rooms || []).filter((r) => r.width > 0.5 && r.depth > 0.5).map((r) => ({ name: r.name, type: r.type, x: r.x + r.width / 2, z: r.y + r.depth / 2, w: r.width, d: r.depth }));
  if (!rooms.length) throw new AIError('לא זוהו חדרים בתמונה. ודאו שזו תוכנית דירה ברורה (צילום ישר, לא מטושטש), או שרטטו ידנית.', 'badplan', { server: txt.slice(0, 300), action: 'retry' });
  const openings = (j.openings || []).map((o) => ({ kind: o.kind, x: o.x, z: o.y, w: o.width, axis: o.orientation === 'vertical' ? 'z' : 'x' }));
  const h = j.ceiling_height_m > 2.2 && j.ceiling_height_m < 4.5 ? j.ceiling_height_m : 2.7;
  return { plan: { h, rooms, openings }, image: { w: j.image_width_m, h: j.image_height_m }, scaleSource: j.scale_source || '', model: m };
}
