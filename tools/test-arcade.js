const A = require(process.argv[2]); const g = A.games.chess;
const perft = (s, d) => d === 0 ? 1 : g.moves(s).reduce((n, m) => n + perft(g.apply(s, m), d - 1), 0);
const fen = f => { const [p, t, c, e] = f.split(' '); return { b: p.replace(/\//g, '').replace(/\d/g, n => '.'.repeat(+n)).split(''), turn: t === 'w' ? 0 : 1, castle: c.replace('-', ''), ep: e === '-' ? -1 : (8 - +e[1]) * 8 + e.charCodeAt(0) - 97, half: 0, seen: {}, rep: 1 }; };
let bad = 0; const eq = (n, got, want) => { console.log(got === want ? 'ok ' : 'BAD', n, got, want); if (got !== want) bad++; };
eq('start d4', perft(g.init(), 4), 197281);
eq('kiwipete d3', perft(fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -'), 3), 97862);
eq('endgame d4', perft(fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'), 4), 43238);
eq('promo d3', perft(fen('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -'), 3), 62379);
for (const [id, gm] of Object.entries(A.games)) for (let k = 0; k < 6; k++) {
  let s = gm.init(), n = 0, t0 = Date.now(); while (!gm.status(s) && n < 400) { const m = A.think(gm, s, k % 2); if (!m) throw new Error(id + ' no move'); s = gm.apply(s, m); n++; }
  console.log(id, 'game', k, 'moves', n, JSON.stringify(gm.status(s) && gm.status(s).why), Math.round((Date.now() - t0) / n) + 'ms/move');
}
for (const [id, gm] of Object.entries(A.games)) { let s = gm.init(); const t = Date.now(); A.think(gm, s, 2); for (let i=0;i<8;i++) s = gm.apply(s, gm.moves(s)[0]); const t2 = Date.now(); if (!gm.status(s)) A.think(gm, s, 2); console.log(id, 'tough ms', t2 - t, Date.now() - t2); }
process.exit(bad ? 1 : 0);
