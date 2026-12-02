/* Flat Ludo board: used when 3D is switched off or the browser cannot draw it. Same interface as the 3D table. */
(function () {
'use strict';
const NS = 'http://www.w3.org/2000/svg', START = [0,10,20,30], CORNER = [[0,0],[9,0],[9,9],[0,9]];
const TRACK = [[0,4],[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[4,0],[5,0],[6,0],[6,1],[6,2],[6,3],[6,4],[7,4],[8,4],[9,4],[10,4],[10,5],[10,6],[9,6],[8,6],[7,6],[6,6],[6,7],[6,8],[6,9],[6,10],[5,10],[4,10],[4,9],[4,8],[4,7],[4,6],[3,6],[2,6],[1,6],[0,6],[0,5]];
const HOME = [[[1,5],[2,5],[3,5],[4,5]], [[5,1],[5,2],[5,3],[5,4]], [[9,5],[8,5],[7,5],[6,5]], [[5,9],[5,8],[5,7],[5,6]]];
const cell = (p, i, prog) => prog < 0 ? [CORNER[p][0] + (i % 2), CORNER[p][1] + (i >> 1)] : prog >= 40 ? HOME[p][prog - 40] : TRACK[(START[p] + prog) % 40];
/* the yard slot each pawn sits in while at home; players can rearrange them and the arrangement stays (shared with the 3D table) */
const slots = [[0,1,2,3],[0,1,2,3],[0,1,2,3],[0,1,2,3]];
try { const s = JSON.parse(localStorage.getItem('ludo.slots') || 'null'); if (Array.isArray(s) && s.length === 4 && s.every(a => Array.isArray(a) && a.length === 4 && [0,1,2,3].every(k => a.includes(k)))) s.forEach((a, p) => a.forEach((k, i) => { slots[p][i] = k; })); } catch (e) {}
const saveSlots = () => { try { localStorage.setItem('ludo.slots', JSON.stringify(slots)); } catch (e) {} };
const cellOf = (p, i, prog) => cell(p, prog < 0 ? slots[p][i] : i, prog);
/* each pawn of a colour is a slightly different strength: some bold, some softer */
const TINT = [[1, 1.06], [.84, .9], [.96, 1], [.7, .82]];
function tint(hex, i) { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, sat = 0, l = (mx + mn) / 2; const d = mx - mn;
  if (d) { sat = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
  const t = TINT[i % 4]; sat = Math.min(1, sat * t[0]); l = Math.min(.66, l * t[1]);
  const q = (a, c, x) => { if (x < 0) x += 1; if (x > 1) x -= 1; return x < 1 / 6 ? a + (c - a) * 6 * x : x < .5 ? c : x < 2 / 3 ? a + (c - a) * (2 / 3 - x) * 6 : a; }, c2 = l < .5 ? l * (1 + sat) : l + sat - l * sat, a2 = 2 * l - c2, ch = x => Math.round(q(a2, c2, x) * 255).toString(16).padStart(2, '0');
  return '#' + ch(h + 1 / 3) + ch(h) + ch(h - 1 / 3); }
function create(host, onPawn, onDie, onStep) {
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  const svg = el('svg', { viewBox: '-0.2 -0.2 11.4 11.4', class: 'flat', role: 'img', 'aria-label': 'Ludo board' }, host);
  let key = '', pawns = [], can = [], turn = -1, die, dragged = false; const prog = {}, timers = {};
  function draw(v) {
    svg.textContent = ''; for (const k in prog) delete prog[k];
    const defs = el('defs', {}, svg), grad = (id, stops, attrs, tag) => { const g = el(tag || 'radialGradient', Object.assign({ id }, attrs || { cx: '35%', cy: '30%', r: '75%' }), defs); stops.forEach(([o, c]) => el('stop', { offset: o, 'stop-color': c }, g)); };
    v.colors.forEach((c, p) => [0,1,2,3].forEach(i => grad('pg' + p + i, [['0%', '#ffffffd0'], ['35%', tint(c, i)], ['100%', '#00000070']])));
    grad('cell', [['0%', '#fffdf6'], ['70%', '#f3e6c8'], ['100%', '#d9c398']]);
    grad('age', [['55%', '#0000'], ['100%', '#2a120a88']], { cx: '50%', cy: '50%', r: '72%' });
    grad('dg', [['0%', '#ffffffb0'], ['55%', '#0000'], ['100%', '#0000004d']], { x1: 0, y1: 0, x2: 1, y2: 1 }, 'linearGradient');
    grad('cyl', [['0%', '#000000c0'], ['16%', '#00000050'], ['34%', '#ffffff80'], ['46%', '#ffffff14'], ['72%', '#00000038'], ['100%', '#000000c0']], { x1: 0, y1: 0, x2: 1, y2: 0 }, 'linearGradient');
    grad('psh', [['0%', '#000000d0'], ['65%', '#00000070'], ['100%', '#0000']], { cx: '50%', cy: '50%', r: '50%' });
    grad('brass', [['0%', '#fff2b0'], ['55%', '#c89a2a'], ['100%', '#6d4a10']]);
    const rnd = (() => { let t = 20261203; return () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; })();
    const clip = el('clipPath', { id: 'bclip' }, defs); el('rect', { x: -.1, y: -.1, width: 11.2, height: 11.2, rx: .6 }, clip);
    el('rect', { x: -.1, y: -.1, width: 11.2, height: 11.2, rx: .6, fill: v.wood, stroke: '#3b1c0e', 'stroke-width': .26 }, svg);
    const wear = el('g', { 'clip-path': 'url(#bclip)' }, svg);
    for (let k = 0; k < 46; k++) { const y = -.1 + k * .25 + rnd() * .1, a1 = (rnd() - .5) * .5, a2 = (rnd() - .5) * .5;            /* wood grain */
      el('path', { d: 'M-.1 ' + y.toFixed(2) + ' C3 ' + (y + a1).toFixed(2) + ' 7 ' + (y + a2).toFixed(2) + ' 11.1 ' + (y + (a1 - a2) * .5).toFixed(2), fill: 'none', stroke: '#4a2312', 'stroke-width': .03 + rnd() * .07, opacity: .16 + rnd() * .22 }, wear); }
    for (let k = 0; k < 3; k++) { const cx = rnd() * 11, cy = rnd() * 11; for (let r = 1; r <= 3; r++) el('ellipse', { cx, cy, rx: .12 * r + .05, ry: .08 * r + .03, fill: 'none', stroke: '#3b1c0e', 'stroke-width': .025, opacity: .22 }, wear); }   /* knots */
    el('rect', { x: -.1, y: -.1, width: 11.2, height: 11.2, fill: '#8a4b1c', opacity: .3 }, wear);                                   /* warm oak tone */
    [[-.1, '#a8642a'], [2.7, '#7a4219'], [5.5, '#98561f'], [8.3, '#7d451a']].forEach(([x, c], k, all) => { el('rect', { x, y: -.1, width: (all[k + 1] ? all[k + 1][0] : 11.1) - x, height: 11.2, fill: c, opacity: .16 }, wear); if (k) { el('rect', { x: x - .02, y: -.1, width: .05, height: 11.2, fill: '#2a120a', opacity: .55 }, wear); el('rect', { x: x + .03, y: -.1, width: .03, height: 11.2, fill: '#ffe2b0', opacity: .3 }, wear); } });   /* planks and their seams */
    for (let k = 0; k < 4; k++) el('ellipse', { cx: rnd() * 11, cy: rnd() * 11, rx: .7 + rnd() * 1.4, ry: .5 + rnd(), fill: '#3b1c0e', opacity: .07 }, wear);  /* old stains */
    for (let k = 0; k < 55; k++) { const x = rnd() * 11, y = rnd() * 11, len = .25 + rnd() * 1.2, an = rnd() * Math.PI, light = rnd() > .45;   /* scratches */
      const x2 = x + Math.cos(an) * len, y2 = y + Math.sin(an) * len, mx = (x + x2) / 2 + (rnd() - .5) * .25, my = (y + y2) / 2 + (rnd() - .5) * .25;
      el('path', { d: 'M' + x.toFixed(2) + ' ' + y.toFixed(2) + ' Q' + mx.toFixed(2) + ' ' + my.toFixed(2) + ' ' + x2.toFixed(2) + ' ' + y2.toFixed(2), fill: 'none', stroke: light ? '#fff0d0' : '#2a120a', 'stroke-width': .012 + rnd() * .02, 'stroke-linecap': 'round', opacity: light ? .25 + rnd() * .3 : .2 + rnd() * .25 }, wear); }
    el('rect', { x: -.1, y: -.1, width: 11.2, height: 11.2, fill: 'url(#age)' }, wear);
    grad('varnish', [['0%', '#ffffff40'], ['40%', '#ffffff00'], ['62%', '#ffffff1c'], ['100%', '#0000']], { x1: 0, y1: 0, x2: 1, y2: 1 }, 'linearGradient'); el('rect', { x: -.1, y: -.1, width: 11.2, height: 11.2, fill: 'url(#varnish)' }, wear);   /* old varnish glare */                                                     /* darker, worn edges */
    el('rect', { x: .05, y: .05, width: 10.9, height: 10.9, rx: .5, fill: 'none', stroke: '#ffffff35', 'stroke-width': .05 }, svg); el('rect', { x: -.02, y: -.02, width: 11.04, height: 11.04, rx: .55, fill: 'none', stroke: '#2a120a99', 'stroke-width': .05 }, svg);
    CORNER.forEach((c, p) => { el('rect', { x: c[0] - .1, y: c[1] - .1, width: 2.2, height: 2.2, rx: .35, fill: v.colors[p], opacity: .3 }, svg); el('rect', { x: c[0] - .1, y: c[1] - .1, width: 2.2, height: 2.2, rx: .35, fill: 'none', stroke: '#2a120a', 'stroke-width': .04, opacity: .55 }, svg); });
    [[.15, .15], [10.85, .15], [.15, 10.85], [10.85, 10.85]].forEach(([x, y]) => { el('circle', { cx: x, cy: y + .03, r: .12, fill: '#0006' }, svg); el('circle', { cx: x, cy: y, r: .11, fill: 'url(#brass)', stroke: '#4a2f08', 'stroke-width': .02 }, svg); });
    el('circle', { cx: 5.5, cy: 5.5, r: .8, fill: 'none', stroke: '#3b1c0e', 'stroke-width': .05, opacity: .45 }, svg); el('path', { d: 'M5.5 4.8 L5.68 5.32 L6.2 5.5 L5.68 5.68 L5.5 6.2 L5.32 5.68 L4.8 5.5 L5.32 5.32 Z', fill: '#3b1c0e', opacity: .45 }, svg);   /* engraved star in the middle */
    const dot = (c, fill, r) => { const R = r || .41, x = c[0] + .5, y = c[1] + .5; el('circle', { cx: x - .02, cy: y - .03, r: R + .05, fill: '#2a120a', opacity: .55 }, svg); el('circle', { cx: x + .02, cy: y + .03, r: R + .04, fill: '#fff6dd', opacity: .35 }, svg);   /* carved into the wood */
      const d = el('circle', { cx: x, cy: y, r: R, fill: fill === '#fffaf0' ? 'url(#cell)' : fill, stroke: '#3a1c10', 'stroke-width': .06 }, svg); if (fill !== '#fffaf0') el('circle', { cx: x, cy: y, r: R, fill: 'url(#dg)' }, svg); el('circle', { cx: x - .12, cy: y - .13, r: R * .3, fill: '#fff6' }, svg); return d; };
    TRACK.forEach((c, k) => { const p = START.indexOf(k); dot(c, p >= 0 ? v.colors[p] : '#fffaf0'); if (p >= 0) { const t = el('text', { x: c[0] + .5, y: c[1] + .5, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: '#fff', 'font-size': .55, 'font-weight': 700 }, svg); t.textContent = ['▶', '▼', '◀', '▲'][p]; } });
    HOME.forEach((list, p) => list.forEach(c => dot(c, v.colors[p], .34)));
    CORNER.forEach((c, p) => { for (let i = 0; i < 4; i++) dot([c[0] + (i % 2), c[1] + (i >> 1)], v.colors[p]); });
    die = el('g', { class: 'flatdie' }, svg); die.addEventListener('click', onDie);
    pawns = [0,1,2,3].map(p => [0,1,2,3].map(i => { const g = el('g', { class: 'pawn' }, svg); el('circle', { class: 'hit', cx: 0, cy: -.3, r: .62, fill: '#0000' }, g);   /* a generous invisible target for a fingertip */
      el('ellipse', { class: 'halo', cx: 0, cy: .16, rx: .56, ry: .26, fill: 'none', stroke: '#fff', 'stroke-width': .1 }, g);
      el('ellipse', { class: 'pshadow', cx: .07, cy: .17, rx: .52, ry: .19, fill: 'url(#psh)' }, g);                                          /* stays on the board while the pawn hops */
      const b = el('g', { class: 'pbody' }, g), t = el('g', { transform: 'translate(0 .14) scale(1.2)' }, b), f = 'url(#pg' + p + i + ')', col = tint(v.colors[p], i);
      /* the same turned shape as the 3D pawn: flared foot, tapering waist, neck, collar and a round head, in glossy plastic */
      const K = .92, P = [[.33, 0], [.34, .07], [.24, .13], [.13, .42], [.10, .50], [.17, .55], [0, .57]], mid = (a, c) => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], fx = n => n.toFixed(3);
      const prof = (sign) => P.map(pt => [sign * pt[0], -pt[1] * K]), pr = prof(1), pl = prof(-1).reverse(), curve = pts => { let d = ''; for (let k = 1; k < pts.length - 1; k++) { const m = mid(pts[k], pts[k + 1]); d += ' Q' + fx(pts[k][0]) + ' ' + fx(pts[k][1]) + ' ' + fx(m[0]) + ' ' + fx(m[1]); } return d + ' L' + fx(pts[pts.length - 1][0]) + ' ' + fx(pts[pts.length - 1][1]); };
      const bodyD = 'M' + fx(pr[0][0]) + ' ' + fx(pr[0][1]) + curve(pr) + ' L' + fx(pl[0][0]) + ' ' + fx(pl[0][1]) + curve(pl) + ' Z', hy = -.68 * K;
      el('ellipse', { cx: 0, cy: -.02, rx: .345, ry: .13, fill: col }, t); el('ellipse', { cx: 0, cy: -.02, rx: .345, ry: .13, fill: 'url(#cyl)' }, t);
      el('path', { d: bodyD, fill: col, stroke: '#0000004d', 'stroke-width': .02 }, t); el('path', { d: bodyD, fill: 'url(#cyl)' }, t);
      el('ellipse', { cx: 0, cy: -.55 * K, rx: .17, ry: .055, fill: '#ffffff50' }, t);
      el('ellipse', { cx: -.1, cy: -.27 * K, rx: .026, ry: .14, fill: '#fff', opacity: .7 }, t); el('ellipse', { cx: .1, cy: -.2 * K, rx: .012, ry: .07, fill: '#fff', opacity: .25 }, t);   /* two plastic reflections */
      el('ellipse', { cx: 0, cy: hy + .15, rx: .15, ry: .045, fill: '#00000055' }, t);
      el('circle', { cx: 0, cy: hy, r: .19, fill: f, stroke: '#00000060', 'stroke-width': .02 }, t);
      el('ellipse', { cx: .07, cy: hy + .08, rx: .08, ry: .05, fill: '#fff', opacity: .16 }, t);                                                  /* light bouncing back from the board */
      el('ellipse', { cx: -.07, cy: hy - .08, rx: .075, ry: .05, fill: '#fff', opacity: .92 }, t); el('circle', { cx: -.095, cy: hy - .095, r: .022, fill: '#fff' }, t);
      g.addEventListener('click', () => { if (dragged) { dragged = false; return; } if (p === turn && can.includes(i)) onPawn(i); else { g.classList.remove('wobble'); void g.getBoundingClientRect(); g.classList.add('wobble'); setTimeout(() => g.classList.remove('wobble'), 500); } });
      /* a pawn in its yard can be picked up and set down in another spot; it stays there until it leaves home */
      g.addEventListener('pointerdown', e => { if (prog[p + '.' + i] >= 0 || prog[p + '.' + i] === undefined) return; const m = svg.getScreenCTM(); if (!m) return; const o = { x: e.clientX, y: e.clientY, on: false }; let id = e.pointerId;
        const pt = ev => { const q = svg.createSVGPoint(); q.x = ev.clientX; q.y = ev.clientY; return q.matrixTransform(svg.getScreenCTM().inverse()); };
        const move = ev => { if (ev.pointerId !== id) return; if (!o.on && Math.hypot(ev.clientX - o.x, ev.clientY - o.y) > 9) { o.on = true; dragged = true; g.style.transitionDuration = '0s'; g.classList.add('lift'); try { g.setPointerCapture(id); } catch (x) {} }
          if (o.on) { const c = CORNER[p], q = pt(ev); g.style.transform = 'translate(' + Math.max(c[0] - .4, Math.min(c[0] + 2.4, q.x)) + 'px,' + Math.max(c[1] + .1, Math.min(c[1] + 2.5, q.y)) + 'px)'; } };
        const up = ev => { if (ev.pointerId !== id) return; g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); g.classList.remove('lift'); if (!o.on) return;
          const q = pt(ev); let best = 0, bd = 1e9; for (let s = 0; s < 4; s++) { const c = cell(p, s, -1), d = Math.hypot(c[0] + .5 - q.x, c[1] + .5 - q.y); if (d < bd) { bd = d; best = s; } }
          const j = slots[p].findIndex((s, k) => s === best && k !== i); g.style.transitionDuration = '.16s'; if (j >= 0) { slots[p][j] = slots[p][i]; const og = pawns[p][j]; og.style.transitionDuration = '.16s'; put(og, p, j, -1); } slots[p][i] = best; saveSlots(); put(g, p, i, -1); setTimeout(() => { dragged = false; }, 60); };
        g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); });
      return g; }));
  }
  const put = (g, p, i, n) => { const xy = cellOf(p, i, n); g.style.transform = 'translate(' + (xy[0] + .5) + 'px,' + (xy[1] + .72) + 'px)'; };
  /* a pawn walks field by field: each step is a little hop with a ripple where it lands */
  function walk(g, p, i, to, jump) {
    const id = p + '.' + i, from = prog[id];
    if (from === to) return; prog[id] = to; clearTimeout(timers[id]);
    if (to < 0 && from !== undefined && from >= 0 && !jump) { g.classList.add('sent'); setTimeout(() => g.classList.remove('sent'), 700); }
    if (from === undefined || jump || to < 0 || to < from || matchMedia('(prefers-reduced-motion: reduce)').matches) { g.style.transitionDuration = ''; put(g, p, i, to); return; }
    let at = from; g.style.transitionDuration = '.16s';
    (function hop() { at++; put(g, p, i, at); g.classList.add('hop'); setTimeout(() => g.classList.remove('hop'), 185); if (onStep) onStep(); landed(p, i, at);
      if (at < to) timers[id] = setTimeout(hop, 190); else setTimeout(() => { g.style.transitionDuration = ''; }, 200); })();
  }
  function landed(p, i, n) { const xy = cellOf(p, i, n), r = el('circle', { class: 'ripple', cx: xy[0] + .5, cy: xy[1] + .5, r: .3, fill: 'none', stroke: '#fff', 'stroke-width': .06 }, svg); svg.insertBefore(r, svg.firstChild.nextSibling); setTimeout(() => r.remove(), 600); }
  return {
    update(v) {
      const k = v.colors.join() + v.wood; if (k !== key) { key = k; draw(v); }
      can = v.can; turn = v.turn; die.textContent = '';
      el('rect', { x: 7.6, y: 7.6, width: .01, height: .01, fill: 'none' }, die);
      if (v.die) { el('rect', { x: 7.76, y: 7.84, width: 1.3, height: 1.3, rx: .28, fill: '#0007' }, die); el('rect', { x: 7.7, y: 7.7, width: 1.3, height: 1.3, rx: .28, fill: v.dieBg, stroke: '#3a1c10', 'stroke-width': .07 }, die); el('rect', { x: 7.7, y: 7.7, width: 1.3, height: 1.3, rx: .28, fill: 'url(#dg)' }, die);
        const on = { 1: [4], 2: [0,8], 3: [0,4,8], 4: [0,2,6,8], 5: [0,2,4,6,8], 6: [0,2,3,5,6,8] }[v.die]; for (const n of on) { const px = 8.02 + (n % 3) * .33, py = 8.02 + Math.floor(n / 3) * .33; el('circle', { cx: px + .015, cy: py + .02, r: .12, fill: '#0005' }, die); el('circle', { cx: px, cy: py, r: .12, fill: v.diePip }, die); el('circle', { cx: px - .035, cy: py - .04, r: .035, fill: '#fff8' }, die); } }
      for (let p = 0; p < 4; p++) for (let i = 0; i < 4; i++) { const g = pawns[p][i], xy = cell(p, i, v.pieces[p][i]); g.style.display = v.seats.includes(p) ? '' : 'none'; walk(g, p, i, v.pieces[p][i], v.jump); const on = turn === p && can.includes(i); g.classList.toggle('can', on); if (on) svg.appendChild(g); }
    },
    resize() {}, resetView() {}, topView() {}
  };
}
window.Ludo2D = { create };
})();
