/* Original 3D chess set drawn with three.js: turned wooden pieces, a carved knight, soft shadows, drag to look around. */
(function () {
'use strict';
function create(host, onSquare, opts) {
  const T = window.THREE; if (!T) return null; opts = opts || {}; const low = !!opts.low; let alive = true;
  let renderer; for (const o of [{ antialias: !low, alpha: true }, { antialias: false, alpha: true }, { antialias: false }]) { try { renderer = new T.WebGLRenderer(o); break; } catch (e) { renderer = null; } } if (!renderer) return null;   /* if one setting is refused, try plainer ones before giving up on 3D */
  if (!renderer.getContext() || renderer.getContext().isContextLost()) return null;
  renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = !low; renderer.shadowMap.type = T.PCFSoftShadowMap;
  
  const canvas = renderer.domElement; canvas.setAttribute('aria-label', '3D chess board. Use the 2D view for keyboard play.'); host.appendChild(canvas);
  let lostTimer = 0;      /* a lost context usually comes back by itself: only give up on 3D if it does not */
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); clearTimeout(lostTimer); lostTimer = setTimeout(() => { if (alive && opts.onLost) opts.onLost(); }, 4000); });
  canvas.addEventListener('webglcontextrestored', () => clearTimeout(lostTimer));
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1.25, .1, 100); scene.fog = null;
  const S = window.Studio; if (!S) return null; S.setup(T, renderer, scene, { low, range: 7, exposure: .7, key: .8, fill: .12, rim: .34 });

  /* procedural wood grain, so no image files are needed */
  function wood(base, grain, seed) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let n = seed;
    const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) { g.strokeStyle = grain; g.globalAlpha = .05 + rnd() * .22; g.lineWidth = .5 + rnd() * 3; const y = rnd() * 256, a = rnd() * 9, p = rnd() * 6; g.beginPath(); for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x / 40 + p) * a); g.stroke(); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
  }
  const lightSq = S.polished(T, S.marble(T, renderer, '#b9ad94', '#7d705a', 11), .22), darkSq = S.polished(T, S.marble(T, renderer, '#2b2522', '#d8b36a', 29, '#e8c36f'), .2), frame = S.polished(T, S.wood(T, renderer, '#5a2d17', '#1b0a04', 47), .35), gold = S.brass(T);
  const ivory = new T.MeshPhysicalMaterial({ color: S.lin(T, 0xd3c7ab), roughness: .24, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1 });
  const ebony = new T.MeshPhysicalMaterial({ color: S.lin(T, 0x1d1210), roughness: .16, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.3 });

  const base = new T.Mesh(new T.BoxGeometry(9.4, .5, 9.4), frame); base.position.y = -.3; base.receiveShadow = true; scene.add(base);
  const inlay = new T.Mesh(new T.BoxGeometry(8.3, .06, 8.3), gold); inlay.position.y = -.07; scene.add(inlay);
  const edge = new T.Mesh(new T.BoxGeometry(9.5, .08, 9.5), gold); edge.position.y = -.58; scene.add(edge);
  const table = new T.Mesh(new T.CylinderGeometry(11, 11.4, .3, 72), S.table(T, renderer)); table.position.y = -.74; table.receiveShadow = true; scene.add(table);
  const squares = [], marks = [];
  const pos = i => new T.Vector3((i % 8) - 3.5, 0, Math.floor(i / 8) - 3.5);
  for (let i = 0; i < 64; i++) {
    const m = new T.Mesh(new T.BoxGeometry(1, .12, 1), ((i >> 3) + (i & 7)) % 2 ? darkSq : lightSq);
    m.position.copy(pos(i)); m.position.y = -.06; m.receiveShadow = true; m.userData.sq = i; scene.add(m); squares.push(m);
  }
  function label(text, x, z) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#e9c27a'; g.font = '600 40px -apple-system,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 32, 34);
    const m = new T.Mesh(new T.PlaneGeometry(.38, .38), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true })); m.rotation.x = -Math.PI / 2; m.position.set(x, -.035, z); scene.add(m); return m; }
  const labels = [];
  for (let i = 0; i < 8; i++) labels.push(label('abcdefgh'[i], i - 3.5, 4.34), label(String(8 - i), -4.34, i - 3.5), label('abcdefgh'[i], i - 3.5, -4.34), label(String(8 - i), 4.34, i - 3.5));

  /* turned profiles: [radius, height] */
  const foot = [[0,0],[.34,0],[.35,.05],[.31,.1],[.33,.14],[.25,.19]];
  const PROFILE = {
    p: [...foot, [.15,.3],[.11,.46],[.2,.5],[.2,.54],[.11,.57],[.17,.66],[.17,.74],[.11,.82],[0,.85]],
    r: [...foot, [.21,.3],[.19,.62],[.27,.68],[.27,.86],[.19,.86],[.19,.78],[0,.78]],
    b: [...foot, [.15,.34],[.1,.62],[.22,.66],[.22,.7],[.11,.73],[.18,.86],[.17,.96],[.09,1.07],[.03,1.1],[.065,1.15],[.04,1.2],[0,1.21]],
    q: [...foot, [.17,.36],[.11,.82],[.24,.86],[.24,.91],[.13,.94],[.17,1.06],[.27,1.2],[.18,1.18],[.08,1.24],[.09,1.31],[.04,1.36],[0,1.37]],
    k: [...foot, [.18,.38],[.12,.86],[.25,.9],[.25,.95],[.14,.98],[.2,1.14],[.23,1.22],[.09,1.27],[0,1.28]],
    n: [...foot, [.24,.26],[.24,.3],[0,.31]]
  };
  const lathe = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 40);
  const GEO = {}; for (const k in PROFILE) GEO[k] = lathe(PROFILE[k]);
  const horse = new T.Shape();
  horse.moveTo(-.2, .28); horse.bezierCurveTo(-.3, .55, -.24, .85, -.04, 1.0); horse.lineTo(-.06, 1.15); horse.lineTo(.07, 1.04);
  horse.bezierCurveTo(.2, 1.0, .27, .86, .35, .72); horse.bezierCurveTo(.4, .63, .33, .55, .25, .59); horse.bezierCurveTo(.17, .63, .1, .66, .05, .6);
  horse.bezierCurveTo(.06, .5, .2, .42, .2, .28); horse.closePath();
  const headGeo = new T.ExtrudeGeometry(horse, { depth: .16, bevelEnabled: true, bevelThickness: .05, bevelSize: .035, bevelSegments: 4, curveSegments: 24 }); headGeo.translate(0, 0, -.08);
  const crenel = new T.BoxGeometry(.12, .12, .09), crossV = new T.BoxGeometry(.075, .3, .075), crossH = new T.BoxGeometry(.22, .075, .075), pearl = new T.SphereGeometry(.043, 12, 10), eye = new T.SphereGeometry(.028, 10, 8);

  const collar = new T.TorusGeometry(.265, .028, 10, 40); collar.rotateX(Math.PI / 2);
  function piece(code) {
    const type = code.toLowerCase(), white = code !== type, m = white ? ivory : ebony, g = new T.Group();
    const add = (geo, x, y, z, material) => { const mesh = new T.Mesh(geo, material || m); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh; };
    add(GEO[type], 0, 0, 0);
    add(collar, 0, .2, 0, gold).scale.setScalar(1);
    if (type === 'r') for (let a = 0; a < 6; a++) { const t = a * Math.PI / 3; add(crenel, Math.cos(t) * .21, .9, Math.sin(t) * .21).rotation.y = Math.PI / 2 - t; }
    if (type === 'k') { add(crossV, 0, 1.41, 0); add(crossH, 0, 1.44, 0); }
    if (type === 'q') for (let a = 0; a < 10; a++) { const t = a * Math.PI / 5; add(pearl, Math.cos(t) * .26, 1.22, Math.sin(t) * .26); }
    if (type === 'n') { const h = new T.Group(); const head = new T.Mesh(headGeo, m); head.castShadow = true; h.add(head);
      for (const z of [-.13, .13]) { const e = new T.Mesh(eye, white ? ebony : ivory); e.position.set(.1, .87, z); h.add(e); }
      h.rotation.y = white ? .7 : -.7; g.add(h); }
    g.scale.setScalar(.96); g.userData.code = code; return g;
  }

  const dot = new T.CircleGeometry(.16, 32), ring = new T.RingGeometry(.4, .49, 40), plate = new T.PlaneGeometry(.98, .98);
  function mark(sq, geo, color, opacity, y, pulse) { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.copy(pos(sq)); m.position.y = y; m.userData = { sq, pulse }; scene.add(m); marks.push(m); }

  const fx = [], rippleGeo = new T.RingGeometry(.25, .34, 40);
  function ripple(sq, color, size) { const m = new T.Mesh(rippleGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.copy(pos(sq)); m.position.y = .03; m.userData = { t: 0, size }; scene.add(m); fx.push(m); }
  function sparks(sq) { for (let k = 0; k < 12; k++) { const m = new T.Mesh(new T.SphereGeometry(.05, 8, 6), new T.MeshBasicMaterial({ color: k % 2 ? 0xffc23d : 0xff5a2d, transparent: true })), a = k / 12 * 6.283; m.position.copy(pos(sq)); m.position.y = .4; m.userData = { t: 0, spark: true, vx: Math.cos(a) * (1.2 + Math.random()), vz: Math.sin(a) * (1.2 + Math.random()), vy: 2.5 + Math.random() * 2 }; scene.add(m); fx.push(m); } }
  let focusOn = false, focusT = 0, wasFill = false;
  let live = new Array(64).fill(null), anims = [], selected = -1, azimuth = 0, elevation = .86, dist = 15, flipped = null;
  function update(v) {
    if (v.flipped !== flipped) { flipped = v.flipped; azimuth = flipped ? Math.PI : 0; }
    selected = v.selected;
    const next = new Array(64).fill(null), spare = [];
    for (let i = 0; i < 64; i++) { if (live[i] && live[i].userData.code === v.board[i]) next[i] = live[i]; else if (live[i]) spare.push({ i, o: live[i] }); }
    for (let i = 0; i < 64; i++) {
      const code = v.board[i]; if (next[i] || code === '.') continue;
      let k = spare.findIndex(s => s.o.userData.code === code && v.last && s.i === v.last.from && i === v.last.to);
      if (k < 0) k = spare.findIndex(s => s.o.userData.code === code);
      if (k >= 0) { const s = spare.splice(k, 1)[0]; next[i] = s.o; anims.push({ o: s.o, from: s.o.position.clone(), to: pos(i), t: 0, hop: code.toLowerCase() === 'n' ? 1.2 : .35, land: i, cap: v.board.filter(x => x !== '.').length < live.filter(Boolean).length }); }
      else { const o = piece(code); o.position.copy(pos(i)); scene.add(o); next[i] = o; if (v.last) anims.push({ o, from: pos(i).setY(1.4), to: pos(i), t: 0, hop: 0 }); }
      next[i].userData.sq = i;
    }
    for (const s of spare) { anims = anims.filter(a => a.o !== s.o); anims.push({ o: s.o, from: s.o.position.clone(), to: s.o.position.clone().setY(-1.8), t: 0, hop: .8, gone: true }); }
    live = next;
    while (marks.length) { const m = marks.pop(); scene.remove(m); m.material.dispose(); }
    if (v.last) for (const s of [v.last.from, v.last.to]) mark(s, plate, 0xffc23d, .34, .004);
    if (selected >= 0) mark(selected, plate, 0xffe06a, .6, .006);
    for (const s of v.hints) mark(s, v.board[s] === '.' ? dot : ring, 0x1fbf66, .85, .012, true);
    if (v.check >= 0) mark(v.check, plate, 0xff1f0f, .65, .008, true);
  }

  const code2color = o => o.userData.code === o.userData.code.toUpperCase() ? 0xffe9b8 : 0xff7a3d;
  function place() {
    if (host.dataset.fill) {   /* full-screen board: fill the width of the screen, tipped up so it reads big and square */
      const tvf = Math.tan(camera.fov * Math.PI / 360), Ef = elevation, port = camera.aspect < 1;
      /* on a tall phone screen the middle of the board fills the width; the near rows come a little closer than the edge, so your side is big and the far side narrows */
      const Df = Math.max(port ? 4.2 / (camera.aspect * tvf) + 2.4 * Math.cos(Ef) : 4.28 / (camera.aspect * tvf), (5.0 * Math.sin(Ef) + 1.5 * Math.cos(Ef)) * 1.05 / tvf) * (dist / 15), rf = Df * Math.cos(Ef), tz = port ? .75 * Math.cos(azimuth) : 0, tx = port ? .75 * Math.sin(azimuth) : 0;
      camera.position.set(tx + Math.sin(azimuth) * rf, Math.sin(Ef) * Df, tz + Math.cos(azimuth) * rf); camera.lookAt(tx, -.1, tz); return;
    }
    const E = elevation + (1.12 - elevation) * focusT, Dd = (dist + (12.8 - dist) * focusT), fit = Math.max(1, 5.5 / (camera.aspect * Math.tan(camera.fov * Math.PI / 360)) / 15), r = Dd * Math.cos(E);
    const tv = Math.tan(camera.fov * Math.PI / 360), k = Math.max(fit, (5.4 * Math.sin(E) + 1.7 * Math.cos(E)) * 1.1 / tv * (Dd / 15) / Dd);   /* also fit the board's height, so a short landscape phone screen still shows every rank */
    camera.position.set(Math.sin(azimuth) * r * k, Math.sin(E) * Dd * k, Math.cos(azimuth) * r * k); camera.lookAt(0, -.1, 0);
  }
  let sized = ''; function resize() { const w = host.clientWidth; if (!w) return; const h = host.dataset.fill ? Math.round(host.clientHeight) : Math.round(Math.min(w * .76, innerHeight * .8)); if (!h) return; if (w + 'x' + h === sized) return; sized = w + 'x' + h; renderer.setPixelRatio(low ? 1 : Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (w * h))))); renderer.setSize(w, h);   /* a pixel budget keeps phones from running out of graphics memory */ const fl = !!host.dataset.fill; if (fl !== wasFill) { wasFill = fl; elevation = fl && w < h ? .98 : .86; renderer.toneMappingExposure = fl ? .55 : .7; dist = 15; } camera.aspect = w / h; camera.fov = w / h < 1.1 ? 42 : 34; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(host);

  /* drag to orbit, wheel or pinch to zoom, tap to choose a square */
  const ray = new T.Raycaster(), points = new Map(); let moved = 0, pinch = 0;
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); points.set(e.pointerId, [e.clientX, e.clientY]); if (points.size === 1) moved = 0; pinch = 0; });
  canvas.addEventListener('pointermove', e => {
    const p = points.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; points.set(e.pointerId, [e.clientX, e.clientY]);
    if (points.size === 2) { const [a, b] = [...points.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) dist = Math.min(22, Math.max(10, dist * pinch / d)); pinch = d; moved = 99; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { azimuth -= dx * .008; elevation = Math.min(1.45, Math.max(.35, elevation + dy * .006)); }
  });
  canvas.addEventListener('pointercancel', e => points.delete(e.pointerId));
  canvas.addEventListener('pointerup', e => {
    points.delete(e.pointerId); if (moved > 6 || points.size) return;
    const q = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - q.left) / q.width * 2 - 1, y: -(e.clientY - q.top) / q.height * 2 + 1 }, camera);
    for (const hit of ray.intersectObjects(squares.concat(live.filter(Boolean)), true)) { let o = hit.object; while (o && o.userData.sq === undefined) o = o.parent; if (o) return onSquare(o.userData.sq); }
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); dist = Math.min(22, Math.max(10, dist + e.deltaY * .012)); }, { passive: false });

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let before = performance.now();
  (function frame(now) {
    if (!alive) return; requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (now - before) / 1000) || 0); before = now || before;
    if (!host.getClientRects().length) return;
    anims = anims.filter(a => { a.t = Math.min(1, a.t + dt * (calm ? 60 : 2.6)); const k = a.t * a.t * (3 - 2 * a.t); a.o.position.lerpVectors(a.from, a.to, k); a.o.position.y += Math.sin(Math.PI * k) * a.hop; if (a.t >= 1 && a.gone) scene.remove(a.o); if (a.t >= 1 && a.land !== undefined && !a.done) { a.done = 1; ripple(a.land, code2color(a.o), 1); if (a.cap) sparks(a.land); } return a.t < 1; });
    for (let k = fx.length - 1; k >= 0; k--) { const m = fx[k], d = m.userData; d.t += dt; if (d.spark) { m.position.x += d.vx * dt; m.position.z += d.vz * dt; d.vy -= 9 * dt; m.position.y = Math.max(.05, m.position.y + d.vy * dt); m.material.opacity = Math.max(0, 1 - d.t / .8); if (d.t > .8) { scene.remove(m); fx.splice(k, 1); } } else { const q = Math.min(1, d.t / .6); m.scale.setScalar(1 + q * 2.4 * d.size); m.material.opacity = .8 * (1 - q); if (q >= 1) { scene.remove(m); fx.splice(k, 1); } } }
    for (let i = 0; i < 64; i++) { const o = live[i]; if (o && !anims.some(a => a.o === o)) o.position.y += ((i === selected ? .28 : 0) - o.position.y) * Math.min(1, dt * 12); }
    for (const m of marks) if (m.userData.pulse && !calm) m.scale.setScalar(1 + Math.sin(now / 180) * .08);
    focusT += ((focusOn ? 1 : 0) - focusT) * Math.min(1, dt * (calm ? 60 : 2.4)); place(); renderer.render(scene, camera);
  })(before);
  return { destroy() { alive = false; try { renderer.dispose(); } catch (e) {} canvas.remove(); }, update, focus(on) { focusOn = !!on; }, resetView() { azimuth = flipped ? Math.PI : 0; elevation = host.dataset.fill && host.clientWidth < host.clientHeight ? .98 : .86; dist = 15; }, topView() { elevation = 1.45; azimuth = flipped ? Math.PI : 0; }, resize,
    project(sq) { place(); camera.updateMatrixWorld(); const v = pos(sq).project(camera), q = canvas.getBoundingClientRect(); return [q.left + (v.x + 1) / 2 * q.width, q.top + (1 - v.y) / 2 * q.height]; } };
}
window.Board3D = { create };
})();
