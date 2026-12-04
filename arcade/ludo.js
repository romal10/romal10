/* Ludo Royale: lobby, house rules, game flow, online play, chat, saves and records.
   The table creator's browser is the referee. Guests send requests; everything received is checked before use. */
(function () {
'use strict';
const L = window.Ludo, FX = window.LudoFX, Social = window.Social, $ = id => document.getElementById(id);
const COLORS = ['#b5202e', '#1f4f9e', '#1f7a46', '#d9a21b'];                       /* ruby, sapphire, emerald, amber: classic board-game plastics */
const PLASTICS = [['Ruby', '#b5202e'], ['Sapphire', '#1f4f9e'], ['Emerald', '#1f7a46'], ['Amber', '#d9a21b'], ['Amethyst', '#6d3b8e'], ['Teal', '#1b7f86'], ['Terracotta', '#c5592a'], ['Rose', '#c25a7c'], ['Ivory', '#e9e1cf'], ['Onyx', '#2b2b30']];
const OLD_COLORS = { '#e5482d': COLORS[0], '#3d8bfd': COLORS[1], '#2fae62': COLORS[2], '#f2b21b': COLORS[3] };
const ICONS = ['🦁','🐯','🦊','🐼','🐸','🦄','🐙','🦉','🐺','🐲','😎','🤠','👑','🚀','⚽','🌟'], REACTS = Reactions.LIST;
const THEMES = { Sunset: ['#2a0f14','#8a2e17','#150a0c'], Ocean: ['#04202e','#0b6e8c','#03121c'], Forest: ['#0c2314','#2f7a46','#07140c'], Night: ['#0d0d26','#3c2a78','#07070f'], Candy: ['#4a1142','#c23c82','#23103a'], Slate: ['#1c232b','#4a5a6a','#0e1216'] };
const WHO = { all: 'Everyone', host: 'Only creator', locked: 'Locked' };
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem('ludo.' + k)); return v === null ? d : v; } catch (e) { return d; } };
const store = (k, v) => { try { localStorage.setItem('ludo.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 36).toString(36)).join('');

/* ---------- validation of anything that came from another browser or from storage ---------- */
const cleanName = (v, d) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f‪-‮⁦-⁩]/g, '').trim().slice(0, 16) : '') || d;
const cleanColor = (v, d) => /^#[0-9a-fA-F]{6}$/.test(v) ? v : d;
const cleanFace = v => ICONS.includes(v) || v === '🤖' ? v : (typeof v === 'string' && v.length < 24000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '🦁');

let no3d = false, note3d = '';
function lowGraphics() { try { localStorage.removeItem('arcade.lost'); } catch (e) {} return look.quality === 'low' || (look.quality === 'auto' && lostN > 0); }   /* a past loss no longer keeps the board in low quality for good */
let lostN = 0, retried = false;
function lost3d() {                              /* a lost graphics context is rebuilt in low quality, still 3D; flat only if it keeps failing */
  try { localStorage.setItem('arcade.lost', '1'); } catch (e) {}
  if (view && view.destroy) view.destroy(); view = null; $('stage').textContent = ''; lostN++;
  render();
}
let retries = 0;
function retry3d() { if (retries >= 8) return; retries++; setTimeout(() => { no3d = false; look.flat = false; note3d = ''; if (view && view.destroy) view.destroy(); view = null; $('stage').textContent = ''; render(); }, 2500); }
let me = load('profile', null) || { name: '', avatar: ICONS[Math.floor(Math.random() * ICONS.length)], color: COLORS[0], pid: rid(14) };
if (OLD_COLORS[me.color]) me.color = OLD_COLORS[me.color];          /* the old screen-bright defaults become the deeper plastic ones */
const look = Object.assign({ flat: false, quality: 'auto', theme: 'Sunset', bg: '', wood: '#efcf9b', die: '#fff3df', pip: '#8a1f0e', anim: 'hop', mute: false, hints: false }, load('look', {}));
look.flat = false;                                /* 3D always starts first; the 2D button only lasts for this visit */
const invite = new URLSearchParams(location.hash.slice(1)).get('room');
let rxdock = null, role = invite ? 'guest' : 'host', mySeat = 0, room, peer = null, hostConn = null, roomId = '', gameId = '', notice = '', timer = 0, view = null, last = null, rollSerial = 0;
const conns = new Map();                       // seat -> connection (creator only)

function newRoom(mode) {
  const prev = room;
  const r = { v: 2, mode: mode || 'romax', phase: 'lobby', players: prev ? prev.players : 4, level: prev ? prev.level : 1, rules: {}, seats: [], game: null, rollSerial: 0 };
  for (const x of L.RULES) r.rules[x.id] = prev ? Object.assign({}, prev.rules[x.id]) : { on: x.on, who: 'host' };
  for (let p = 0; p < 4; p++) r.seats.push(p === 0 ? { kind: 'host', name: me.name || 'Player 1', avatar: me.avatar, color: me.color, pid: me.pid } : seatDefault(p, r.mode));
  return r;
}
function seatDefault(p, mode) { return mode === 'local' ? { kind: 'local', name: 'Player ' + (p + 1), avatar: ICONS[p + 1], color: COLORS[p], pid: '' } : { kind: 'cpu', name: ['RomaX', 'RomaX Jr', 'RomaX Pro', 'RomaX Max'][p], avatar: '🤖', color: COLORS[p], pid: '' }; }
const active = () => room.players === 2 ? [0, 2] : room.players === 3 ? [0, 1, 2] : [0, 1, 2, 3];
const isMine = p => room.mode === 'local' && role === 'host' ? room.seats[p].kind !== 'cpu' : p === mySeat;
const myTurn = () => room.phase === 'play' && !room.paused && room.game.winner < 0 && isMine(room.game.turn) && (role === 'host' || (hostConn && hostConn.open));

/* ---------- creator: change state, then tell everyone ---------- */
function publish() {
  if (role !== 'host') return;
  autosave();
  for (const [seat, c] of conns) if (c.open) c.send({ t: 'room', you: seat, room: Object.assign({}, room, { seats: room.seats.map(s => Object.assign({}, s, { pid: '' })) }) });
  render(); schedule();
}
function schedule() {
  clearTimeout(timer);
  if (role !== 'host' || room.phase !== 'play' || room.paused || room.game.winner >= 0) return;
  const g = room.game, cpu = room.seats[g.turn].kind === 'cpu';
  if (g.die && (L.forfeited(g) || !L.moves(g).length)) timer = setTimeout(() => { room.game = L.pass(g); publish(); }, 1300);
  else if (cpu) timer = setTimeout(() => g.die ? doMove(L.think(room.game, room.level)) : doRoll(), g.die ? 1200 : 650);
}
function die6() { const a = new Uint8Array(1); do crypto.getRandomValues(a); while (a[0] >= 252); return a[0] % 6 + 1; }
function doRoll() { if (room.game.die || room.game.winner >= 0) return; room.game = L.roll(room.game, die6()); room.rollSerial++; publish(); }
function doMove(i) { const n = L.move(room.game, i); if (n === room.game) return; room.game = n; publish(); }
function startGame() {
  if (role !== 'host') return;
  const rules = {}; for (const k in room.rules) rules[k] = room.rules[k].on;
  room.game = L.create(room.players, rules); room.phase = 'play'; room.paused = false; room.rollSerial++; gameId = rid(10); say(-1, 'The game has started. Good luck!'); publish();
}
function act(type, i) {
  FX.unlock();
  if (!myTurn()) return;
  if (type === 'roll' ? room.game.die : !L.moves(room.game).includes(i) || L.forfeited(room.game)) return;
  if (role === 'guest') return hostConn.send({ t: type, i, n: room.rollSerial });
  if (type === 'roll') doRoll(); else doMove(i);
}
function setRule(id, on, seat) {
  const r = room.rules[id]; if (!r || room.phase !== 'lobby' || r.who === 'locked' || (seat !== 0 && r.who !== 'all')) return false;
  r.on = !!on; return true;
}

/* ---------- saves and records ---------- */
function autosave() {
  if (room.phase !== 'play' || !gameId) return;
  let list = load('saves', []).filter(s => s.id !== gameId);
  if (room.game.winner < 0) list.unshift({ id: gameId, when: Date.now(), roomId, room });
  store('saves', list.slice(0, 6));
}
function resume(s) {
  if (!s || !s.room || s.room.v !== 2 || !s.room.game) return;
  disconnect(); role = 'host'; mySeat = 0; room = s.room; gameId = s.id; room.rollSerial++; last = null;
  for (const seat of room.seats) { seat.name = cleanName(seat.name, 'Player'); seat.avatar = cleanFace(seat.avatar); seat.color = cleanColor(seat.color, '#888888'); }
  for (const p of [1, 2, 3]) if (room.seats[p].kind === 'guest') room.seats[p].kind = 'cpu';     // friends reclaim their seat when they rejoin
  room.paused = true;
  if (room.mode === 'online') open(s.roomId);
  say(-1, 'Saved game restored.'); publish();
}
function record(g) {
  const seen = load('seen', []), key = gameId + ':' + g.turns.join('.') + ':' + g.winner;
  if (seen.includes(key)) return; store('seen', [key, ...seen].slice(0, 40));
  const table = load('records', {});
  for (const p of g.seats) {
    const s = room.seats[p];
    const id = s.name; const r = Object.prototype.hasOwnProperty.call(table, id) ? table[id] : { games: 0, wins: 0, captures: 0, best: 0 };
    r.avatar = s.avatar; r.games++; r.captures += g.captures[p]; if (g.winner === p) { r.wins++; r.best = r.best ? Math.min(r.best, g.turns[p]) : g.turns[p]; }
    Object.defineProperty(table, id, { value: r, enumerable: true, writable: true, configurable: true });
  }
  store('records', table);
}
function showRecords() {
  const box = $('board-records'), rows = Object.entries(load('records', {})).map(([n, r]) => [n, r, r.wins * 100 + r.captures * 10]).sort((a, b) => b[2] - a[2]).slice(0, 15);
  box.textContent = '';
  if (!rows.length) box.textContent = 'No finished games yet. Be the first champion!';
  else { const t = document.createElement('table'), add = (cells, tag) => { const tr = t.insertRow(); for (const c of cells) { const td = document.createElement(tag || 'td'); if (c instanceof Node) td.appendChild(c); else td.textContent = c; tr.appendChild(td); } };
    add(['', 'Player', 'Score', 'Wins', 'Games', 'Captures', 'Fastest win'], 'th'); rows.forEach(([n, r, score], k) => add([['🥇','🥈','🥉'][k] || k + 1, withFace(r.avatar, n), score, r.wins, r.games, r.captures, r.best ? r.best + ' turns' : '–'])); box.appendChild(t); }
  $('records').showModal();
}

/* ---------- chat and reactions ---------- */
function faceNode(avatar) { const s = document.createElement('span'); s.className = 'face'; const a = cleanFace(avatar); if (a.startsWith('data:')) { const i = new Image(); i.src = a; i.alt = ''; s.appendChild(i); } else s.textContent = a; return s; }
function withFace(avatar, text) { const d = document.createElement('div'); d.className = 'row'; d.append(faceNode(avatar), String(text)); return d; }
function say(from, text, priv) {
  const li = document.createElement('li');
  if (from < 0) { li.className = 'sys'; li.textContent = text; }
  else { const who = document.createElement('b'); who.textContent = room.seats[from].name + (priv !== undefined ? ' → ' + room.seats[priv].name + ' (private)' : '') + ': '; who.style.color = room.seats[from].color; if (priv !== undefined) li.className = 'private'; li.append(who, text); }
  $('log').appendChild(li); while ($('log').children.length > 80) $('log').firstChild.remove(); $('log').scrollTop = 1e9;
}
function showMessage(m) {
  if (!m || !Number.isInteger(m.from) || !room.seats[m.from]) return;
  if (m.t === 'react') { if (REACTS.includes(m.e)) { const n = Reactions.burst(m.e, room.seats[m.from]); if (n === 1) say(m.from, m.e); FX.play('chat'); } return; }
  if (typeof m.text !== 'string') return;
  say(m.from, m.text.slice(0, 200), Number.isInteger(m.to) && m.to >= 0 && room.seats[m.to] ? m.to : undefined); Reactions.toast(room.seats[m.from], (Number.isInteger(m.to) && m.to >= 0 ? '🔒 ' : '') + m.text); FX.play('chat'); if (window.AppKit && m.from !== mySeat) AppKit.notify(room.seats[m.from].name + (m.to >= 0 ? ' (private)' : ''), m.text.slice(0, 120), 'chat');
}
function relay(m) {                                   // creator delivers to the table or to one player
  if (m.to >= 0) { for (const seat of new Set([m.to, m.from])) { if (seat === 0) showMessage(m); else if (conns.get(seat) && conns.get(seat).open) conns.get(seat).send(m); else if (m.from === 0) say(-1, '⚠ ' + room.seats[seat].name + ' is not connected, so your private message was not delivered.'); } }
  else { showMessage(m); for (const c of conns.values()) if (c.open) c.send(m); }
}
function sendChat(msg) {
  const from = room.mode === 'local' && room.phase === 'play' ? room.game.turn : mySeat, m = Object.assign({ from }, msg);
  if (role === 'host') relay(m); else if (hostConn && hostConn.open) hostConn.send(m); else say(-1, '⚠ Not connected to the table, so that was not sent.');
}

/* ---------- online ---------- */
function disconnect() { if (peer) peer.destroy(); peer = hostConn = null; conns.clear(); roomId = ''; }
function open(id) {
  if (!window.Peer) { notice = 'Online play could not load. Check your connection and reload.'; return render(); }
  roomId = /^mrx-[a-z0-9]{12}$/.test(id) ? id : 'mrx-' + rid(12); peer = new window.Peer(roomId);
  peer.on('open', () => { notice = ''; render(); });
  peer.on('error', () => { notice = 'The online service is unreachable, or this table is open in another tab.'; render(); });
  peer.on('connection', c => c.on('open', () => welcome(c)));
}
function welcome(c) {
  let seat = -1, lastTalk = 0, lastChat = 0;
  const drop = () => { try { c.close(); } catch (e) {} };
  const greet = setTimeout(() => { if (seat < 0) drop(); }, 15000);
  c.on('data', d => {
    if (!d || typeof d !== 'object') return;
    if (seat < 0) {
      if (d.t !== 'hello' || typeof d.pid !== 'string' || !/^[a-z0-9]{14}$/.test(d.pid)) return;
      let s = active().find(p => p > 0 && room.seats[p].pid === d.pid);               // returning player gets the same seat
      if (s === undefined) s = [2, 1, 3].find(p => active().includes(p) && room.seats[p].kind === 'cpu' && !room.seats[p].pid);
      if (s === undefined) { c.send({ t: 'full' }); return setTimeout(drop, 400); }
      const old = conns.get(s); seat = s; conns.set(s, c); clearTimeout(greet); if (old && old !== c) old.close();
      const keep = room.seats[s].pid === d.pid && room.seats[s].renamed;
      room.seats[s] = { kind: 'guest', pid: d.pid, name: keep ? room.seats[s].name : cleanName(d.name, 'Friend ' + s), avatar: cleanFace(d.avatar), color: keep ? room.seats[s].color : cleanColor(d.color, COLORS[s]), renamed: keep };
      if (!keep && active().some(p => p !== s && room.seats[p].color === room.seats[s].color)) room.seats[s].color = COLORS.find(x => active().every(p => p === s || room.seats[p].color !== x)) || COLORS[s];
      FX.play('join'); relay({ t: 'chat', from: s, to: -1, text: '👋 joined the table' }); return publish();
    }
    if (conns.get(seat) !== c) return;
    if (d.t === 'roll' || d.t === 'move') {                                            // only on their turn, only legal
      if (room.phase !== 'play' || room.paused || room.game.turn !== seat || d.n !== room.rollSerial) return publish();
      if (d.t === 'roll') doRoll(); else if (Number.isInteger(d.i)) doMove(d.i);
    } else if (d.t === 'rule' && typeof d.id === 'string' && Object.prototype.hasOwnProperty.call(room.rules, d.id)) { setRule(d.id, d.on === true, seat); publish(); }
    else if (d.t === 'profile') { Object.assign(room.seats[seat], { name: cleanName(d.name, room.seats[seat].name), avatar: cleanFace(d.avatar), color: cleanColor(d.color, room.seats[seat].color) }); publish(); }
    else if ((d.t === 'chat' && Date.now() - lastChat > 400) || (d.t === 'react' && Date.now() - lastTalk > 120)) {
      if (d.t === 'react') { lastTalk = Date.now(); if (REACTS.includes(d.e)) relay({ t: 'react', from: seat, to: -1, e: d.e }); }
      else if (typeof d.text === 'string' && d.text.trim()) {
        lastChat = Date.now(); const priv = Number.isInteger(d.to) && d.to >= 0 && d.to !== seat;
        if (priv && !(d.to === 0 || (conns.get(d.to) && conns.get(d.to).open))) c.send({ t: 'note', text: '⚠ That player is not connected, so your private message was not sent.' });   /* never turn a private message into a public one */
        else relay({ t: 'chat', from: seat, to: priv ? d.to : -1, text: d.text.slice(0, 200) });
      }
    }
  });
  c.on('close', () => { if (seat < 0 || conns.get(seat) !== c) return; conns.delete(seat); say(-1, room.seats[seat].name + (room.phase === 'play' ? ' left. RomaX plays for them until they return.' : ' left the table.'));
    if (room.phase === 'play') room.seats[seat].kind = 'cpu'; else room.seats[seat] = seatDefault(seat, 'online'); publish(); });
}
function goodRoom(r) {
  const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, four = (a, lo, hi) => Array.isArray(a) && a.length === 4 && a.every(x => int(x, lo, hi));
  if (!r || r.v !== 2 || !['online'].includes(r.mode) || !['lobby', 'play'].includes(r.phase) || !int(r.players, 2, 4) || !int(r.level, 0, 2) || !int(r.rollSerial, 0, 1e9)) return false;
  if (!Array.isArray(r.seats) || r.seats.length !== 4 || !r.seats.every(s => s && ['host', 'guest', 'cpu', 'local'].includes(s.kind))) return false;
  if (!r.rules || !L.RULES.every(x => r.rules[x.id] && typeof r.rules[x.id].on === 'boolean' && Object.prototype.hasOwnProperty.call(WHO, r.rules[x.id].who))) return false;
  const g = r.game; if (r.phase === 'lobby') return true;
  return !!g && Array.isArray(g.seats) && g.seats.every(p => int(p, 0, 3)) && int(g.turn, 0, 3) && int(g.die, 0, 6) && int(g.last, 0, 6) && int(g.winner, -1, 3) && int(g.hit, -1, 3) && int(g.tries, 0, 3) && int(g.sixes, 0, 1000) && four(g.turns, 0, 1e6) && four(g.captures, 0, 1e6) && !!g.rules && Array.isArray(g.pieces) && g.pieces.length === 4 && g.pieces.every(a => four(a, -1, 43));
}
function join(id) {
  if (!window.Peer || !/^mrx-[a-z0-9]{12}$/.test(id)) { notice = 'This invite link is not valid.'; return render(); }
  peer = new window.Peer(); notice = 'Connecting to the table…'; render();
  peer.on('error', () => { notice = 'Could not reach that table. Ask for a new link.'; render(); });
  peer.on('open', () => {
    hostConn = peer.connect(id, { reliable: true });
    hostConn.on('open', () => hostConn.send({ t: 'hello', pid: me.pid, name: me.name, avatar: me.avatar, color: me.color }));
    hostConn.on('close', () => { notice = notice || 'The creator left. Open the same link when they continue the game.'; render(); });
    hostConn.on('data', d => {
      if (!d || typeof d !== 'object') return;
      if (d.t === 'full') { notice = 'This table is full.'; return render(); }
      if (d.t === 'chat' || d.t === 'react') return showMessage(d);
      if (d.t === 'note' && typeof d.text === 'string') { say(-1, d.text.slice(0, 200)); return Reactions.toast({ name: '', color: '#ffd36e', avatar: '⚠' }, d.text.slice(0, 120)); }
      if (d.t !== 'room' || ![1, 2, 3].includes(d.you) || !goodRoom(d.room)) return;
      for (const s of d.room.seats) { s.name = cleanName(s.name, 'Player'); s.avatar = cleanFace(s.avatar); s.color = cleanColor(s.color, '#888888'); }
      room = d.room; mySeat = d.you; notice = ''; if (room.phase === 'play') gameId = gameId || id; else gameId = ''; render();
    });
  });
}

/* ---------- screen ---------- */
function applyLook() {
  const t = THEMES[look.theme] || THEMES.Sunset, s = document.documentElement.style;
  if (look.bg) { s.setProperty('--bg1', look.bg); s.setProperty('--bg2', look.bg); s.setProperty('--bg3', '#0c0808'); } else t.forEach((c, k) => s.setProperty('--bg' + (k + 1), c));
  FX.mute(look.mute); $('mute').textContent = look.mute ? '🔇 Muted' : '🔊 Sound'; $('mute').setAttribute('aria-pressed', String(!!look.mute));
}
function saveLook() { store('look', look); applyLook(); render(); }
function button(parent, label, pressed, fn, disabled) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (pressed !== null) b.setAttribute('aria-pressed', String(pressed)); b.disabled = !!disabled; b.addEventListener('click', fn); parent.appendChild(b); return b; }
function profileChanged() {
  store('profile', me);
  const mine = { name: cleanName(me.name, 'Player ' + (mySeat + 1)), avatar: me.avatar, color: me.color };
  if (role === 'guest') { if (hostConn && hostConn.open) hostConn.send(Object.assign({ t: 'profile' }, mine)); renderMe(); } else { Object.assign(room.seats[0], mine); publish(); }
}
function renderMe() {
  $('myface').replaceWith(Object.assign(faceNode(me.avatar), { id: 'myface' })); if (document.activeElement !== $('myname')) $('myname').value = me.name; $('mycolor').value = me.color;
  const box = $('icons'); box.textContent = ''; for (const i of ICONS) button(box, i, me.avatar === i, () => { me.avatar = i; profileChanged(); });
  const sw = $('swatches'); if (sw) { sw.textContent = ''; for (const [name, c] of PLASTICS) { const b = button(sw, '', me.color.toLowerCase() === c, () => { me.color = c; profileChanged(); }); b.className = 'sw'; b.style.setProperty('--c', c); b.title = name; b.setAttribute('aria-label', 'Pawn colour ' + name); } }
}
function renderLobby() {
  const hostView = role === 'host';
  const modes = $('modes'); modes.textContent = '';
  for (const [k, label] of [['romax', '🤖 Play against RomaX'], ['local', '🛋️ Same screen'], ['online', '🌍 Invite friends by link']]) button(modes, label, room.mode === k, () => {
    if (room.mode === k) return; disconnect(); $('log').textContent = ''; room.mode = k; room = newRoom(k); if (k === 'online') open(); publish(); }, !hostView);
  $('players').value = room.players; $('level').value = room.level; $('players').disabled = $('level').disabled = !hostView;
  $('share').hidden = !(hostView && room.mode === 'online' && roomId); if (roomId && hostView) $('link').value = location.origin + location.pathname + '#room=' + roomId;
  const seats = $('seats'); if (!seats.contains(document.activeElement)) { seats.textContent = '';
    for (const p of active()) { const s = room.seats[p], row = document.createElement('div'); row.className = 'seat';
      const can = hostView, name = document.createElement('input'); name.type = 'text'; name.maxLength = 16; name.value = s.name; name.disabled = !can; name.setAttribute('aria-label', 'Name of player ' + (p + 1));
      name.addEventListener('change', () => { s.name = cleanName(name.value, s.name); s.renamed = true; if (p === 0) { me.name = s.name; store('profile', me); renderMe(); } name.blur(); publish(); });
      const col = document.createElement('input'); col.type = 'color'; col.value = s.color; col.disabled = !can; col.setAttribute('aria-label', 'Colour of player ' + (p + 1));
      col.addEventListener('change', () => { s.color = cleanColor(col.value, s.color); s.renamed = true; if (p === 0) { me.color = s.color; store('profile', me); renderMe(); } col.blur(); publish(); });
      const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = p === mySeat ? 'You' : s.kind === 'cpu' ? (room.mode === 'online' ? 'Open seat · RomaX plays' : 'RomaX') : s.kind === 'host' ? 'Creator' : s.kind === 'local' ? 'Same screen' : 'Friend';
      row.append(faceNode(s.avatar), name, col, tag);
      if (hostView && p > 0 && room.mode === 'local') button(row, s.kind === 'cpu' ? 'Make human' : 'Let RomaX play', null, () => { room.seats[p] = seatDefault(p, s.kind === 'cpu' ? 'local' : 'romax'); publish(); });
      if (s.kind === 'local' && hostView) { button(row, 'Next icon', null, () => { s.avatar = ICONS[(ICONS.indexOf(s.avatar) + 1) % ICONS.length]; publish(); }); }
      seats.appendChild(row); } }
  const rules = $('rules'); rules.textContent = '';
  for (const x of L.RULES) { const r = room.rules[x.id], row = document.createElement('div'); row.className = 'rule';
    const box = document.createElement('input'); box.type = 'checkbox'; box.checked = r.on; box.id = 'rule-' + x.id; box.disabled = r.who === 'locked' || (!hostView && r.who !== 'all');
    box.addEventListener('change', () => { if (hostView) { setRule(x.id, box.checked, 0); publish(); } else if (hostConn && hostConn.open) hostConn.send({ t: 'rule', id: x.id, on: box.checked }); });
    const text = document.createElement('div'), label = document.createElement('label'), sm = document.createElement('small'); label.htmlFor = box.id; label.textContent = x.title; sm.textContent = x.text; text.append(label, sm); row.append(box, text);
    if (hostView) { const who = document.createElement('select'); who.setAttribute('aria-label', 'Who may change: ' + x.title); for (const k in WHO) who.add(new Option((k === 'locked' ? '🔒 ' : k === 'all' ? '👥 ' : '👑 ') + WHO[k], k)); who.value = r.who; who.addEventListener('change', () => { r.who = who.value; publish(); }); row.appendChild(who); }
    else { const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = WHO[r.who]; row.appendChild(tag); }
    rules.appendChild(row); }
  $('start').hidden = !hostView; $('waiting').hidden = hostView; $('waiting').textContent = notice || 'Waiting for the creator to start…';
  const list = hostView ? load('saves', []) : [], saved = $('saved'); $('savedbox').hidden = !list.length; saved.textContent = '';
  for (const s of list) { if (!s.room || !s.room.seats || !s.room.game) continue; const row = document.createElement('div'); row.className = 'save'; const t = document.createElement('span'); t.textContent = new Date(s.when).toLocaleString() + ' · ' + s.room.game.seats.map(p => cleanName(s.room.seats[p].name, '?')).join(', '); row.appendChild(t);
    button(row, 'Continue', null, () => resume(s)); button(row, 'Delete', null, () => { store('saves', load('saves', []).filter(x => x.id !== s.id)); render(); }); saved.appendChild(row); }
}
/* ---------- turn banner, name tags, progress, hints and Joker ---------- */
const MAXP = 170, progress = (g, p) => g.pieces[p].reduce((a, x) => a + (x < 0 ? 0 : x + 1), 0), pct = (g, p) => Math.round(progress(g, p) / MAXP * 100), homeCount = (g, p) => g.pieces[p].filter(x => x >= 40).length;
let trend = { id: '', key: '', pts: [] }, jokers = 3, jokerKey = '', hintCache = { key: '', best: -1, why: '' }, tagEls = {};
const helpOk = () => room.mode !== 'online';
const stateKey = g => gameId + ':' + g.turns.join('.') + ':' + g.pieces.map(a => a.join(',')).join('|') + ':' + g.die;
function explain(g, i) {
  const p = g.turn, a = g.pieces[p][i], n = L.move(g, i), t = n.pieces[p][i];
  if (n.winner === p) return 'brings your last pawn home. You win!';
  const parts = [];
  if (n.hit >= 0) parts.push('sends ' + room.seats[n.hit].name + "'s pawn back to the yard");
  if (a < 0) parts.push('brings a new pawn into the game'); else if (a < 40 && t >= 40) parts.push('moves it into your home row, safe at last');
  if (!parts.length) parts.push(t >= 40 ? 'moves deeper into your home row' : 'takes your pawn ' + g.die + ' fields closer to home');
  return parts.join(' and ') + '.';
}
function tipFor(g, can, mine) {
  if (!helpOk() || !mine || !g.die || !can.length) return null;
  const key = stateKey(g); if (!(look.hints || jokerKey === key)) return null;
  if (hintCache.key !== key) { const best = can.length === 1 ? can[0] : L.think(g, 2); hintCache = { key, best, why: explain(g, best) }; }
  return hintCache;
}
function renderHelp(g, tip, mine) {
  const ok = helpOk(), hb = $('hintbtn'), box = $('hint');
  hb.textContent = '💡 Hints: ' + (look.hints ? 'on' : 'off'); hb.setAttribute('aria-pressed', String(!!look.hints)); hb.disabled = !ok;
  $('joker').textContent = '🃏 Joker (' + jokers + ')'; $('joker').disabled = !ok || jokers <= 0 || !(mine && g.die && L.moves(g).length && !L.forfeited(g)) || jokerKey === stateKey(g);
  box.className = 'hintline' + (ok ? '' : ' off'); box.textContent = !ok ? 'Hints and the Joker are off in games against friends, so it stays fair.' : tip ? '💡 Hint: move pawn ' + (tip.best + 1) + '. It ' + tip.why : '';
}
function renderTurn(g, p, s, mine, can) {
  const b = $('turn'), w = g.winner >= 0 ? room.seats[g.winner] : s, you = isMine(p) && room.mode !== 'local', cpu = s.kind === 'cpu';
  b.style.setProperty('--tc', w.color); b.classList.toggle('mine', mine && g.winner < 0); b.classList.toggle('over', g.winner >= 0); b.classList.toggle('you', you && g.winner < 0);
  $('board-wrap').style.setProperty('--tc', w.color); $('board-wrap').classList.toggle('on', g.winner < 0 && !room.paused);
  $('turnface').replaceWith(Object.assign(faceNode(w.avatar), { id: 'turnface' })); $('turnface').style.borderColor = w.color;
  $('turnname').textContent = g.winner >= 0 ? '🏆 ' + w.name + ' wins!' : you ? '▶ Your turn, ' + s.name + '!' : '▶ ' + s.name + "'s turn";
  $('turnhint').textContent = g.winner >= 0 ? 'Congratulations!' : room.paused ? 'The game is paused.' : g.die ? (L.forfeited(g) ? 'Third six: this turn is lost.' : !L.moves(g).length ? 'Rolled ' + g.die + ': no pawn can move.' : mine ? 'Rolled ' + g.die + '. Pick a glowing pawn.' : s.name + ' rolled ' + g.die + (cpu ? ' and is choosing…' : '.')) : mine ? 'Tap the die to roll. 🎲' : cpu ? s.name + ' is about to roll…' : 'Waiting for ' + s.name + ' to roll…';
}
function renderTags(g, p) {
  const host = $('tags');
  for (const k of Object.keys(tagEls)) if (!g.seats.includes(+k)) { tagEls[k].remove(); delete tagEls[k]; }
  for (const q of g.seats) {
    const s = room.seats[q]; let el = tagEls[q];
    if (!el) { el = tagEls[q] = document.createElement('div'); el.className = 'nametag at' + q; host.appendChild(el); Social.drag(el, 'ludo.tag.' + q); }
    const now = g.winner < 0 && q === p, box = document.createElement('div'), nm = document.createElement('b'), sm = document.createElement('small');
    nm.textContent = s.name; sm.textContent = now ? (g.die ? '🎲 rolled ' + g.die : '🎲 rolls now') : pct(g, q) + '% · ' + homeCount(g, q) + ' home'; box.append(nm, sm);
    el.textContent = ''; el.append(faceNode(s.avatar), box); el.style.setProperty('--tc', s.color); el.classList.toggle('now', now);
  }
}
function clearTags() { for (const k of Object.keys(tagEls)) tagEls[k].remove(); tagEls = {}; Social.forget('ludo.tag.'); }
function renderProgress(g) {
  if (trend.id !== gameId) trend = { id: gameId, key: '', pts: [] };
  const key = g.pieces.map(a => a.join()).join('|');
  if (trend.key !== key) { trend.key = key; trend.pts.push(g.seats.map(p => pct(g, p))); if (trend.pts.length > 400) trend.pts.shift(); }
  const ranked = g.seats.slice().sort((a, b) => progress(g, b) - progress(g, a)), lead = progress(g, ranked[0]) > progress(g, ranked[1]) ? ranked[0] : -1, bars = $('bars'); bars.textContent = '';
  for (const p of g.seats) {
    const s = room.seats[p], row = document.createElement('div'), nm = document.createElement('b'), tr = document.createElement('div'), f = document.createElement('div'), sm = document.createElement('small');
    row.className = 'brow' + (p === lead ? ' lead' : ''); nm.textContent = s.name; tr.className = 'track'; f.className = 'fill'; f.style.cssText = '--c:' + s.color + ';width:' + pct(g, p) + '%'; tr.appendChild(f);
    sm.textContent = pct(g, p) + '% · ' + homeCount(g, p) + '/4 home · ' + g.captures[p] + ' 💥'; row.append(faceNode(s.avatar), nm, tr, sm); bars.appendChild(row);
  }
  const pts = trend.pts.length > 1 ? trend.pts : trend.pts.concat(trend.pts);
  Social.chart($('trend'), { series: g.seats.map((p, i) => ({ color: room.seats[p].color, pts: pts.map(r => r[i]) })), min: 0, max: 100, label: 'Progress of every player over the game' });
  const lg = $('tlegend'); lg.textContent = '';
  for (const p of g.seats) { const e = document.createElement('span'), dot = document.createElement('i'); dot.style.background = room.seats[p].color; e.append(dot, room.seats[p].name); lg.appendChild(e); }
}

function renderGame() {
  const g = room.game, p = g.turn, s = room.seats[p], mine = myTurn(), can = mine && !L.forfeited(g) ? L.moves(g) : [];
  let fresh = false; if (trend.id !== gameId) { jokers = 3; jokerKey = ''; hintCache = { key: '', best: -1, why: '' }; }
  if (!view) { fresh = true; const hooks = [i => act('move', i), () => act('roll'), () => FX.play('step')];
    if (!look.flat && !no3d && window.Ludo3D) { view = window.Ludo3D.create($('stage'), ...hooks, { low: lowGraphics(), onLost: lost3d }); if (!view) { no3d = true; look.flat = true; note3d = 'Your browser could not start 3D. The flat board plays the same.'; retry3d(); } }
    else if (!look.flat && !no3d) { no3d = true; look.flat = true; note3d = '3D could not load (offline, or blocked by an extension). Tap "3D view" to try again.'; }
    if (!view) view = window.Ludo2D.create($('stage'), ...hooks); }
  $('viewmode').hidden = !window.THREE && !look.flat; $('viewmode').textContent = look.flat ? '3D view' : '2D view'; $('cam').hidden = $('topcam').hidden = !!look.flat; $('note3d').textContent = look.flat ? note3d : '';
  const jump = fresh || !last || last.id !== gameId;
  if (view) { view.resize(); view.update({ mine: room.mode === 'local' ? [] : [0, 1, 2, 3].map(isMine), seats: g.seats, pieces: g.pieces, turn: g.winner >= 0 ? -1 : p, can, die: g.last, rollSerial: room.rollSerial, jump, colors: room.seats.map(x => x.color), players: room.seats.map((x, k) => g.seats.includes(k) ? x : null), wood: look.wood, dieBg: look.die, diePip: look.pip, style: look.anim }); }
  const die = $('die'), paused = !!room.paused; die.disabled = paused ? role !== 'host' : !(mine && !g.die); die.classList.toggle('ready', !die.disabled); die.textContent = paused ? '▶ Continue' : g.die ? '🎲 ' + g.die : '🎲 Roll';
  const who = isMine(p) && room.mode !== 'local' ? 'Your turn' : s.name + "'s turn";
  $('status').textContent = notice || (paused ? (role === 'host' ? (room.mode === 'online' ? 'Paused. Send the link again, then press Continue.' : 'Paused. Press Continue.') : 'Paused. Waiting for the creator.') : g.winner >= 0 ? '🏆 ' + room.seats[g.winner].name + ' wins!' : g.die ? s.name + ' rolled ' + g.die + (L.forfeited(g) ? ': third six, turn lost' : !L.moves(g).length ? ': no move' : mine ? ': pick a glowing pawn' : '') : who + (g.tries ? ' · try ' + (g.tries + 1) + ' of 3' : '') + (s.kind === 'cpu' ? ' 🤖' : ''));
  const tip = tipFor(g, can, mine), box = $('pawnbtns'); box.textContent = ''; if (g.die) for (const i of can) button(box, (tip && tip.best === i ? '⭐ ' : '') + 'Move pawn ' + (i + 1) + (g.pieces[p][i] < 0 ? ' out' : g.pieces[p][i] >= 40 ? ' (home row)' : ' (' + (40 - g.pieces[p][i]) + ' to home)'), null, () => act('move', i));
  $('saveexit').hidden = $('newgame').hidden = role !== 'host';
  $('gameshare').hidden = !(role === 'host' && room.mode === 'online' && roomId);
  renderTurn(g, p, s, mine, can); renderTags(g, p); renderHelp(g, tip, mine); renderProgress(g);
  if (!jump) {
    if (room.rollSerial !== last.roll && g.last) { FX.play('dice'); if (g.die === 6) FX.play('six'); }
    if (g.captures.reduce((a, b) => a + b) > last.hits) { FX.play('hit'); if (g.hit >= 0) { say(-1, '💥 ' + room.seats[g.hit].name + ' was sent home!'); Reactions.pop('💥 ' + room.seats[g.hit].name + ' sent home!', room.seats[g.hit].color); } }
    if (p !== last.turn && mine) { FX.play('turn'); if (window.AppKit) AppKit.notify('🎲 Your turn', 'Roll the die!', 'turn'); }
    if (g.winner >= 0 && last.winner < 0) celebrate(g);
  }
  last = { id: gameId, roll: room.rollSerial, hits: g.captures.reduce((a, b) => a + b), turn: p, winner: g.winner };
  if (window.LudoMobile) window.LudoMobile.update({
    gameId, turn: p, pieces: g.pieces, die: g.die, rollSerial: room.rollSerial, jump, mine, can, winner: g.winner, paused, forfeited: L.forfeited(g),
    name: s.name, avatar: s.avatar, color: s.color, you: isMine(p) && room.mode !== 'local', again: g.die === 0 && g.last === 6 && g.rules.sixAgain, tries: g.tries, lastStep: g.last,
    dieBg: look.die, diePip: look.pip, mute: !!look.mute, tipBest: tip ? tip.best : -1, faceNode,
    wait: paused ? 'Paused' : g.winner >= 0 ? 'Game over' : (s.kind === 'cpu' ? s.name + ' is playing…' : 'Waiting for ' + s.name + '…'),
    seats: g.seats.map(q => ({ q, name: room.seats[q].name, avatar: room.seats[q].avatar, color: room.seats[q].color, pct: pct(g, q), home: homeCount(g, q), now: g.winner < 0 && q === p })),
    roll: () => act('roll'), choose: i => act('move', i),
    invite: role === 'host' && room.mode === 'online' && roomId ? () => window.open('https://wa.me/?text=' + encodeURIComponent(shareText() + '\n\n' + shareUrl()), '_blank', 'noopener') : null
  });
}
function celebrate(g) {
  record(g); const w = room.seats[g.winner];
  setTimeout(() => { FX.play('win'); FX.party([w.color, '#ffd36e', '#ffffff', '#ff6a3d']); $('winface').replaceWith(Object.assign(faceNode(w.avatar), { id: 'winface', className: 'face huge' })); $('winface').style.borderColor = w.color;
    $('wintitle').textContent = '🎉 Congratulations, ' + w.name + '! 🎉'; $('winstats').textContent = 'Won in ' + g.turns[g.winner] + ' turns with ' + g.captures[g.winner] + ' captures.'; $('winbox').showModal(); }, 900);
}
function render() {
  const playing = room.phase === 'play'; $('lobby').hidden = playing; $('game').hidden = !playing;
  const chat = room.mode === 'online'; $('chatbox').hidden = !chat; if (rxdock) rxdock.show(chat); document.querySelector('main').classList.toggle('chatting', chat);
  const to = $('to'), keep = to.value; to.textContent = ''; to.add(new Option('Everyone', '-1')); room.seats.forEach((s, p) => { if (p !== mySeat && (s.kind === 'guest' || s.kind === 'host') && active().includes(p)) to.add(new Option('🔒 ' + s.name, p)); }); to.value = [...to.options].some(o => o.value === keep) ? keep : '-1';
  if (window.AppKit) {
    const hold = role === 'guest' && peer && !playing && (!notice || /^Connecting/.test(notice));
    if (!hold) AppKit.waiting(null);
    else if (!(mySeat > 0)) AppKit.waiting({ game: 'Ludo Royale', emoji: '🎲', connecting: true });
    else { const act = active(); AppKit.waiting({ game: 'Ludo Royale', emoji: '🎲', host: room.seats[0], players: act.filter(p => room.seats[p].kind === 'host' || room.seats[p].kind === 'guest').map(p => Object.assign({}, room.seats[p], { me: p === mySeat, host: p === 0 })), empty: act.filter(p => room.seats[p].kind === 'cpu').length }); }
  }
  if (playing) renderGame(); else { last = null; clearTags(); renderLobby(); if (window.LudoMobile) window.LudoMobile.leave(); }
}

/* ---------- wiring ---------- */
$('myname').addEventListener('change', () => { me.name = cleanName($('myname').value, ''); $('myname').blur(); profileChanged(); });
$('mycolor').addEventListener('change', () => { me.color = $('mycolor').value; profileChanged(); });
$('photo').addEventListener('change', () => { const f = $('photo').files[0]; if (!f) return; const url = URL.createObjectURL(f), img = new Image();
  img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 112; const s = Math.min(img.width, img.height); c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 112, 112); URL.revokeObjectURL(url); me.avatar = c.toDataURL('image/jpeg', .82); $('photo').value = ''; profileChanged(); };
  img.onerror = () => { URL.revokeObjectURL(url); alert('That file is not a picture this browser can read.'); }; img.src = url; });
$('players').addEventListener('change', () => { room.players = +$('players').value; for (const [seat, c] of conns) if (!active().includes(seat)) { c.close(); conns.delete(seat); room.seats[seat] = seatDefault(seat, 'online'); } publish(); });
$('level').addEventListener('change', () => { room.level = +$('level').value; publish(); });
$('start').addEventListener('click', () => { FX.unlock(); startGame(); });
$('die').addEventListener('click', () => { if (room.paused && role === 'host') { FX.unlock(); room.paused = false; if (room.mode === 'online') $('link').value = location.origin + location.pathname + '#room=' + roomId; return publish(); } act('roll'); });
$('viewmode').addEventListener('click', () => { look.flat = !look.flat; if (!look.flat) { no3d = false; note3d = ''; } if (view && view.destroy) view.destroy(); $('stage').textContent = ''; view = null; saveLook(); });
$('cam').addEventListener('click', () => view && view.resetView()); $('topcam').addEventListener('click', () => view && view.topView());
function toLobby() { clearTimeout(timer); room.phase = 'lobby'; room.game = null; gameId = ''; publish(); }
$('saveexit').addEventListener('click', () => { autosave(); toLobby(); });
$('newgame').addEventListener('click', () => { if (room.game.winner < 0 && !confirm('Leave this game without keeping it?')) return; store('saves', load('saves', []).filter(s => s.id !== gameId)); toLobby(); });
$('chatform').addEventListener('submit', e => { e.preventDefault(); const text = $('msg').value.trim(); if (!text) return; sendChat({ t: 'chat', to: +$('to').value, text }); $('msg').value = ''; });
for (const e of REACTS) button($('reacts'), e, null, () => sendChat({ t: 'react', to: -1, e }));
rxdock = Reactions.mount(e => sendChat({ t: 'react', to: -1, e }));
$('howbtn').addEventListener('click', () => $('how').showModal()); $('recbtn').addEventListener('click', showRecords); $('stylebtn').addEventListener('click', () => $('stylebox').showModal());
$('wipe').addEventListener('click', () => { if (confirm('Delete all records in this browser?')) { store('records', {}); $('records').close(); } });
$('mute').addEventListener('click', () => { look.mute = !look.mute; saveLook(); });
for (const name in THEMES) { const b = button($('themes'), name, null, () => { look.theme = name; look.bg = ''; saveLook(); }); b.style.background = 'linear-gradient(135deg,' + THEMES[name][1] + ',' + THEMES[name][0] + ')'; }
for (const [id, key] of [['quality', 'quality'], ['bgcolor', 'bg'], ['wood', 'wood'], ['diebg', 'die'], ['diepip', 'pip'], ['anim', 'anim']]) { $(id).value = look[key] || '#2a0f14'; $(id).addEventListener('input', () => { look[key] = $(id).value; if (key === 'quality') { try { localStorage.removeItem('arcade.lost'); } catch (e) {} if (view && view.destroy) view.destroy(); $('stage').textContent = ''; view = null; } saveLook(); }); }
const shareUrl = () => location.origin + location.pathname + '#room=' + roomId, shareText = () => '🎲 Hey! ' + (me.name ? me.name + ' here. ' : '') + 'Wanna play something interesting? Roll a six and send my pawns home… if you can! Join my Ludo table, add your name and we start right away 👇';
Social.share($('sharebtns'), shareUrl, shareText); Social.share($('gameshare'), shareUrl, shareText);
$('hintbtn').addEventListener('click', () => { look.hints = !look.hints; saveLook(); });
$('joker').addEventListener('click', () => { const g = room.game; if (!g || !helpOk() || jokers <= 0 || !myTurn() || !g.die) return; jokers--; jokerKey = stateKey(g); FX.unlock(); FX.play('turn'); render(); });
$('tagreset').addEventListener('click', () => Social.resetTags('ludo.tag.'));
window.addEventListener('hashchange', () => location.reload());
window.__ludo = { room: () => room };
store('profile', me); applyLook(); room = newRoom(invite ? 'online' : 'romax'); renderMe();
if (invite) { room.mode = 'online'; render(); Invite.ask({ game: 'Ludo Royale', emoji: '🎲', me, icons: ICONS }).then(p => { me.name = p.name; me.avatar = p.avatar; store('profile', me); renderMe(); if (window.AppKit) AppKit.allow({ install: false }); join(invite); }); } else { render(); if (!load('seenHelp', false) && !(window.Mobile && Mobile.mobile())) { store('seenHelp', true); $('how').showModal(); } }
})();
