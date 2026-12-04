/* Sunset Arcade: chess, Four in a Row and Reversi. The host (who made the link) owns the game; the guest only sends requests.
   Everything that arrives from another browser is checked before it is shown or used. */
(function () {
'use strict';
const $ = id => document.getElementById(id), FX = window.LudoFX;
const { games, think, rate, best } = window.Arcade, Social = window.Social;
const ICONS = ['🦁','🐯','🦊','🐼','🐸','🦄','🐙','🦉','🐺','🐲','😎','🤠','👑','🚀','⚽','🌟','🎭'], FACES = ICONS.concat(['🤖', '❔']);
const REACTS = window.Reactions.LIST, LEVELS = ['Relaxed', 'Clever', 'Tough'];
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟︎' };
const MODES = { cpu: 'Play against RomaX', local: 'Two on one screen', online: 'Friend by link', team: 'Team up vs RomaX' };
const NAMES = { chess: ['White', 'Black'], four: ['Gold', 'Red'], reversi: ['Gold', 'Red'] }, GAME_NAME = { chess: 'Chess', four: 'Four in a Row', reversi: 'Reversi' };
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem('ludo.' + k)); return v === null ? d : v; } catch (e) { return d; } };
const store = (k, v) => { try { localStorage.setItem('ludo.' + k, JSON.stringify(v)); } catch (e) {} };
const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 36).toString(36)).join('');
const cleanName = (v, d) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f‪-‮⁦-⁩]/g, '').trim().slice(0, 16) : '') || d;
const cleanFace = v => FACES.includes(v) ? v : (typeof v === 'string' && v.length < 24000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '🦁');

let me = Object.assign({ name: '', avatar: ICONS[Math.floor(Math.random() * 16)], color: '#e5482d', pid: rid(14) }, load('profile', {}));
me.name = cleanName(me.name, ''); me.avatar = cleanFace(me.avatar); if (!/^[a-z0-9]{14}$/.test(me.pid || '')) me.pid = rid(14); store('profile', me);
let opp = Object.assign({ name: 'Player 2', avatar: '🎭' }, load('opp', {})); opp.name = cleanName(opp.name, 'Player 2'); opp.avatar = cleanFace(opp.avatar);
const look = load('look', {}); FX.mute(!!look.mute);
let hintBusy = false, rated = [], rateTimer = 0, analysed = '', jokers = 3, jokerKey = '', hintCache = { key: '', move: null, why: '' }, hintOn = !!look.hints;

const params = new URLSearchParams(location.hash.slice(1));
let gid = games[params.get('game')] ? params.get('game') : 'chess';
let mode = 'cpu', role = params.get('room') ? 'guest' : null, hostSide = 0, gameId = rid(8), level = 1;
let three = null, threeFor = '', note3d = '', use3d = (function () { try { localStorage.removeItem('arcade.view'); } catch (e) {} return true; })();   /* 3D always starts first; the 2D button only lasts for this visit */
let lostN = 0, retries = 0;
let hist = [], state, selected = -1, peer = null, conn = null, timer = 0, notice = '', prev = null, friend = null, net = null, announced = '', lastTalk = 0, lastChatAt = 0;
const G = () => games[gid];

/* ---------- 3D ---------- */
function quality() { let q = 'auto'; try { q = localStorage.getItem('arcade.quality') || 'auto'; localStorage.removeItem('arcade.lost'); if (q === 'auto') q = lostN > 0 ? 'low' : 'high'; } catch (e) { q = 'high'; } return q; }
function make3d() {
  const lib = gid === 'four' ? window.Four3D : gid === 'reversi' ? window.Reversi3D : window.Board3D; if (!lib) return null; threeFor = gid;
  return lib.create($('stage'), i => click(i), { low: quality() === 'low', onLost() {
    try { localStorage.setItem('arcade.lost', '1'); } catch (e) {}
    if (three) three.destroy(); three = null; lostN++;
    render();
  } });
}
const online = () => mode === 'online' || mode === 'team';
const replay = list => list.reduce((s, m) => G().apply(s, m), G().init());
const same = (a, b) => a && b && a.from === b.from && a.to === b.to && (a.promo || '') === (b.promo || '');   // the network turns undefined into null
const mySide = () => mode === 'local' || mode === 'team' ? 0 : role === 'guest' ? 1 - hostSide : hostSide;
const humanMoves = () => hist.reduce((acc, m) => { if (acc.s.turn === 0) acc.n++; acc.s = G().apply(acc.s, m); return acc; }, { s: G().init(), n: 0 }).n;

/* ---------- who is who ---------- */
function people() {
  const mine = { name: me.name || 'Player', avatar: me.avatar }, rx = { name: 'RomaX', avatar: '🤖' }, p = [null, null];
  if (role === 'guest' && net) return net.players;
  if (mode === 'local') { p[0] = mine; p[1] = { name: opp.name, avatar: opp.avatar }; }
  else if (mode === 'cpu') { p[hostSide] = mine; p[1 - hostSide] = rx; }
  else if (mode === 'team') { p[0] = { name: friend ? mine.name + ' & ' + friend.name : mine.name, avatar: mine.avatar }; p[1] = rx; }
  else { p[hostSide] = mine; p[1 - hostSide] = friend || { name: 'Waiting for a friend…', avatar: '❔' }; }
  return p;
}
function seat() {
  if (mode === 'cpu') return state.turn === 1 - hostSide ? 'cpu' : 'me';
  if (mode === 'team' && state.turn === 1) return 'cpu';
  if (mode === 'local') return 'me';
  if (!conn || !conn.open) return 'wait';
  if (mode === 'online') return state.turn === mySide() ? 'me' : 'friend';
  return humanMoves() % 2 === (role === 'guest' ? 1 : 0) ? 'me' : 'friend';
}

/* ---------- playing ---------- */
const count = s => s.b.filter(x => x !== '.' && x !== -1).length;
function sounds(before, move, after) {
  FX.unlock();
  if (gid === 'chess') {
    const mover = (before.b[move.from] || 'p').toLowerCase(), took = count(after) < count(before);
    FX.play(mover); if (move.castle) setTimeout(() => FX.play('r'), 180); if (took) setTimeout(() => FX.play('crunch'), mover === 'n' ? 330 : 90);
    FX.buzz(took ? [18, 30, 28] : 12);
  } else { FX.play('move'); FX.buzz(10); }
  if (gid === 'chess' && G().check(after) && !G().status(after)) setTimeout(() => FX.play('check'), 140);
}
function commit(move) {                       // host or offline only
  const legal = G().moves(state).find(m => same(m, move));
  if (!legal) return false;
  const before = state; hist.push(legal); state = G().apply(state, legal); selected = -1; prev = before; sounds(before, legal, state);
  sync(); render(); computer(); return true;
}
function computer() {
  clearTimeout(timer);
  if (role === 'guest' || G().status(state) || seat() !== 'cpu') return;
  if (mode === 'team' && !(conn && conn.open)) return;
  timer = setTimeout(() => { if (seat() === 'cpu' && !G().status(state)) commit(think(G(), state, level)); }, 650);
}
function click(i) {
  FX.unlock();
  if (G().status(state) || seat() !== 'me') return;
  const moves = G().moves(state); let move;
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

/* ---------- move ratings, hints and the Joker ---------- */
const QUAL = [['⭐', 'Best', '#2fbf71'], ['✨', 'Excellent', '#2fbf71'], ['👍', 'Good', '#7fd1ff'], ['⚠️', 'Inaccuracy', '#ffd34e'], ['❓', 'Mistake', '#ff9a3d'], ['💥', 'Blunder', '#ff4d3d']];
const grade = loss => loss < .05 ? 0 : loss < .25 ? 1 : loss < .6 ? 2 : loss < 1.2 ? 3 : loss < 2.5 ? 4 : 5;
const sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3)), mk = m => m.from + '-' + m.to + (m.promo || ''), PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
function notate(key, s, m) {
  if (key === 'chess') { if (m.castle) return (m.to & 7) === 6 ? 'O-O' : 'O-O-O'; const p = s.b[m.from].toLowerCase(), cap = s.b[m.to] !== '.' || m.ep; return (p === 'p' ? (cap ? 'abcdefgh'[m.from & 7] : '') : p.toUpperCase()) + (cap ? 'x' : '') + sqName(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : ''); }
  return key === 'four' ? 'column ' + (m.to % 7 + 1) : sqName(m.to);
}
function explain(key, s, m) {
  const g = games[key], after = g.apply(s, m), st = g.status(after);
  if (key === 'chess') {
    const piece = s.b[m.from].toLowerCase(), target = s.b[m.to], parts = [];
    if (st && st.why === 'checkmate') return 'Move the ' + PIECE[piece] + ' to ' + sqName(m.to) + ': checkmate, this wins the game!';
    if (m.castle) return 'Castle: it tucks your king away safely and brings the rook into play.';
    if (target !== '.' || m.ep) parts.push('wins a ' + PIECE[m.ep ? 'p' : target.toLowerCase()]);
    if (m.promo) parts.push('promotes to a ' + PIECE[m.promo]);
    if (g.check(after)) parts.push('gives check');
    if (!parts.length) parts.push([27, 28, 35, 36].includes(m.to) ? 'takes a share of the centre' : ('nb'.includes(piece) && (m.from >> 3) === (s.turn === 0 ? 7 : 0)) ? 'brings a new piece into the game' : 'improves your position');
    return 'Move the ' + PIECE[piece] + ' to ' + sqName(m.to) + ': ' + parts.join(' and ') + '.';
  }
  if (key === 'four') {
    if (st && st.winner === s.turn) return 'Drop a disc in column ' + (m.to % 7 + 1) + ': it makes four in a row and wins!';
    const them = g.apply(Object.assign({}, s, { turn: 1 - s.turn }), m), st2 = g.status(them);
    return 'Drop a disc in column ' + (m.to % 7 + 1) + (st2 && st2.winner === 1 - s.turn ? ': it blocks your opponent\'s four.' : ': it builds your best chances.');
  }
  const flipped = after.b.filter((x, i) => x !== s.b[i]).length - 1;
  return 'Play ' + sqName(m.to) + (['a1', 'h1', 'a8', 'h8'].includes(sqName(m.to)) ? ': a corner, nobody can take it back!' : ': it turns ' + flipped + ' disc' + (flipped === 1 ? '' : 's') + '.');
}
const helpOk = () => !online();
const hintKey = () => gameId + ':' + hist.length;
function currentHint() {
  const end = G().status(state); if (!helpOk() || end || seat() !== 'me') return null;
  const key = hintKey(); if (!(hintOn || jokerKey === key)) return null;
  if (hintCache.key !== key) {                                 // thinking takes a moment: do it after the screen is drawn
    if (!hintBusy) { hintBusy = true; const snap = state, g0 = gid; setTimeout(() => { hintBusy = false; if (hintKey() !== key || gid !== g0) return; const m = g0 === 'chess' ? best(G(), snap, 2) : think(G(), snap, 2); hintCache = { key, move: m || null, why: m ? explain(g0, snap, m) : '' }; render(); }, 40); }
    return { pending: true };
  }
  return hintCache.move ? hintCache : null;
}
function analyse() {
  clearTimeout(rateTimer);
  for (let i = 0; i < rated.length; i++) if (!hist[i] || rated[i].k !== mk(hist[i])) { rated.length = i; break; }
  if (rated.length > hist.length) rated.length = hist.length;
  if (rated.length >= hist.length) return renderAnalysis();
  renderAnalysis(); const myGame = gameId, myGid = gid, i = rated.length;
  rateTimer = setTimeout(() => {
    if (myGame !== gameId || myGid !== gid || !hist[i] || rated.length !== i) return;
    const before = replay(hist.slice(0, i)), m = hist[i], r = rate(G(), gid, before, m);
    rated.push({ k: mk(m), side: before.turn, loss: r.loss, white: r.white, q: grade(r.loss), text: notate(gid, before, m) + (gid === 'chess' ? (G().status(G().apply(before, m)) && G().status(G().apply(before, m)).why === 'checkmate' ? '#' : G().check(G().apply(before, m)) ? '+' : '') : ''), best: r.bestMove ? notate(gid, before, r.bestMove) : '' });
    analyse();
  }, 40);
}
function renderAnalysis() {
  const ps = people(), acc = $('acc'), done = rated.length;
  const stat = side => { const own = rated.filter(r => r.side === side); return { n: own.length, acc: own.length ? Math.round(own.reduce((a, r) => a + 100 * Math.exp(-r.loss / 2), 0) / own.length) : null, bad: own.filter(r => r.q >= 4).length }; };
  acc.textContent = ''; const colour = [gid === 'chess' ? '#ffe9b8' : '#ffd36e', '#d9381f'];
  const bars = document.createElement('div'); bars.className = 'bars';
  const st = [stat(0), stat(1)], lead = st[0].acc !== null && st[1].acc !== null && st[0].acc !== st[1].acc ? (st[0].acc > st[1].acc ? 0 : 1) : -1;
  [0, 1].forEach(side => { const row = document.createElement('div'); row.className = 'brow' + (lead === side ? ' lead' : ''); const name = document.createElement('b'); name.textContent = ps[side].name; const tr = document.createElement('div'); tr.className = 'track'; const f = document.createElement('div'); f.className = 'fill'; f.style.cssText = '--c:' + colour[side] + ';width:' + (st[side].acc === null ? 0 : st[side].acc) + '%'; tr.appendChild(f);
    const sm = document.createElement('small'); sm.textContent = st[side].acc === null ? 'no moves yet' : 'accuracy ' + st[side].acc + '%' + (st[side].bad ? ' · ' + st[side].bad + ' mistake' + (st[side].bad > 1 ? 's' : '') : ''); row.append(faceNode(ps[side].avatar), name, tr, sm); bars.appendChild(row); });
  acc.appendChild(bars);
  if (done) {
    const w = rated[done - 1].white, share = Math.round(50 + 50 * Math.tanh(w / 3)), lab = document.createElement('p'); lab.className = 'small'; lab.style.margin = '0';
    lab.textContent = Math.abs(w) < .3 ? 'Who is ahead: it is even' : 'Who is ahead: ' + (w > 0 ? ps[0].name : ps[1].name) + ' (' + (Math.abs(w) >= 50 ? 'winning by force' : gid === 'chess' ? '+' + Math.abs(w).toFixed(1) + ' pawns' : 'clearly') + ')';
    const vs = document.createElement('div'); vs.className = 'vs'; for (const [c, wd] of [[colour[0], share], [colour[1], 100 - share]]) { const d = document.createElement('div'); d.style.cssText = 'background:' + c + ';width:' + wd + '%'; vs.appendChild(d); } acc.append(vs, lab);
  }
  const pts = [0].concat(rated.map(r => Math.tanh(r.white / 4)));
  if (done) { Social.chart($('evalchart'), { series: [{ color: '#ffb35c', pts, area: true }], min: -1, max: 1, zero: 0, marks: rated.map((r, i) => r.q >= 4 ? { i: i + 1, y: pts[i + 1], color: QUAL[r.q][2], t: 'Move ' + (i + 1) + ': ' + r.text + ' (' + QUAL[r.q][1] + ')' } : null).filter(Boolean), label: 'Who is ahead after each move' });
    $('evlegend').textContent = 'Above the dashed line: ' + ps[0].name + ' is ahead · below: ' + ps[1].name + ' · coloured dots are mistakes and blunders'; }
  else { $('evalchart').textContent = ''; $('evlegend').textContent = 'Play a move and the report starts here.'; }
  const list = $('movelist'); list.textContent = '';
  hist.forEach((m, i) => { if (gid === 'chess' && i % 2 === 0) { const n = document.createElement('span'); n.className = 'mn'; n.textContent = (i / 2 + 1) + '.'; list.appendChild(n); }
    const r = rated[i], chip = document.createElement('span'); chip.className = 'mv ' + (r ? 'q' + r.q : 'pending'); chip.textContent = (r ? r.text + ' ' + QUAL[r.q][0] : '…'); if (r) chip.title = ps[r.side].name + ': ' + QUAL[r.q][1] + (r.q >= 3 && r.best ? ' · better was ' + r.best : ''); list.appendChild(chip); });
  list.scrollTop = 1e9;
  const last = rated[done - 1], q = $('lastq');
  q.textContent = last ? 'Last move: ' + ps[last.side].name + ' · ' + last.text + ' · ' + QUAL[last.q][0] + ' ' + QUAL[last.q][1] + (last.q >= 3 && last.best ? ' (better: ' + last.best + ')' : '') : ''; q.style.color = last ? QUAL[last.q][2] : '';
}
function renderHelp(end) {
  const h = currentHint(), ok = helpOk(), box = $('hint'), mine = seat() === 'me' && !end;
  $('hintbtn').textContent = '💡 Hints: ' + (hintOn ? 'on' : 'off'); $('hintbtn').setAttribute('aria-pressed', String(hintOn)); $('hintbtn').disabled = !ok;
  $('joker').textContent = '🃏 Joker (' + jokers + ')'; $('joker').disabled = !ok || jokers <= 0 || !mine || jokerKey === hintKey();
  box.className = 'hintline' + (ok ? '' : ' off'); box.textContent = !ok ? 'Hints and the Joker are off in games against a friend, so it stays fair.' : h ? (h.pending ? '💡 Thinking…' : '💡 ' + h.why) : '';
  return h;
}

/* ---------- screen ---------- */
function faceNode(avatar) { const s = document.createElement('span'); s.className = 'face'; const a = cleanFace(avatar); if (a.startsWith('data:')) { const i = new Image(); i.src = a; i.alt = ''; s.appendChild(i); } else s.textContent = a; return s; }
function bar(box, side, p, end) {
  box.textContent = ''; const dot = document.createElement('span'); dot.className = 'pdot'; dot.style.background = gid === 'chess' ? (side === 0 ? '#fffaf0' : '#210b08') : (side === 0 ? '#ffd36e' : '#d9381f');
  const name = document.createElement('b'); name.textContent = p.name; const small = document.createElement('small'); small.textContent = NAMES[gid][side] + (p.name === 'RomaX' ? ' · ' + LEVELS[level] : '');
  const t = document.createElement('div'); t.style.cssText = 'flex:1;min-width:0;display:flex;flex-direction:column'; t.append(name, small); box.append(faceNode(p.avatar), t, dot);
  box.classList.toggle('on', !end && state.turn === side); box.classList.toggle('won', !!end && end.winner === side);
}
/* 2D chess: the piece slides from its old square to its new one, a captured piece spins away, a ring marks the landing */
function glide(before, now, flipped) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cells = $('board').children, n = before.b.length; if (cells.length !== n) return;
  const cellOf = i => cells[flipped ? n - 1 - i : i], lost = [], gained = [];
  for (let i = 0; i < n; i++) if (before.b[i] !== now.b[i]) { if (now.b[i] !== '.') gained.push(i); if (before.b[i] !== '.') lost.push(i); }
  const centre = r => [r.left + r.width / 2, r.top + r.height / 2];
  for (const to of gained) {
    const code = now.b[to], k = lost.findIndex(j => before.b[j] === code), cell = cellOf(to), piece = cell.querySelector('.piece'), rt = cell.getBoundingClientRect(); if (!piece || !rt.width) continue;
    if (k >= 0) {
      const from = lost.splice(k, 1)[0], rf = cellOf(from).getBoundingClientRect(), a = centre(rf), b = centre(rt);
      cell.style.zIndex = 6;
      const run = piece.animate([{ transform: 'translate(' + (a[0] - b[0]) + 'px,' + (a[1] - b[1]) + 'px) scale(1.2)' }, { transform: 'translate(0,0) scale(1.28)', offset: .72 }, { transform: 'translate(0,0) scale(1)' }], { duration: 380, easing: 'cubic-bezier(.3,.8,.3,1)' });
      run.onfinish = run.oncancel = () => { cell.style.zIndex = ''; }; ring(rt, 330);
    } else piece.animate([{ transform: 'scale(.2) rotate(-25deg)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 400, easing: 'cubic-bezier(.3,1.6,.5,1)' });   // a pawn that became something else
  }
  for (const j of lost) {                                                     // whatever is left was captured
    const v = before.b[j], r = cellOf(j).getBoundingClientRect(); if (!r.width) continue;
    const g = document.createElement('div'); g.className = 'ghost piece ' + (v === v.toUpperCase() ? 'w' : 'b'); g.textContent = GLYPH[v.toLowerCase()];
    g.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;font-size:' + r.width * .78 + 'px';
    document.body.appendChild(g);
    g.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-' + r.height * .5 + 'px) rotate(160deg) scale(.2)', opacity: 0 }], { duration: 520, delay: 200, easing: 'ease-in', fill: 'both' }).onfinish = () => g.remove();
  }
}
function ring(r, delay) { const d = document.createElement('div'); d.className = 'landring'; d.style.cssText = 'left:' + (r.left + r.width * .05) + 'px;top:' + (r.top + r.height * .05) + 'px;width:' + r.width * .9 + 'px;height:' + r.height * .9 + 'px;animation-delay:' + delay + 'ms;opacity:0;animation-fill-mode:both'; document.body.appendChild(d); setTimeout(() => d.remove(), delay + 700); }
function render() {
  document.body.dataset.game = gid;
  const g = G(), end = g.status(state), board = $('board'), who = seat(), ps = people();
  const moves = !end && who === 'me' ? g.moves(state) : [], last = hist[hist.length - 1], tip = renderHelp(end), tm = tip && tip.move;
  const view = mode === 'local' ? 0 : mySide(), flipped = gid === 'chess' && view === 1 && (mode === 'cpu' || mode === 'online');
  bar($('bar-top'), 1 - view, ps[1 - view], end); bar($('bar-bottom'), view, ps[view], end);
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
      if (tm && (tm.from === i || tm.to === i)) cell.classList.add('tip-cell');
      if (g.check(state) && v === (state.turn === 0 ? 'K' : 'k')) cell.classList.add('check');
      if (last && (last.from === i || last.to === i)) cell.classList.add('last');
    } else {
      if (v >= 0) { const d = document.createElement('span'); d.className = 'disc d' + v; cell.appendChild(d); }
      if (moves.some(m => m.to === i)) cell.classList.add('hint');
      if (tm && tm.to === i) cell.classList.add('tip-cell');
      if (gid === 'reversi' && prev && prev.b[i] >= 0 && prev.b[i] !== v) cell.classList.add('flip');
      if (end && end.line && end.line.includes(i)) cell.classList.add('win');
    }
    if (prev && last && last.to === i && gid !== 'chess') cell.classList.add('new');
    cell.addEventListener('click', () => click(i)); board.appendChild(cell);
  }
  if (prev && gid === 'chess') glide(prev, state, flipped);
  const moved = !!prev; prev = null;
  const has3d = gid === 'chess' || gid === 'four' || gid === 'reversi';
  if (three && threeFor !== gid) { three.destroy(); three = null; }
  if (has3d && !three && use3d) { three = make3d(); if (!three) { use3d = false; note3d = 'Your browser could not start 3D. The flat board works the same.'; if (retries < 8) { retries++; setTimeout(() => { use3d = true; note3d = ''; render(); }, 2500); } } }
  const show3d = has3d && use3d && !!three;
  $('views').hidden = !has3d; $('resetview').hidden = !show3d; $('topcam').hidden = !show3d; document.querySelector('.tip').hidden = !show3d;
  $('view').textContent = show3d ? '2D view' : '3D view'; $('note3d').textContent = show3d ? '' : (note3d || (!window.THREE ? 'The 3D parts could not load (offline, or blocked by an extension).' : 'The flat board is on. Tap "3D view" to switch back.')); $('quality').hidden = !window.THREE; try { $('quality').value = localStorage.getItem('arcade.quality') || 'auto'; } catch (e) {} $('stage').hidden = !show3d; board.hidden = show3d;
  if (show3d && gid === 'four') { three.resize(); three.update({ b: state.b, turn: state.turn, canPlay: moves.length > 0, last: last ? last.to : -1, win: end && end.line ? end.line : null, hint: tm && !end ? tm.to % 7 : -1, jump: !moved }); }
  else if (show3d && gid === 'reversi') { three.resize(); three.update({ b: state.b, turn: state.turn, canPlay: moves.length > 0, hints: moves.map(m => m.to), last: last ? last.to : -1, jump: !moved }); }
  else if (show3d) { three.resize(); if (three.focus) three.focus(!!window.Mobile && window.Mobile.mobile() && who === 'me' && !end); const showTip = tm && selected < 0; three.update({ board: state.b, selected: showTip ? tm.from : selected, hints: showTip ? [tm.to] : moves.filter(m => m.from === selected).map(m => m.to), last: last || null, check: g.check(state) ? state.b.indexOf(state.turn === 0 ? 'K' : 'k') : -1, flipped }); }
  if (window.AppKit) window.AppKit.waiting(role === 'guest' && who === 'wait' && !end && !notice ? { game: GAME_NAME[gid], emoji: gid === 'chess' ? '♞' : gid === 'four' ? '🔴' : '⚫', connecting: true, delay: 20000 } : null);
  const name = NAMES[gid]; let text;
  if (notice) text = notice;
  else if (end) text = end.winner < 0 ? 'Draw: ' + end.why : ps[end.winner].name + ' wins (' + end.why + ')';
  else if (who === 'wait') text = role === 'guest' ? 'Connecting to your friend…' : 'Send the invite link. Waiting for your friend…';
  else if (who === 'cpu') text = 'RomaX is thinking…';
  else if (who === 'friend') text = (mode === 'team' ? "Your teammate's turn" : ps[state.turn].name + "'s turn") + ' (' + name[state.turn] + ')';
  else text = (mode === 'local' ? ps[state.turn].name + ' to move' : 'Your turn (' + name[state.turn] + ')') + (gid === 'chess' && g.check(state) ? ' · Check!' : '');
  if (!end && gid === 'reversi') text += '  ·  ' + name[0] + ' ' + state.b.filter(x => x === 0).length + ' – ' + state.b.filter(x => x === 1).length + ' ' + name[1];
  $('status').textContent = text; $('status').classList.toggle('waiting', who === 'wait' && !end);
  $('side').hidden = !(mode === 'cpu' || mode === 'online') || role === 'guest';
  for (const o of $('side').options) o.textContent = { white: gid === 'chess' ? 'I play White' : 'I play first', black: gid === 'chess' ? 'I play Black' : 'I play second', random: 'Random side' }[o.value];
  $('chatbox').hidden = !online(); rxdock.show(online()); $('layout').classList.toggle('chatting', online());
  $('undo').hidden = online(); $('level').hidden = !(mode === 'cpu' || mode === 'team') || role === 'guest'; $('level').value = String(level); $('again').hidden = role === 'guest';
  $('mute').textContent = look.mute ? '🔇 Muted' : '🔊 Sound'; $('mute').setAttribute('aria-pressed', String(!!look.mute));
  const sig = gameId + ':' + hist.length + ':' + gid; if (sig !== analysed) { analysed = sig; analyse(); }
  if (end && announced !== gameId + ':' + hist.length) { announced = gameId + ':' + hist.length; finish(end, ps); }
}

/* ---------- the end of a game: celebration and records ---------- */
function finish(end, ps) {
  const mine = mode === 'local' ? -1 : mySide(), iWon = end.winner >= 0 && (mine < 0 || end.winner === mine || (mode === 'team' && end.winner === 0));
  logGame(end, ps, mine);
  setTimeout(() => {
    if (end.winner < 0) { FX.play('start'); $('wintitle').textContent = '🤝 A draw'; }
    else if (mode === 'cpu' && !iWon) { FX.play('lose'); $('wintitle').textContent = 'RomaX wins this time'; }
    else { FX.play('win'); FX.party(['#ffb35c', '#ffffff', '#e4572b', '#2fbf71']); $('wintitle').textContent = '🎉 Congratulations, ' + ps[end.winner].name + '! 🎉'; }
    $('winface').replaceWith(Object.assign(faceNode(end.winner < 0 ? '🤝' : ps[end.winner].avatar), { id: 'winface', className: 'face huge' }));
    $('winsub').textContent = (end.winner < 0 ? '' : (mode === 'cpu' && !iWon ? 'Try again: ' : '') ) + GAME_NAME[gid] + ' · ' + end.why + ' · ' + hist.length + ' moves';
    $('winbox').showModal();
  }, 700);
}
const resultOf = (e, name) => { const k = e.names.findIndex((n, i) => n === name && e.humans[i]); return k < 0 ? null : e.winner < 0 ? 'draw' : e.winner === k ? 'win' : 'loss'; };
function logGame(end, ps, mine) {
  const log = load('log', []); if (log.some(e => e.id === gameId + ':' + hist.length)) return;
  const entry = { id: gameId + ':' + hist.length, at: Date.now(), game: gid, mode, level: mode === 'cpu' || mode === 'team' ? level : -1, winner: end.winner, why: String(end.why).slice(0, 40), moves: hist.length,
    names: ps.map(p => p.name), humans: ps.map(p => p.name !== 'RomaX' && p.avatar !== '❔'), mine };
  log.unshift(entry); store('log', log.slice(0, 300)); report(entry);
}
function summary() {
  const log = load('log', []), mineName = me.name || 'Player', out = { local: 0, total: log.length, games: {}, levels: [0, 1, 2].map(() => ({ g: 0, w: 0, l: 0, d: 0 })), winners: {}, played: {}, streak: 0, best: 0 };
  let run = 0; const form = [], rate2 = [];
  for (const e of log.slice().reverse()) {
    e.names.forEach((n, i) => { if (!e.humans[i]) return; out.played[n] = (out.played[n] || 0) + 1; if (e.winner === i) out.winners[n] = (out.winners[n] || 0) + 1; });
    if (e.mode === 'local') out.local++;
    if (e.mine >= 0 || e.mode === 'local') {
      const r = e.mine >= 0 ? (e.winner < 0 ? 'draw' : (e.winner === e.mine || (e.mode === 'team' && e.winner === 0) ? 'win' : 'loss')) : null;
      if (r) { const G2 = out.games[e.game] = out.games[e.game] || { g: 0, w: 0, l: 0, d: 0 }; G2.g++; G2[r[0]]++; if (e.level >= 0) { const L = out.levels[e.level]; L.g++; L[r[0]]++; } run = r === 'win' ? run + 1 : 0; out.best = Math.max(out.best, run); form.push(r[0]); rate2.push(Math.round(100 * form.filter(x => x === 'w').length / form.length)); }
    }
  }
  out.streak = run; out.form = form; out.rate = rate2; return out;
}
function showRecords() {
  const box = $('recbody'); box.textContent = ''; const s = summary(), add = (tag, text, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; box.appendChild(e); return e; };
  const table = (head, rows) => { const t = document.createElement('table'); const tr = t.insertRow(); for (const h of head) { const th = document.createElement('th'); th.textContent = h; tr.appendChild(th); } for (const r of rows) { const row = t.insertRow(); for (const c of r) { const td = row.insertCell(); if (c instanceof Node) td.appendChild(c); else td.textContent = c; } } box.appendChild(t); };
  if (!s.total) { add('p', 'No finished games yet. Play one and your records start here!'); }
  else {
    const winners = Object.entries(s.winners).sort((a, b) => b[1] - a[1]), won = winners.reduce((n, w) => n + w[1], 0);
    add('p', s.total + ' games finished · ' + winners.length + ' different player' + (winners.length === 1 ? ' has' : 's have') + ' won' + (s.local ? ' · ' + s.local + ' on one screen' : '') + ' · your best streak: ' + s.best + ' · current streak: ' + s.streak, 'small');
    if (s.form.length) { add('h3', 'Your progress'); const strip = add('div', '', 'strip'); strip.setAttribute('aria-label', 'Your last results'); for (const r of s.form.slice(-30)) { const i = document.createElement('i'); i.className = 's' + r; i.title = { w: 'Win', d: 'Draw', l: 'Loss' }[r]; strip.appendChild(i); }
      const slot = add('div', ''), pts = s.rate.length > 1 ? s.rate : s.rate.concat(s.rate); Social.chart(slot, { series: [{ color: '#ffb35c', pts, area: true }], min: 0, max: 100, label: 'Your win rate after each game' });
      add('p', 'Bars are your latest games (tall green = win, yellow = draw, low orange = loss). The line is your win rate after each game, from 0 to 100%.', 'small'); }
    add('h3', 'Your results by game'); table(['Game', 'Played', 'Won', 'Lost', 'Drawn'], Object.entries(s.games).map(([k, v]) => [GAME_NAME[k], v.g, v.w, v.l, v.d]));
    add('h3', 'Against RomaX by level'); table(['Level', 'Played', 'Won', 'Lost', 'Drawn'], s.levels.map((v, k) => [LEVELS[k], v.g, v.w, v.l, v.d]));
    add('h3', 'Hall of fame (players on this device)'); table(['#', 'Player', 'Wins', 'Games'], winners.slice(0, 10).map(([n, w], k) => [['🥇', '🥈', '🥉'][k] || k + 1, n, w, s.played[n]]));
    add('h3', 'Recent games'); table(['When', 'Game', 'Opponent', 'Level', 'Result'], load('log', []).slice(0, 12).map(e => { const r = e.mine >= 0 ? (e.winner < 0 ? 'Draw' : (e.winner === e.mine || (e.mode === 'team' && e.winner === 0) ? 'Won' : 'Lost')) : (e.winner < 0 ? 'Draw' : e.names[e.winner] + ' won'); return [new Date(e.at).toLocaleDateString(), GAME_NAME[e.game], e.mine >= 0 ? e.names[1 - e.mine] || '' : e.names.join(' vs '), e.level >= 0 ? LEVELS[e.level] : '–', r]; }));
  }
  const ludo = Object.entries(load('records', {})).filter(([, r]) => r && r.wins).sort((a, b) => b[1].wins - a[1].wins).slice(0, 5);
  if (ludo.length) { add('h3', 'Ludo champions'); table(['Player', 'Wins', 'Games'], ludo.map(([n, r]) => [n, r.wins, r.games])); }
  add('h3', 'Worldwide'); const cfg = window.ARCADE_CONFIG || {};
  if (!cfg.leaderboard) add('p', 'The worldwide board needs a small online service that is not switched on yet. Your results stay in this browser until it is.', 'small');
  else { const lab = document.createElement('label'); lab.className = 'row'; const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = load('share', false); cb.addEventListener('change', () => store('share', cb.checked)); lab.append(cb, ' Share my results worldwide (my name, the game, the level and win or loss)'); box.appendChild(lab); const slot = add('div', 'Loading…'); worldwide(slot); }
  $('records').showModal();
}
async function worldwide(slot) {
  try {
    const cfg = window.ARCADE_CONFIG, r = await fetch(cfg.leaderboard.replace(/\/$/, '') + '/top', { cache: 'no-store' }); if (!r.ok) throw 0; const d = await r.json(); slot.textContent = '';
    for (const g of ['chess', 'four', 'reversi']) { const list = Array.isArray(d[g]) ? d[g].slice(0, 10) : []; const h = document.createElement('h4'); h.textContent = GAME_NAME[g] + (d.players ? '' : ''); slot.appendChild(h); if (!list.length) { const p = document.createElement('p'); p.className = 'small'; p.textContent = 'No results yet.'; slot.appendChild(p); continue; } const t = document.createElement('table'); const tr = t.insertRow(); for (const x of ['#', 'Player', 'Wins', 'Games', 'Verified']) { const th = document.createElement('th'); th.textContent = x; tr.appendChild(th); }
      list.forEach((e, k) => { const row = t.insertRow(); for (const c of [k + 1, cleanName(e.name, '?'), Number(e.w) || 0, Number(e.g) || 0, Number(e.v) || 0]) row.insertCell().textContent = c; }); slot.appendChild(t); }
    const p = document.createElement('p'); p.className = 'small'; p.textContent = (Number(d.players) || 0) + ' players and ' + (Number(d.games) || 0) + ' games worldwide. "Verified" wins were confirmed by both players.'; slot.appendChild(p);
  } catch (e) { slot.textContent = 'The worldwide board could not be reached right now.'; }
}
function report(e) {
  const cfg = window.ARCADE_CONFIG || {}; if (!cfg.leaderboard || !load('share', false) || e.mine < 0) return;
  const r = e.winner < 0 ? 'draw' : e.winner === e.mine || (e.mode === 'team' && e.winner === 0) ? 'win' : 'loss';
  fetch(cfg.leaderboard.replace(/\/$/, '') + '/result', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: gameId, game: e.game, mode: e.mode, level: e.level, name: me.name || 'Player', side: e.mine, result: r, moves: e.moves }) }).catch(() => {});
}

/* ---------- chat ---------- */
function say(name, text, avatar) {
  const li = document.createElement('li'); if (name === null) { li.className = 'sys'; li.textContent = text; } else { const b = document.createElement('b'); b.textContent = name + ': '; li.append(avatar ? faceNode(avatar) : '', b, text); if (avatar) li.firstChild.style.cssText = 'width:22px;height:22px;font-size:14px;border-width:2px;vertical-align:middle;margin-right:6px'; }
  $('log').appendChild(li); while ($('log').children.length > 80) $('log').firstChild.remove(); $('log').scrollTop = 1e9;
}
function incoming(d, who) {
  const gap = d.t === 'react' ? 100 : 350, lt = d.t === 'react' ? lastTalk : lastChatAt; if (Date.now() - lt < gap) return; if (d.t === 'react') lastTalk = Date.now(); else lastChatAt = Date.now();
  if (d.t === 'react' && REACTS.includes(d.e)) { const n = window.Reactions.burst(d.e, { name: who.name, avatar: who.avatar, color: '#ffd36e' }); if (n === 1) say(who.name, d.e, who.avatar); FX.play('chat'); }
  else if (d.t === 'chat' && typeof d.text === 'string' && d.text.trim()) { say(who.name, d.text.slice(0, 200), who.avatar); window.Reactions.toast({ name: who.name, avatar: who.avatar, color: '#ffd36e' }, d.text); FX.play('chat'); if (window.AppKit) window.AppKit.notify(who.name, d.text.slice(0, 120), 'chat'); }
}
function talk(m) { say(me.name || 'Me', m.t === 'chat' ? m.text : m.e, me.avatar); if (m.t === 'react') window.Reactions.burst(m.e, { name: me.name || 'Me', avatar: me.avatar, color: '#7fd1ff' }); if (conn && conn.open) conn.send(Object.assign({}, m, role === 'host' ? { name: me.name || 'Host', avatar: me.avatar } : {})); }

/* ---------- online ---------- */
function sync() { if (role === 'host' && conn && conn.open) conn.send({ t: 'state', game: gid, mode, hist, side: hostSide, level, id: gameId, players: people() }); }
function reset(keepSide) {
  clearTimeout(timer); hist = []; state = G().init(); selected = -1; notice = ''; prev = null; gameId = rid(8); announced = ''; rated = []; analysed = ''; jokers = 3; jokerKey = ''; hintCache = { key: '', move: null, why: '' };
  const pref = $('side').value; if (!keepSide) hostSide = pref === 'black' ? 1 : pref === 'random' ? Math.round(Math.random()) : 0; if (mode === 'local' || mode === 'team') hostSide = 0;
  sync(); render(); computer();
}
function disconnect() { if (peer) peer.destroy(); peer = conn = friend = net = null; }
function wire(c) {
  conn = c;
  c.on('open', () => { notice = ''; if (role === 'guest') c.send({ t: 'hello', name: me.name || 'Friend', avatar: me.avatar }); FX.play('join'); sync(); render(); computer(); });
  c.on('close', () => { if (conn !== c) return; conn = null; friend = null; notice = role === 'guest' ? 'The host left the game.' : 'Your friend left. The same link lets them rejoin.'; render(); });
  c.on('data', d => {
    if (!d || typeof d !== 'object') return;
    if (role === 'host') {
      if (d.t === 'hello' || d.t === 'profile') { friend = { name: cleanName(d.name, 'Friend'), avatar: cleanFace(d.avatar) }; if (d.t === 'hello') say(null, friend.name + ' joined the game.'); sync(); render(); }
      else if (d.t === 'move') {                        // accept only a legal move from the guest, on the guest's turn
        if (d.n !== hist.length || !d.move || G().status(state)) return sync();
        const guestTurn = mode === 'online' ? state.turn === 1 - hostSide : (state.turn === 0 && seat() === 'friend');
        if (guestTurn) commit(d.move); else sync();
      } else if (d.t === 'chat' || d.t === 'react') incoming(d, friend || { name: 'Friend', avatar: '❔' });
    } else if (role === 'guest') {
      if (d.t === 'chat' || d.t === 'react') return incoming(d, { name: cleanName(d.name, 'Host'), avatar: cleanFace(d.avatar) });
      if (d.t !== 'state') return;
      if (!Object.prototype.hasOwnProperty.call(games, d.game) || !['online', 'team'].includes(d.mode) || !Array.isArray(d.hist) || d.hist.length > 1000 || ![0, 1].includes(d.side) || !Array.isArray(d.players) || d.players.length !== 2) return;
      const grew = d.hist.length > hist.length, before = state, oldGame = gid;
      gid = d.game; mode = d.mode; let s = G().init(); const list = [];
      for (const m of d.hist) { const ok = G().moves(s).find(x => same(x, m)); if (!ok) return; list.push(ok); s = G().apply(s, ok); }
      hostSide = d.side; level = [0, 1, 2].includes(d.level) ? d.level : 1; gameId = typeof d.id === 'string' && /^[a-z0-9]{8}$/.test(d.id) ? d.id : gameId;
      net = { players: d.players.map(p => ({ name: cleanName(p && p.name, '?'), avatar: cleanFace(p && p.avatar) })) };
      hist = list; state = s; selected = -1; notice = ''; prev = grew ? before : null; if (!hist.length) announced = '';
      if (grew && list.length) sounds(before, list[list.length - 1], s);
      chips(); render();
    }
  });
}
let hostId = '';
const linkFor = (g, id) => location.origin + location.pathname.replace(/[^/]*$/, '') + g + '.html#game=' + g + '&room=' + id;
const INVITE = { chess: 'Think you can beat me at chess? ♞', four: 'Ready to lose at Four in a Row? 🔴', reversi: 'Up for a game of Reversi? ⚫' };
const inviteText = () => '👋 Hey! ' + (me.name ? me.name + ' here. ' : '') + 'Wanna play something interesting? ' + INVITE[gid] + ' Join me on Sunset Arcade, add your name and we can start right away 👇';
function host() {
  disconnect(); role = 'host';
  if (!window.Peer) { notice = 'Online play could not load. Check your connection and reload.'; return render(); }
  const id = 'mrx-' + rid(12); peer = new window.Peer(id);
  hostId = id; peer.on('open', () => { $('link').value = linkFor(gid, id); $('share').hidden = false; Social.share($('sharebtns'), () => $('link').value, inviteText); });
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
  make($('games'), [['chess', '♞ Chess'], ['four', '● Four in a Row'], ['reversi', '◐ Reversi']], gid, k => { gid = k; if (online() && hostId) $('link').value = linkFor(k, hostId); chips(); reset(); });
  const ludo = document.createElement('a'); ludo.className = 'chip'; ludo.href = 'ludo.html'; ludo.textContent = '🎲 Ludo (4 players)'; $('games').appendChild(ludo);
  make($('modes'), Object.entries(MODES), mode, k => { const was = online(); mode = k; friend = null; $('log').textContent = ''; if (online()) { if (!was) host(); } else { disconnect(); role = null; $('share').hidden = true; } chips(); reset(); });
}

/* ---------- profile ---------- */
function pickers() {
  const fill = (box, current, set) => { box.textContent = ''; for (const i of ICONS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = i; b.setAttribute('aria-pressed', String(current() === i)); b.addEventListener('click', () => { set(i); pickers(); }); box.appendChild(b); } };
  fill($('picons'), () => me.avatar, a => { me.avatar = a; profileChanged(); }); fill($('oicons'), () => opp.avatar, a => { opp.avatar = a; store('opp', opp); render(); });
  $('pface').replaceWith(Object.assign(faceNode(me.avatar), { id: 'pface' })); $('oface').replaceWith(Object.assign(faceNode(opp.avatar), { id: 'oface' }));
  if (document.activeElement !== $('pname')) $('pname').value = me.name; if (document.activeElement !== $('oname')) $('oname').value = opp.name;
}
function profileChanged() {
  store('profile', me); if (role === 'guest' && conn && conn.open) conn.send({ t: 'profile', name: me.name || 'Friend', avatar: me.avatar }); sync(); render();
}
function photo(file, done) {
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 112; const s = Math.min(img.width, img.height); c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 112, 112); URL.revokeObjectURL(url); done(c.toDataURL('image/jpeg', .82)); };
  img.onerror = () => { URL.revokeObjectURL(url); alert('That file is not a picture this browser can read.'); }; img.src = url;
}

/* ---------- wiring ---------- */
$('view').addEventListener('click', () => { use3d = !use3d; note3d = ''; render(); });
$('quality').addEventListener('change', () => { try { localStorage.setItem('arcade.quality', $('quality').value); if ($('quality').value !== 'auto') localStorage.removeItem('arcade.lost'); } catch (e) {} if (three) { three.destroy(); three = null; } render(); });
$('hintbtn').addEventListener('click', () => { hintOn = !hintOn; look.hints = hintOn; store('look', look); render(); });
$('joker').addEventListener('click', () => { if (!helpOk() || jokers <= 0 || seat() !== 'me' || G().status(state)) return; jokers--; jokerKey = hintKey(); FX.unlock(); FX.play('start'); render(); });
$('tagreset').addEventListener('click', () => Social.resetTags('chess.'));
Social.drag($('bar-top'), 'chess.top'); Social.drag($('bar-bottom'), 'chess.bottom');
$('resetview').addEventListener('click', () => three && three.resetView());
$('topcam').addEventListener('click', () => three && three.topView && three.topView());
window.__arcade = { square: i => three && three.project(i), state: () => state, people, summary };
$('again').addEventListener('click', () => { FX.unlock(); FX.play('start'); reset(); });
$('side').addEventListener('change', () => reset());
$('level').addEventListener('change', () => { level = +$('level').value; sync(); render(); computer(); });
$('undo').addEventListener('click', () => { clearTimeout(timer); if (!hist.length) return; do { hist.pop(); state = replay(hist); } while (mode === 'cpu' && hist.length && state.turn !== hostSide); selected = -1; announced = ''; analysed = ''; hintCache = { key: '', move: null, why: '' }; render(); computer(); });
$('profbtn').addEventListener('click', () => { pickers(); $('profile').showModal(); }); $('bar-bottom').addEventListener('click', () => { pickers(); $('profile').showModal(); });
$('pname').addEventListener('change', () => { me.name = cleanName($('pname').value, ''); profileChanged(); }); $('oname').addEventListener('change', () => { opp.name = cleanName($('oname').value, 'Player 2'); store('opp', opp); render(); });
$('pphoto').addEventListener('change', () => { const f = $('pphoto').files[0]; if (f) photo(f, d => { me.avatar = d; $('pphoto').value = ''; profileChanged(); pickers(); }); });
$('recbtn').addEventListener('click', showRecords); $('wipe').addEventListener('click', () => { if (confirm('Delete all records in this browser?')) { store('log', []); store('records', {}); $('records').close(); } });
$('mute').addEventListener('click', () => { look.mute = !look.mute; store('look', look); FX.mute(!!look.mute); render(); });
for (const e of REACTS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = e; b.addEventListener('click', () => online() && talk({ t: 'react', e })); $('reacts').appendChild(b); }
const rxdock = window.Reactions.mount(e => online() && talk({ t: 'react', e }));
$('chatform').addEventListener('submit', ev => { ev.preventDefault(); const text = $('msg').value.trim(); if (text && online()) talk({ t: 'chat', text: text.slice(0, 200) }); $('msg').value = ''; });
window.addEventListener('hashchange', () => location.reload());
state = G().init();
if (role === 'guest') { mode = 'online'; chips(); render(); window.Invite.ask({ game: GAME_NAME[gid], emoji: gid === 'chess' ? '♞' : gid === 'four' ? '🔴' : '⚫', me, icons: ICONS }).then(p => { me.name = p.name; me.avatar = p.avatar; store('profile', me); if (window.AppKit) window.AppKit.allow({ install: false }); join(params.get('room')); }); } else { chips(); reset(); }
/* a button to see just the board, big; the overview brings back the report, chat and options */
(function () {
  const sec = document.querySelector('#layout section.panel'); if (!sec || !window.Mobile) return;
  const row = document.createElement('div'), b = document.createElement('button'); row.id = 'fsrow'; b.id = 'fsbtn'; b.type = 'button'; b.textContent = '⤢ Full-screen board'; b.title = 'Full screen (F)';
  b.addEventListener('click', () => { const on = !window.Mobile.full(); window.Mobile.setFull(on); try { localStorage.setItem('arcade.mview', on ? 'board' : 'overview'); } catch (e) {} });
  const wa = document.createElement('button'); wa.type = 'button'; wa.id = 'wabtn'; wa.className = 'wabtn'; wa.textContent = '📲 Invite on WhatsApp'; wa.hidden = true;
  wa.addEventListener('click', () => { const u = $('link').value; if (u) window.open('https://wa.me/?text=' + encodeURIComponent(inviteText() + '\n\n' + u), '_blank', 'noopener'); });
  const sync = () => { wa.hidden = $('share').hidden || !$('link').value; }; new MutationObserver(sync).observe($('share'), { attributes: true, attributeFilter: ['hidden'] }); $('link').addEventListener('input', sync); setInterval(sync, 1500);
 window.Mobile.onFull(on => { b.textContent = on ? '⤡ Back to overview' : '⤢ Full-screen board'; }); if (window.Mobile.full()) b.textContent = '⤡ Back to overview';
  let pref = ''; try { pref = localStorage.getItem('arcade.mview') || ''; } catch (e) {}
  if (window.Mobile.mobile()) window.Mobile.setFull(true);
  window.addEventListener('keydown', e => { const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    if (e.key === 'Escape' && window.Mobile.full()) window.Mobile.setFull(false);
    else if ((e.key === 'f' || e.key === 'F') && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) b.click(); });
  window.addEventListener('resize', () => { if (three) three.resize(); });
  /* a game menu that works inside the full-screen board: new game, undo, opponent, strength, side */
  const gm = document.createElement('dialog'); gm.id = 'gmenu';
  gm.innerHTML = '<h2>☰ Game menu</h2><div class="row" id="gm-main"></div><div class="row" id="gm-sel"></div><div class="row" id="gm-modes"></div><form method="dialog"><button class="main">Back to the game</button></form>';
  document.body.appendChild(gm);
  const mb = document.createElement('button'); mb.type = 'button'; mb.id = 'gmbtn'; mb.textContent = '☰ Menu';
  const proxyBtn = (box, label, src, cls) => { const x = $(src); if (!x || x.hidden) return; const c = document.createElement('button'); c.type = 'button'; c.textContent = label; if (cls) c.className = cls; c.addEventListener('click', () => { gm.close(); x.click(); }); box.appendChild(c); };
  const proxySel = (box, src) => { const x = $(src); if (!x || x.hidden) return; const c = document.createElement('select'); c.setAttribute('aria-label', x.getAttribute('aria-label') || ''); for (const o of x.options) c.add(new Option(o.textContent, o.value)); c.value = x.value; c.addEventListener('change', () => { x.value = c.value; x.dispatchEvent(new Event('change', { bubbles: true })); gm.close(); }); box.appendChild(c); };
  mb.addEventListener('click', () => {
    for (const id of ['gm-main', 'gm-sel', 'gm-modes']) $(id).textContent = '';
    proxyBtn($('gm-main'), '🔄 New game', 'again', 'main'); proxyBtn($('gm-main'), '↩ Undo', 'undo');
    proxySel($('gm-sel'), 'level'); proxySel($('gm-sel'), 'side');
    [...$('modes').children].forEach(m => { const c = document.createElement('button'); c.type = 'button'; c.textContent = m.textContent; c.setAttribute('aria-pressed', m.getAttribute('aria-pressed') || 'false'); c.disabled = m.disabled; c.addEventListener('click', () => { gm.close(); m.click(); }); $('gm-modes').appendChild(c); });
    gm.showModal();
  });
  row.append(b, mb, wa); sec.prepend(row);
})();
})();
