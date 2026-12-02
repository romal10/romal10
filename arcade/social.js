/* Shared helpers for Chess and Ludo: share buttons, draggable name tags (each screen keeps its own places) and small charts. */
(function () {
'use strict';
const NS = 'http://www.w3.org/2000/svg';
const load = () => { try { const v = JSON.parse(localStorage.getItem('ludo.pos')); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
const save = o => { try { localStorage.setItem('ludo.pos', JSON.stringify(o)); } catch (e) {} };

/* ---------- copy and share ---------- */
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(() => true, () => fallback());
  return Promise.resolve(fallback());
  function fallback() { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} t.remove(); return ok; }
}
function share(box, getUrl, getText) {
  box.textContent = '';
  const msg = () => getText() + '\n\n' + getUrl();
  const say = (b, text) => { const old = b.dataset.label; b.textContent = text; setTimeout(() => { b.textContent = old; }, 2200); };
  const make = (label, title, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.label = label; b.title = title; if (cls) b.className = cls; b.addEventListener('click', () => fn(b)); box.appendChild(b); return b; };
  make('🟢 WhatsApp', 'Send the invite in WhatsApp', () => { window.open('https://wa.me/?text=' + encodeURIComponent(msg()), '_blank', 'noopener'); });
  make('🔵 Signal', 'Signal has no share link, so the invite is copied: paste it into Signal', b => copyText(msg()).then(ok => say(b, ok ? 'Copied: paste in Signal' : 'Copy failed')));
  make('📋 Copy link', 'Copy the invite link', b => copyText(getUrl()).then(ok => say(b, ok ? 'Copied!' : 'Copy failed')), 'main');
  if (navigator.share) make('📤 More…', 'Share with any app on this device', () => navigator.share({ title: 'Game invite', text: getText(), url: getUrl() }).catch(() => {}));
}

/* ---------- draggable name tags: positions are kept per screen, never sent to anyone ---------- */
const tags = new Map();
function inside(el, p) {                      // keep a tag reachable after a window resize
  const r = el.getBoundingClientRect(), W = document.documentElement.clientWidth, top = r.top + window.scrollY;
  let dx = 0, dy = 0; if (r.right < 48) dx = 48 - r.right; if (r.left > W - 48) dx = W - 48 - r.left; if (top < 0) dy = -top; if (top > document.documentElement.scrollHeight - 40) dy = document.documentElement.scrollHeight - 40 - top;
  p.x += dx; p.y += dy;
}
function drag(el, key) {
  const old = tags.get(key); if (old && old.el === el) return;
  const all = load(), pos = all[key] && Number.isFinite(all[key].x) && Number.isFinite(all[key].y) ? { x: all[key].x, y: all[key].y } : { x: 0, y: 0 };
  const apply = () => { el.style.translate = pos.x + 'px ' + pos.y + 'px'; }, keep = () => { const a = load(); if (pos.x || pos.y) a[key] = { x: Math.round(pos.x), y: Math.round(pos.y) }; else delete a[key]; save(a); };
  tags.set(key, { el, pos, apply, keep });
  el.classList.add('draggable'); el.style.touchAction = 'none'; el.tabIndex = 0; el.title = (el.title ? el.title + ' · ' : '') + 'Drag to move · arrow keys move it when focused';
  apply(); requestAnimationFrame(() => { inside(el, pos); apply(); });
  let id = null, sx = 0, sy = 0, ox = 0, oy = 0, moved = false;
  el.addEventListener('pointerdown', e => { if (e.button > 0) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; ox = pos.x; oy = pos.y; moved = false; });
  el.addEventListener('pointermove', e => {
    if (id !== e.pointerId) return; const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!moved) { if (Math.hypot(dx, dy) < 6) return; moved = true; try { el.setPointerCapture(id); } catch (x) {} el.classList.add('dragging'); }
    pos.x = ox + dx; pos.y = oy + dy; apply();
  });
  const end = e => { if (id !== e.pointerId) return; id = null; el.classList.remove('dragging'); if (moved) { inside(el, pos); apply(); keep(); el.dataset.dragged = '1'; setTimeout(() => { delete el.dataset.dragged; }, 50); } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('click', e => { if (el.dataset.dragged) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  el.addEventListener('keydown', e => { const k = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key]; if (!k || e.target !== el) return; e.preventDefault(); pos.x += k[0]; pos.y += k[1]; inside(el, pos); apply(); keep(); });
}
function resetTags(prefix) { const a = load(); for (const [key, t] of tags) if (key.startsWith(prefix)) { t.pos.x = t.pos.y = 0; t.apply(); delete a[key]; } save(a); }
function forget(prefix) { for (const key of [...tags.keys()]) if (key.startsWith(prefix)) tags.delete(key); }

/* ---------- a small line chart ---------- */
function chart(host, o) {
  host.textContent = '';
  const W = o.w || 320, H = o.h || 110, P = 8, min = o.min, max = o.max, n = Math.max(2, ...o.series.map(s => s.pts.length));
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img', 'aria-label': o.label || 'Chart' }, host);
  const x = i => P + (W - 2 * P) * i / (n - 1), y = v => H - P - (H - 2 * P) * (Math.max(min, Math.min(max, v)) - min) / (max - min);
  for (const f of [0.25, 0.5, 0.75]) el('line', { x1: P, x2: W - P, y1: P + (H - 2 * P) * f, y2: P + (H - 2 * P) * f, stroke: '#ffffff1f', 'stroke-width': 1 }, svg);
  if (o.zero !== undefined) el('line', { x1: P, x2: W - P, y1: y(o.zero), y2: y(o.zero), stroke: '#ffffff66', 'stroke-width': 1.2, 'stroke-dasharray': '4 3' }, svg);
  for (const s of o.series) {
    if (!s.pts.length) continue;
    const d = s.pts.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
    if (s.area) el('path', { d: d + ' L' + x(s.pts.length - 1).toFixed(1) + ' ' + y(o.zero !== undefined ? o.zero : min) + ' L' + x(0) + ' ' + y(o.zero !== undefined ? o.zero : min) + ' Z', fill: s.color, opacity: .25 }, svg);
    el('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    const last = s.pts.length - 1; el('circle', { cx: x(last), cy: y(s.pts[last]), r: 3.6, fill: s.color, stroke: '#fff', 'stroke-width': 1.2 }, svg);
  }
  for (const m of o.marks || []) { const c = el('circle', { cx: x(m.i), cy: y(m.y), r: 4.2, fill: m.color, stroke: '#fff', 'stroke-width': 1.2 }, svg); const t = el('title', {}, c); t.textContent = m.t || ''; }
}

window.Social = { share, drag, resetTags, forget, chart, copyText };
})();
