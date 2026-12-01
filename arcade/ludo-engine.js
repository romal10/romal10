/* Ludo in the classic German style: 40-field track, four pawns each. progress: -1 yard, 0..39 track, 40..43 home. */
(function (root) {
'use strict';
const START = [0, 10, 20, 30];
const field = (p, prog) => (START[p] + prog) % 40;
function create(players) {
  const seats = players === 2 ? [0, 2] : players === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  return { seats, pieces: [0, 1, 2, 3].map(() => [-1, -1, -1, -1]), turn: 0, die: 0, tries: 0, winner: -1, note: '', last: 0 };
}
const clone = s => Object.assign({}, s, { pieces: s.pieces.map(a => a.slice()) });
function moves(s) {
  if (!s.die || s.winner >= 0) return [];
  const mine = s.pieces[s.turn], d = s.die, taken = t => mine.includes(t), yard = mine.indexOf(-1);
  const can = i => { const a = mine[i], t = a + d; if (a < 0 || t > 43 || taken(t)) return false; for (let k = Math.max(a + 1, 40); k < t; k++) if (taken(k)) return false; return true; };
  if (d === 6 && yard >= 0 && !taken(0)) return [yard];                       // a six brings a pawn out
  const start = mine.indexOf(0);
  if (yard >= 0 && start >= 0 && can(start)) return [start];                  // the start field must be cleared
  return [0, 1, 2, 3].filter(can);
}
/* nobody on the way and home pawns packed at the end: three tries for a six */
function stuck(s) { const m = s.pieces[s.turn]; const home = m.filter(x => x >= 40).sort((a, b) => b - a); return m.every(x => x < 0 || x >= 40) && home.every((x, i) => x === 43 - i); }
function next(s) { const i = s.seats.indexOf(s.turn); s.turn = s.seats[(i + 1) % s.seats.length]; s.tries = 0; }
function roll(s, value) { if (s.die || s.winner >= 0) return s; const n = clone(s); n.die = value; n.last = value; n.note = ''; return n; }
function pass(s) {
  if (!s.die || moves(s).length) return s;
  const n = clone(s), d = n.die; n.die = 0;
  if (d === 6) return n;
  if (stuck(s) && n.tries < 2) { n.tries++; return n; }
  next(n); return n;
}
function move(s, i) {
  if (!moves(s).includes(i)) return s;
  const n = clone(s), p = n.turn, a = n.pieces[p][i], t = a < 0 ? 0 : a + n.die;
  n.pieces[p][i] = t;
  if (t < 40) for (const o of n.seats) if (o !== p) n.pieces[o] = n.pieces[o].map(x => { if (x >= 0 && x < 40 && field(o, x) === field(p, t)) { n.note = 'hit:' + o; return -1; } return x; });
  const again = n.die === 6; n.die = 0; n.tries = 0;
  if (n.pieces[p].every(x => x >= 40)) n.winner = p; else if (!again) next(n);
  return n;
}
/* computer: level 0 random, 1 goes for captures and home, 2 also avoids danger */
function think(s, level, rnd) {
  const r = rnd || Math.random, list = moves(s); if (level === 0 || list.length < 2) return list[Math.floor(r() * list.length)];
  const p = s.turn;
  const danger = (n, prog) => { if (prog < 0 || prog >= 40) return 0; const f = field(p, prog); let risk = 0;
    for (const o of n.seats) { if (o === p) continue; for (const x of n.pieces[o]) { if (x >= 0 && x < 40) { const gap = (f - field(o, x) + 40) % 40; if (gap >= 1 && gap <= 6 && x + gap < 40) risk++; } }
      if (n.pieces[o].includes(-1) && f === START[o]) risk += 2; } return risk; };
  let best = -Infinity, pick = list[0];
  for (const i of list) {
    const a = s.pieces[p][i], n = move(s, i), t = n.pieces[p][i];
    let v = t - a + t * .1;
    if (n.note) v += 60; if (a < 40 && t >= 40) v += 40; if (a < 0) v += 25; if (n.winner === p) v += 1000;
    if (level === 2) v += (danger(s, a) - danger(n, t)) * 28 + (t >= 40 ? 5 : 0);
    v += r() * .5;
    if (v > best) { best = v; pick = i; }
  }
  return pick;
}
const api = { create, moves, roll, pass, move, think, field, START };
if (typeof module !== 'undefined') module.exports = api; else root.Ludo = api;
})(this);
