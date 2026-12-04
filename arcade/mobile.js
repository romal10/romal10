/* Shared phone helpers for Chess and Ludo: full-screen board switch, chat sheet, haptics, viewport units. */
(function () {
'use strict';
const $ = id => document.getElementById(id), body = document.body;
const mobile = () => matchMedia('(max-width: 860px), (pointer: coarse) and (max-width: 1200px)').matches;
const state = { full: false };
const listeners = [];

/* Switch the board between the normal page and a full-screen view. */
function setFull(on) {
  on = !!on; if (state.full === on) return; state.full = on;
  body.classList.toggle('mfull', on);
  const stage = $('stage'); if (stage) { if (on) stage.dataset.fill = '1'; else delete stage.dataset.fill; }
  window.scrollTo(0, 0); browserFs(on);
  for (const f of listeners) try { f(on); } catch (e) {}
  relayout();
}
/* on a desktop-sized window the full board also takes over the whole screen (the browser's own fullscreen); Esc leaves both */
let fsUsed = false;
function browserFs(on) {
  const root = document.documentElement, fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  try {
    if (on && !mobile() && !fsEl()) { const f = root.requestFullscreen || root.webkitRequestFullscreen; if (f) { fsUsed = true; const p = f.call(root, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => { fsUsed = false; }); } }
    else if (!on && fsEl() && fsUsed) { fsUsed = false; (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
  } catch (e) { fsUsed = false; }
}
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (!(document.fullscreenElement || document.webkitFullscreenElement) && fsUsed) { fsUsed = false; if (state.full) setFull(false); } });
function relayout() { requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); requestAnimationFrame(() => window.dispatchEvent(new Event('resize'))); }); }
function onFull(fn) { listeners.push(fn); }

/* Chat becomes a sheet that slides up on phones, opened by a round button. */
function chat() {
  const box = $('chatbox'); if (!box) return;
  const fab = document.createElement('button'); fab.id = 'chatfab'; fab.type = 'button'; fab.setAttribute('aria-label', 'Open chat'); fab.textContent = '💬';
  const dot = document.createElement('span'); dot.className = 'dot'; dot.hidden = true; fab.appendChild(dot);
  const shade = document.createElement('div'); shade.id = 'chatshade';
  const set = on => { body.classList.toggle('chatOpen', on); box.classList.toggle('open', on); if (on) dot.hidden = true; fab.textContent = on ? '✕' : '💬'; if (!on) fab.appendChild(dot); };
  fab.addEventListener('click', () => set(!body.classList.contains('chatOpen'))); shade.addEventListener('click', () => set(false));
  body.append(shade, fab);
  const sync = () => { body.classList.toggle('hasChat', !box.hidden); if (box.hidden) set(false); };
  new MutationObserver(sync).observe(box, { attributes: true, attributeFilter: ['hidden'] }); sync();
  const log = $('log'); if (log) new MutationObserver(() => { if (!body.classList.contains('chatOpen') && !box.hidden) dot.hidden = false; }).observe(log, { childList: true });
}

/* a soft ripple on the main buttons */
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('button.main'); if (!b || b.disabled) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 1.6, s = document.createElement('span'); s.className = 'ripplefx';
  s.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px'; b.appendChild(s); setTimeout(() => s.remove(), 600);
}, true);
window.Mobile = { mobile, setFull, onFull, relayout, full: () => state.full, $ };
chat();
})();
