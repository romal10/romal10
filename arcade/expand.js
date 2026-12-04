/* Expand: turns the 3D table into a full-screen game. Uses the browser's real fullscreen where it exists
   (desktop, Android) and a full-window overlay everywhere else (iPhone Safari). Works on the arcade page and on Ludo.
   Press F to toggle, Esc to leave. A small bar keeps the status, the die (Ludo) and the camera buttons within reach. */
(function () {
'use strict';
const $ = id => document.getElementById(id), body = document.body;
const host = () => $('board-wrap') || $('stage');           /* Ludo expands its whole table so the name tags come along */
const stage = () => $('stage');
let bar, usedFs = false, poll = 0;

function visible(el) { return !!el && el.getClientRects().length > 0; }
function build() {
  if (bar) return; bar = document.createElement('div'); bar.id = 'xbar'; bar.hidden = true;
  bar.innerHTML = '<span id="xstat" aria-live="polite"></span><span class="xbtns"><button type="button" id="xroll" class="main" hidden></button><button type="button" id="xcam">↺ Camera</button><button type="button" id="xtop">⬇ Top view</button><button type="button" id="xclose" class="main">✕ Close</button></span>';
  body.appendChild(bar);
  const proxy = (from, ids) => from.addEventListener('click', () => { for (const id of ids) { const b = $(id); if (b && !b.hidden) { b.click(); break; } } });
  proxy($('xroll'), ['die']); proxy($('xcam'), ['resetview', 'cam']); proxy($('xtop'), ['topcam']);
  $('xclose').addEventListener('click', () => toggle(false));
}
function sync() {
  const s = $('status'), tn = $('turnname'), die = $('die');
  $('xstat').textContent = [tn && tn.textContent, s && s.textContent].filter(Boolean).join(' · ');
  const r = $('xroll'); r.hidden = !die || die.hidden; if (!r.hidden) { r.textContent = die.textContent; r.disabled = die.disabled; }
  $('xtop').hidden = !$('topcam') || $('topcam').hidden;
}
function on() {
  const h = host(), st = stage(); if (!visible(st)) return;
  build(); sync(); bar.hidden = false; body.classList.add('xp'); h.classList.add('xp-host'); st.dataset.fill = '1';
  const root = document.documentElement; usedFs = false;
  try { const f = root.requestFullscreen || root.webkitRequestFullscreen; if (f) { const p = f.call(root, { navigationUI: 'hide' }); usedFs = true; if (p && p.catch) p.catch(() => { usedFs = false; }); } } catch (e) { usedFs = false; }
  clearInterval(poll); poll = setInterval(sync, 250); kick();
  const b = $('xbtn'); if (b) b.textContent = '✕ Close';
}
function off() {
  const h = host(), st = stage(); clearInterval(poll); if (bar) bar.hidden = true;
  body.classList.remove('xp'); if (h) h.classList.remove('xp-host'); if (st) delete st.dataset.fill;
  if (document.fullscreenElement || document.webkitFullscreenElement) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {} }
  usedFs = false; kick(); const b = $('xbtn'); if (b) b.textContent = '⛶ Expand';
}
function kick() { for (const ms of [0, 80, 250, 600]) setTimeout(() => window.dispatchEvent(new Event('resize')), ms); }
function toggle(force) { const open = body.classList.contains('xp'), want = force === undefined ? !open : force; if (want === open) return; want ? on() : off(); }

document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && usedFs && body.classList.contains('xp')) off(); });
document.addEventListener('webkitfullscreenchange', () => { if (!document.webkitFullscreenElement && usedFs && body.classList.contains('xp')) off(); });
document.addEventListener('keydown', e => {
  const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  if (e.key === 'Escape' && body.classList.contains('xp')) toggle(false);
  else if ((e.key === 'f' || e.key === 'F') && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) toggle();
});
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#xbtn'); if (b) toggle(); });
window.Expand = { toggle };
})();
