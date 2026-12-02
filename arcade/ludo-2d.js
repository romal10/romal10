/* Flat Ludo board: used when 3D is switched off or the browser cannot draw it. Same interface as the 3D table. */
(function () {
'use strict';
const NS = 'http://www.w3.org/2000/svg', START = [0,10,20,30], CORNER = [[0,0],[9,0],[9,9],[0,9]];
const TRACK = [[0,4],[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[4,0],[5,0],[6,0],[6,1],[6,2],[6,3],[6,4],[7,4],[8,4],[9,4],[10,4],[10,5],[10,6],[9,6],[8,6],[7,6],[6,6],[6,7],[6,8],[6,9],[6,10],[5,10],[4,10],[4,9],[4,8],[4,7],[4,6],[3,6],[2,6],[1,6],[0,6],[0,5]];
const HOME = [[[1,5],[2,5],[3,5],[4,5]], [[5,1],[5,2],[5,3],[5,4]], [[9,5],[8,5],[7,5],[6,5]], [[5,9],[5,8],[5,7],[5,6]]];
const cell = (p, i, prog) => prog < 0 ? [CORNER[p][0] + (i % 2), CORNER[p][1] + (i >> 1)] : prog >= 40 ? HOME[p][prog - 40] : TRACK[(START[p] + prog) % 40];
function create(host, onPawn, onDie, onStep) {
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  const svg = el('svg', { viewBox: '-0.2 -0.2 11.4 11.4', class: 'flat', role: 'img', 'aria-label': 'Ludo board' }, host);
  let key = '', pawns = [], can = [], turn = -1, die; const prog = {}, timers = {};
  function draw(v) {
    svg.textContent = ''; for (const k in prog) delete prog[k];
    el('rect', { x: -.1, y: -.1, width: 11.2, height: 11.2, rx: .6, fill: v.wood, stroke: '#4a2312', 'stroke-width': .22 }, svg);
    const dot = (c, fill, r) => el('circle', { cx: c[0] + .5, cy: c[1] + .5, r: r || .41, fill, stroke: '#3a1c10', 'stroke-width': .06 }, svg);
    TRACK.forEach((c, k) => { const p = START.indexOf(k); dot(c, p >= 0 ? v.colors[p] : '#fffaf0'); });
    HOME.forEach((list, p) => list.forEach(c => dot(c, v.colors[p], .34)));
    CORNER.forEach((c, p) => { for (let i = 0; i < 4; i++) dot([c[0] + (i % 2), c[1] + (i >> 1)], v.colors[p]); });
    die = el('g', { class: 'flatdie' }, svg); die.addEventListener('click', onDie);
    pawns = [0,1,2,3].map(p => [0,1,2,3].map(i => { const g = el('g', { class: 'pawn' }, svg);
      el('circle', { class: 'halo', r: .5, fill: 'none', stroke: '#222', 'stroke-width': .1 }, g); el('circle', { r: .31, fill: v.colors[p], stroke: '#fff', 'stroke-width': .09 }, g); el('circle', { cx: -.09, cy: -.1, r: .08, fill: '#fff9' }, g);
      g.addEventListener('click', () => { if (p === turn && can.includes(i)) onPawn(i); }); return g; }));
  }
  const put = (g, p, i, n) => { const xy = cell(p, i, n); g.style.transform = 'translate(' + (xy[0] + .5) + 'px,' + (xy[1] + .5) + 'px)'; };
  /* a pawn walks field by field: each step is a little hop with a ripple where it lands */
  function walk(g, p, i, to, jump) {
    const id = p + '.' + i, from = prog[id];
    if (from === to) return; prog[id] = to; clearTimeout(timers[id]);
    if (from === undefined || jump || to < 0 || to < from || matchMedia('(prefers-reduced-motion: reduce)').matches) { g.style.transitionDuration = ''; put(g, p, i, to); return; }
    let at = from; g.style.transitionDuration = '.16s';
    (function hop() { at++; put(g, p, i, at); g.classList.add('hop'); setTimeout(() => g.classList.remove('hop'), 160); if (onStep) onStep(); landed(p, i, at);
      if (at < to) timers[id] = setTimeout(hop, 190); else setTimeout(() => { g.style.transitionDuration = ''; }, 200); })();
  }
  function landed(p, i, n) { const xy = cell(p, i, n), r = el('circle', { class: 'ripple', cx: xy[0] + .5, cy: xy[1] + .5, r: .3, fill: 'none', stroke: '#fff', 'stroke-width': .06 }, svg); svg.insertBefore(r, svg.firstChild.nextSibling); setTimeout(() => r.remove(), 600); }
  return {
    update(v) {
      const k = v.colors.join() + v.wood; if (k !== key) { key = k; draw(v); }
      can = v.can; turn = v.turn; die.textContent = '';
      el('rect', { x: 7.6, y: 7.6, width: .01, height: .01, fill: 'none' }, die);
      if (v.die) { el('rect', { x: 7.7, y: 7.7, width: 1.3, height: 1.3, rx: .28, fill: v.dieBg, stroke: '#3a1c10', 'stroke-width': .07 }, die);
        const on = { 1: [4], 2: [0,8], 3: [0,4,8], 4: [0,2,6,8], 5: [0,2,4,6,8], 6: [0,2,3,5,6,8] }[v.die]; for (const n of on) el('circle', { cx: 8.02 + (n % 3) * .33, cy: 8.02 + Math.floor(n / 3) * .33, r: .12, fill: v.diePip }, die); }
      for (let p = 0; p < 4; p++) for (let i = 0; i < 4; i++) { const g = pawns[p][i], xy = cell(p, i, v.pieces[p][i]); g.style.display = v.seats.includes(p) ? '' : 'none'; walk(g, p, i, v.pieces[p][i], v.jump); const on = turn === p && can.includes(i); g.classList.toggle('can', on); if (on) svg.appendChild(g); }
    },
    resize() {}, resetView() {}, topView() {}
  };
}
window.Ludo2D = { create };
})();
