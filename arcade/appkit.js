/* App kit shared by every arcade page: install as an app, ask once for sound and alerts, tell people when sound is blocked,
   and the waiting room a friend lands in after opening an invite link. */
(function () {
'use strict';
const $ = (t, c, x) => Object.assign(document.createElement(t), c || {}, x || {});
const FX = () => window.LudoFX, get = k => { try { return localStorage.getItem('appkit.' + k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem('appkit.' + k, v); } catch (e) {} };
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let deferred = null, reg = null;

const css = `
#akcard{max-width:min(460px,94vw);padding:20px;text-align:center;overflow:auto;max-height:94dvh}
#akcard::backdrop{background:#000c}
#akcard h2{margin:0 0 4px;font-size:25px}#akcard p{margin:4px 0 12px;color:var(--soft,#f0d6c0)}
#akcard .akrow{display:flex;align-items:center;gap:12px;text-align:left;padding:10px 12px;margin:8px 0;border-radius:16px;background:#ffffff12;border:1px solid #ffffff22}
#akcard .akrow .ic{font-size:28px;flex:none}#akcard .akrow b{display:block}#akcard .akrow small{color:var(--soft,#f0d6c0)}
#akcard .akst{margin-left:auto;flex:none;font-weight:700;font-size:13px;padding:3px 10px;border-radius:99px;background:#ffffff1c}
#akcard .akst.ok{background:#1fa85a;color:#04230f}#akcard .akst.no{background:#b3262a;color:#fff}
#akcard .akgo{width:100%;font-size:20px;padding:13px;margin-top:6px;font-weight:800;background:linear-gradient(90deg,#34d17a,#1fa85a)!important;color:#04230f!important}
#akcard .aksk{display:block;margin:10px auto 0;background:none;border:0;color:var(--soft,#f0d6c0);text-decoration:underline;cursor:pointer}
#akcard .akhow{margin:6px 0 0;font-size:13px;color:var(--soft,#f0d6c0);text-align:left}
#aksound{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));translate:-50% 0;z-index:1100;padding:12px 20px;border-radius:99px;font:700 16px -apple-system,sans-serif;color:#1b0a06;background:linear-gradient(90deg,#ffd36e,#ff8a3d);border:2px solid #fff;box-shadow:0 8px 28px #000a;cursor:pointer;animation:akpulse 1.1s ease-in-out infinite alternate}
#aksound[hidden]{display:none}@keyframes akpulse{to{transform:scale(1.06)}}
#akwait{position:fixed;inset:0;z-index:850;display:none;place-items:center;padding:16px;background:radial-gradient(circle at 50% 30%,#4a1612ee,#150a0cf5 75%);backdrop-filter:blur(6px);overflow:auto}
#akwait.on{display:grid}
#akwait .box{width:min(520px,100%);text-align:center;padding:22px 18px;border-radius:26px;background:linear-gradient(180deg,#1d0f10f2,#0f0808f2);border:1px solid #d9a44166;box-shadow:0 20px 60px #000a}
#akwait .big{font-size:60px;display:inline-block;animation:akbob 1.4s ease-in-out infinite alternate}@keyframes akbob{to{transform:translateY(-8px) rotate(8deg)}}
#akwait h2{margin:6px 0 2px;font-size:26px}#akwait p{margin:4px 0;color:var(--soft,#f0d6c0)}
#akwait .seatsrow{display:flex;justify-content:center;gap:12px;margin:16px 0 8px;flex-wrap:wrap}
#akwait .pl{width:78px;text-align:center;font-size:12px}#akwait .pl .av{width:58px;height:58px;margin:0 auto 4px;border-radius:50%;display:grid;place-items:center;font-size:30px;background:#ffffff1c;border:4px solid var(--c,#888);overflow:hidden;box-shadow:0 0 18px var(--c,#0000)}
#akwait .pl .av img{width:100%;height:100%;object-fit:cover}#akwait .pl.empty .av{border-style:dashed;opacity:.55;animation:akfade 1.2s ease-in-out infinite alternate}@keyframes akfade{to{opacity:.2}}
#akwait .pl b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#akwait .pl .tag{color:#ffd36e}
#akwait .dots span{display:inline-block;animation:akdot 1s infinite;opacity:.2}#akwait .dots span:nth-child(2){animation-delay:.2s}#akwait .dots span:nth-child(3){animation-delay:.4s}@keyframes akdot{50%{opacity:1}}
#akwait .hint{margin:8px 0;color:#ffd36e}#akwait .hint[hidden]{display:none}
#akwait .own{margin-top:16px;padding-top:14px;border-top:1px solid #ffffff22}#akwait .own[hidden]{display:none}
#akwait .own .gs{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:8px}#akwait .own a{padding:10px 16px;border-radius:99px;background:#ffffff1c;border:1px solid #d9a44188;color:#fff1e2;text-decoration:none;font-weight:700}
#akwait .own a:hover{background:#d9a44133}#akwait .tools{margin-top:12px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
`;
document.head.appendChild($('style', { textContent: css }));

/* ---------- install + alerts ---------- */
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; refresh(); });
window.addEventListener('appinstalled', () => { deferred = null; put('installed', '1'); refresh(); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').then(r => { reg = r; }).catch(() => {});

const notifyState = () => !('Notification' in window) ? 'none' : Notification.permission;      /* granted | denied | default | none */
const soundState = () => { const f = FX(); return f && f.state ? f.state() : 'none'; };

function notify(title, body, tag) {
  if (notifyState() !== 'granted' || !document.hidden) return;
  const o = { body, tag: tag || 'arcade', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', renotify: true, data: { url: location.href } };
  try { if (reg && reg.showNotification) reg.showNotification(title, o); else new Notification(title, o); } catch (e) { try { new Notification(title, o); } catch (x) {} }
}

let card = null, rows = {};
function statusText(el, state, yes, no, ask) { el.className = 'akst ' + (state === 'on' ? 'ok' : state === 'off' ? 'no' : ''); el.textContent = state === 'on' ? yes : state === 'off' ? no : ask; }
function refresh() {
  if (!card) return;
  const s = soundState(); statusText(rows.sound, s === 'running' ? 'on' : 'ask', 'On ✓', '', 'Tap Allow');
  const n = notifyState(); statusText(rows.alerts, n === 'granted' ? 'on' : n === 'denied' ? 'off' : n === 'none' ? 'off' : 'ask', 'On ✓', n === 'none' ? 'Not supported' : 'Blocked in browser', 'Tap Allow');
  const inst = standalone() || get('installed');
  statusText(rows.app, inst ? 'on' : 'ask', 'Installed ✓', '', deferred ? 'Ready' : ios ? 'See steps' : 'See steps');
  rows.how.textContent = standalone() ? '' : ios ? 'On iPhone or iPad: tap the Share button in Safari, then "Add to Home Screen". Sound and alerts work once the app is on your home screen.' : deferred ? 'Tap Allow and your browser will offer to install the app.' : 'In Chrome: open the ⋮ menu and choose "Install app" (or "Add to Home screen" on Android).';
}
/* the one tap that unlocks sound, asks for alerts and offers the app */
async function allow(opt) {
  const f = FX(); if (f) { f.unlock(); f.play('join'); }
  put('asked', '1');
  try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) {}
  try { if (!(opt && opt.install === false) && deferred && !standalone()) { deferred.prompt(); await deferred.userChoice; deferred = null; } } catch (e) {}
  setTimeout(refresh, 300); refresh(); hideSoundPill();
}
function ask(force) {
  if (!force && get('asked')) return;
  if (card && card.open) return;
  card = $('dialog', { id: 'akcard' });
  const row = (ic, t, d) => { const r = $('div', { className: 'akrow' }), st = $('span', { className: 'akst' }); r.append($('span', { className: 'ic', textContent: ic }), $('div', {}, {}), st); r.children[1].append($('b', { textContent: t }), $('small', { textContent: d })); return [r, st]; };
  const [r1, s1] = row('🔊', 'Sound', 'Dice, moves and chat pings'), [r2, s2] = row('🔔', 'Chat and turn alerts', 'Hear and see messages, even when this tab is behind'), [r3, s3] = row('📲', 'Install as an app', 'iPhone, Android and desktop');
  rows = { sound: s1, alerts: s2, app: s3, how: $('p', { className: 'akhow' }) };
  const go = $('button', { type: 'button', className: 'main akgo', textContent: '✔ Allow sound and alerts' }), skip = $('button', { type: 'button', className: 'aksk', textContent: 'Not now' });
  go.addEventListener('click', async () => { await allow(); setTimeout(() => card && card.close(), 900); });
  skip.addEventListener('click', () => { put('asked', '1'); card.close(); });
  card.addEventListener('close', () => { card.remove(); card = null; });
  card.append($('h2', { textContent: 'Get the full experience' }), $('p', { textContent: 'Allow these once so you can hear the game and see every chat message.' }), r1, r2, r3, rows.how, go, skip);
  document.body.appendChild(card); refresh(); try { card.showModal(); } catch (e) {}
}

/* ---------- "tap to turn on sound" pill, shown only when the browser is holding sound back ---------- */
let pill = null;
function showSoundPill() { if (pill || (FX() && soundState() === 'running')) return; pill = $('button', { id: 'aksound', type: 'button', textContent: '🔇 Tap to turn on sound' }); pill.addEventListener('click', () => { const f = FX(); if (f) { f.unlock(); f.play('join'); } setTimeout(() => { if (soundState() === 'running') hideSoundPill(); }, 250); }); document.body.appendChild(pill); }
function hideSoundPill() { if (pill) { pill.remove(); pill = null; } }
function watchSound() { const f = FX(); if (!f) return; f.onstate = s => { if (s === 'running') { hideSoundPill(); refresh(); } else if (!document.hidden) showSoundPill(); }; f.onblock = showSoundPill; }

/* ---------- the waiting room for invited friends ---------- */
let wait = null, waitSince = 0, waitTimer = 0;
const OWN = [['🎲', 'Ludo vs RomaX', 'ludo.html'], ['♞', 'Chess', 'index.html#game=chess'], ['🔴', 'Four in a Row', 'index.html#game=four'], ['⚫', 'Reversi', 'index.html#game=reversi']];
function faceEl(a) { const s = $('div', { className: 'av' }); if (typeof a === 'string' && a.startsWith('data:image/jpeg')) s.append($('img', { src: a, alt: '' })); else s.textContent = a || '🙂'; return s; }
/* s: { game, emoji, host: {name,avatar,color}|null, players: [{name,avatar,color,me}], empty: n, connecting: bool, delay: ms } or null to hide */
function waiting(s) {
  if (!s) { if (wait) wait.classList.remove('on'); clearInterval(waitTimer); waitSince = 0; return; }
  if (!wait) {
    wait = $('div', { id: 'akwait' }); wait.setAttribute('role', 'status');
    wait.innerHTML = '<div class="box"><div class="big"></div><h2></h2><p class="sub"></p><div class="seatsrow"></div><p class="hint" hidden><small>This is taking long. A VPN, a privacy extension that blocks WebRTC, or a strict network can block direct connections between players. Try another browser or network, or ask your friend to send the link again.</small></p><p class="dots" aria-hidden="true"><span>●</span> <span>●</span> <span>●</span></p><div class="tools"></div><div class="own" hidden><p><b>Taking a while?</b> Start your own game while you wait.</p><div class="gs"></div><p><small>Your seat stays open: open the invite link again whenever you like.</small></p></div></div>';
    document.body.appendChild(wait); const gs = wait.querySelector('.gs'); for (const [e, t, u] of OWN) gs.append($('a', { href: u, textContent: e + ' ' + t }));
  }
  const q = k => wait.querySelector(k); q('.big').textContent = s.emoji || '🎲';
  q('h2').textContent = s.connecting ? 'Connecting to the table…' : s.host ? 'Waiting for ' + s.host.name + ' to start' : "You're in!";
  q('.sub').textContent = s.connecting ? 'Hang on, finding your friend.' : (s.game || 'The game') + ' starts as soon as the host presses Start.';
  const row = q('.seatsrow'); row.textContent = '';
  for (const p of s.players || []) { const d = $('div', { className: 'pl' }); d.style.setProperty('--c', p.color || '#888'); d.append(faceEl(p.avatar), $('b', { textContent: (p.name || 'Player').slice(0, 12) }), $('span', { className: 'tag', textContent: p.me ? 'You' : p.host ? 'Host' : '' })); row.append(d); }
  for (let k = 0; k < (s.empty || 0); k++) { const d = $('div', { className: 'pl empty' }); d.append(faceEl('＋'), $('b', { textContent: 'Open seat' })); row.append(d); }
  const tools = q('.tools'); if (!tools.children.length) { const b = $('button', { type: 'button', textContent: '🔔 Sound & alerts' }); b.addEventListener('click', () => ask(true)); tools.append(b); const i = $('button', { type: 'button', textContent: '📲 Install app' }); i.addEventListener('click', () => ask(true)); tools.append(i); const rt = $('button', { type: 'button', className: 'akretry', textContent: '↻ Try again' }); rt.addEventListener('click', () => location.reload()); tools.append(rt); }
  wait.querySelector('.akretry').hidden = !s.connecting;
  wait.dataset.conn = s.connecting ? '1' : ''; if (!s.connecting) q('.hint').hidden = true;
  wait.classList.add('on');
  if (!waitSince) { waitSince = Date.now(); clearInterval(waitTimer); waitTimer = setInterval(() => { const t = Date.now() - waitSince; if (t > 12000 && wait.dataset.conn === '1') q('.hint').hidden = false; if (t > (s.delay || 25000)) { q('.own').hidden = false; if (t > 12000) clearInterval(waitTimer); } }, 1000); }
}

/* a small button in the page header that reopens the card */
function mountButton() {
  const after = document.getElementById('mute'); if (!after || document.getElementById('akbtn')) return;
  const b = $('button', { id: 'akbtn', type: 'button', textContent: standalone() ? '🔔 Alerts' : '📲 App & alerts' }); b.addEventListener('click', () => ask(true)); after.after(b);
}

window.AppKit = { ask, allow, notify, waiting, standalone, showSoundPill };
const boot = () => { mountButton(); watchSound(); if (!location.hash.includes('room=')) setTimeout(() => ask(false), 1500); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
