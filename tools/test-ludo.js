const L = require(process.argv[2] || '../arcade/ludo-engine.js'); let bad = 0; const ok = (n, c) => { if (!c) { bad++; console.log('BAD', n); } else console.log('ok ', n); };
let s = L.create(4); s = L.roll(s, 3); ok('no move without six', L.moves(s).length === 0);
s = L.pass(L.roll(L.pass(L.roll(L.pass(s), 2)), 1)); ok('three tries then next player', s.turn === 1);
s = L.create(4); s = L.move(L.roll(s, 6), 0); ok('six leaves yard, rolls again', s.pieces[0][0] === 0 && s.turn === 0);
s = L.roll(s, 6); ok('start field must be cleared', L.moves(s).join() === '0');
s = L.create(4); s.pieces[0][0] = 8; s.pieces[1][0] = 0; s = L.move(L.roll(s, 2), 0); ok('landing hits rival', s.pieces[1][0] === -1 && s.note === 'hit:1');
s = L.create(2); s.pieces[0] = [38, 41, -1, -1]; s = L.roll(s, 4); ok('no jumping in home', !L.moves(s).includes(0));
s = L.create(2); s.pieces[0] = [39, 41, 42, 43]; s = L.move(L.roll(s, 1), 0); ok('win detected', s.winner === 0);
const wins = [0, 0];
for (let g = 0; g < 600; g++) {
  const n = 2 + g % 3; let st = L.create(g < 300 ? 2 : n), turns = 0;
  while (st.winner < 0 && turns++ < 20000) { st = L.roll(st, 1 + Math.floor(Math.random() * 6)); const m = L.moves(st); st = m.length ? L.move(st, L.think(st, g < 300 ? (st.turn === (g % 2 ? 0 : 2) ? 2 : 0) : g % 3)) : L.pass(st);
    for (const a of st.pieces) { const on = a.filter(x => x >= 0); if (new Set(on).size !== on.length) throw new Error('two own pawns on one field'); }
    const f = []; for (const p of st.seats) for (const x of st.pieces[p]) if (x >= 0 && x < 40) f.push(L.field(p, x)); if (new Set(f).size !== f.length) throw new Error('shared field'); }
  if (st.winner < 0) throw new Error('game did not end');
  if (g < 300) wins[st.winner === (g % 2 ? 0 : 2) ? 0 : 1]++;
}
console.log('600 games finished; tough vs relaxed', wins.join(' : ')); ok('tough beats relaxed', wins[0] > wins[1] * 1.5); process.exit(bad ? 1 : 0);
