/* Shared by Chess and Ludo: reactions that fly up everybody's screen, chat bubbles on the board, a quick like button, big pop-up words. */
(function () {
'use strict';
const LIST = ['👍', '❤️', '🔥', '😂', '👏', '😮', '🎉', '🥳', '😍', '💯', '🍀', '😡', '🐌'];
const css = `
#rxlayer{position:fixed;inset:0;pointer-events:none;z-index:1000;overflow:hidden}
.rx{position:absolute;bottom:-90px;display:flex;flex-direction:column;align-items:center;gap:4px;animation:rxup var(--d,3s) cubic-bezier(.25,.6,.4,1) forwards;will-change:transform,opacity}
.rx .e{font-size:var(--s,54px);line-height:1;filter:drop-shadow(0 6px 10px #0008);animation:rxwob .9s ease-in-out infinite alternate}
.rx .w{display:flex;align-items:center;gap:5px;padding:2px 9px 2px 3px;border-radius:99px;background:#000b;border:2px solid var(--c,#fff);font:700 12px/1.3 -apple-system,"Segoe UI",sans-serif;color:#fff;max-width:130px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rx .w i{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:12px;background:#ffffff30;overflow:hidden;flex:none}.rx .w i img{width:100%;height:100%;object-fit:cover}
.rx .n{position:absolute;top:-8px;right:-18px;padding:1px 8px;border-radius:99px;background:linear-gradient(90deg,#ffd36e,#ff6a3d);color:#2a0f05;font:900 14px/1.4 -apple-system,sans-serif;animation:rxcombo .35s cubic-bezier(.2,1.8,.4,1)}
@keyframes rxup{0%{transform:translate(0,0) scale(.3);opacity:0}10%{transform:translate(0,-9vh) scale(1.25);opacity:1}30%{transform:translate(calc(var(--dx,0px)*-.6),-28vh) scale(1)}60%{transform:translate(var(--dx,0px),-52vh) scale(1);opacity:1}100%{transform:translate(calc(var(--dx,0px)*.4),-82vh) scale(.9) rotate(var(--r,10deg));opacity:0}}
@keyframes rxwob{from{transform:rotate(-9deg)}to{transform:rotate(9deg) scale(1.06)}}
@keyframes rxcombo{from{transform:scale(.2)}}
.rxspark{position:absolute;bottom:20px;width:8px;height:8px;border-radius:50%;background:var(--c,#ffd36e);animation:rxsp .8s ease-out forwards}
@keyframes rxsp{to{transform:translate(var(--x),var(--y)) scale(.2);opacity:0}}
.rxglow{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 110%,var(--g,#ff4d8d66),transparent 65%);animation:rxg .9s ease-out forwards}@keyframes rxg{0%{opacity:0}25%{opacity:1}100%{opacity:0}}
.rxconf{position:absolute;top:-20px;width:9px;height:14px;border-radius:2px;animation:rxfall var(--d,2.4s) linear forwards}@keyframes rxfall{to{transform:translate(var(--x),105vh) rotate(var(--r))}}
.rxpop{position:absolute;left:50%;top:34%;translate:-50% 0;white-space:nowrap;font:900 clamp(30px,9vw,64px)/1.1 -apple-system,"Segoe UI",sans-serif;color:#fff;padding:6px 22px;border-radius:24px;background:#000a;border:3px solid var(--c,#ffd36e);text-shadow:0 0 22px var(--c,#ffd36e);animation:rxpop 1.6s cubic-bezier(.2,1.6,.4,1) forwards}
@keyframes rxpop{0%{transform:scale(.2) rotate(-10deg);opacity:0}18%{transform:scale(1.15) rotate(3deg);opacity:1}70%{transform:scale(1);opacity:1}100%{transform:translateY(-40px) scale(.95);opacity:0}}
#rxtoast{position:fixed;left:50%;top:calc(66px + env(safe-area-inset-top));translate:-50% 0;z-index:1001;display:grid;gap:6px;justify-items:center;pointer-events:none;width:min(92vw,420px)}
#rxtoast div{display:flex;gap:8px;align-items:center;padding:7px 14px 7px 8px;border-radius:18px;background:#000c;border:2px solid var(--c,#fff);color:#fff;font:600 15px/1.3 -apple-system,"Segoe UI",sans-serif;animation:rxtoast 4.2s ease forwards;max-width:100%;overflow-wrap:anywhere}
#rxtoast div b{color:var(--c,#ffd36e);margin-right:4px}
#rxtoast i{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:16px;background:#ffffff30;overflow:hidden;flex:none}#rxtoast i img{width:100%;height:100%;object-fit:cover}
@keyframes rxtoast{0%{transform:translateY(-16px) scale(.9);opacity:0}8%{transform:none;opacity:1}88%{opacity:1}100%{transform:translateY(-10px);opacity:0}}
#rxdock{position:fixed;left:max(10px,env(safe-area-inset-left));bottom:calc(14px + env(safe-area-inset-bottom));z-index:960;display:flex;align-items:center;gap:8px}
body.mfull #rxdock{bottom:calc(112px + env(safe-area-inset-bottom))}
#rxdock button{width:50px;height:50px;padding:0;border-radius:50%;font-size:24px;border:2px solid #fff6;background:#000a;box-shadow:0 6px 18px #000a;touch-action:manipulation;user-select:none;-webkit-user-select:none}
#rxfab{background:linear-gradient(135deg,#ff6a9a,#ff3d5e)!important;border-color:#fff!important}#rxfab.hold{animation:rxhold .25s ease infinite alternate}@keyframes rxhold{to{transform:scale(1.18)}}
#rxtray{display:flex;gap:6px;max-width:calc(100vw - 150px);overflow-x:auto;padding:6px;border-radius:30px;background:#000d;border:1px solid #fff4;scrollbar-width:none;animation:rxtray .25s cubic-bezier(.2,1.5,.4,1)}#rxtray::-webkit-scrollbar{display:none}
#rxtray[hidden]{display:none}#rxtray button{flex:none;width:44px;height:44px;font-size:22px;box-shadow:none}
@keyframes rxtray{from{transform:translateX(-20px) scale(.8);opacity:0}}
#rxdock[hidden]{display:none}
@media(orientation:landscape) and (max-height:520px){body.mfull #rxdock{left:calc(132px + env(safe-area-inset-left));bottom:10px}}
@media(prefers-reduced-motion:reduce){.rx,.rxpop,.rxglow,.rxconf,.rxspark{animation-duration:.01s!important}}
`;
const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

let layer = null, last = { e: '', t: 0, n: 0 }, toasts = null;
const L = () => layer || (layer = Object.assign(document.createElement('div'), { id: 'rxlayer' }), layer.setAttribute('aria-hidden', 'true'), document.body.appendChild(layer), layer);
const faceEl = a => { const i = document.createElement('i'); if (typeof a === 'string' && a.startsWith('data:image/jpeg')) { const m = new Image(); m.src = a; m.alt = ''; i.appendChild(m); } else i.textContent = a || '🙂'; return i; };
const cssColor = c => /^#[0-9a-fA-F]{6}$/.test(c) ? c : '#ffffff';
const rnd = (a, b) => a + Math.random() * (b - a);
function later(el, ms) { setTimeout(() => el.remove(), ms); }

/* a reaction rises from the bottom, wobbling, with the sender's name; repeats build a combo */
function burst(e, who) {
  if (!LIST.includes(e)) return 1;
  const root = L(), now = Date.now(), combo = last.e === e && now - last.t < 2600 ? last.n + 1 : 1; last = { e, t: now, n: combo };
  while (root.children.length > 60) root.firstChild.remove();
  const c = cssColor(who && who.color), el = document.createElement('div'); el.className = 'rx';
  el.style.cssText = 'left:' + rnd(8, 78) + 'vw;--c:' + c + ';--dx:' + Math.round(rnd(-60, 60)) + 'px;--r:' + Math.round(rnd(-25, 25)) + 'deg;--d:' + rnd(2.6, 3.4).toFixed(2) + 's;--s:' + Math.min(96, 52 + combo * 6) + 'px';
  const em = document.createElement('div'); em.className = 'e'; em.textContent = e; el.appendChild(em);
  if (who && who.name) { const w = document.createElement('div'); w.className = 'w'; w.append(faceEl(who.avatar), String(who.name).slice(0, 16)); el.appendChild(w); }
  if (combo >= 3) { const n = document.createElement('div'); n.className = 'n'; n.textContent = '×' + combo; el.appendChild(n); }
  root.appendChild(el); later(el, 3700);
  const colors = ['#ffd36e', '#ff6a9a', '#7fd1ff', '#7dffb0', '#fff'];
  for (let k = 0; k < 7; k++) { const p = document.createElement('i'); p.className = 'rxspark'; const a = rnd(0, 6.28), r = rnd(30, 70); p.style.cssText = 'left:' + el.style.left + ';--x:' + Math.cos(a) * r + 'px;--y:' + (Math.sin(a) * r - 30) + 'px;--c:' + colors[k % 5]; root.appendChild(p); later(p, 900); }
  if (e === '❤️' || e === '😍') glow('#ff3d7acc');
  else if (e === '🔥') glow('#ff7a1acc');
  else if (e === '👍' || e === '💯') glow('#ffd36eaa');
  else if (e === '🎉' || e === '🥳') confetti(26);
  else if (e === '😡') { document.body.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 360 }); }
  if (combo === 5 || combo === 10) pop(combo + ' in a row! ' + e, c);
  try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(12); } catch (x) {}
  return combo;
}
function glow(g) { const d = document.createElement('div'); d.className = 'rxglow'; d.style.setProperty('--g', g); L().appendChild(d); later(d, 1000); }
function confetti(n) {
  const cols = ['#ffd36e', '#ff6a9a', '#7fd1ff', '#7dffb0', '#c58bff', '#fff'];
  for (let k = 0; k < n; k++) { const p = document.createElement('i'); p.className = 'rxconf'; p.style.cssText = 'left:' + rnd(2, 98) + 'vw;background:' + cols[k % cols.length] + ';--x:' + Math.round(rnd(-80, 80)) + 'px;--r:' + Math.round(rnd(200, 900)) + 'deg;--d:' + rnd(1.8, 3).toFixed(2) + 's;animation-delay:' + rnd(0, .5).toFixed(2) + 's'; L().appendChild(p); later(p, 3700); }
}
/* a big word in the middle: "Sent home!", "Check!" */
function pop(text, color) { const p = document.createElement('div'); p.className = 'rxpop'; p.textContent = text; p.style.setProperty('--c', cssColor(color)); L().appendChild(p); later(p, 1700); }
/* a chat message shows on top of the board, so you can read it with the board full screen */
function toast(who, text) {
  if (document.body.classList.contains('chatOpen')) return;
  if (!toasts) { toasts = Object.assign(document.createElement('div'), { id: 'rxtoast' }); toasts.setAttribute('aria-hidden', 'true'); document.body.appendChild(toasts); }
  while (toasts.children.length > 3) toasts.firstChild.remove();
  const d = document.createElement('div'); d.style.setProperty('--c', cssColor(who && who.color)); const b = document.createElement('b'); b.textContent = (who && who.name ? who.name : '') + ':';
  const t = document.createElement('span'); t.textContent = String(text).slice(0, 120); d.append(faceEl(who && who.avatar), b, t); toasts.appendChild(d); later(d, 4300);
}

/* a round like button you can hold to send a stream of hearts, and a tray with every reaction */
function mount(send) {
  const dock = Object.assign(document.createElement('div'), { id: 'rxdock', hidden: true });
  const fab = Object.assign(document.createElement('button'), { id: 'rxfab', type: 'button', title: 'Tap to send a reaction, hold for a stream', textContent: '❤️' });
  const more = Object.assign(document.createElement('button'), { type: 'button', title: 'More reactions', textContent: '😊' }); more.setAttribute('aria-label', 'More reactions'); fab.setAttribute('aria-label', 'Send a reaction');
  const tray = Object.assign(document.createElement('div'), { id: 'rxtray', hidden: true });
  let cur = '❤️'; try { const s = localStorage.getItem('rx.last'); if (LIST.includes(s)) cur = s; } catch (e) {} fab.textContent = cur;
  let rep = 0, held = false;
  const stop = () => { clearInterval(rep); rep = 0; fab.classList.remove('hold'); };
  fab.addEventListener('pointerdown', ev => { ev.preventDefault(); held = true; send(cur); clearInterval(rep); rep = setInterval(() => { fab.classList.add('hold'); send(cur); }, 220); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) fab.addEventListener(t, stop);
  fab.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); send(cur); } });
  more.addEventListener('click', () => { tray.hidden = !tray.hidden; });
  for (const e of LIST) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: e }); b.setAttribute('aria-label', 'Send ' + e); b.addEventListener('click', () => { cur = e; fab.textContent = e; try { localStorage.setItem('rx.last', e); } catch (x) {} send(e); tray.hidden = true; }); tray.appendChild(b); }
  dock.append(fab, more, tray); document.body.appendChild(dock);
  return { show: on => { dock.hidden = !on; if (!on) { tray.hidden = true; stop(); } } };
}

window.Reactions = { LIST, burst, pop, toast, mount, confetti };
})();
