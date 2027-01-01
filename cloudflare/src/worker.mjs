// SPIDER sign-in server on Cloudflare Workers. It runs the same code as the n8n workflow "SPIDER · כניסה והרשאות" (see build.mjs),
// with the state (clients, sessions, usage, plan, vault) in one Durable Object, so every request is handled one at a time, like n8n.
// There is no monthly execution cap on the free plan (100,000 requests a day). Emails go through Brevo or Resend (an HTTP API).
import { DurableObject } from 'cloudflare:workers';
import * as nodeCrypto from 'node:crypto';
import handle from './gen/handle.mjs';
import invoiceSave from './gen/invoice-save.mjs';
import afterMail from './gen/after-mail.mjs';
import { connect } from 'cloudflare:sockets';
import { smtpSend } from './smtp.mjs';
import leadSave from './gen/lead.mjs';
import pricesRead from './gen/prices.mjs';
import adminHandle from './gen/admin.mjs';
import hubsServe from './gen/hubs.mjs';
import comicDraw from './gen/comic.mjs';
import voiceSpeak from './gen/voice.mjs';
import guideNormalize from './gen/guide-normalize.mjs';
import guideBlocked from './gen/guide-blocked.mjs';
import guideContext from './gen/guide-context.mjs';
import guideShape from './gen/guide-shape.mjs';
import monitorTargets from './gen/monitor-targets.mjs';
import monitorSummarize from './gen/monitor-summarize.mjs';
import statusFresh from './gen/status-fresh.mjs';
import statusRender from './gen/status-render.mjs';
import { mailHandle, mailCallback, who as sessionOf } from './mail.mjs';
import { localGuide } from './guide-local.mjs';
import { frameSite, frameFile, frameBiz, frameBook, frameCal, frameSnapshot, FrameStore } from './frame.mjs';
import { relayCall } from './relay.mjs';
import { linkPublic, linkOwner } from './framelink.mjs';
import { aiGate, aiCount, aiLeft } from './ai-quota.mjs';
import { callMeBot, tgApi, tgFindChat, tgSendText, waNote, frameDaily, frameWeekly, notifyOwner, telegramFind, calendarSync, maton, ilDate, ilHour, ilWeekday } from './notify.mjs';
import { frameLive, liveFile, liveCron } from './live.mjs';
import { jarvisAsk, askChain, jarvisInput, allowed as jarvisAllowed, NO_ANSWER } from './jarvis.mjs';

const SITE_ORIGIN = 'https://devopsdevopshaim-wq.github.io';
const FROM_NAME = 'SPIDER · חיים קריספין';
const ADMIN_EMAIL = 'devopsdevopshaim@gmail.com';
// every endpoint the n8n flows had, served here: one durable state per service (the three business endpoints share one, like their n8n flow)
const ROUTES = {
  'hasadna-auth': { svc: 'main', max: 64000 },
  'hasadna-lead': { svc: 'business', fn: leadSave, max: 70000, lead: true },
  'hasadna-prices': { svc: 'business', fn: pricesRead, max: 70000 },
  'hasadna-admin': { svc: 'business', fn: adminHandle, max: 1600000 },
  'hasadna-hubs': { svc: 'hubs', fn: hubsServe, max: 6000000, free: true },
  'comic-draw': { svc: 'comic', fn: comicDraw, max: 12000000, free: true },
  'hasadna-voice': { svc: 'voice', fn: voiceSpeak, max: 200000, free: true },
  'hasadna-guide': { svc: 'agents', kind: 'guide', max: 20000, free: true },
  'hasadna-status': { svc: 'agents', kind: 'status', max: 1000, free: true, method: 'GET' },
  // JARVIS, the personal assistant with the talking face (jarvis-web): the first AI key that answers
  // live video avatar (LiveAvatar): the page asks here for a session and for Hebrew speech (the API key never leaves the server)
  'hasadna-heygen': { svc: 'main', kind: 'heygen', max: 2000, free: true },
  'hasadna-jarvis': { svc: 'agents', kind: 'jarvis', max: 12000, free: true },
  // the clients' own mailboxes (Gmail); the callback is where Google sends the person back after they agree
  // how the portfolio's tabs and cards are arranged: anyone reads it, only the signed-in admin changes it (one request at a time: it edits the shared state)
  'hasadna-layout': { svc: 'main', kind: 'layout', max: 40000 },
  'hasadna-mail': { svc: 'main', kind: 'mail', max: 20000, free: true },
  'hasadna-mail-callback': { svc: 'main', kind: 'mailcb', max: 1000, free: true, method: 'GET' },
  // פריים מגנטים: the site's content and frames (public), and the business's data (signed in; the session is checked here)
  'frame-site': { svc: 'frame', kind: 'frame-site', max: 1000, free: true, method: 'GET' },
  'frame-file': { svc: 'frame', kind: 'frame-file', max: 1000, free: true, method: 'GET' },
  'frame-biz': { svc: 'frame', kind: 'frame', max: 9200000 },
  // a booking request from the site (anyone; checked against the calendar, the owner approves), and the owner's calendar feed
  'frame-book': { svc: 'frame', kind: 'frame-book', max: 8000 },
  // a customer designs the event's frame from the studio's link (framelink.mjs): the key in the link is the permission
  'frame-link': { svc: 'frame', kind: 'frame-link', max: 6000000 },
  'frame-cal': { svc: 'frame', kind: 'frame-cal', max: 1000, free: true, method: 'GET' },
  // the live event: guests' photos from the QR code, the stations' shared print queue, the big screen and the couple's gallery
  'frame-live': { svc: 'frame', kind: 'frame-live', max: 2600000 },
  'frame-live-img': { svc: 'frame', kind: 'frame-live-img', max: 1000, free: true, method: 'GET' },
  // a photo handed to the free image service for one edit: lives three minutes in memory, under an unguessable id
  'hubs-tmp': { svc: 'hubs', kind: 'hubs-tmp', max: 1000, free: true, method: 'GET' }
};
const FRAME_NAME = 'פריים מגנטים';
const FRAME_ADMIN = 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/admin.html';
const SERVICES = 'https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/services.json';
const KNOWLEDGE = 'https://devopsdevopshaim-wq.github.io/devops-hub/portfolio/knowledge.json';
const routeOf = (pathname) => ROUTES[pathname.replace(/^\/(webhook\/)?/, '')];
const CORS = { 'Access-Control-Allow-Origin': SITE_ORIGIN, Vary: 'Origin', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' };

// LiveAvatar public avatars are looked up by name once per Worker instance
const avatarIds = {};
async function findAvatar(key, name) {
  if (avatarIds[name]) return avatarIds[name];
  try {
    for (let page = 1; page <= 20; page++) {
      const r = await fetch('https://api.liveavatar.com/v1/avatars/public?page=' + page + '&page_size=20', { headers: { 'X-API-KEY': key }, signal: AbortSignal.timeout(8000) });
      const d = (await r.json().catch(() => ({}))).data || {};
      const hit = (d.results || []).find((a) => String(a.name).toLowerCase() === name.toLowerCase());
      if (hit) return (avatarIds[name] = hit.id);
      if (!d.next) break;
    }
  } catch (e) { /* the default avatar is used */ }
  return '';
}

const reply = (body, code = 200, extra = {}) => new Response(JSON.stringify(body), { status: code, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', ...extra } });

export default {
  // every 2 hours: check the sites (the n8n flow did this every 15 minutes, at a cost in executions)
  async scheduled(event, env, ctx) {
    ctx.waitUntil(env.STATE.get(env.STATE.idFromName('agents')).runMonitor(true));
    ctx.waitUntil(env.STATE.get(env.STATE.idFromName('frame')).liveTick());
    ctx.waitUntil(env.STATE.get(env.STATE.idFromName('main')).studioDigest());
    ctx.waitUntil(env.STATE.get(env.STATE.idFromName('frame')).frameWatch());
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...CORS, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } });
    if (url.pathname === '/') return reply({ ok: true, service: 'spider', where: 'cloudflare', routes: Object.keys(ROUTES) });
    const rt = routeOf(url.pathname);
    if (!rt) return reply({ ok: false, error: 'not-found' }, 404);
    // the price list is read with GET; everything else is POST
    const want = rt.method || (rt.fn === pricesRead ? 'GET' : 'POST');
    if (request.method !== want) return request.method === 'GET' ? reply({ ok: true, service: 'spider', where: 'cloudflare' }) : reply({ ok: false, error: 'bad-method' }, 405);
    if (rt.kind === 'hubs-tmp') {
      const t = await env.STATE.get(env.STATE.idFromName('hubs')).tmpImage(url.searchParams.get('id') || '');
      return t ? new Response(t.u, { headers: { 'Content-Type': t.mime, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Access-Control-Allow-Origin': '*' } }) : reply({ ok: false, error: 'not-found' }, 404);
    }
    if (rt.kind === 'frame-site' || rt.kind === 'frame-file') {
      const fr = env.STATE.get(env.STATE.idFromName('frame'));
      if (rt.kind === 'frame-site') return reply(await fr.siteData(), 200, { 'Cache-Control': 'public, max-age=30' });
      const png = await fr.fileData(url.searchParams.get('id') || '');
      return png ? new Response(png, { headers: { ...CORS, 'Access-Control-Allow-Origin': '*', 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300' } }) : reply({ ok: false, error: 'not-found' }, 404);
    }
    if (rt.kind === 'frame-cal') {
      const ics = await env.STATE.get(env.STATE.idFromName('frame')).calData(url.searchParams.get('k') || '');
      return ics ? new Response(ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' } }) : reply({ ok: false, error: 'not-found' }, 404);
    }
    if (rt.kind === 'frame-live-img') {
      const q = url.searchParams, kind = q.get('a') === '1' ? 'audio' : q.get('m') === '1' ? 'mask' : q.get('h') === '1' ? 'hero' : q.get('cap') === '1' ? 'cap' : q.get('fr') === '1' ? 'frame' : q.get('o') === '1' ? 'owner' : q.get('b') === '1' ? 'bg' : '';
      const f = await env.STATE.get(env.STATE.idFromName('frame')).liveFileData(q.get('e') || '', q.get('p') || '', q.get('v') || '', kind, q.get('c') || '', q.get('k') || '');
      return f ? new Response(f.u, { headers: { 'Content-Type': f.mime, 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'Access-Control-Allow-Origin': SITE_ORIGIN, 'Cross-Origin-Resource-Policy': 'cross-origin' } }) : reply({ ok: false, error: 'not-found' }, 404);
    }
    if (rt.kind === 'frame-live') {
      const origin = request.headers.get('origin') || '';
      if (origin !== SITE_ORIGIN) return reply({ ok: false, error: 'forbidden' }, 403);
      const raw = await request.text();
      if (raw.length > rt.max) return reply({ ok: false, error: 'too-big' }, 413);
      let b = {}; try { b = JSON.parse(raw || '{}'); } catch (e) { return reply({ ok: false, error: 'bad-json' }, 400); }
      if (!b || typeof b !== 'object') return reply({ ok: false, error: 'bad-json' }, 400);
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      const who = b.token ? await env.STATE.get(env.STATE.idFromName('main')).whoIs(String(b.token)) : null;
      const r = await env.STATE.get(env.STATE.idFromName('frame')).liveCall(who, b, ip);
      return reply(r.body, r.code);
    }
    if (rt.kind === 'frame-book' || rt.kind === 'frame' || rt.kind === 'frame-link') {
      // only the site may call; who is asking comes from the sign-in session, never from the request itself
      const origin = request.headers.get('origin') || '';
      if (origin !== SITE_ORIGIN) return reply({ ok: false, error: 'forbidden' }, 403);
      const raw = await request.text();
      if (raw.length > rt.max) return reply({ ok: false, error: 'too-big' }, 413);
      let b = {}; try { b = JSON.parse(raw || '{}'); } catch (e) { return reply({ ok: false, error: 'bad-json' }, 400); }
      if (!b || typeof b !== 'object') return reply({ ok: false, error: 'bad-json' }, 400);
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      const main = env.STATE.get(env.STATE.idFromName('main')), fr = env.STATE.get(env.STATE.idFromName('frame'));
      if (rt.kind === 'frame-link') { const r = await fr.linkCall(b, ip); return reply(r.body, r.code); }
      const who = b.token ? await main.whoIs(String(b.token)) : null;
      if (rt.kind === 'frame-book') { const r = await fr.bookCall(who, b, ip); return reply(r.body, r.code); }
      // the customers' accounts live with the sign-in (main object): the owner sees them and may block or unblock one
      if (who && who.role === 'admin' && b.action === 'account-set') return reply(await main.frameAccountSet(String(b.email || ''), !!b.active));
      if (who && who.role === 'admin' && b.action === 'wa-test') {
        const ready = phoneReady(env);
        if (!ready.wa && !ready.tg) return reply({ ok: false, error: 'wa-not-set' });
        const r = await ownerPing(env, '✅ בדיקה מפריים מגנטים: ההתראות על נרשמים, התחברויות ובקשות מגיעות לטלפון שלך.\n' + FRAME_ADMIN + '?app=1');
        const wa = r.wa ? !r.wa.error : null, tg = r.tg ? !!r.tg.ok : null;
        return reply(wa || tg ? { ok: true, wa, tg, tgWhy: r.tg && !r.tg.ok ? r.tg.error : undefined } : { ok: false, error: 'wa-failed', why: [r.wa && r.wa.error, r.tg && r.tg.error].filter(Boolean).join(' · ') });
      }
      const r = await fr.bizCall(who, b, ip);
      if (who && who.role === 'admin' && b.action === 'all' && r.body && r.body.ok) { r.body.accounts = await main.frameAccounts(); r.body.visitors = await main.frameVisitors(); const pr = phoneReady(env); r.body.waReady = pr.wa || pr.tg; r.body.phoneReady = pr; }
      return reply(r.body, r.code);
    }
    const id = env.STATE.idFromName(rt.svc);
    return env.STATE.get(id).fetch(request);
  }
};

// the html part of a mail: the same words, right to left, and a 6-digit code shown large (a plain, well-formed message, as people send)
function mailHtml(mail) {
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const code = (String(mail.subject || '').match(/(\d{6})\s*$/) || [])[1];
  const lines = esc(mail.text || '').split('\n').map((l) => code && l.includes(code) ? l.replace(code, '<b style="display:inline-block;font-size:28px;letter-spacing:6px;color:#1A140B;background:#F3E3BC;padding:6px 14px;border-radius:8px;margin:6px 0">' + code + '</b>') : l);
  return '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>' + esc(mail.subject || '') + '</title></head><body style="margin:0;padding:24px;background:#f6f3ee;font-family:Arial,Helvetica,sans-serif;color:#222">' +
    '<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;padding:24px;line-height:1.7;font-size:16px;direction:rtl;text-align:right">' + lines.join('<br>') + '</div></body></html>';
}

const b64u = (t) => { const u = new TextEncoder().encode(String(t)); let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s); };
// ---- mail: Brevo (a verified sender, e.g. the Gmail address), Resend, or Gmail itself (SMTP with an app password)
async function sendMail(env, mail) {
  const from = env.MAIL_FROM || ADMIN_EMAIL;
  try {
    if (env.BREVO_API_KEY) {
      const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender: { name: mail.fromName || FROM_NAME, email: from }, replyTo: mail.replyTo ? { email: mail.replyTo } : undefined, to: [{ email: mail.to }], subject: mail.subject, textContent: mail.text, htmlContent: mail.html || undefined,
          attachment: (mail.attachments || []).length ? mail.attachments.map((f) => ({ name: f.name, content: f.b64 || b64u(f.content) })) : undefined }) });
      return r.ok ? {} : { error: 'brevo ' + r.status };
    }
    if (env.RESEND_API_KEY) {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: env.MAIL_FROM_RESEND || `${mail.fromName || FROM_NAME} <onboarding@resend.dev>`, to: [mail.to], reply_to: mail.replyTo || undefined, subject: mail.subject, text: mail.text, html: mail.html || undefined,
          attachments: (mail.attachments || []).length ? mail.attachments.map((f) => ({ filename: f.name, content: f.b64 || b64u(f.content) })) : undefined }) });
      return r.ok ? {} : { error: 'resend ' + r.status };
    }
    // Gmail with an app password (GMAIL_APP_PASSWORD): the mail goes out from the owner's own Gmail
    if (env.GMAIL_APP_PASSWORD) {
      const user = env.GMAIL_USER || ADMIN_EMAIL;
      const open = async (hostname, port) => { const s = connect({ hostname, port }, { secureTransport: 'on' }); await s.opened; return s; };
      return await smtpSend(open, { user, pass: env.GMAIL_APP_PASSWORD, from: user, fromName: mail.fromName || FROM_NAME, to: mail.to, replyTo: mail.replyTo, subject: mail.subject, text: mail.text, html: mail.html || mailHtml(mail), attachments: mail.attachments || [] });
    }
  } catch (e) { return { error: String((e && e.message) || e).slice(0, 100) }; }
  return { error: 'no-mail-provider' };
}

// ---- the owner's phone: WhatsApp (CallMeBot) and Telegram (his own bot), whichever is set; both when both are ----
// the Telegram chat: TELEGRAM_CHAT_ID, or the one the server found and kept (main object), or found now from the bot's messages
async function tgChatOf(env) {
  if (env.TELEGRAM_CHAT_ID) return String(env.TELEGRAM_CHAT_ID);
  if (!env.TELEGRAM_BOT_TOKEN) return '';
  const main = env.STATE.get(env.STATE.idFromName('main'));
  let id = ''; try { id = await main.tgChat(); } catch (e) { id = ''; }
  if (id) return id;
  const f = await tgFindChat(env); if (f.ok) { try { await main.tgChatSet(f.chatId); } catch (e) { /* next time */ } return f.chatId; }
  return '';
}
export const phoneReady = (env) => ({ wa: !!(env.CALLMEBOT_APIKEY && env.CALLMEBOT_PHONE), tg: !!env.TELEGRAM_BOT_TOKEN });
async function ownerPing(env, text, chat) {
  const out = {}, ready = phoneReady(env);
  if (ready.wa) out.wa = await callMeBot(env, text);
  if (ready.tg) { const id = chat !== undefined ? chat : await tgChatOf(env);   /* chat given (even '') = already looked up: inside the main object, which must not call itself */ out.tg = id ? await tgSendText(env, id, text) : { ok: false, error: 'tg-no-chat' }; }
  return out;
}

// ---- פריים מגנטים: the owner hears about a booking request by email (and WhatsApp through CallMeBot when set); the customer
// gets an email that it arrived, and another when the owner approves or declines. Nothing here can approve anything.
const heDay = (iso) => { const d = new Date(iso + 'T12:00:00Z'); return isNaN(d) ? iso : d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };
const waOf = (phone) => 'https://wa.me/' + String(phone || '').replace(/\D/g, '').replace(/^0/, '972');
function bookLines(q) {
  return ['מספר בקשה: ' + q.ref, 'שם: ' + q.name, 'טלפון: ' + q.phone, q.email ? 'מייל: ' + q.email : '', 'אירוע: ' + (q.typeName || q.type || '—'), 'תאריך: ' + heDay(q.date) + (q.time ? ' · ' + q.time : ''),
    q.guests ? 'אורחים: ' + q.guests : '', q.venue ? 'מקום: ' + q.venue : '', q.pkg ? 'חבילה: ' + q.pkg : '', q.notes ? 'הערות: ' + q.notes : ''].filter(Boolean);
}
async function frameNotify(env, n) {
  const sent = {};
  // a customer approved a magnet design: it waits in the studio (live event → the customer's design)
  if (n.design) {
    const d = n.design;
    sent.owner = await sendMail(env, { to: ADMIN_EMAIL, fromName: FRAME_NAME, replyTo: d.email, subject: '🎨 עיצוב מגנט אושר · ' + (d.names || d.name || d.email),
      text: 'לקוח/ה אישר/ה עיצוב מגנט ושלח/ה אותו אליך 🧲\n\nמייל: ' + d.email + (d.phone ? '\nטלפון: ' + d.phone : '') + '\nשמות: ' + (d.names || '—') + (d.eventDate ? '\nתאריך האירוע: ' + heDay(d.eventDate) : '') + (d.note ? '\nהערה: ' + d.note : '') +
        '\n\nהמסגרת מחכה בסטודיו: לשונית "🎉 אירוע חי" ← "🎨 עיצובים מאושרים של לקוחות".\n' + FRAME_ADMIN.replace('admin.html', 'studio.html') });
    return sent;
  }
  const q = n.request;
  if (!n.decision) {
    const s = n.state || {}, cal = s.free ? '✔ היומן פנוי בתאריך הזה' : '⚠️ התאריך תפוס' + (s.deals && s.deals.length ? ': ' + s.deals.map((d) => d.title).join(', ') : s.busy ? ' (סימנת אותו כתפוס)' : '');
    const more = s.pending && s.pending.length ? '\nיש עוד ' + s.pending.length + ' בקשות ממתינות לאותו תאריך.' : '';
    const text = 'בקשת הזמנה חדשה מהאתר 🧲\n\n' + bookLines(q).join('\n') + '\n\n' + cal + more + '\n\nאת ההזמנה סוגרים רק אחרי האישור שלך. לאישור או לדחייה:\n' + FRAME_ADMIN + '#requests' + '\n\nוואטסאפ ללקוח: ' + waOf(q.phone);
    sent.owner = await sendMail(env, { to: ADMIN_EMAIL, fromName: FRAME_NAME, replyTo: q.email || undefined, subject: '🧲 בקשת הזמנה ' + q.ref + ' · ' + (q.typeName || q.type || 'אירוע') + ' · ' + q.date + (s.free ? ' · פנוי' : ' · תפוס'), text });
    if (phoneReady(env).wa || phoneReady(env).tg) {
      sent.wa = await ownerPing(env, '🧲 בקשת הזמנה ' + q.ref + '\n' + q.name + ' · ' + q.phone + '\n' + (q.typeName || q.type || '') + ' · ' + q.date + '\n' + (s.free ? '✔ פנוי' : '⚠️ תפוס') + '\n' + FRAME_ADMIN + '#requests');
    }
    if (q.email) sent.client = await sendMail(env, { to: q.email, fromName: FRAME_NAME, replyTo: ADMIN_EMAIL, subject: 'קיבלנו את בקשת ההזמנה שלך (' + q.ref + ')',
      text: 'שלום ' + q.name + ',\n\nתודה! קיבלנו את הבקשה שלך:\n' + bookLines(q).join('\n') + '\n\nהבקשה ממתינה לאישור. נבדוק את היומן ונחזור אליך בהקדם עם אישור סופי. התאריך נשמר רק אחרי האישור.\n\n' + FRAME_NAME });
    return sent;
  }
  if (!q.email) return sent;
  const ok = n.decision === 'approve';
  sent.client = await sendMail(env, { to: q.email, fromName: FRAME_NAME, replyTo: ADMIN_EMAIL,
    subject: ok ? '✔ ההזמנה שלך אושרה (' + q.ref + ')' : 'לגבי בקשת ההזמנה שלך (' + q.ref + ')',
    text: 'שלום ' + q.name + ',\n\n' + (ok ? 'שמחים לאשר: התאריך ' + heDay(q.date) + ' שמור לך! 🧲\nנחזור אליך עם פרטי העסקה והמקדמה.' : 'מצטערים, לא נוכל לקבל את האירוע בתאריך ' + heDay(q.date) + '.') +
      (q.answer ? '\n\n' + q.answer : '') + '\n\n' + bookLines(q).join('\n') + '\n\n' + FRAME_NAME });
  return sent;
}

// n8n's helpers.httpRequest, as the Code nodes use it (json, encoding, returnFullResponse, ignoreHttpStatusErrors, timeout)
async function n8nHttp(o) {
  const method = (o.method || 'GET').toUpperCase();
  const headers = new Headers(o.headers || {});
  let body = o.body;
  if (o.json === true && body !== undefined && typeof body !== 'string' && !(body instanceof Uint8Array)) { body = JSON.stringify(body); if (!headers.has('content-type')) headers.set('content-type', 'application/json'); }
  if (body && typeof Buffer !== 'undefined' && Buffer.isBuffer(body)) body = new Uint8Array(body);
  const r = await fetch(o.url, { method, headers, body: method === 'GET' || method === 'HEAD' ? undefined : body, signal: o.timeout ? AbortSignal.timeout(o.timeout) : undefined });
  let data;
  if (o.encoding === 'arraybuffer') data = Buffer.from(await r.arrayBuffer());
  else { data = await r.text(); if (o.json !== false) { try { data = JSON.parse(data); } catch (e) { /* stays text */ } } }
  if (!r.ok && !o.ignoreHttpStatusErrors) {
    const e = new Error('Request failed with status code ' + r.status + ': ' + (typeof data === 'string' ? data : JSON.stringify(data)).slice(0, 200));
    e.httpCode = String(r.status); e.statusCode = r.status;
    throw e;
  }
  return o.returnFullResponse ? { statusCode: r.status, body: data, headers: Object.fromEntries(r.headers) } : data;
}

const requireShim = (m) => { if (m === 'crypto') return nodeCrypto; throw new Error('module not allowed: ' + m); };
const first = (n, j) => { const v = j[n]; return Array.isArray(v) ? { first: () => v[0] || { json: {} }, all: () => v } : { first: () => ({ json: v || {} }), all: () => [{ json: v || {} }] }; };

export class State extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.q = Promise.resolve(); }

  fetch(request) {
    const rt = routeOf(new URL(request.url).pathname);
    // the sign-in and the leads: one request at a time (the code reads and changes the whole state). The AI, drawing and voice calls are
    // long and only keep counters, so they run side by side.
    if (rt && rt.free) return this.handle(request, rt);
    const run = this.q.then(() => this.handle(request, rt));
    this.q = run.catch(() => {});
    return run;
  }

  // ---- פריים מגנטים. whoIs runs in the main object (where the sessions are); the rest in the "frame" object, on its own storage.
  // the short-lived photos for the free image service (kept in this object's memory only, never stored)
  tmpImage(id) {
    const m = this.tmp && /^[a-f0-9]{40}$/.test(id) ? this.tmp.get(id) : null;
    return m && m.exp > Date.now() ? { u: m.u, mime: m.mime } : null;
  }
  tmpPut(origin, b64, mime) {
    this.tmp = this.tmp || new Map();
    const t = Date.now(); for (const [k, v] of this.tmp) if (v.exp < t) this.tmp.delete(k);
    if (this.tmp.size > 200) this.tmp.delete(this.tmp.keys().next().value);
    const id = nodeCrypto.randomBytes(20).toString('hex'), u = Uint8Array.from(atob(String(b64)), (c) => c.charCodeAt(0));
    this.tmp.set(id, { u, mime: /^image\/(jpeg|png|webp)$/.test(mime) ? mime : 'image/jpeg', exp: t + 180000 });
    return origin + '/hubs-tmp?id=' + id;
  }
  // the owner's Telegram chat, found once from his bot's messages (tgChatOf)
  async tgChat() { return (await this.ctx.storage.get('tgChat')) || ''; }
  async tgChatSet(id) { await this.ctx.storage.put('tgChat', String(id || '')); return true; }
  async whoIs(token) { const st = await this.load(); return sessionOf(st.sd, token); }
  // AI designs: each licence's own allowance (ai-quota.mjs); the owner has none. Counted one at a time, in order.
  aiCheck(token) { const run = this.q.then(async () => aiGate((await this.load()).sd, token, Date.now())); this.q = run.catch(() => {}); return run; }
  aiDone(token) {
    const run = this.q.then(async () => { const st = await this.load(), g = aiGate(st.sd, token, Date.now()); aiCount(st.sd, g, Date.now()); await this.save(st); return aiLeft(aiGate(st.sd, token, Date.now())); });
    this.q = run.catch(() => {}); return run;
  }
  siteData() { return frameSite(this.ctx.storage); }
  fileData(id) { return frameFile(this.ctx.storage, id); }
  // ---- פריים מגנטים: the owner's morning message, the Saturday-night summary and the calendar (the cron, every two hours) ----
  // kind: undefined (the cron decides by the Israeli clock), 'daily' or 'weekly' (the owner's "send now"), 'preview' (nothing sent)
  async frameWatch(kind, preview) {
    const now = Date.now(), storage = this.ctx.storage;
    const run = this.q.then(async () => ({ S: await frameSnapshot(storage), meta: (await storage.get('notifyMeta')) || {} }));
    this.q = run.catch(() => {});
    let S, meta; try { ({ S, meta } = await run); } catch (e) { return { ok: false, error: 'server-error' }; }
    const n = Object.assign({ daily: true, weekly: true, calendar: true, gmail: true, telegram: true, email: ADMIN_EMAIL }, (S.settings || {}).notify || {}); n.email = n.email || ADMIN_EMAIL;
    const today = ilDate(now), hour = ilHour(now), out = [], res = {};
    if (kind === 'daily' || (!kind && n.daily && hour >= 7 && meta.day !== today)) { const m = frameDaily(S, now); if (!kind) meta.day = today; if (m) out.push(m); else if (kind) out.push({ kind: 'daily', subject: '☀️ פריים מגנטים · אין משהו דחוף', text: 'אין היום אירועים, בקשות ממתינות או יתרות לגבייה בשבוע הקרוב.' }); }
    if (kind === 'weekly' || (!kind && n.weekly && ilWeekday(now) === 'Sat' && hour >= 20 && meta.week !== today)) {
      let lic = null; try { lic = await this.env.STATE.get(this.env.STATE.idFromName('main')).licWeek(now - 7 * 864e5, now); } catch (e) { lic = null; }
      out.push(frameWeekly(S, now, lic)); if (!kind) meta.week = today;
    }
    if (preview) return { ok: true, messages: out };
    const tgc = out.length && this.env.TELEGRAM_BOT_TOKEN ? await tgChatOf(this.env).catch(() => '') : '';
    for (const m of out) { res[m.kind] = await notifyOwner(this.env, n, Object.assign({ to: ADMIN_EMAIL }, m), sendMail, undefined, tgc); meta['last_' + m.kind] = { at: now, via: res[m.kind].via, errors: res[m.kind].errors }; }
    // the calendar: at most every 6 hours from the cron, at once when the owner asks
    let cal = null;
    if (this.env.MATON_API_KEY && n.calendar && (kind === 'calendar' || (!kind && now - (meta.calAt || 0) > 6 * 3600e3))) {
      const c = await calendarSync(this.env, S, (await storage.get('calMap')) || {}, now);
      await storage.put('calMap', c.map); meta.calAt = now; meta.cal = Object.assign({ n: Object.keys(c.map).length }, c.done); cal = meta.cal;
    }
    const save = this.q.then(async () => { const cur = (await storage.get('notifyMeta')) || {}; await storage.put('notifyMeta', Object.assign(cur, meta)); });
    this.q = save.catch(() => {}); await save.catch(() => {});
    return { ok: true, sent: res, calendar: cal, meta };
  }
  // the owner's buttons in the admin: is Maton set and what answers, find the Telegram chat, send now, sync the calendar
  async notifyAction(b) {
    const a = String(b.action || '');
    if (a === 'notify-status') {
      const has = !!this.env.MATON_API_KEY, out = { ok: true, maton: has, apps: {} };
      if (has) {
        const [g, c, t] = await Promise.all([maton(this.env, '/google-mail/gmail/v1/users/me/profile'), maton(this.env, '/google-calendar/calendar/v3/users/me/calendarList?maxResults=1'), maton(this.env, '/telegram/:token/getMe')]);
        out.apps = { gmail: g.ok ? { ok: true, who: (g.json || {}).emailAddress || '' } : { ok: false, error: g.error }, calendar: c.ok ? { ok: true } : { ok: false, error: c.error }, telegram: t.ok ? { ok: true, who: ((t.json || {}).result || {}).username || '' } : { ok: false, error: t.error } };
      }
      out.state = (await this.ctx.storage.get('notifyMeta')) || {};
      return { code: 200, body: out };
    }
    if (a === 'notify-tg-find') { const r = await telegramFind(this.env); return { code: 200, body: r.ok ? r : { ok: false, error: r.error || 'no-chat' } }; }
    if (a === 'notify-preview') { const r = await this.frameWatch(b.kind === 'weekly' ? 'weekly' : 'daily', true); return { code: 200, body: r }; }
    if (a === 'notify-send') { const k = ['daily', 'weekly', 'calendar'].includes(b.kind) ? b.kind : 'daily'; return { code: 200, body: await this.frameWatch(k) }; }
    return { code: 400, body: { ok: false, error: 'bad-input' } };
  }
  async bizCall(who, b, ip) {
    // the phone's AI jobs for the studio's computer (relay.mjs): their own limit (the computer asks every few seconds), one at a time
    if (/^relay-/.test(String(b.action || ''))) {
      this.rr = this.rr || new Map();
      const rk = (who && who.email) || ip, rt = Date.now(), ra = (this.rr.get(rk) || []).filter((x) => rt - x < 600000);
      if (ra.length >= 1500) return { code: 429, body: { ok: false, error: 'rate-limited' } };
      ra.push(rt); this.rr.set(rk, ra); if (this.rr.size > 2000) this.rr.delete(this.rr.keys().next().value);
      const rr = this.q.then(() => relayCall(this.ctx.storage, who, b));
      this.q = rr.catch(() => {});
      try { return await rr; } catch (e) { return { code: 500, body: { ok: false, error: 'server-error' } }; }
    }
    // a few hundred calls per 10 minutes per person or address; one at a time, so a save never overlaps another
    this.rl = this.rl || new Map();
    const k = (who && who.email) || ip, t = Date.now(), arr = (this.rl.get(k) || []).filter((x) => t - x < 600000);
    if (arr.length >= 400) return { code: 429, body: { ok: false, error: 'rate-limited' } };
    arr.push(t); this.rl.set(k, arr); if (this.rl.size > 2000) this.rl.delete(this.rl.keys().next().value);
    if (/^notify-/.test(String(b.action || ''))) { if (!who || who.role !== 'admin') return { code: who ? 403 : 401, body: { ok: false, error: who ? 'admin-only' : 'signed-out' } }; try { return await this.notifyAction(b); } catch (e) { return { code: 500, body: { ok: false, error: 'server-error' } }; } }
    const run = this.q.then(() => /^fl-/.test(String(b.action || '')) ? linkOwner(this.ctx.storage, who, b) : frameBiz(this.ctx.storage, who, b));
    this.q = run.catch(() => {});
    let r; try { r = await run; } catch (e) { return { code: 500, body: { ok: false, error: 'server-error' } }; }
    if (r.notify) { const s = await frameNotify(this.env, r.notify); r.body.mailed = !!(s.client && !s.client.error); }
    // the owner's own mail (a report to the accountant): whether it went out, and why not (no secrets in it)
    if (r.mail) { const s = await sendMail(this.env, r.mail); r.body.mailed = !s.error; if (s.error) r.body.why = String(s.error).slice(0, 100); delete r.mail; }
    return r;
  }

  // a booking request: a few per address, so the form cannot flood the owner
  async bookCall(who, b, ip) {
    this.bk = this.bk || new Map();
    const t = Date.now(), arr = (this.bk.get(ip) || []).filter((x) => t - x < 3600000), dn = Math.floor(t / 864e5), day = this.bkDay && this.bkDay.d === dn ? this.bkDay : (this.bkDay = { d: dn, n: 0 });
    if (arr.length >= 6 || day.n >= 300) return { code: 429, body: { ok: false, error: 'rate-limited' } };
    arr.push(t); this.bk.set(ip, arr); day.n++; if (this.bk.size > 5000) this.bk.delete(this.bk.keys().next().value);
    const run = this.q.then(() => frameBook(this.ctx.storage, who, b));
    this.q = run.catch(() => {});
    let r; try { r = await run; } catch (e) { return { code: 500, body: { ok: false, error: 'server-error' } }; }
    if (r.notify) { const s = await frameNotify(this.env, r.notify); r.body.mailed = !!(s.owner && !s.owner.error); }
    return r;
  }
  // the customer's side of the frame link: looking is cheap, sending is a few an hour per address
  async linkCall(b, ip) {
    const send = b.action === 'fl-send', t = Date.now(), k = (send ? 's:' : 'l:') + ip;
    this.fl = this.fl || new Map();
    const arr = (this.fl.get(k) || []).filter((x) => t - x < 3600000), dn = Math.floor(t / 864e5), day = this.flDay && this.flDay.d === dn ? this.flDay : (this.flDay = { d: dn, n: 0 });
    if (arr.length >= (send ? 12 : 400) || (send && day.n >= 300)) return { code: 429, body: { ok: false, error: 'rate-limited' } };
    arr.push(t); this.fl.set(k, arr); if (send) day.n++; if (this.fl.size > 5000) this.fl.delete(this.fl.keys().next().value);
    const run = this.q.then(() => linkPublic(this.ctx.storage, b));
    this.q = run.catch(() => {});
    let r; try { r = await run; } catch (e) { return { code: 500, body: { ok: false, error: 'server-error' } }; }
    if (r.mail) { const s = await sendMail(this.env, { ...r.mail, fromName: FRAME_NAME }); r.body.mailed = !s.error; }
    return r;
  }
  calData(k) { return frameCal(this.ctx.storage, k); }
  // the live event. Guests may send a photo every few seconds from one address (a table shares the venue's Wi-Fi, so not too few)
  async liveCall(who, b, ip) {
    const a = String(b.action || ''), t = Date.now();
    if (a === 'guest-up' || a === 'capsule-put' || a === 'find' || a === 'lead') {   /* what anyone with the QR can send: per address */
      this.lg = this.lg || new Map();
      const arr = (this.lg.get(ip) || []).filter((x) => t - x < 3600000), dn = Math.floor(t / 864e5), day = this.lgDay && this.lgDay.d === dn ? this.lgDay : (this.lgDay = { d: dn, n: 0 });
      if (arr.length >= 120 || day.n >= 20000) return { code: 429, body: { ok: false, error: 'rate-limited' } };
      arr.push(t); this.lg.set(ip, arr); day.n++; if (this.lg.size > 5000) this.lg.delete(this.lg.keys().next().value);
    } else {
      this.rl = this.rl || new Map();
      const k = (who && who.email) || ip, arr = (this.rl.get(k) || []).filter((x) => t - x < 600000);
      if (arr.length >= 1500) return { code: 429, body: { ok: false, error: 'rate-limited' } };
      arr.push(t); this.rl.set(k, arr); if (this.rl.size > 2000) this.rl.delete(this.rl.keys().next().value);
    }
    const run = this.q.then(async () => {
      const site = JSON.parse((await new FrameStore(this.ctx.storage).getBig('site')) || 'null') || {};
      return frameLive(this.ctx.storage, who, b, site);
    });
    this.q = run.catch(() => {});
    try { return await run; } catch (e) { return { code: 500, body: { ok: false, error: 'server-error' } }; }
  }
  liveFileData(e, p, v, kind, c, k) { return liveFile(this.ctx.storage, e, p, v, kind, c, k); }
  // the cron: old photos go, and the couple gets their gallery and a review request the day after the event
  async liveTick() {
    const run = this.q.then(() => liveCron(this.ctx.storage));
    this.q = run.catch(() => {});
    let mails = []; try { mails = await run; } catch (e) { return; }
    for (const m of mails) {
      if (m.kind === 'capsule') {   // a year after the event: the time capsule opens
        await sendMail(this.env, { to: m.to, fromName: m.biz || FRAME_NAME, replyTo: m.owner || ADMIN_EMAIL, subject: '💌 שנה לאירוע: קפסולת הזמן שלכם נפתחה',
          text: 'שלום' + (m.name ? ' ' + m.name : '') + ',\n\nבדיוק לפני שנה חגגתם את ' + m.title + '. באירוע ' + m.count + ' מהאורחים השאירו לכם הודעות בקפסולת הזמן, דרך הקוד שעל המגנטים, והן נפתחות היום:\n' +
            'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/capsule.html?e=' + m.e + '&v=' + m.v + '\n\nמזל טוב ליום השנה!\n' + (m.biz || FRAME_NAME) });
        continue;
      }
      const album = 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/album.html?e=' + m.e + '&v=' + m.v;
      await sendMail(this.env, { to: m.to, fromName: m.biz || FRAME_NAME, replyTo: m.owner || ADMIN_EMAIL, subject: '📸 התמונות והברכות מ' + m.title,
        text: 'שלום' + (m.name ? ' ' + m.name : '') + ',\n\nתודה שבחרתם בנו! כל המגנטים, התמונות שהאורחים צילמו והברכות שהשאירו מחכים לכם כאן:\n' + album +
          (m.google ? '\n\nנהניתם? נשמח מאוד להמלצה קצרה בגוגל, זה עוזר לנו המון:\n' + m.google : '') + '\n\nמזל טוב!\n' + (m.biz || FRAME_NAME) });
    }
  }
  // in the main object: once a day in the evening (Israel), the owner gets the day of אופטימוס by email: who registered, who
  // started a trial or worked an event, upgrade requests waiting, payments, hours of use, and where every customer stands
  studioDigest(force) {
    const run = this.q.then(async () => {
      const st = await this.load(), sd = st.sd, now = Date.now();
      const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', hourCycle: 'h23' }).format(new Date(now)));
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date(now));
      if (!force && (hour < 20 || sd.digestDay === today)) return null;
      const DAY = 86400000, since = now - DAY, recent = (iso) => iso && Date.parse(iso) > since;
      const L = Object.values(sd.licenses || {}), T = Object.values(sd.trialLeads || {});
      const tier = (x) => x.paid && (!x.paidUntil || Date.parse(x.paidUntil) > now) ? 'מנוי/רישיון' : x.passUntil && Date.parse(x.passUntil) > now ? 'כרטיס אירוע' : x.trial ? (Date.parse(x.trial.start) + 90 * DAY > now && ((x.trial.events || []).length < 2 || Date.parse(x.trial.start) + 30 * DAY > now) ? 'ניסיון' : 'חינמי') : x.paid ? 'מנוי/רישיון' : 'ממתין לתשלום';
      const count = {}; L.forEach((x) => { const t = tier(x); count[t] = (count[t] || 0) + 1; });
      const hrs = (m) => (Math.round((m || 0) / 6) / 10) + ' ש׳';
      const usedToday = L.map((x) => ({ x, m: ((x.usage || {}).days || {})[today] || 0 })).filter((u) => u.m > 0).sort((a, z) => z.m - a.m);
      const newLeads = T.filter((t) => recent(t.firstAt)), verified = T.filter((t) => recent(t.verifiedAt));
      const trials = L.filter((x) => x.trial && recent(x.trial.start)), events = L.filter((x) => x.trial && (x.trial.events || []).includes(today));
      const reqs = L.filter((x) => x.planReq), pays = L.flatMap((x) => (x.payments || []).filter((p) => recent(p.at)).map((p) => ({ x, p })));
      const quiet = L.filter((x) => tier(x) === 'ניסיון' && (!x.usage || !x.usage.min) && Date.parse(x.createdAt) < now - DAY);
      // 📈 v260: the download page's funnel for today, per source (the server keys days by Israel summer time, so +3h)
      const fd = (sd.funnel || {})[new Date(now + 3 * 3600000).toISOString().slice(0, 10)] || {}, ft = {};
      for (const X of Object.values(fd)) for (const [k, v] of Object.entries(X)) ft[k] = (ft[k] || 0) + v;
      if (!force && !newLeads.length && !verified.length && !trials.length && !usedToday.length && !reqs.length && !pays.length && !ft.visit && !ft.pvisit) { sd.digestDay = today; await this.save(st); return null; }
      const who = (x) => (x.name || x.email) + (x.phone ? ' · ' + x.phone : ''), PN = { pass: 'כרטיס אירוע', month: 'חודש', year: 'שנה', full: 'רישיון מלא' };
      const lines = ['📊 אופטימוס היום (' + today + ')', '',
        '⬇ נרשמו: ' + newLeads.length + ' · אימתו מייל: ' + verified.length + ' · התחילו ניסיון: ' + trials.length + ' · עבדו אירוע בניסיון: ' + events.length,
        '⏱️ שעות שימוש היום: ' + hrs(usedToday.reduce((a, u) => a + u.m, 0)) + ' אצל ' + usedToday.length + ' לקוחות',
        '👥 כל הלקוחות: ' + Object.entries(count).map(([k, v]) => k + ' ' + v).join(' · '), ''];
      if (ft.visit || ft.pvisit) lines.push('📈 דף ההורדה היום: נכנסו ' + (ft.visit || 0) + ' · צפו בסרטון ' + (ft.video || 0) + ' · נרשמו ' + (ft.reg || 0) + ' · הורידו ' + (ft.download || 0) + (ft.pvisit ? ' · דף שותפים ' + ft.pvisit + ' (הצטרפו ' + (ft.pjoin || 0) + ')' : ''),
        ...Object.entries(fd).sort((a, z) => (z[1].visit || 0) - (a[1].visit || 0)).slice(0, 8).map(([k, X]) => '  • ' + k + ': ' + (X.visit || 0) + ' נכנסו, ' + (X.video || 0) + ' סרטון, ' + (X.reg || 0) + ' נרשמו, ' + (X.download || 0) + ' הורידו'), '');
      if (newLeads.length) lines.push('📝 נרשמים חדשים (כדאי להתקשר):', ...newLeads.map((t) => '  • ' + who(t) + ' · ' + t.email + (t.verified ? ' ✔' : ' (לא אימת)')), '');
      if (reqs.length) lines.push('📩 בקשות שדרוג פתוחות:', ...reqs.map((x) => '  • ' + who(x) + ' · ' + (PN[x.planReq.want] || x.planReq.want)), '');
      if (pays.length) lines.push('💰 תשלומים:', ...pays.map(({ x, p }) => '  • ' + who(x) + ' · ' + p.amount + ' ₪' + (p.kind ? ' (' + (PN[p.kind] || p.kind) + ')' : '')), '');
      if (usedToday.length) lines.push('⏱️ עבדו היום:', ...usedToday.slice(0, 15).map((u) => '  • ' + who(u.x) + ' · ' + hrs(u.m) + ' · ' + tier(u.x)), '');
      if (quiet.length) lines.push('😴 בניסיון ועוד לא השתמשו (טלפון יעזור):', ...quiet.slice(0, 10).map((x) => '  • ' + who(x)), '');
      lines.push('הכל במסך הניהול ← רישיונות סטודיו:', 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/admin.html#licenses', 'המשפך וההוצאות על פרסום ← מאיפה הגיעו הנרשמים:', 'https://devopsdevopshaim-wq.github.io/devops-hub/frame-studio/admin.html#sources');
      sd.digestDay = today; await this.save(st);
      return { to: ADMIN_EMAIL, fromName: 'אופטימוס', subject: '📊 אופטימוס היום: ' + newLeads.length + ' נרשמו, ' + trials.length + ' התחילו ניסיון, ' + reqs.length + ' בקשות', text: lines.join('\n') };
    });
    this.q = run.catch(() => {});
    return run.then((m) => m ? sendMail(this.env, m) : null).catch(() => null);
  }
  // in the main object: אופטימוס over a week, for the owner's Saturday-night summary (counts and payments, nothing private)
  async licWeek(from, to) {
    const st = await this.load(), sd = st.sd, inW = (iso) => { const t = Date.parse(iso || ''); return t >= from && t <= to; };
    const L = Object.values(sd.licenses || {});
    return { payments: L.flatMap((x) => (x.payments || []).filter((p) => inW(p.at)).map((p) => ({ name: x.name || x.email, amount: Number(p.amount) || 0 }))),
      leads: Object.values(sd.trialLeads || {}).filter((t) => inW(t.firstAt)).length, trials: L.filter((x) => x.trial && inW(x.trial.start)).length, requests: L.filter((x) => x.planReq).length };
  }
  // in the main object: the frame shop's customer accounts (no passwords, no sessions)
  async frameAccounts() {
    const st = await this.load(), sess = st.sd.sessions || {}, online = {};
    for (const s of Object.values(sess)) if (s && s.exp > Date.now()) online[s.email] = 1;
    return Object.values(st.sd.clients || {}).filter((c) => c && Array.isArray(c.sites) && c.sites.includes('frame')).map((c) => ({ email: c.email, name: c.name || '', phone: c.phone || '',
      createdAt: c.createdAt || null, lastLogin: c.lastLogin || null, lastSeen: c.lastSeen || null, active: c.active !== false, online: !!online[c.email], only: c.sites.length === 1 }));
  }
  // who came in to the customer screen (name, email or phone, first and last visit, how many, verified by a code or not)
  async frameVisitors() {
    const st = await this.load();
    return Object.values(st.sd.frameVisitors || {}).sort((a, z) => Date.parse(z.lastAt || 0) - Date.parse(a.lastAt || 0)).slice(0, 2000)
      .map((v) => ({ name: v.name || '', email: v.email || '', phone: v.phone || '', firstAt: v.firstAt || null, lastAt: v.lastAt || null, visits: v.visits || 0, verified: !!v.verified }));
  }
  // block or unblock a frame-only customer; blocking also ends their sessions
  frameAccountSet(email, active) {
    const run = this.q.then(async () => {
      const st = await this.load(), e = email.toLowerCase(), c = (st.sd.clients || {})[e];
      if (!c || !Array.isArray(c.sites) || !c.sites.includes('frame')) return { ok: false, error: 'not-found' };
      if (c.sites.length !== 1) return { ok: false, error: 'not-frame-only' };
      c.active = active;
      if (!active) for (const [h, s] of Object.entries(st.sd.sessions || {})) if (s && s.email === e) delete st.sd.sessions[h];
      await this.save(st);
      return { ok: true, email: e, active };
    });
    this.q = run.catch(() => {});
    return run.catch(() => ({ ok: false, error: 'server-error' }));
  }

  async load() {
    const m = await this.ctx.storage.list();
    const sd = {}, orig = {};
    for (const [k, v] of m) { sd[k] = v; orig[k] = JSON.stringify(v); }
    return { sd, orig };
  }
  async save({ sd, orig }) {
    for (const k of Object.keys(sd)) {
      if (sd[k] === undefined) { if (k in orig) await this.ctx.storage.delete(k); continue; }
      if (JSON.stringify(sd[k]) !== orig[k]) await this.ctx.storage.put(k, sd[k]);
    }
    for (const k of Object.keys(orig)) if (!(k in sd)) await this.ctx.storage.delete(k);
  }

  // ---- the availability monitor: every public address in knowledge.json is fetched; the result is kept for the status page and Maya
  async runMonitor(notify) {
    const env = this.env, st = await this.load();
    const mk = (json, nodes = {}, input) => ({ $json: json, $getWorkflowStaticData: () => st.sd, require: requireShim, $: (n) => first(n, nodes), ENV: env, helpers: { httpRequest: n8nHttp }, ...(input ? { $input: input } : {}) });
    const K = await n8nHttp({ method: 'GET', url: KNOWLEDGE, json: true, timeout: 15000 });
    const targets = await monitorTargets(mk({}, {}, { first: () => ({ json: K }), all: () => [{ json: K }] }));
    const checks = new Array(targets.length);
    let next = 0;
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (next < targets.length) {
        const i = next++;
        try { const r = await n8nHttp({ method: 'GET', url: targets[i].json.url, returnFullResponse: true, ignoreHttpStatusErrors: true, json: false, timeout: 20000 }); checks[i] = { json: { statusCode: r.statusCode, body: typeof r.body === 'string' ? r.body : '' } }; }
        catch (e) { checks[i] = { json: { error: { message: String(e.message || e) } } }; }
      }
    }));
    const sum = (await monitorSummarize(mk({}, { 'Monitor · Targets': targets }, { first: () => checks[0], all: () => checks })))[0].json;
    await this.save(st);
    if (notify && sum.newlyDown && sum.newlyDown.length) {
      await sendMail(env, { to: ADMIN_EMAIL, subject: 'SPIDER: ' + sum.newlyDown.length + ' אתרים הפסיקו לעבוד', text: sum.newlyDown.map((r) => r.title + ' — ' + r.url + ' (' + (r.code ? 'HTTP ' + r.code : (r.error || 'אין תשובה')) + ')').join('\n'), alert: true });
    }
    return sum;
  }

  async handle(request, rt) {
    const env = this.env;
    const raw = request.method === 'GET' ? '' : await request.text();
    if (raw.length > rt.max) return reply({ ok: false, error: 'too-big' }, 413);
    let body = {};
    const ct = request.headers.get('content-type') || '';
    try {
      if (/json/.test(ct)) body = JSON.parse(raw || '{}');
      else if (/x-www-form-urlencoded/.test(ct)) body = Object.fromEntries(new URLSearchParams(raw));
      else body = raw || {};   // text/plain: the handler parses it itself, as it did under n8n
    } catch (e) { body = {}; }
    const headers = {};
    request.headers.forEach((v, k) => { headers[k] = v; });
    // the address the platform saw (a client cannot forge this one)
    headers['x-forwarded-for'] = request.headers.get('cf-connecting-ip') || 'unknown';
    const st = await this.load();
    const $getWorkflowStaticData = () => st.sd;
    const helpers = { httpRequest: n8nHttp };
    // the hubs flow may hand a photo to the free image service through a short-lived link on this server
    const origin = new URL(request.url).origin, self = this;
    const ENVX = rt.svc === 'hubs' ? new Proxy(env, { get: (t, k) => (k === 'TMP_PUT' ? (b64, mime) => self.tmpPut(origin, b64, mime) : t[k]) }) : env;
    const ctx = (json, nodes = {}) => ({ $json: json, $getWorkflowStaticData, require: requireShim, $: (n) => first(n, nodes), ENV: ENVX, helpers });
    let h;
    try {
      if (rt.kind === 'status') {
        const q = Object.fromEntries(new URL(request.url).searchParams);
        const fresh = (await statusFresh(ctx({ query: q })))[0].json.fresh;
        if (!fresh) { await this.save(st); try { await this.runMonitor(false); } catch (e) { /* the page shows the last known state */ } const again = await this.load(); st.sd = again.sd; st.orig = again.orig; }
        const r = (await statusRender(ctx({}, { 'Status · Webhook': { query: q } })))[0].json;
        return new Response(r.body, { status: 200, headers: { ...CORS, 'Content-Type': r.contentType || 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src https://devopsdevopshaim-wq.github.io data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" } });
      }
      if (rt.kind === 'heygen') {
        let hb = {}; try { hb = typeof body === 'string' ? JSON.parse(body) : (body || {}); } catch (e) { hb = {}; }
        const w = sessionOf(st.sd, hb.token);
        // a video minute costs money: only signed-in people, a few sessions an hour each
        if (!w) return reply({ ok: true, available: false, reason: /^[a-f0-9]{48}$/.test(String(hb.token || '')) ? 'signin' : 'old-session' });
        // live avatars run on LiveAvatar (its own key and credits, LITE mode): the server mints the session and speaks Hebrew through Gemini
        // TTS; the page only gets the room credentials and streams the audio to the avatar. The key never reaches a page.
        if (!env.LIVEAVATAR_API_KEY || !env.GEMINI_API_KEY) return reply({ ok: true, available: false, reason: 'off' });
        const LA = 'https://api.liveavatar.com', KEY = { 'X-API-KEY': env.LIVEAVATAR_API_KEY, 'Content-Type': 'application/json' };
        if (hb.action === 'speak') {
          const text = String(hb.text || '').replace(/\s+/g, ' ').trim().slice(0, 700);
          if (!text) return reply({ ok: false, error: 'empty' }, 400);
          st.sd.heygenSay = st.sd.heygenSay || {};
          const sk = w.email, tn = Date.now(), sa = (st.sd.heygenSay[sk] || []).filter((x) => tn - x < 60000);
          if (sa.length >= 12) return reply({ ok: false, error: 'limit' }, 429);
          sa.push(tn); st.sd.heygenSay[sk] = sa; await this.save(st);
          let tr, tj = {};
          try {
            tr = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + (env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts') + ':generateContent', { method: 'POST', headers: { 'x-goog-api-key': env.GEMINI_API_KEY, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(25000),
              body: JSON.stringify({ contents: [{ parts: [{ text: 'אמרי בעברית טבעית, בחום ובקצב רגיל של שיחה: ' + text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: env.GEMINI_TTS_VOICE || 'Kore' } } } } }) });
            tj = await tr.json().catch(() => ({}));
          } catch (e) { tr = null; }
          const part = tj && tj.candidates && tj.candidates[0] && tj.candidates[0].content && tj.candidates[0].content.parts && tj.candidates[0].content.parts.find((x) => x.inlineData);
          if (!part) return reply({ ok: false, error: 'tts-' + (tr ? tr.status : 'net') });
          return reply({ ok: true, audio: part.inlineData.data, rate: 24000 });
        }
        if (hb.action === 'stop') {
          if (hb.session && /^[\w-]{20,}$/.test(String(hb.session))) { try { await fetch(LA + '/v1/sessions/stop', { method: 'POST', headers: { 'X-API-KEY': env.LIVEAVATAR_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ session_id: String(hb.session) }), signal: AbortSignal.timeout(8000) }); } catch (e) { /* the session times out by itself */ } }
          return reply({ ok: true });
        }
        if (hb.action !== 'start') return reply({ ok: true, available: true, minutes: 5 });
        st.sd.heygenUse = st.sd.heygenUse || {};
        const k = w.email, nowT = Date.now(), arr = (st.sd.heygenUse[k] || []).filter((x) => nowT - x < 3600000);
        if (arr.length >= 6) return reply({ ok: false, error: 'limit' }, 429);
        arr.push(nowT); st.sd.heygenUse[k] = arr; await this.save(st);
        const sandbox = /^(1|true|yes)$/i.test(String(env.LIVEAVATAR_SANDBOX || ''));
        // the avatar is picked by its name from the public list (default "Emma (Fullbody)"), or by LIVEAVATAR_AVATAR_ID; Sarah (Fullbody) if the name is not found
        let avatar = sandbox ? 'dd73ea75-1218-4ef3-92ce-606d5f7fbc0a' : (env.LIVEAVATAR_AVATAR_ID || await findAvatar(env.LIVEAVATAR_API_KEY, env.LIVEAVATAR_AVATAR_NAME || 'Emma (Fullbody)') || '3b87f156-f007-496d-aaea-1d5b75795444');
        let r, j = {};
        try {
          r = await fetch(LA + '/v1/sessions/token', { method: 'POST', headers: KEY, signal: AbortSignal.timeout(15000), body: JSON.stringify({ mode: 'LITE', avatar_id: avatar, is_sandbox: sandbox, video_settings: { quality: 'high', encoding: 'H264' } }) });
          j = await r.json().catch(() => ({}));
        } catch (e) { r = null; }
        const d = (j && j.data) || {}, tok = d.session_token || d.token;
        if (!tok) return reply({ ok: false, error: 'token-' + (r ? r.status : 'net') + (j && j.code ? '-' + j.code : '') + (j && typeof j.message === 'string' ? ' ' + j.message.replace(/[^\w .,:'-]/g, '').slice(0, 90) : '') });
        let r2, j2 = {};
        try { r2 = await fetch(LA + '/v1/sessions/start', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(25000) }); j2 = await r2.json().catch(() => ({})); } catch (e) { r2 = null; }
        const s2 = (j2 && j2.data) || {};
        if (!s2.livekit_url || !s2.livekit_client_token || !s2.ws_url) return reply({ ok: false, error: 'start-' + (r2 ? r2.status : 'net') + (j2 && j2.code ? '-' + j2.code : '') });
        return reply({ ok: true, session: s2.session_id, url: s2.livekit_url, clientToken: s2.livekit_client_token, ws: s2.ws_url, seconds: s2.max_session_duration || 300 });
      }
      if (rt.kind === 'layout') {
        let lb = {}; try { lb = typeof body === 'string' ? JSON.parse(body) : (body || {}); } catch (e) { lb = {}; }
        if (lb.action !== 'save') return reply({ ok: true, layout: st.sd.layout || null });
        const w = sessionOf(st.sd, lb.token);
        if (!w || w.role !== 'admin') return reply({ ok: false, error: 'admin-only' }, 403);
        let L; try { L = JSON.parse(String(lb.layout || '')); } catch (e) { return reply({ ok: false, error: 'bad-layout' }, 400); }
        const id = (x) => typeof x === 'string' && /^[\w.-]{1,60}$/.test(x);
        const clean = { cats: [], order: {}, moved: {}, at: Date.now() };
        for (const c of (Array.isArray(L.cats) ? L.cats : []).slice(0, 40)) {
          if (!c || !id(c.id) || typeof c.name !== 'string') continue;
          clean.cats.push({ id: c.id, name: c.name.replace(/[<>]/g, '').trim().slice(0, 40) || c.id });
        }
        if (!clean.cats.length) return reply({ ok: false, error: 'no-tabs' }, 400);
        for (const [k, v] of Object.entries(L.order && typeof L.order === 'object' ? L.order : {}).slice(0, 60)) {
          if (id(k) && Array.isArray(v)) clean.order[k] = v.filter(id).slice(0, 300);
        }
        for (const [k, v] of Object.entries(L.moved && typeof L.moved === 'object' ? L.moved : {}).slice(0, 400)) {
          if (id(k) && id(v)) clean.moved[k] = v;
        }
        st.sd.layout = clean; await this.save(st);
        return reply({ ok: true, layout: clean });
      }
      if (rt.kind === 'jarvis') {
        const { sid, text } = jarvisInput(body);
        if (!text) return reply({ output: 'אני כאן. מה תרצה לשאול?' });
        if (!jarvisAllowed(headers['x-forwarded-for'])) return reply({ output: 'שאלת הרבה בזמן קצר. אפשר לנסות שוב בעוד כמה דקות.' });
        this.chats = this.chats || new Map();
        const hist = this.chats.get(sid) || [];
        hist.push({ role: 'user', text });
        // keys from the deploy's secrets, else the ones the admin saved in the vault on the AI page
        let vault = {}; try { vault = JSON.parse((st.sd.aiVault && st.sd.aiVault.blob) || '{}') || {}; } catch (e) { vault = {}; }
        const vk = (n) => String((vault[n] && vault[n].key) || '').trim();
        const a = await jarvisAsk({ ...env, GEMINI_API_KEY: env.GEMINI_API_KEY || vk('gemini'), ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY || vk('claude'), OPENAI_API_KEY: env.OPENAI_API_KEY || vk('openai'), AI: env.AI }, hist);
        if (!a.text) { hist.pop(); return reply({ output: NO_ANSWER, tried: a.tried }); }
        hist.push({ role: 'assistant', text: a.text });
        this.chats.set(sid, hist.slice(-16));
        if (this.chats.size > 300) this.chats.delete(this.chats.keys().next().value);
        return reply({ output: a.text, by: a.by });
      }
      if (rt.kind === 'mail' || rt.kind === 'mailcb') {
        const origin = new URL(request.url).origin;
        if (rt.kind === 'mailcb') {
          const r = await mailCallback(env, st, new URL(request.url), origin);
          await this.save(st);
          return new Response(null, { status: 302, headers: { Location: r.redirect, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
        }
        const r = await mailHandle(env, st, body, origin);
        await this.save(st);
        return reply(r.body, r.code);
      }
      if (rt.kind === 'guide') {
        let gb = {}; try { gb = typeof body === 'string' ? JSON.parse(body) : (body || {}); } catch (e) { gb = {}; }
        const norm = (await guideNormalize(ctx({ body, headers })))[0].json;
        if (norm.blocked) { const r = (await guideBlocked(ctx(norm)))[0].json; await this.save(st); return reply({ answer: r.answer, project: r.project, next: r.next }); }
        let output = '';
        try {
          const K = await n8nHttp({ method: 'GET', url: env.KNOWLEDGE_URL || KNOWLEDGE, json: true, timeout: 15000 });
          let S = {}; try { S = await n8nHttp({ method: 'GET', url: env.SERVICES_URL || SERVICES, json: true, timeout: 10000 }); } catch (e) { S = {}; }
          const hide = new Set((Array.isArray(gb.exclude) ? gb.exclude : []).map(String));
          if (hide.size) K.projects = K.projects.filter((p) => !hide.has(p.id));
          const c = (await guideContext(ctx(norm, { 'Agents · Load knowledge': K, 'Agents · Normalize': norm })))[0].json;
          const g = c.groups || {}, cut = (x) => String(x || '').slice(0, 14000);
          const sv = ((S && S.services) || []).map((x) => '- ' + x.title + (x.from ? ' · מ־' + x.from + ' ₪ ' + (x.unit || '') : '') + ' · ' + (x.pitch || '')).join('\n');
          const system = c.system + '\n\nהמידע שלך על הפרויקטים, לפי תחום (השתמשי בו, אל תמציאי):\n' +
            ['devops', 'ai', 'data', 'tools', 'web'].map((k) => '### ' + k + '\n' + cut(g[k])).join('\n') + '\n### תהליך\n' + cut(g.pipeline) + '\n### זמינות האתרים\n' + cut(g.status) +
            '\n### שירותים ומחירים\n' + sv + '\n\nענו תמיד בעברית, אנושית וקצרה. אם השאלה כללית (לא על הפרויקטים), ענו עליה בקצרה ובנחמדות ואז חברו חזרה למה שחיים יכול לעשות בשביל המבקר.';
          const hist = (Array.isArray(gb.history) ? gb.history : []).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', text: String(m.text || '').slice(0, 800) })).filter((m) => m.text).slice(-8);
          while (hist.length && hist[0].role !== 'user') hist.shift();
          let vault = {}; try { vault = JSON.parse((st.sd.aiVault && st.sd.aiVault.blob) || '{}') || {}; } catch (e) { vault = {}; }
          const vk = (n) => String((vault[n] && vault[n].key) || '').trim();
          const a = await askChain({ ...env, GEMINI_API_KEY: env.GEMINI_API_KEY || vk('gemini'), ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY || vk('claude'), OPENAI_API_KEY: env.OPENAI_API_KEY || vk('openai'), AI: env.AI },
            system, hist.concat([{ role: 'user', text: c.question }]), 1500);
          output = a.text;
          if (!output) {
            // no AI answered: still a real answer, from the site's own knowledge
            const l = localGuide(K, S, c.question, norm.page);
            output = l.answer + (l.project ? '\nPROJECT: ' + l.project : '') + (l.next || []).map((x) => '\nNEXT: ' + x).join('');
          }
        } catch (e) { output = ''; }
        const r = (await guideShape(ctx({ output }, { 'Agents · Normalize': norm })))[0].json;
        await this.save(st);
        return reply({ answer: r.answer, project: r.project, next: r.next });
      }
      // a picture costs the owner money: the caller's licence must have designs left (the owner: always)
      let aiTok = null, aiG = null;
      if (rt.svc === 'hubs') {
        let hb = {}; try { hb = typeof body === 'string' ? JSON.parse(body || '{}') : (body || {}); } catch (e) { hb = {}; }
        if (hb && (hb.action === 'restyle' || hb.action === 'image' || hb.action === 'ai-left')) {
          aiTok = String(hb.token || ''); aiG = await env.STATE.get(env.STATE.idFromName('main')).aiCheck(aiTok);
          if (hb.action === 'ai-left') return reply({ ok: true, ai: aiLeft(aiG) });
          if (!aiG.owner && aiG.used >= aiG.max) return reply({ ok: false, error: aiG.key === 'anon' ? 'quota' : 'quota-plan', ai: aiLeft(aiG) }, 429);
        }
      }
      if (rt.fn) {
        // a one-node flow: run it, keep the state, answer (a new lead also sends an email to the admin)
        const r = (await rt.fn(aiG ? Object.assign(ctx({ body, headers }), { ENV: new Proxy(ENVX, { get: (t, k) => (k === 'AI_GATE' ? (aiG.owner ? 'owner' : aiG.key === 'anon' ? 'anon' : 'lic') : t[k]) }) }) : ctx({ body, headers })))[0].json;
        if (aiG && r.body && r.body.ok && r.body.image) { try { r.body.ai = await env.STATE.get(env.STATE.idFromName('main')).aiDone(aiTok); } catch (e) { /* the design is already made */ } }
        if (rt.lead && r.notify && r.lead) {
          const l = r.lead;
          await sendMail(env, { to: ADMIN_EMAIL, subject: 'ליד חדש: ' + l.name + (l.service ? ' · ' + l.service : ''),
            text: 'שם: ' + l.name + '\nטלפון: ' + l.phone + '\nעסק: ' + l.biz + '\nשירות: ' + l.service + (l.code ? '\nמבצע: ' + l.code : '') + '\n\n' + l.msg + '\n\nוואטסאפ: https://wa.me/' + String(l.phone).replace(/\D/g, '').replace(/^0/, '972') });
        }
        await this.save(st);
        return reply(r.body, r.code || 200);
      }
      h = (await handle(ctx({ body, headers })))[0].json;
      let cur = h;
      if (h.invoice) {
        // Morning (חשבונית ירוקה): a token, then the document, then keep its number on the payment
        let tok = {}, doc = {};
        try { const r = await fetch(h.invoice.tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(h.invoice.auth) }); tok = await r.json(); } catch (e) { tok = { error: { message: 'token-failed' } }; }
        try {
          const r = await fetch(h.invoice.apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (tok.accessToken || '') }, body: JSON.stringify(h.invoice.doc) });
          doc = await r.json();
        } catch (e) { doc = { error: { message: 'create-failed' } }; }
        cur = (await invoiceSave(ctx(doc, { 'Auth · Handle': h })))[0].json;
      }
      if (cur.mail) {
        const res = await sendMail(env, cur.mail);
        cur = (await afterMail(ctx(res, { 'Send an email?': cur })))[0].json;
        // why a mail did not go out (no secrets in it): for the page's own message and the deploy's mail check
        if (res && res.error && cur.body && cur.body.error === 'mail-failed') {
          cur.body.why = String(res.error).slice(0, 100);
        }
      }
      // a second mail with the same answer: the owner's copy of a receipt
      if (h.mail2) await sendMail(env, h.mail2).catch(() => {});
      // the owner hears on WhatsApp who signed up and who signed in (never blocks the answer)
      let waMsg = null;
      const pr = phoneReady(env);
      if ((pr.wa || pr.tg) && cur.body && cur.body.ok && body && typeof body === 'object') { try { waMsg = waNote(st.sd, body, Date.now(), ADMIN_EMAIL); } catch (e) { waMsg = null; } }
      await this.save(st);
      if (waMsg) {
        const p = (async () => {
          let id = env.TELEGRAM_CHAT_ID ? String(env.TELEGRAM_CHAT_ID) : ((await this.ctx.storage.get('tgChat')) || '');
          if (!id && pr.tg) { const f = await tgFindChat(env); if (f.ok) { id = f.chatId; await this.ctx.storage.put('tgChat', id); } }
          return ownerPing(env, waMsg, id);
        })();
        try { this.ctx.waitUntil(p); } catch (e) { await p; }
      }
      return reply(cur.body, cur.code || 200);
    } catch (e) {
      // nothing is kept from a failed request
      return reply({ ok: false, error: 'server-error' }, 500);
    }
  }
}
