/* Ludo on phones: a dice screen for your turn, a six celebration, a full-screen board with its own HUD, and a compact overview.
   ludo.js calls LudoMobile.update(ctx) after every render; nothing here changes the rules or the network code. */
(function () {
'use strict';
const M0 = window.Mobile, FX = window.LudoFX, $ = id => document.getElementById(id), body = document.body;
if (!M0) return;
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const BASE = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };      // cube angles that bring a face to the front
const VAL = { 1: '#ef4444', 2: '#f97316', 3: '#eab308', 4: '#22c55e', 5: '#3b82f6', 6: '#a855f7' };      // every number has its own colour
const NAMEOF = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'SIX!' };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const S = { mode: 'overview', force: '', gameId: '', serial: -1, phase: 'closed', busyUntil: 0, dismissed: '', timers: [], ctx: null, dockSig: '', hudSig: '', hold: 0, lastDie: 0, otherTimer: 0, wasMine: false, pieces: '' };
S.dice = 'board';      /* 'board' = roll with the die on the board (standard); 'sheet' = the big dice screen */
try { S.mode = localStorage.getItem('ludo.mview2') === 'overview' ? 'overview' : 'board'; S.dice = localStorage.getItem('ludo.dice') === 'sheet' ? 'sheet' : 'board'; } catch (e) {}      /* a new key: everybody starts on the board again */

/* ---------- a CSS-3D die: used on the dice screen and, smaller, for other players' rolls ---------- */
function makeCube(extraClass) {
  const stage = el('div', 'dstage ' + (extraClass || '')), scene = el('div', 'dscene idle'), tilt = el('div', 'tilt'), cube = el('div', 'cube'), shadow = el('div', 'dshadow');
  for (let v = 1; v <= 6; v++) { const f = el('div', 'f f' + v); for (let k = 0; k < 9; k++) f.appendChild(el('i', PIPS[v].includes(k) ? '' : 'off')); cube.appendChild(f); }
  tilt.appendChild(cube); scene.appendChild(tilt); stage.append(shadow, scene);
  const cur = { x: -11, y: -15 }; cube.style.transform = 'rotateX(-11deg) rotateY(-15deg)';
  let anim = null;
  const api = {
    stage, scene, cube,
    size() { const h = (cube.offsetWidth || 90) / 2; cube.style.setProperty('--h', h + 'px'); stage.style.setProperty('--h', h + 'px'); },
    show(v) { const b = BASE[v]; cur.x = b[0]; cur.y = b[1]; cube.style.transform = 'rotateX(' + cur.x + 'deg) rotateY(' + cur.y + 'deg)'; },
    loop(on) { if (on && !calm()) { cube.style.transform = ''; } cube.classList.toggle('loop', !!on && !calm()); scene.classList.toggle('idle', false); },
    idle(on) { scene.classList.toggle('idle', on && !calm()); },
    tumble(v, ms) {
      cube.classList.remove('loop'); if (anim) anim.cancel();
      const b = BASE[v], tx = b[0] + 360 * Math.ceil((cur.x - b[0]) / 360 + 2), ty = b[1] + 360 * Math.ceil((cur.y - b[1]) / 360 + 3);
      if (!calm()) { anim = cube.animate([{ transform: 'rotateX(' + cur.x + 'deg) rotateY(' + cur.y + 'deg)' }, { transform: 'rotateX(' + tx + 'deg) rotateY(' + ty + 'deg)' }], { duration: ms, easing: 'cubic-bezier(.15,.75,.2,1)' });
        scene.classList.remove('hop', 'idle'); void scene.offsetWidth; scene.classList.add('hop'); setTimeout(() => scene.classList.remove('hop'), ms + 80); }
      cur.x = tx; cur.y = ty; cube.style.transform = 'rotateX(' + tx + 'deg) rotateY(' + ty + 'deg)';
    }
  };
  return api;
}
function colours(node, ctx) { node.style.setProperty('--die', ctx.dieBg || '#fffaf0'); node.style.setProperty('--pip', ctx.diePip || '#2a0f14'); }

/* ---------- the dice screen ---------- */
const sheet = el('div', 'dsheet'); sheet.hidden = true; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Your turn: roll the die');
const who = el('div', 'dwho'), whoFace = el('span', 'face'), whoText = el('div'), whoName = el('b'), whoSub = el('small'); whoText.append(whoName, whoSub); who.append(whoFace, whoText);
const big = makeCube(), msg = el('div', 'dmsg'), go = el('button', 'main big dgo', '🎲 Tap to roll'), mini = el('div', 'dmini'), peek = el('button', 'dpeek', '👁 See board');
const stay = el('button', 'dpeek dstay', '🎯 Always stay on board'); stay.type = 'button';
go.type = peek.type = 'button'; sheet.append(peek, stay, who, big.stage, msg, go, mini); body.appendChild(sheet);

/* other players' rolls */
const chip = el('div', 'mdie'), small = makeCube(), chipText = el('span'); chip.append(small.stage, chipText); body.appendChild(chip); small.scene.classList.remove('idle');

/* the full-screen HUD (players on top, actions at the bottom) */
const hud = el('div', 'mhud'), dock = el('div', 'mdock'), dock3 = makeCube('dockcube'); dock3.scene.classList.remove('idle'); dock3.show(6); hud.setAttribute('aria-label', 'Players'); body.append(hud, dock);

const invite = el('button', 'wafab', '📲'); invite.type = 'button'; invite.hidden = true; invite.title = 'Invite a friend on WhatsApp'; invite.setAttribute('aria-label', 'Invite a friend on WhatsApp'); body.appendChild(invite);
const later = (fn, ms) => { const t = setTimeout(fn, ms); S.timers.push(t); return t; };
const clearTimers = () => { S.timers.forEach(clearTimeout); S.timers = []; };
const mobile = () => M0.mobile();
const key = c => c.gameId + ':' + c.turn + ':' + c.pieces.map(a => a.join(',')).join('|');

function openSheet(c) {
  sheet.hidden = false; sheet.classList.remove('out', 'six'); delete sheet.dataset.v; S.phase = 'ready'; clearTimers();
  sheet.style.setProperty('--tc', c.color); colours(sheet, c); big.size(); big.show(5); big.idle(true);
  { const node = c.faceNode(c.avatar); who.querySelector('.face').replaceWith(node); node.style.borderColor = c.color; }
  readyText(c);
  go.disabled = false; go.textContent = '🎲 Tap to roll'; go.hidden = false; peek.hidden = false; stay.hidden = false;
  mini.textContent = ''; for (const q of c.seats) { const s = el('span'); s.style.setProperty('--c', q.color); s.append(c.faceNode(q.avatar), q.name.slice(0, 10) + ' ' + q.pct + '%'); mini.appendChild(s); }
  FX.buzz(30);
}
function readyText(c) {
  whoName.textContent = c.you ? 'Your turn, ' + c.name + '!' : c.name + ', your turn!';
  whoSub.textContent = c.tries ? 'Try ' + (c.tries + 1) + ' of 3 for a six' : 'Roll the die';
  msg.textContent = ''; msg.append(el('span', '', 'Tap the die'), Object.assign(el('small'), { textContent: c.again ? 'You rolled a six: roll again!' : 'Then pick a glowing pawn' }));
}
function closeSheet(instant) {
  if (sheet.hidden) { S.phase = 'closed'; return; }
  S.phase = 'closed'; clearTimers();
  if (instant || calm()) { sheet.hidden = true; return; }
  sheet.classList.add('out'); setTimeout(() => { if (S.phase === 'closed') sheet.hidden = true; sheet.classList.remove('out'); }, 340);
}

function startRoll() {
  const c = S.ctx; if (!c || S.phase !== 'ready' || !c.mine) return;
  FX.unlock(); S.phase = 'rolling'; go.disabled = true; go.textContent = 'Rolling…'; peek.hidden = true; stay.hidden = true; big.idle(false); big.loop(true); msg.textContent = 'Rolling…';
  later(() => { if (S.phase === 'rolling') { big.loop(false); S.phase = 'ready'; openSheet(S.ctx || c); } }, 3500);   // the roll never arrived: start over
  c.roll();
}
go.addEventListener('click', startRoll); big.stage.addEventListener('click', startRoll);
stay.addEventListener('click', () => { S.dice = 'board'; try { localStorage.setItem('ludo.dice', 'board'); } catch (e) {} S.dockSig = ''; closeSheet(); refresh(); });
peek.addEventListener('click', () => { if (S.ctx) S.dismissed = key(S.ctx); closeSheet(); refresh(); });

/* a roll has landed for the person holding the phone */
function landMine(c) {
  clearTimers(); S.phase = 'landed'; big.size(); big.idle(false); big.tumble(c.die, 1150); go.hidden = true; peek.hidden = true; stay.hidden = true;
  dock3.tumble(c.die, 900); later(() => { sheet.style.setProperty('--tc', VAL[c.die]); sheet.dataset.v = c.die; }, 700);
  const six = c.die === 6, can = c.can.length > 0, t = 1180;
  msg.textContent = 'Rolling…'; whoSub.textContent = '';
  S.busyUntil = Date.now() + t + (six ? 2000 : can ? 850 : 1500);
  later(() => {
    msg.textContent = ''; msg.append(el('span', 'bignum', c.forfeited ? 'Third six: turn lost' : NAMEOF[c.die]), Object.assign(el('small'), { textContent: c.forfeited ? 'Sorry, that is the rule at this table.' : !can ? 'No pawn can move.' : six ? 'A six! ' + (c.again ? 'You roll again after your move.' : '') : 'Pick a glowing pawn on the board.' }));
    if (six && !c.forfeited) celebrate(sheet, c.color, true);
  }, t);
  later(refresh, S.busyUntil - Date.now() + 30);
}
function celebrate(host, color, big) {
  sheet.classList.add('six'); FX.play('six');
  const r = host.getBoundingClientRect(), x = r.width / 2, y = r.height * .42;
  if (big) { const w = el('div', 'sixword', 'SIX!'), ring = el('div', 'sixring'); host.append(ring, w); setTimeout(() => { w.remove(); ring.remove(); }, 2000); }
  FX.burst(x, y, [color, '#ffd36e', '#ffffff', '#ff6a3d', '#3d8bfd'], big ? 130 : 60);
  if (big) { later(() => FX.burst(r.width * .2, r.height * .35, [color, '#ffd36e', '#fff'], 60), 250); later(() => FX.burst(r.width * .8, r.height * .35, [color, '#ffd36e', '#fff'], 60), 450); }
}

/* a roll by someone else, or one made without the dice screen */
function landOther(c) {
  dock3.size(); dock3.tumble(c.die, 800); if (viewNow() === 'board') { if (c.die === 6 && !c.forfeited) { const t = el('div', 'sixtoast', '🎉 SIX for ' + (c.mine ? 'you' : c.name) + '!'); body.appendChild(t); setTimeout(() => t.remove(), 1900); FX.play('six'); FX.burst(innerWidth / 2, innerHeight * .3, [c.color, '#ffd36e', '#fff', '#a855f7'], 70); } return; }
  colours(chip, c); chip.style.setProperty('--tc', c.color); chip.classList.add('show'); small.size(); small.tumble(c.die, 800);
  chipText.textContent = (c.mine ? 'You' : c.name) + ' rolled ' + c.die;
  clearTimeout(S.otherTimer); S.otherTimer = setTimeout(() => chip.classList.remove('show'), c.die === 6 ? 3200 : 2300);
  if (c.die === 6 && !c.forfeited) { const t = el('div', 'sixtoast', '🎉 SIX for ' + (c.mine ? 'you' : c.name) + '!'); body.appendChild(t); setTimeout(() => t.remove(), 1900); FX.play('six'); FX.burst(innerWidth / 2, innerHeight * .25, [c.color, '#ffd36e', '#fff', '#ff6a3d'], 70); }
}

/* ---------- which screen is showing ---------- */
const viewNow = () => !mobile() ? 'overview' : (S.force || S.mode);
function applyView() { M0.setFull(viewNow() === 'board'); const b = $('fsbtn'); if (b) b.hidden = !mobile(); }
function setMode(m) { S.mode = m; S.force = ''; try { localStorage.setItem('ludo.mview2', m); } catch (e) {} applyView(); renderHud(); }

function refresh() {
  const c = S.ctx; if (!c) return;
  if (!mobile()) { closeSheet(true); chip.classList.remove('show'); hud.textContent = dock.textContent = ''; applyView(); return; }
  const now = Date.now(), want = S.dice === 'sheet' && c.mine && !c.die && c.winner < 0 && !c.paused && now >= S.hold && S.dismissed !== key(c);
  if (!sheet.hidden && S.phase !== 'closed') {
    if (now < S.busyUntil) { /* the roll is still being shown */ }
    else if (want && S.phase !== 'ready' && S.phase !== 'rolling') openSheet(c);
    else if (!want && S.phase !== 'rolling') { if (c.mine && c.die && c.can.length && !c.forfeited) S.force = 'board'; closeSheet(); }
    else if (want && S.phase === 'ready') { readyText(c); }
  } else if (want) openSheet(c);
  if (c.mine && c.die && S.phase === 'closed' && c.can.length && !c.forfeited && S.mode !== 'board') S.force = 'board';
  if (!(c.mine && c.die) && S.force && sheet.hidden && now >= S.hold) S.force = '';
  applyView(); renderHud();
}

/* ---------- HUD and dock for the full-screen board ---------- */
function renderHud() {
  const c = S.ctx; if (!c || !mobile() || viewNow() !== 'board') { hud.textContent = ''; dock.textContent = ''; S.hudSig = S.dockSig = ''; invite.hidden = true; return; }
  /* top: one slim row, avatars and progress only (names only for whoever is playing), so nothing covers the board */
  const hs = c.seats.map(q => [q.q, q.pct, q.home, q.now, q.name].join()).join('|') + c.die + c.turn + !!c.invite;
  if (hs !== S.hudSig) { S.hudSig = hs; hud.textContent = '';
    for (const q of c.seats) { const e = el('div', 'mchip' + (q.now ? ' now' : '')), t = el('div'); e.style.setProperty('--c', q.color); e.style.setProperty('--p', q.pct + '%');
      t.append(el('b', '', q.now ? q.name : q.pct + '%'), el('small', '', q.now ? (c.die ? '🎲 rolled ' + c.die : '🎲 rolling…') : q.home + '/4 home')); e.append(c.faceNode(q.avatar), t); e.title = q.name + ' · ' + q.pct + '%'; hud.appendChild(e); if (q.now) requestAnimationFrame(() => { try { e.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } catch (x) {} }); }
  }
  invite.hidden = !c.invite; invite.onclick = c.invite;
  /* bottom: the die lives here, with the pawn choices or the status beside it */
  const ds = [c.mine, c.die, c.lastStep, c.can.join(), c.turn, c.winner, c.paused, S.phase, S.dice, c.tipBest, c.pieces[c.turn].join(), c.name, c.mute, $('viewmode') && $('viewmode').textContent].join('|');
  if (ds === S.dockSig) return; S.dockSig = ds; dock.textContent = '';
  const back = el('button', '', '▤'); back.type = 'button'; back.title = 'Overview: progress, chart, options'; back.setAttribute('aria-label', 'Overview'); back.addEventListener('click', () => setMode('overview'));
  const mid = el('div', 'mid'); mid.style.setProperty('--c', c.color);
  if (!dock3.cube.getAnimations().length && c.lastStep) dock3.show(c.lastStep);
  const ready = c.mine && !c.die && c.winner < 0 && !c.paused;
  dock3.stage.classList.toggle('tap', ready); dock3.stage.onclick = ready ? () => { if (S.dice === 'sheet') { S.dismissed = ''; S.hold = 0; refresh(); } else { FX.unlock(); FX.buzz(25); dock3.loop(true); setTimeout(() => dock3.loop(false), 900); c.roll(); } } : null; dock3.stage.setAttribute('role', 'button'); dock3.stage.setAttribute('aria-label', ready ? 'Roll the die' : 'Last roll');
  if (c.winner >= 0) mid.append(el('b', '', '🏆 ' + c.seats.find(q => q.q === c.winner).name + ' wins!'));
  else if (c.paused) mid.append(el('b', '', 'Paused'));
  else if (c.mine && c.die) {
    if (c.forfeited) mid.append(el('b', '', 'Third six: turn lost'));
    else if (!c.can.length) mid.append(el('b', '', 'No pawn can move'));
    else for (const i of c.can) { const prog = c.pieces[c.turn][i], b = el('button', 'pawnb' + (c.tipBest === i ? ' best' : '')); b.type = 'button'; b.style.setProperty('--c', c.color);
      b.append((c.tipBest === i ? '⭐ ' : '') + 'Pawn ' + (i + 1), el('small', '', prog < 0 ? 'comes out' : prog >= 40 ? 'home row' : (40 - prog) + ' to home')); b.addEventListener('click', () => c.choose(i)); mid.appendChild(b); }
  } else if (ready) mid.append(el('b', 'taphint', 'Tap the die'));
  else mid.append(el('b', '', c.wait));
  const dv = el('button', 'dvbtn' + (S.dice === 'sheet' ? ' on' : ''), '🎲'); dv.type = 'button'; dv.setAttribute('aria-pressed', String(S.dice === 'sheet'));
  dv.title = dv.ariaLabel = S.dice === 'sheet' ? 'Dice screen is on. Tap to stay on the board' : 'Stay on the board. Tap for a big dice screen when you roll';
  dv.addEventListener('click', () => { S.dice = S.dice === 'sheet' ? 'board' : 'sheet'; try { localStorage.setItem('ludo.dice', S.dice); } catch (e) {} const t = el('div', 'sixtoast', S.dice === 'sheet' ? '🎲 Dice screen on: your roll opens a big die' : '🎯 Board first: roll with the die at the bottom'); body.appendChild(t); setTimeout(() => t.remove(), 2200); S.dockSig = ''; refresh(); });
  const snd = el('button', '', c.mute ? '🔇' : '🔊'); snd.type = 'button'; snd.setAttribute('aria-label', 'Sound'); snd.addEventListener('click', () => $('mute').click());
  const flatNow = $('viewmode') && $('viewmode').textContent === '3D view'; if (flatNow && !$('viewmode').hidden) { const t3 = el('button', 'try3d', '🧊 3D'); t3.type = 'button'; t3.setAttribute('aria-label', 'Switch to the 3D board'); t3.addEventListener('click', () => $('viewmode').click()); dock.append(back, dock3.stage, mid, t3, dv, snd); } else dock.append(back, dock3.stage, mid, dv, snd); dock3.size(); requestAnimationFrame(() => dock3.size());
}

/* ---------- entry point called from ludo.js ---------- */
function update(c) {
  S.ctx = c;
  if (c.gameId !== S.gameId) { S.gameId = c.gameId; S.serial = c.rollSerial; S.dismissed = ''; S.force = ''; S.hold = 0; S.pieces = ''; closeSheet(true); chip.classList.remove('show'); S.lastDie = 0; }
  if (!mobile()) return refresh();
  const rolled = c.rollSerial !== S.serial && c.die > 0 && !c.jump; S.serial = c.rollSerial;
  const mk = key(c);
  if (S.pieces && S.pieces !== mk && S.lastTurnMine) { const steps = c.lastStep || 1; S.hold = Date.now() + Math.min(1600, 450 + steps * 190); later(refresh, S.hold - Date.now() + 40); }
  S.pieces = mk; S.lastTurnMine = c.mine;
  if (rolled) {
    if (c.mine && !sheet.hidden && (S.phase === 'rolling' || S.phase === 'ready')) landMine(c);
    else landOther(c);
  }
  if (c.winner >= 0) { closeSheet(true); chip.classList.remove('show'); }
  refresh(); flatPill();
}
/* when the flat board is showing, say why and offer a retry, so nobody is left wondering where the 3D table went */
function flatPill() {
  const vm = $('viewmode'), flat = !!vm && vm.textContent === '3D view' && !vm.hidden; let p = $('flatpill');
  if (!flat) { if (p) p.remove(); return; }
  if (!p) { p = el('button', ''); p.id = 'flatpill'; p.type = 'button'; p.addEventListener('click', () => vm.click()); body.appendChild(p); }
  p.textContent = '🧊 3D is off. ' + ($('note3d').textContent || 'Tap to switch it on.');
}

/* ---------- fold the extra buttons away on phones; add the full-screen switch ---------- */
const parked = [];
function fold() {
  const panel = document.querySelector('#game>.panel'); if (!panel || !$('viewmode')) return;
  const box = el('details', 'more'), sum = el('summary', '', '⚙️ Board and game options'); box.appendChild(sum);
  const nodes = [$('viewmode').parentElement, $('gameshare'), $('note3d'), $('note3d').nextElementSibling].filter(Boolean);
  const holder = el('div'); box.appendChild(holder);
  const place = small => { box.hidden = !small; if (small) { for (const n of nodes) { if (!parked.find(p => p.n === n)) { const mark = document.createComment('x'); n.before(mark); parked.push({ n, mark }); } holder.appendChild(n); } if (!box.dataset.init) { box.dataset.init = '1'; } }
    else for (const p of parked) p.mark.before(p.n); };
  const anchor = $('hint'); anchor.after(box);
  const check = () => place(mobile()); check(); matchMedia('(max-width: 860px), (pointer: coarse) and (max-width: 1200px)').addEventListener('change', () => { check(); refresh(); });
  const fs = el('button', 'fsbtn inline', '⤢ Full board'); fs.id = 'fsbtn'; fs.type = 'button'; fs.title = fs.ariaLabel = 'Full-screen board'; fs.addEventListener('click', () => setMode('board')); $('die').parentElement.appendChild(fs); fs.hidden = !mobile();
}
fold();
window.addEventListener('resize', () => { if (S.ctx) { big.size(); small.size(); } });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && M0.full()) setMode('overview'); });
function leave() { closeSheet(true); chip.classList.remove('show'); S.ctx = null; S.gameId = ''; S.force = ''; hud.textContent = dock.textContent = ''; S.hudSig = S.dockSig = ''; M0.setFull(false); }
window.LudoMobile = { update, setMode, leave };
})();
