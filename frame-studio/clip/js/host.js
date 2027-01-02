// Inside אופטימוס (devops-hub/frame-studio, js/clip.js) the page runs in a frame of the same site: a way back and the studio's
// photos in one press. On its own address nothing here changes the page.
const MAX = 40;
let host = null, program = null; try { if (parent !== window) { host = parent.FS?.clip || null; program = parent.FSDesktop || (parent.FS?.wanRemote ? { wan: parent.FS.wanRemote, remote: true } : null); } } catch { /* a frame of another site */ }
/** The installed program around the page, or null in a browser. program.wan runs Wan2GP on this computer (devops-hub/desktop/wan.js).
 *  On a phone program.remote is set, and program.wan asks the user's own computer through the server (frame-studio/js/ai-relay.js). */
export { program };

export function connect(add) {
  if (!host) return; document.documentElement.classList.add('hosted');
  const back = document.createElement('button'); back.type = 'button'; back.id = 'back'; back.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg><span>לאופטימוס</span>'; back.onclick = () => host.close();
  document.querySelector('#top').prepend(back);
  const b = document.createElement('button'); b.type = 'button'; b.className = 'bring'; b.id = 'bring'; document.querySelector('#drop').after(b);
  const list = () => host.photos().slice(0, MAX);      // the marked ones, or all of them: an event holds hundreds, a film of 90 seconds about forty
  const draw = () => { const n = host.photos().length; b.hidden = !n; b.textContent = n === 1 ? 'להביא את התמונה מאופטימוס' : n <= MAX ? `להביא ${n} תמונות מאופטימוס` : `להביא את ${MAX} התמונות הראשונות מאופטימוס (מסמנים שם כדי לבחור אחרות)`; };
  b.onclick = async () => {
    const l = list(); b.disabled = true; b.textContent = 'מביא את התמונות…';
    const files = []; for (let i = 0; i < l.length; i += 4) { b.textContent = `מביא תמונות, ${i} מתוך ${l.length}`; files.push(...(await Promise.all(l.slice(i, i + 4).map((p) => host.photo(p.id).then((x) => new File([x], p.name || 'photo.jpg', { type: x.type || 'image/jpeg' }), () => null)))).filter(Boolean)); }
    try { await add(files); } finally { b.disabled = false; draw(); }
  };
  host.shown = draw; host.hidden = () => dispatchEvent(new Event('host-hidden')); draw();
}
