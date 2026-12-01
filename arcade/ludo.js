/* Ludo screen and online play. The host rolls the die and owns the game; friends only ask to roll or to move their own pawn. */
(function () {
'use strict';
const L = window.Ludo, $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const NAME = ['Red', 'Blue', 'Green', 'Gold'], COL = ['#e5482d', '#3d8bfd', '#2fae62', '#f2b21b'];
const TRACK = [[0,4],[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[4,0],[5,0],[6,0],[6,1],[6,2],[6,3],[6,4],[7,4],[8,4],[9,4],[10,4],[10,5],[10,6],[9,6],[8,6],[7,6],[6,6],[6,7],[6,8],[6,9],[6,10],[5,10],[4,10],[4,9],[4,8],[4,7],[4,6],[3,6],[2,6],[1,6],[0,6],[0,5]];
const HOME = [[[1,5],[2,5],[3,5],[4,5]], [[5,1],[5,2],[5,3],[5,4]], [[9,5],[8,5],[7,5],[6,5]], [[5,9],[5,8],[5,7],[5,6]]];
const CORNER = [[0,0],[9,0],[9,9],[0,9]];
const spot = (p, i, prog) => prog < 0 ? [CORNER[p][0] + (i % 2), CORNER[p][1] + (i >> 1)] : prog >= 40 ? HOME[p][prog - 40] : TRACK[L.field(p, prog)];
const room = new URLSearchParams(location.hash.slice(1)).get('room');
let mode = room ? 'online' : 'cpu', role = room ? 'guest' : null, state = L.create(4), me = 0, humans = [0], notice = '', timer = 0, peer = null, hostConn = null, pawns = [], serial = 0;
const guests = new Map();            // seat -> connection (host only)

function el(tag, attrs, parent) { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; }
function draw() {
  const svg = $('board'); svg.textContent = '';
  el('rect', { x: -.1, y: -.1, width: 11.2, height: 11.2, rx: .6, fill: '#f0d2a0', stroke: '#4a2312', 'stroke-width': .22 }, svg);
  const dot = (x, y, fill, r) => el('circle', { cx: x + .5, cy: y + .5, r: r || .41, fill, stroke: '#4a2312', 'stroke-width': .06 }, svg);
  el('path', { d: 'M' + TRACK.map(t => (t[0] + .5) + ' ' + (t[1] + .5)).join('L') + 'Z', fill: 'none', stroke: '#4a2312', 'stroke-width': .08, opacity: .5 }, svg);
  TRACK.forEach((t, k) => { const p = L.START.indexOf(k); dot(t[0], t[1], p >= 0 ? COL[p] : '#fff8ea'); if (p >= 0) el('path', { d: ['M-.18-.2L.22 0-.18.2', 'M-.2-.18L0 .22.2-.18', 'M.18-.2L-.22 0 .18.2', 'M-.2.18L0-.22.2.18'][p], transform: 'translate(' + (t[0] + .5) + ' ' + (t[1] + .5) + ')', fill: 'none', stroke: '#fff', 'stroke-width': .09 }, svg); });
  HOME.forEach((list, p) => list.forEach(t => dot(t[0], t[1], COL[p], .34)));
  CORNER.forEach((c, p) => { for (let i = 0; i < 4; i++) dot(c[0] + (i % 2), c[1] + (i >> 1), COL[p]); });
  const star = el('text', { x: 5.5, y: 5.83, 'text-anchor': 'middle', 'font-size': .95, fill: '#8a2e17' }, svg); star.textContent = '★';
  pawns = [0, 1, 2, 3].map(p => [0, 1, 2, 3].map(i => {
    const g = el('g', { class: 'pawn' }, svg);
    el('circle', { class: 'halo', cx: 0, cy: .05, r: .42, fill: 'none', stroke: '#fff', 'stroke-width': .11 }, g);
    el('ellipse', { cx: .04, cy: .3, rx: .3, ry: .12, fill: '#0006' }, g);
    el('path', { d: 'M-.27 .3Q-.25 .12-.1-.04L.1-.04Q.25 .12 .27 .3Q0 .42-.27 .3Z', fill: COL[p], stroke: '#2a0f14', 'stroke-width': .05 }, g);
    el('circle', { cx: 0, cy: -.18, r: .19, fill: COL[p], stroke: '#2a0f14', 'stroke-width': .05 }, g);
    el('circle', { cx: -.06, cy: -.24, r: .055, fill: '#fff9' }, g);
    g.addEventListener('click', () => act({ t: 'move', i }, p));
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act({ t: 'move', i }, p); } });
    return g;
  }));
}
const isHuman = p => humans.includes(p);
const mineNow = () => state.winner < 0 && (mode === 'local' ? true : mode === 'cpu' ? state.turn === 0 : state.turn === me && (role !== 'guest' || (hostConn && hostConn.open)));
function face(v) { const on = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[v] || []; [...$('die').children].forEach((d, k) => d.className = on.includes(k) ? 'on' : ''); }
function render(rolled) {
  const can = mineNow() ? L.moves(state) : [];
  for (let p = 0; p < 4; p++) for (let i = 0; i < 4; i++) {
    const g = pawns[p][i], xy = spot(p, i, state.pieces[p][i]), on = state.turn === p && can.includes(i);
    g.style.display = state.seats.includes(p) ? '' : 'none';
    g.style.transform = 'translate(' + (xy[0] + .5) + 'px,' + (xy[1] + .5) + 'px)';
    g.classList.toggle('can', on); if (on) { g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', 'Move ' + NAME[p] + ' pawn ' + (i + 1)); g.parentNode.appendChild(g); } else { g.removeAttribute('tabindex'); g.removeAttribute('role'); }
  }
  face(state.last || 6); const die = $('die'); die.style.borderColor = COL[state.turn];
  die.disabled = !(mineNow() && !state.die); die.classList.toggle('ready', !die.disabled);
  if (rolled) { die.classList.remove('rolling'); void die.offsetWidth; die.classList.add('rolling'); }
  const who = mode === 'local' ? NAME[state.turn] : state.turn === (mode === 'cpu' ? 0 : me) ? 'You (' + NAME[state.turn] + ')' : NAME[state.turn] + (isHuman(state.turn) ? '' : ' (computer)');
  let text = notice;
  if (!text) {
    if (state.winner >= 0) text = '🏆 ' + NAME[state.winner] + ' wins!';
    else if (role === 'guest' && !(hostConn && hostConn.open)) text = 'Connecting to your friend…';
    else if (!state.die) text = who + ': roll the die' + (state.tries ? ' (try ' + (state.tries + 1) + ' of 3)' : '') + (state.note ? ' · ' + NAME[+state.note.split(':')[1]] + ' was sent home!' : '');
    else text = who + ' rolled ' + state.die + (L.moves(state).length ? (mineNow() ? ': pick a glowing pawn' : '') : ': no move');
  }
  $('status').textContent = text;
  const seats = $('seats'); seats.textContent = '';
  for (const p of state.seats) { const s = document.createElement('span'), b = document.createElement('b'); b.style.background = COL[p]; s.append(b, NAME[p] + ': ' + (mode === 'local' ? 'player' : p === (mode === 'cpu' ? 0 : me) ? 'you' : isHuman(p) ? 'friend' : 'computer')); seats.appendChild(s); }
  $('again').hidden = role === 'guest'; $('players').disabled = $('level').disabled = role === 'guest';
}
function publish(rolled) {
  serial++; render(rolled);
  if (role === 'host') for (const [seat, c] of guests) if (c.open) c.send({ t: 'state', s: state, you: seat, humans, serial, rolled: !!rolled });
  schedule();
}
/* host or offline: decide what happens by itself next */
function schedule() {
  clearTimeout(timer);
  if (role === 'guest' || state.winner >= 0) return;
  const p = state.turn, human = mode === 'local' || (mode === 'cpu' ? p === 0 : isHuman(p));
  if (state.die && !L.moves(state).length) timer = setTimeout(() => { state = L.pass(state); publish(); }, 1100);
  else if (!human) timer = setTimeout(() => { if (!state.die) doRoll(); else doMove(L.think(state, +$('level').value)); }, state.die ? 800 : 650);
}
function dice() { const a = new Uint8Array(1); do crypto.getRandomValues(a); while (a[0] >= 252); return a[0] % 6 + 1; }
function doRoll() { if (state.die || state.winner >= 0) return; state = L.roll(state, dice()); publish(true); }
function doMove(i) { const n = L.move(state, i); if (n === state) return; state = n; publish(); if (state.winner >= 0) confetti(); }
function act(a, owner) {
  if (!mineNow() || (owner !== undefined && owner !== state.turn)) return;
  if (role === 'guest') { hostConn.send(Object.assign({ serial }, a)); return; }
  if (a.t === 'roll') doRoll(); else doMove(a.i);
}
function confetti() { for (let i = 0; i < 90; i++) { const s = document.createElement('i'); s.className = 'spark'; s.style.left = Math.random() * 100 + 'vw'; s.style.background = COL[i % 4]; s.style.animationDuration = 1.6 + Math.random() * 2 + 's'; document.body.appendChild(s); setTimeout(() => s.remove(), 4200); } }
function reset() {
  clearTimeout(timer); notice = ''; state = L.create(+$('players').value);
  if (role === 'host') for (const [seat, c] of guests) if (!state.seats.includes(seat)) { c.close(); guests.delete(seat); }
  humans = mode === 'online' ? [0, ...guests.keys()] : mode === 'local' ? state.seats.slice() : [0];
  publish();
}
function disconnect() { if (peer) peer.destroy(); peer = hostConn = null; guests.clear(); }
function host() {
  disconnect(); role = 'host'; me = 0;
  if (!window.Peer) { notice = 'Online play could not load. Check your connection and reload.'; return; }
  const id = 'mrx-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
  peer = new window.Peer(id);
  peer.on('open', () => { $('link').value = location.origin + location.pathname + '#room=' + id; $('share').hidden = false; });
  peer.on('error', () => { notice = 'The online service is unreachable. Try again in a moment.'; render(); });
  peer.on('connection', c => c.on('open', () => {
    const seat = [2, 1, 3].find(p => state.seats.includes(p) && !guests.has(p));
    if (seat === undefined) { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); return; }
    guests.set(seat, c); humans = [0, ...guests.keys()];
    c.on('data', d => {                         // only the player whose turn it is may act, and only legally
      if (!d || typeof d !== 'object' || guests.get(seat) !== c) return;
      if (state.turn !== seat || d.serial !== serial) return publish();
      if (d.t === 'roll') doRoll(); else if (d.t === 'move' && Number.isInteger(d.i)) doMove(d.i);
    });
    c.on('close', () => { if (guests.get(seat) === c) { guests.delete(seat); humans = [0, ...guests.keys()]; publish(); } });
    publish();
  }));
}
function valid(s) { return s && Array.isArray(s.seats) && s.seats.every(p => [0,1,2,3].includes(p)) && [0,1,2,3].includes(s.turn) && Array.isArray(s.pieces) && s.pieces.length === 4 && s.pieces.every(a => Array.isArray(a) && a.length === 4 && a.every(x => Number.isInteger(x) && x >= -1 && x <= 43)) && Number.isInteger(s.die) && s.die >= 0 && s.die <= 6 && Number.isInteger(s.winner) && s.winner >= -1 && s.winner <= 3 && /^(hit:[0-3])?$/.test(s.note); }
function join(id) {
  if (!window.Peer || !/^mrx-[a-z0-9]{12}$/.test(id)) { notice = 'This invite link is not valid.'; return render(); }
  peer = new window.Peer();
  peer.on('error', () => { notice = 'Could not reach that game. Ask your friend for a new link.'; render(); });
  peer.on('open', () => {
    hostConn = peer.connect(id, { reliable: true });
    hostConn.on('close', () => { notice = notice || 'The host left the game.'; render(); });
    hostConn.on('data', d => {
      if (d && d.t === 'full') { notice = 'This table is full.'; return render(); }
      if (!d || d.t !== 'state' || !valid(d.s) || ![1,2,3].includes(d.you) || !Array.isArray(d.humans)) return;
      const won = d.s.winner >= 0 && state.winner < 0;
      state = d.s; me = d.you; humans = d.humans.filter(p => [0,1,2,3].includes(p)); serial = d.serial; notice = ''; $('players').value = String(state.seats.length); render(d.rolled === true); if (won) confetti();
    });
  });
}
function modes() {
  const box = $('modes'); box.textContent = '';
  for (const [key, label] of [['cpu', 'vs Computer'], ['local', 'All on one screen'], ['online', 'Friends by link']]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', String(key === mode)); b.disabled = role === 'guest';
    b.addEventListener('click', () => { const was = mode === 'online'; mode = key; if (mode === 'online') { if (!was) host(); } else { disconnect(); role = null; $('share').hidden = true; } modes(); reset(); });
    box.appendChild(b);
  }
}
for (let k = 0; k < 9; k++) $('die').appendChild(document.createElement('i'));
$('die').addEventListener('click', () => act({ t: 'roll' }));
$('again').addEventListener('click', reset); $('players').addEventListener('change', reset); $('level').addEventListener('change', schedule);
$('copy').addEventListener('click', () => { $('link').select(); const ok = () => { $('copy').textContent = 'Copied!'; setTimeout(() => { $('copy').textContent = 'Copy invite link'; }, 1500); }; if (navigator.clipboard) navigator.clipboard.writeText($('link').value).then(ok, () => {}); else { document.execCommand('copy'); ok(); } });
window.addEventListener('hashchange', () => location.reload());
draw(); modes(); if (role === 'guest') { render(); join(room); } else reset();
})();
