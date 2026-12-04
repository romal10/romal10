/* Synthesised sound effects (no audio files) and celebrations. */
(function () {
'use strict';
let ctx = null, muted = false, blockedSoon = false;
/* Phones only let a page make sound after a touch, and an iPhone's silent switch mutes web audio unless the page asks for "playback".
   So: the first touch anywhere wakes the audio up, and it is woken again whenever the page comes back to the front. */
function audio() {
  if (muted) return null;
  try {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.onstatechange = () => { if (api.onstate) api.onstate(ctx.state); }; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} }
    if (ctx.state !== 'running') { ctx.resume(); if (api.onblock && !blockedSoon) { blockedSoon = true; setTimeout(() => { blockedSoon = false; if (ctx && ctx.state !== 'running' && api.onblock) api.onblock(); }, 400); } }
  } catch (e) { return null; }
  return ctx;
}
function wake() { const a = audio(); if (!a) return; try { const b = a.createBuffer(1, 1, 22050), s = a.createBufferSource(); s.buffer = b; s.connect(a.destination); s.start(0); } catch (e) {} if (a.state === 'running') for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) removeEventListener(ev, wake, true); }
for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, wake, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && ctx.state !== 'running') ctx.resume(); });
function tone(freq, at, len, type, vol, slide) { const a = audio(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at; o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol || .12, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + .02); }
/* a short burst of filtered noise: wood knocks, hooves, stone thuds */
function noise(at, len, vol, freq, q) { const a = audio(); if (!a) return; const n = Math.max(1, Math.floor(a.sampleRate * len)), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at; src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = q || 1.2; g.gain.value = vol || .2; src.connect(f).connect(g).connect(a.destination); src.start(t); }
/* every kind of piece has its own voice when it moves */
const PIECE = {
  p: () => { noise(0, .05, .35, 1900, 1.5); tone(240, 0, .07, 'triangle', .16, 130); },                                   // a light wooden tap
  n: () => { for (const t of [0, .1, .2, .3]) { noise(t, .045, .4, t % .2 ? 900 : 1300, 2.5); tone(t % .2 ? 150 : 190, t, .06, 'triangle', .12, 90); }          // clip-clop
            tone(620, .38, .22, 'sawtooth', .035, 1250); tone(1250, .5, .2, 'sawtooth', .03, 700); },                      // and a little whinny
  b: () => { tone(880, 0, .5, 'sine', .11, 860); tone(1320, 0, .42, 'sine', .06, 1300); tone(1760, .04, .3, 'sine', .035); noise(0, .03, .1, 4000, 3); },   // a glassy chime
  r: () => { tone(95, 0, .3, 'sine', .32, 42); tone(62, 0, .38, 'sine', .25, 38); noise(0, .1, .35, 450, .8); noise(.07, .14, .15, 250, .7); },             // a heavy stone thud
  q: () => { [523, 659, 784, 1047, 1319].forEach((f, k) => { tone(f, k * .055, .32, 'triangle', .085); tone(f * 2, k * .055, .2, 'sine', .025); }); noise(0, .04, .15, 2500, 1); },    // a royal sparkle
  k: () => { tone(196, 0, .32, 'sawtooth', .07, 190); tone(98, 0, .34, 'sine', .16); tone(262, .2, .5, 'sawtooth', .07, 258); tone(131, .2, .52, 'sine', .16); noise(0, .06, .2, 600, 1); }  // two low, solemn notes
};
const SOUNDS = {
  /* a rattle of clacks, then a knock: bright enough for a phone speaker, which cannot play deep or quiet sounds */
  dice: () => { for (let k = 0; k < 8; k++) { const at = k * .06 + k * k * .004, f = 1800 + Math.random() * 1800; noise(at, .04, .75, f, 3); tone(700 + Math.random() * 500, at, .035, 'triangle', .22); }
                noise(.62, .1, .7, 900, 1.2); tone(220, .62, .12, 'sine', .3, 90); },
  step: () => tone(520, 0, .07, 'triangle', .08, 300),
  six: () => [659, 880, 1175].forEach((f, k) => tone(f, .5 + k * .08, .18, 'triangle', .12)),
  hit: () => { tone(420, 0, .45, 'sawtooth', .12, 60); tone(140, .05, .3, 'square', .08, 50); },
  turn: () => { tone(740, 0, .1, 'sine', .1); tone(988, .1, .16, 'sine', .1); },
  chat: () => tone(1200, 0, .09, 'sine', .07, 1600),
  join: () => [523, 659, 784].forEach((f, k) => tone(f, k * .07, .12, 'sine', .09)),
  move: () => { tone(210, 0, .09, 'triangle', .16, 120); tone(980, 0, .03, 'square', .04); },
  capture: () => { tone(160, 0, .14, 'sawtooth', .13, 70); tone(420, .02, .08, 'square', .05, 200); tone(95, .05, .2, 'sine', .15); },
  check: () => { tone(880, 0, .1, 'square', .08); tone(660, .11, .16, 'square', .08); },
  castle: () => { tone(200, 0, .08, 'triangle', .15, 120); tone(260, .12, .08, 'triangle', .15, 150); },
  p: PIECE.p, n: PIECE.n, b: PIECE.b, r: PIECE.r, q: PIECE.q, k: PIECE.k,
  crunch: () => { noise(0, .16, .5, 700, .8); noise(.05, .12, .3, 2200, 1.5); tone(130, 0, .18, 'sawtooth', .1, 50); },
  start: () => [392, 523, 659].forEach((f, k) => tone(f, k * .09, .14, 'triangle', .1)),
  lose: () => [392, 349, 311, 262].forEach((f, k) => tone(f, k * .2, .28, 'sine', .12)),
  win: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, k) => { tone(f, k * .16, k === 7 ? .8 : .15, 'triangle', .16); tone(f / 2, k * .16, .15, 'sine', .08); })
};
function party(colors) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60'; document.body.appendChild(c);
  const g = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight; const bits = [], start = performance.now(); let next = 0;
  for (let i = 0; i < 160; i++) bits.push({ x: Math.random() * c.width, y: -Math.random() * c.height, vx: (Math.random() - .5) * 2, vy: 2 + Math.random() * 3, w: 6 + Math.random() * 7, c: colors[i % colors.length], a: Math.random() * 6, life: 999 });
  (function frame(now) {
    const age = now - start; g.clearRect(0, 0, c.width, c.height);
    if (age > next && age < 5200) { next += 420; const x = c.width * (.12 + Math.random() * .76), y = c.height * (.1 + Math.random() * .45), col = colors[Math.floor(Math.random() * colors.length)]; for (let i = 0; i < 70; i++) { const d = i / 70 * 6.283, s = 1.5 + Math.random() * 5; bits.push({ x, y, vx: Math.cos(d) * s, vy: Math.sin(d) * s, w: 4, c: col, a: 0, life: 60, spark: true }); } tone(900, 0, .25, 'sine', .04, 120); }
    for (const b of bits) { b.x += b.vx; b.y += b.vy; b.a += .12; if (b.spark) { b.vy += .06; b.vx *= .97; b.life--; } if (b.life <= 0) continue; g.globalAlpha = b.spark ? Math.min(1, b.life / 30) : 1; g.fillStyle = b.c; if (b.spark) { g.beginPath(); g.arc(b.x, b.y, 2.6, 0, 7); g.fill(); } else { g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillRect(-b.w / 2, -b.w / 4, b.w, b.w / 2 * Math.abs(Math.cos(b.a)) + 1); g.restore(); } }
    if (age < 7000) requestAnimationFrame(frame); else c.remove();
  })(start);
}
/* a quick burst of confetti from one point (used for sixes), with a buzz on phones */
function burst(x, y, colors, n) {
  buzz([40, 40, 90]);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90'; document.body.appendChild(c);
  const dpr = Math.min(devicePixelRatio || 1, 2), g = c.getContext('2d'); c.width = innerWidth * dpr; c.height = innerHeight * dpr; g.scale(dpr, dpr);
  const bits = []; for (let i = 0; i < (n || 90); i++) { const a = Math.random() * 6.283, s = 3 + Math.random() * 9; bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4, w: 6 + Math.random() * 8, c: colors[i % colors.length], a: Math.random() * 6, spin: (Math.random() - .5) * .4 }); }
  const t0 = performance.now(); (function frame(now) {
    const age = now - t0; g.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += .25; b.vx *= .985; b.a += b.spin; g.globalAlpha = Math.max(0, 1 - age / 2200); g.fillStyle = b.c; g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillRect(-b.w / 2, -b.w / 4, b.w, b.w / 2); g.restore(); }
    if (age < 2200) requestAnimationFrame(frame); else c.remove();
  })(t0);
}
function buzz(p) { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch (e) {} }
const api = window.LudoFX = { burst, buzz, play: n => SOUNDS[n] && SOUNDS[n](), party, mute(v) { muted = v; }, unlock: audio, state: () => ctx ? ctx.state : 'none', onstate: null, onblock: null };
})();
