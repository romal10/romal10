/* Ludo rules. 40-field track, four pawns each. progress: -1 yard, 0..39 track, 40..43 home. Every house rule can be switched. */
(function (root) {
'use strict';
const START = [0, 10, 20, 30];
const RULES = [
  { id: 'sixAgain', on: true, title: 'A six rolls again', text: 'After a six you get another roll.' },
  { id: 'mustLeave', on: true, title: 'A six must bring a pawn out', text: 'With pawns waiting and a free start field, a six brings one out.' },
  { id: 'clearStart', on: true, title: 'Clear the start field', text: 'While pawns wait, the one on your start field has to move on.' },
  { id: 'threeTries', on: true, title: 'Three tries for a six', text: 'With no pawn on the way you may roll up to three times.' },
  { id: 'noJump', on: true, title: 'No jumping in the home row', text: 'Pawns cannot pass each other inside the home fields.' },
  { id: 'mustCapture', on: false, title: 'Capturing is compulsory', text: 'If you can send a rival home, you must.' },
  { id: 'safeStart', on: false, title: 'Safe start fields', text: 'A pawn on its own start field cannot be captured.' },
  { id: 'threeSixes', on: false, title: 'Three sixes end the turn', text: 'The third six in a row is lost.' }
];
const defaults = () => Object.fromEntries(RULES.map(r => [r.id, r.on]));
const field = (p, prog) => (START[p] + prog) % 40;
function create(players, rules) {
  const seats = players === 2 ? [0, 2] : players === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  return { seats, rules: Object.assign(defaults(), rules || {}), pieces: [0, 1, 2, 3].map(() => [-1, -1, -1, -1]), turn: 0, die: 0, last: 0, tries: 0, sixes: 0, winner: -1, hit: -1, turns: [0, 0, 0, 0], captures: [0, 0, 0, 0] };
}
const clone = s => Object.assign({}, s, { pieces: s.pieces.map(a => a.slice()), turns: s.turns.slice(), captures: s.captures.slice() });
const victims = (s, p, t) => { const out = []; if (t < 40) for (const o of s.seats) if (o !== p) s.pieces[o].forEach((x, k) => { if (x >= 0 && x < 40 && field(o, x) === field(p, t)) out.push([o, k, x]); }); return out; };
function moves(s) {
  if (!s.die || s.winner >= 0) return [];
  const p = s.turn, mine = s.pieces[p], d = s.die, R = s.rules, taken = t => mine.includes(t), yard = mine.indexOf(-1);
  const target = i => mine[i] < 0 ? 0 : mine[i] + d;
  const can = i => {
    const a = mine[i], t = target(i);
    if (a < 0 ? d !== 6 : false) return false;
    if (t > 43 || taken(t)) return false;
    if (a >= 0 && R.noJump) for (let k = Math.max(a + 1, 40); k < t; k++) if (taken(k)) return false;
    if (R.safeStart && victims(s, p, t).some(v => v[2] === 0)) return false;
    return true;
  };
  if (R.mustLeave && d === 6 && yard >= 0 && !taken(0) && can(yard)) return [yard];
  const start = mine.indexOf(0);
  if (R.clearStart && yard >= 0 && start >= 0 && can(start)) return [start];
  let list = [0, 1, 2, 3].filter(i => can(i) && (mine[i] >= 0 || i === yard));
  if (R.mustCapture) { const hits = list.filter(i => victims(s, p, target(i)).length); if (hits.length) list = hits; }
  return list;
}
/* nobody on the way and the home pawns packed at the end */
function stuck(s) { const m = s.pieces[s.turn]; const home = m.filter(x => x >= 40).sort((a, b) => b - a); return m.every(x => x < 0 || x >= 40) && home.every((x, i) => x === 43 - i); }
function next(s) { s.turns[s.turn]++; const i = s.seats.indexOf(s.turn); s.turn = s.seats[(i + 1) % s.seats.length]; s.tries = 0; s.sixes = 0; }
function roll(s, value) {
  if (s.die || s.winner >= 0) return s;
  const n = clone(s); n.die = value; n.last = value; n.hit = -1; n.sixes = value === 6 ? n.sixes + 1 : 0; return n;
}
const forfeited = s => s.rules.threeSixes && s.die === 6 && s.sixes >= 3;
function pass(s) {
  if (!s.die || (moves(s).length && !forfeited(s))) return s;
  const n = clone(s), d = n.die; n.die = 0;
  if (forfeited(s)) { next(n); return n; }
  if (d === 6 && n.rules.sixAgain) return n;
  if (n.rules.threeTries && stuck(s) && n.tries < 2) { n.tries++; return n; }
  next(n); return n;
}
function move(s, i) {
  if (forfeited(s) || !moves(s).includes(i)) return s;
  const n = clone(s), p = n.turn, a = n.pieces[p][i], t = a < 0 ? 0 : a + n.die;
  for (const [o, k] of victims(s, p, t)) { n.pieces[o][k] = -1; n.hit = o; n.captures[p]++; }
  n.pieces[p][i] = t;
  const again = n.die === 6 && n.rules.sixAgain; n.die = 0; n.tries = 0;
  if (n.pieces[p].every(x => x >= 40)) { n.winner = p; n.turns[p]++; } else if (!again) next(n);
  return n;
}
/* RomaX: level 0 random, 1 goes for captures and home, 2 also avoids danger */
function think(s, level, rnd) {
  const r = rnd || Math.random, list = moves(s); if (level === 0 || list.length < 2) return list[Math.floor(r() * list.length)];
  const p = s.turn;
  const danger = (n, prog) => { if (prog < 0 || prog >= 40 || (prog === 0 && n.rules.safeStart)) return 0; const f = field(p, prog); let risk = 0;
    for (const o of n.seats) { if (o === p) continue; for (const x of n.pieces[o]) if (x >= 0 && x < 40) { const gap = (f - field(o, x) + 40) % 40; if (gap >= 1 && gap <= 6 && x + gap < 40) risk++; }
      if (n.pieces[o].includes(-1) && f === START[o]) risk += 2; } return risk; };
  let best = -Infinity, pick = list[0];
  for (const i of list) {
    const a = s.pieces[p][i], n = move(s, i), t = n.pieces[p][i];
    let v = t - a + t * .1;
    if (n.hit >= 0) v += 60; if (a < 40 && t >= 40) v += 40; if (a < 0) v += 25; if (n.winner === p) v += 1000;
    if (level === 2) v += (danger(s, a) - danger(n, t)) * 28 + (t >= 40 ? 5 : 0);
    v += r() * .5;
    if (v > best) { best = v; pick = i; }
  }
  return pick;
}
const api = { RULES, defaults, create, moves, roll, pass, move, think, forfeited, field, START };
if (typeof module !== 'undefined') module.exports = api; else root.Ludo = api;
})(this);
