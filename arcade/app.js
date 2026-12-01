/* Screen, modes and online play. The host (who created the link) owns the game; the guest only sends move requests. */
(function () {
'use strict';
const $ = id => document.getElementById(id);
const { games, think } = window.Arcade;
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟︎' };
const MODES = { cpu: 'Play against RomaX', local: 'Two on one screen', online: 'Friend by link', team: 'Team up vs RomaX' };
const NAMES = { chess: ['White', 'Black'], four: ['Gold', 'Red'], reversi: ['Gold', 'Red'] };
const params = new URLSearchParams(location.hash.slice(1));
let gid = games[params.get('game')] ? params.get('game') : 'chess';
let mode = 'cpu', role = params.get('room') ? 'guest' : null;
let three = null, note3d = '', use3d = (function () { try { return localStorage.getItem('arcade.view') !== '2d'; } catch (e) { return true; } })();
let hist = [], state, selected = -1, peer = null, conn = null, timer = 0, notice = '', prev = null;
const G = () => games[gid];
function quality() { let q = 'auto'; try { q = localStorage.getItem('arcade.quality') || 'auto'; if (q === 'auto') q = localStorage.getItem('arcade.lost') === '1' ? 'low' : 'high'; } catch (e) { q = 'high'; } return q; }
function make3d() {
  if (!window.Board3D) return null;
  return window.Board3D.create($('stage'), i => click(i), { low: quality() === 'low', onLost() {
    try { localStorage.setItem('arcade.lost', '1'); } catch (e) {}
    if (three) three.destroy(); three = null; use3d = false; note3d = '3D was paused to protect your graphics card. Tap "3D view" to try again (Low quality is used next time).'; render();
  } });
}
const online = () => mode === 'online' || mode === 'team';
const replay = list => list.reduce((s, m) => G().apply(s, m), G().init());
const same = (a, b) => a && b && a.from === b.from && a.to === b.to && (a.promo || '') === (b.promo || '');   // the network turns undefined into null

/* Whose move is it? Team mode: both humans are player 0 and alternate; the computer is player 1. */
function seat() {
  if (state.turn === 1 && (mode === 'cpu' || mode === 'team')) return 'cpu';
  if (mode === 'cpu' || mode === 'local') return 'me';
  if (!conn || !conn.open) return 'wait';
  const mine = role === 'guest' ? 1 : 0;
  if (mode === 'online') return state.turn === mine ? 'me' : 'friend';
  const humanMoves = hist.reduce((acc, m) => { if (acc.s.turn === 0) acc.n++; acc.s = G().apply(acc.s, m); return acc; }, { s: G().init(), n: 0 }).n;
  return humanMoves % 2 === mine ? 'me' : 'friend';
}
function commit(move) {                       // host or offline only
  const legal = G().moves(state).find(m => same(m, move));
  if (!legal) return false;
  hist.push(legal); state = G().apply(state, legal); selected = -1;
  sync(); render(); computer(); return true;
}
function computer() {
  clearTimeout(timer);
  if (role === 'guest' || G().status(state) || seat() !== 'cpu') return;
  if (mode === 'team' && !(conn && conn.open)) return;
  timer = setTimeout(() => { if (seat() === 'cpu' && !G().status(state)) commit(think(G(), state, +$('level').value)); }, 600);
}
function click(i) {
  if (G().status(state) || seat() !== 'me') return;
  const moves = G().moves(state);
  let move;
  if (gid === 'chess') {
    const options = moves.filter(m => m.from === selected && m.to === i);
    if (!options.length) { selected = moves.some(m => m.from === i) ? i : -1; return render(); }
    move = options[0];
    if (options.length > 1) { const q = (window.prompt('Promote to q (queen), r (rook), b (bishop) or n (knight)', 'q') || 'q').toLowerCase(); move = options.find(m => m.promo === q) || options[0]; }
  } else move = moves.find(m => gid === 'four' ? m.to % 7 === i % 7 : m.to === i);
  if (!move) return;
  if (role === 'guest') { conn.send({ t: 'move', n: hist.length, move: { from: move.from, to: move.to, promo: move.promo } }); selected = -1; render(); }
  else commit(move);
}
function render() {
  const g = G(), end = g.status(state), board = $('board'), who = seat();
  const moves = !end && who === 'me' ? g.moves(state) : [];
  const last = hist[hist.length - 1];
  const flipped = gid === 'chess' && mode === 'online' && role === 'guest';
  board.className = gid; board.style.gridTemplateColumns = 'repeat(' + g.w + ',1fr)'; board.textContent = '';
  for (let k = 0; k < g.w * g.h; k++) {
    const i = flipped ? g.w * g.h - 1 - k : k, v = state.b[i], r = Math.floor(i / g.w), c = i % g.w;
    const cell = document.createElement('button'); cell.className = 'cell'; cell.type = 'button';
    cell.setAttribute('aria-label', 'abcdefgh'[c] + (g.h - r) + (gid === 'chess' ? ' ' + (v === '.' ? 'empty' : v) : v < 0 ? ' empty' : ' ' + NAMES[gid][v]));
    if (gid === 'chess') {
      if ((r + c) % 2 === 0) cell.classList.add('light');
      if (v !== '.') { const p = document.createElement('span'); p.className = 'piece ' + (v === v.toUpperCase() ? 'w' : 'b'); p.textContent = GLYPH[v.toLowerCase()]; cell.appendChild(p); }
      if (i === selected) cell.classList.add('sel');
      if (moves.some(m => m.from === selected && m.to === i)) cell.classList.add('hint');
      if (g.check(state) && v === (state.turn === 0 ? 'K' : 'k')) cell.classList.add('check');
      if (last && (last.from === i || last.to === i)) cell.classList.add('last');
    } else {
      if (v >= 0) { const d = document.createElement('span'); d.className = 'disc d' + v; cell.appendChild(d); }
      if (moves.some(m => m.to === i)) cell.classList.add('hint');
      if (gid === 'reversi' && prev && prev.b[i] >= 0 && prev.b[i] !== v) cell.classList.add('flip');
      if (end && end.line && end.line.includes(i)) cell.classList.add('win');
    }
    if (prev && last && last.to === i) cell.classList.add('new');
    cell.addEventListener('click', () => click(i)); board.appendChild(cell);
  }
  prev = null;
  if (gid === 'chess' && !three && use3d) { three = make3d(); if (!three) { use3d = false; note3d = 'Your browser could not start 3D. The flat board works the same.'; } }
  const show3d = gid === 'chess' && use3d && !!three;
  $('views').hidden = gid !== 'chess'; $('resetview').hidden = !show3d; document.querySelector('.tip').hidden = !show3d;
  $('view').textContent = show3d ? '2D view' : '3D view'; $('note3d').textContent = show3d ? '' : (note3d || (!window.THREE ? 'The 3D parts could not load (offline, or blocked by an extension).' : 'The flat board is on. Tap "3D view" to switch back.')); $('quality').hidden = !window.THREE; $('view').disabled = false; try { $('quality').value = localStorage.getItem('arcade.quality') || 'auto'; } catch (e) {} $('stage').hidden = !show3d; board.hidden = show3d;
  if (show3d) { three.resize(); three.update({ board: state.b, selected, hints: moves.filter(m => m.from === selected).map(m => m.to), last: last || null, check: g.check(state) ? state.b.indexOf(state.turn === 0 ? 'K' : 'k') : -1, flipped }); }
  const name = NAMES[gid];
  let text;
  if (notice) text = notice;
  else if (end) { text = end.winner < 0 ? 'Draw: ' + end.why : (mode === 'team' ? (end.winner === 0 ? 'Your team wins' : 'RomaX wins') : name[end.winner] + ' wins') + ' (' + end.why + ')'; }
  else if (who === 'wait') text = role === 'guest' ? 'Connecting to your friend…' : 'Send the invite link. Waiting for your friend…';
  else if (who === 'cpu') text = 'RomaX is thinking…';
  else if (who === 'friend') text = (mode === 'team' ? "Your teammate's turn" : "Your friend's turn") + ' (' + name[state.turn] + ')';
  else text = (mode === 'local' ? name[state.turn] + ' to move' : 'Your turn (' + name[state.turn] + ')') + (gid === 'chess' && g.check(state) ? ' · Check!' : '');
  if (!end && gid === 'reversi') text += '  ·  ' + name[0] + ' ' + state.b.filter(x => x === 0).length + ' – ' + state.b.filter(x => x === 1).length + ' ' + name[1];
  $('status').textContent = text;
  if (end && $('board').dataset.done !== String(hist.length)) { $('board').dataset.done = String(hist.length); if (end.winner >= 0) confetti(); }
  $('undo').hidden = online();
  $('level').hidden = !(mode === 'cpu' || mode === 'team') || role === 'guest';
  $('again').hidden = role === 'guest';
}
function confetti() { for (let i = 0; i < 90; i++) { const s = document.createElement('i'); s.className = 'spark'; s.style.left = Math.random() * 100 + 'vw'; s.style.background = ['#ffb35c', '#e4572b', '#ffe9b8', '#2fbf71'][i % 4]; s.style.animationDuration = 1.6 + Math.random() * 2 + 's'; s.style.animationDelay = Math.random() * .5 + 's'; document.body.appendChild(s); setTimeout(() => s.remove(), 4500); } }
function sync() { if (role === 'host' && conn && conn.open) conn.send({ t: 'state', game: gid, mode, hist }); }
function reset() { clearTimeout(timer); hist = []; state = G().init(); selected = -1; notice = ''; prev = null; delete $('board').dataset.done; sync(); render(); computer(); }
function disconnect() { if (peer) peer.destroy(); peer = conn = null; }
function wire(c) {
  conn = c;
  c.on('open', () => { notice = ''; sync(); render(); computer(); });
  c.on('close', () => { if (conn !== c) return; conn = null; notice = role === 'guest' ? 'The host left the game.' : 'Your friend left. The same link lets them rejoin.'; render(); });
  c.on('data', d => {
    if (!d || typeof d !== 'object') return;
    if (role === 'host' && d.t === 'move') {            // accept only a legal move from the guest, on the guest's turn
      if (d.n !== hist.length || !d.move || G().status(state)) return sync();
      const guestTurn = mode === 'online' ? state.turn === 1 : (state.turn === 0 && seat() === 'friend');
      if (guestTurn) commit(d.move); else sync();
    } else if (role === 'guest' && d.t === 'state') {
      if (!Object.prototype.hasOwnProperty.call(games, d.game) || !['online', 'team'].includes(d.mode) || !Array.isArray(d.hist) || d.hist.length > 1000) return;
      const grew = d.hist.length > hist.length, before = state;
      gid = d.game; mode = d.mode;
      let s = G().init(); const list = [];
      for (const m of d.hist) { const ok = G().moves(s).find(x => same(x, m)); if (!ok) return; list.push(ok); s = G().apply(s, ok); }
      hist = list; state = s; selected = -1; notice = ''; prev = grew ? before : null; if (!hist.length) delete $('board').dataset.done; chips(); render();
    }
  });
}
function host() {
  disconnect(); role = 'host';
  if (!window.Peer) { notice = 'Online play could not load. Check your connection and reload.'; return render(); }
  const id = 'mrx-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
  peer = new window.Peer(id);
  peer.on('open', () => { $('link').value = location.origin + location.pathname + '#game=' + gid + '&room=' + id; $('share').hidden = false; });
  peer.on('connection', c => { if (conn && conn.open) { c.on('open', () => c.close()); return; } wire(c); });
  peer.on('error', () => { notice = 'The online service is unreachable. Try again in a moment.'; render(); });
}
function join(room) {
  if (!window.Peer || !/^mrx-[a-z0-9]{12}$/.test(room)) { notice = 'This invite link is not valid.'; return render(); }
  peer = new window.Peer();
  peer.on('open', () => wire(peer.connect(room, { reliable: true })));
  peer.on('error', () => { notice = 'Could not reach that game. Ask your friend for a new link.'; render(); });
}
function chips() {
  const make = (box, items, active, pick) => { box.textContent = ''; for (const [key, label] of items) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', String(key === active)); b.disabled = role === 'guest'; b.addEventListener('click', () => pick(key)); box.appendChild(b); } };
  make($('games'), [['chess', '♞ Chess'], ['four', '● Four in a Row'], ['reversi', '◐ Reversi']], gid, k => { gid = k; if (online()) { const l = $('link'); l.value = l.value.replace(/game=\w+/, 'game=' + k); } chips(); reset(); });
  const ludo = document.createElement('a'); ludo.className = 'chip'; ludo.href = 'ludo.html'; ludo.textContent = '\uD83C\uDFB2 Ludo (4 players)'; $('games').appendChild(ludo);
  make($('modes'), Object.entries(MODES), mode, k => { const was = online(); mode = k; if (online()) { if (!was) host(); } else { disconnect(); role = null; $('share').hidden = true; } chips(); reset(); });
}
$('view').addEventListener('click', () => { use3d = !use3d; note3d = ''; try { if (use3d) localStorage.removeItem('arcade.view'); else localStorage.setItem('arcade.view', '2d'); } catch (e) {} render(); });
$('quality').addEventListener('change', () => { try { localStorage.setItem('arcade.quality', $('quality').value); if ($('quality').value !== 'auto') localStorage.removeItem('arcade.lost'); } catch (e) {} if (three) { three.destroy(); three = null; } render(); });
$('resetview').addEventListener('click', () => three && three.resetView());
window.__arcade = { square: i => three && three.project(i), state: () => state };
$('again').addEventListener('click', reset);
$('level').addEventListener('change', () => computer());
$('undo').addEventListener('click', () => { clearTimeout(timer); if (!hist.length) return; do { hist.pop(); state = replay(hist); } while (mode === 'cpu' && hist.length && state.turn !== 0); selected = -1; delete $('board').dataset.done; render(); computer(); });
$('copy').addEventListener('click', () => { const done = () => { $('copy').textContent = 'Copied!'; setTimeout(() => { $('copy').textContent = 'Copy invite link'; }, 1500); }; $('link').select(); if (navigator.clipboard) navigator.clipboard.writeText($('link').value).then(done, () => {}); else { document.execCommand('copy'); done(); } });
window.addEventListener('hashchange', () => location.reload());
state = G().init();
if (role === 'guest') { mode = 'online'; chips(); render(); join(params.get('room')); } else { chips(); reset(); }
})();
