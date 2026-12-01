/* Game rules and computer player. No dependencies; runs in the browser and in Node (for tests). Players are 0 and 1. */
(function (root) {
'use strict';
const inside = (r, c, h, w) => r >= 0 && r < h && c >= 0 && c < w;
const ORTHO = [[1,0],[-1,0],[0,1],[0,-1]], DIAG = [[1,1],[1,-1],[-1,1],[-1,-1]], ALL = ORTHO.concat(DIAG);
const KNIGHT = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];

/* ---------- chess: board[64], uppercase = player 0 (white), row 0 = rank 8 ---------- */
const owner = p => p === '.' ? -1 : (p === p.toUpperCase() ? 0 : 1);
function attacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7;
  const is = (rr, cc, types) => { if (!inside(rr, cc, 8, 8)) return false; const p = b[rr*8+cc]; return owner(p) === by && types.includes(p.toLowerCase()); };
  const pr = by === 0 ? r + 1 : r - 1;
  if (is(pr, c-1, 'p') || is(pr, c+1, 'p')) return true;
  if (KNIGHT.some(([a, d]) => is(r+a, c+d, 'n')) || ALL.some(([a, d]) => is(r+a, c+d, 'k'))) return true;
  for (const [dirs, types] of [[ORTHO, 'rq'], [DIAG, 'bq']]) for (const [a, d] of dirs) {
    let rr = r+a, cc = c+d;
    while (inside(rr, cc, 8, 8)) { const p = b[rr*8+cc]; if (p !== '.') { if (owner(p) === by && types.includes(p.toLowerCase())) return true; break; } rr += a; cc += d; }
  }
  return false;
}
const inCheck = (s, who) => attacked(s.b, s.b.indexOf(who === 0 ? 'K' : 'k'), 1 - who);
function pseudo(s) {
  const out = [], b = s.b, me = s.turn;
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq]; if (owner(p) !== me) continue;
    const r = sq >> 3, c = sq & 7, t = p.toLowerCase();
    const add = (to, x) => out.push(Object.assign({ from: sq, to }, x));
    if (t === 'p') {
      const d = me === 0 ? -1 : 1, start = me === 0 ? 6 : 1, last = me === 0 ? 0 : 7;
      const push = (to, x) => { if ((to >> 3) === last) for (const q of 'qrbn') add(to, Object.assign({ promo: q }, x)); else add(to, x); };
      const one = (r+d)*8+c;
      if (inside(r+d, c, 8, 8) && b[one] === '.') { push(one); const two = (r+2*d)*8+c; if (r === start && b[two] === '.') add(two, { dbl: one }); }
      for (const dc of [-1, 1]) { if (!inside(r+d, c+dc, 8, 8)) continue; const to = (r+d)*8+c+dc;
        if (owner(b[to]) === 1-me) push(to); else if (to === s.ep) add(to, { ep: true }); }
    } else if (t === 'n' || t === 'k') {
      for (const [a, d] of (t === 'n' ? KNIGHT : ALL)) { if (!inside(r+a, c+d, 8, 8)) continue; const to = (r+a)*8+c+d; if (owner(b[to]) !== me) add(to); }
      if (t === 'k') {
        const home = me === 0 ? 60 : 4, rook = me === 0 ? 'R' : 'r', K = me === 0 ? 'K' : 'k', Q = me === 0 ? 'Q' : 'q';
        if (sq === home && !attacked(b, home, 1-me)) {
          if (s.castle.includes(K) && b[home+3] === rook && b[home+1] === '.' && b[home+2] === '.' && !attacked(b, home+1, 1-me)) add(home+2, { castle: [home+3, home+1] });
          if (s.castle.includes(Q) && b[home-4] === rook && b[home-1] === '.' && b[home-2] === '.' && b[home-3] === '.' && !attacked(b, home-1, 1-me)) add(home-2, { castle: [home-4, home-1] });
        }
      }
    } else {
      for (const [a, d] of (t === 'r' ? ORTHO : t === 'b' ? DIAG : ALL)) {
        let rr = r+a, cc = c+d;
        while (inside(rr, cc, 8, 8)) { const to = rr*8+cc; if (owner(b[to]) === me) break; add(to); if (b[to] !== '.') break; rr += a; cc += d; }
      }
    }
  }
  return out;
}
function chessApply(s, m) {
  const b = s.b.slice(), p = b[m.from], cap = b[m.to] !== '.' || m.ep;
  b[m.to] = m.promo ? (s.turn === 0 ? m.promo.toUpperCase() : m.promo) : p; b[m.from] = '.';
  if (m.ep) b[m.to + (s.turn === 0 ? 8 : -8)] = '.';
  if (m.castle) { b[m.castle[1]] = b[m.castle[0]]; b[m.castle[0]] = '.'; }
  let castle = s.castle;
  const drop = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' };
  for (const sq of [m.from, m.to]) if (drop[sq]) for (const x of drop[sq]) castle = castle.replace(x, '');
  const n = { b, turn: 1 - s.turn, castle, ep: m.dbl === undefined ? -1 : m.dbl, half: (cap || p.toLowerCase() === 'p') ? 0 : s.half + 1, seen: s.seen };
  const key = b.join('') + n.turn + castle + n.ep;
  n.seen = Object.assign({}, n.half === 0 ? {} : s.seen); n.seen[key] = (n.seen[key] || 0) + 1; n.rep = n.seen[key];
  return n;
}
const chessMoves = s => pseudo(s).filter(m => !inCheck(chessApply(s, m), s.turn));
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const chess = {
  name: 'Chess', w: 8, h: 8, depth: [1, 2, 3],
  init: () => ({ b: ('rnbqkbnr' + 'pppppppp' + '.'.repeat(32) + 'PPPPPPPP' + 'RNBQKBNR').split(''), turn: 0, castle: 'KQkq', ep: -1, half: 0, seen: {}, rep: 1 }),
  moves: chessMoves, apply: chessApply, check: s => inCheck(s, s.turn),
  status(s) {
    if (!chessMoves(s).length) return inCheck(s, s.turn) ? { winner: 1 - s.turn, why: 'checkmate' } : { winner: -1, why: 'stalemate' };
    if (s.half >= 100) return { winner: -1, why: '50-move rule' };
    if (s.rep >= 3) return { winner: -1, why: 'threefold repetition' };
    if (s.b.filter(p => p !== '.').every(p => 'kbn'.includes(p.toLowerCase())) && s.b.filter(p => p !== '.').length <= 3) return { winner: -1, why: 'not enough pieces' };
    return null;
  },
  eval(s) {   // from player 0's view
    let v = 0;
    s.b.forEach((p, i) => { if (p === '.') return; const t = p.toLowerCase(), o = owner(p), r = i >> 3, c = i & 7;
      const centre = 14 - (Math.abs(3.5 - r) + Math.abs(3.5 - c)) * 2;
      let x = VAL[t] + (t === 'n' || t === 'b' ? centre * 2 - ((o === 0 ? r === 7 : r === 0) ? 14 : 0) : t === 'p' ? (o === 0 ? 6 - r : r - 1) * 7 + centre / 2 + ((c === 3 || c === 4) ? 9 : (c === 0 || c === 7) ? -6 : 0) : t === 'k' ? -centre : centre / 2);
      v += o === 0 ? x : -x; });
    return v;
  },
  quiet: false,                                          // switched on only for hints: it looks at trades to the end, which is slower
  tactical: (s, m) => s.b[m.to] !== '.' || !!m.ep || !!m.promo,
  order: (s, ms) => ms.sort((a, b) => (VAL[(s.b[b.to] || '.').toLowerCase()] || 0) - (VAL[(s.b[a.to] || '.').toLowerCase()] || 0))
};

/* ---------- four in a row: 7 x 6 ---------- */
const LINES = (() => { const l = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) for (const [a, d] of [[0,1],[1,0],[1,1],[1,-1]]) {
  if (inside(r+3*a, c+3*d, 6, 7)) l.push([0,1,2,3].map(i => (r+i*a)*7 + c+i*d)); } return l; })();
const winLine = b => LINES.find(l => b[l[0]] >= 0 && l.every(i => b[i] === b[l[0]]));
const four = {
  name: 'Four in a Row', w: 7, h: 6, depth: [1, 4, 6],
  init: () => ({ b: Array(42).fill(-1), turn: 0 }),
  moves(s) { if (winLine(s.b)) return []; const out = []; for (const c of [3,2,4,1,5,0,6]) for (let r = 5; r >= 0; r--) if (s.b[r*7+c] < 0) { out.push({ from: -1, to: r*7+c }); break; } return out; },
  apply(s, m) { const b = s.b.slice(); b[m.to] = s.turn; return { b, turn: 1 - s.turn }; },
  status(s) { const l = winLine(s.b); if (l) return { winner: s.b[l[0]], why: 'four in a row', line: l }; return s.b.every(x => x >= 0) ? { winner: -1, why: 'board full' } : null; },
  eval(s) { let v = 0; for (const l of LINES) { const a = l.filter(i => s.b[i] === 0).length, z = l.filter(i => s.b[i] === 1).length; if (a && !z) v += [0,1,8,50][a] || 0; if (z && !a) v -= [0,1,8,50][z] || 0; } return v; }
};

/* ---------- reversi: 8 x 8, a player with no move passes ---------- */
function flips(b, to, me) { if (b[to] >= 0) return []; const r = to >> 3, c = to & 7, out = [];
  for (const [a, d] of ALL) { const run = []; let rr = r+a, cc = c+d; while (inside(rr, cc, 8, 8) && b[rr*8+cc] === 1-me) { run.push(rr*8+cc); rr += a; cc += d; }
    if (run.length && inside(rr, cc, 8, 8) && b[rr*8+cc] === me) out.push(...run); } return out; }
const rmoves = (b, me) => { const out = []; for (let i = 0; i < 64; i++) if (flips(b, i, me).length) out.push({ from: -1, to: i }); return out; };
const corner = [0, 7, 56, 63];
const reversi = {
  name: 'Reversi', w: 8, h: 8, depth: [1, 3, 5],
  init: () => { const b = Array(64).fill(-1); b[27] = b[36] = 1; b[28] = b[35] = 0; return { b, turn: 0 }; },
  moves: s => rmoves(s.b, s.turn),
  apply(s, m) { const b = s.b.slice(), f = flips(b, m.to, s.turn); b[m.to] = s.turn; for (const i of f) b[i] = s.turn; const next = rmoves(b, 1 - s.turn).length ? 1 - s.turn : s.turn; return { b, turn: next }; },
  status(s) { if (rmoves(s.b, 0).length || rmoves(s.b, 1).length) return null; const a = s.b.filter(x => x === 0).length, z = s.b.filter(x => x === 1).length; return { winner: a === z ? -1 : a > z ? 0 : 1, why: a + ' : ' + z }; },
  eval(s) { let v = 0; s.b.forEach((x, i) => { if (x < 0) return; const r = i >> 3, c = i & 7, edge = r === 0 || r === 7 || c === 0 || c === 7; const w = corner.includes(i) ? 120 : edge ? 12 : 1; v += x === 0 ? w : -w; });
    return v + 6 * (rmoves(s.b, 0).length - rmoves(s.b, 1).length); }
};

/* ---------- computer player: alpha-beta (turn-aware, so passes work) ---------- */
function qsearch(g, s, alpha, beta, d) {                 // only captures, so a trade in progress is never judged half-way
  const stand = g.eval(s), max = s.turn === 0; if (d <= 0) return stand;
  if (max) { if (stand >= beta) return stand; if (stand > alpha) alpha = stand; } else { if (stand <= alpha) return stand; if (stand < beta) beta = stand; }
  let best = stand, ms = g.moves(s).filter(m => g.tactical(s, m)); if (g.order) ms = g.order(s, ms);
  for (const m of ms) {
    const v = qsearch(g, g.apply(s, m), alpha, beta, d - 1);
    if (max) { if (v > best) best = v; if (v > alpha) alpha = v; } else { if (v < best) best = v; if (v < beta) beta = v; }
    if (alpha >= beta) break;
  }
  return best;
}
function search(g, s, depth, alpha, beta) {
  const end = g.status(s);
  if (end) return end.winner < 0 ? 0 : (end.winner === 0 ? 1 : -1) * (1e6 + depth);
  if (depth <= 0) return g.quiet ? qsearch(g, s, alpha, beta, 3) : g.eval(s);
  const max = s.turn === 0; let best = max ? -Infinity : Infinity;
  let ms = g.moves(s); if (g.order) ms = g.order(s, ms);
  for (const m of ms) {
    const v = search(g, g.apply(s, m), depth - 1, alpha, beta);
    if (max) { if (v > best) best = v; if (v > alpha) alpha = v; } else { if (v < best) best = v; if (v < beta) beta = v; }
    if (alpha >= beta) break;
  }
  return best;
}
function think(g, s, level) {
  const depth = g.depth[level], sign = s.turn === 0 ? 1 : -1;
  let best = -Infinity, pick = [];
  for (const m of g.moves(s)) {
    const v = sign * search(g, g.apply(s, m), depth - 1, -Infinity, Infinity) + (level === 0 ? Math.random() * 150 : 0);
    if (v > best + 1e-9) { best = v; pick = [m]; } else if (Math.abs(v - best) < 1e-9) pick.push(m);
  }
  return pick[Math.floor(Math.random() * pick.length)];
}
/* rating of one played move: how much worse than the best move it was (in the game's own units), plus the position's value */
const UNIT = { chess: 100, four: 30, reversi: 40 }, RDEPTH = { chess: 3, four: 4, reversi: 3 };
function rate(g, key, s, move) {
  const sign = s.turn === 0 ? 1 : -1, depth = RDEPTH[key]; let best = -Infinity, bestMove = null, played = null;
  for (const m of g.moves(s)) {
    const v = sign * search(g, g.apply(s, m), depth - 1, -Infinity, Infinity);
    if (v > best) { best = v; bestMove = m; }
    if (m.from === move.from && m.to === move.to && (m.promo || '') === (move.promo || '')) played = v;
  }
  if (played === null) played = best;
  const cap = 1500, loss = Math.max(0, Math.min(cap, best - played)) / UNIT[key];
  return { loss, bestMove, white: Math.max(-1e4, Math.min(1e4, sign * played)) / UNIT[key] };       // white: value for player 0, in pawns
}
function best(g, s, depth) {
  const sign = s.turn === 0 ? 1 : -1, was = g.quiet; let top = -Infinity, pick = null, ms = g.moves(s); if (g.order) ms = g.order(s, ms);
  g.quiet = g.tactical ? true : was;
  try { for (const m of ms) { const v = sign * search(g, g.apply(s, m), depth - 1, -Infinity, Infinity); if (v > top + 1e-9) { top = v; pick = m; } } } finally { g.quiet = was; }
  return pick;
}
const api = { games: { chess, four, reversi }, think, rate, best };
if (typeof module !== 'undefined') module.exports = api; else root.Arcade = api;
})(this);
