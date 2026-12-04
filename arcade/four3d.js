/* 3D Four in a Row: an upright board with real holes, discs that drop and bounce, a glowing winning line.
   Same small interface as Board3D: create(host, onSquare, opts) -> { update, resize, resetView, topView, destroy }. Needs three.js. */
(function () {
'use strict';
const COLS = 7, ROWS = 6, GOLD = 0xffc83d, RED = 0xd9381f, BASE = .4;
const cx = c => c - 3, cy = r => BASE + (ROWS - 1 - r) + .5;      // r = 0 is the top row, like the flat board
function create(host, onSquare, opts) {
  const T = window.THREE; if (!T) return null; opts = opts || {}; const low = !!opts.low; let alive = true;
  let renderer; for (const o of [{ antialias: !low, alpha: true }, { antialias: false, alpha: true }, { antialias: false }]) { try { renderer = new T.WebGLRenderer(o); break; } catch (e) { renderer = null; } } if (!renderer) return null;   /* if one setting is refused, try plainer ones before giving up on 3D */
  if (!renderer.getContext() || renderer.getContext().isContextLost()) return null;
  renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = !low; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .78;
  const canvas = renderer.domElement; canvas.setAttribute('aria-label', '3D Four in a Row board. Use the 2D view for keyboard play.'); host.appendChild(canvas);
  let lostTimer = 0;      /* a lost context usually comes back by itself: only give up on 3D if it does not */
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); clearTimeout(lostTimer); lostTimer = setTimeout(() => { if (alive && opts.onLost) opts.onLost(); }, 4000); });
  canvas.addEventListener('webglcontextrestored', () => clearTimeout(lostTimer));
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1.2, .1, 120);
  scene.add(new T.HemisphereLight(0xfff1dd, 0x2a1008, .45));
  const sun = new T.DirectionalLight(0xffd9a8, .95); sun.position.set(-5, 11, 9); sun.castShadow = !low; sun.shadow.mapSize.set(matchMedia('(pointer: coarse)').matches ? 1024 : 2048, matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 10, bottom: -3, near: 1, far: 40 }); sun.shadow.bias = -.0004; scene.add(sun);
  const rim = new T.DirectionalLight(0xff7a3d, .5); rim.position.set(7, 5, -8); scene.add(rim);

  /* the board: a front plate with 42 round holes, a back plate, two posts and a base */
  const wood = new T.MeshStandardMaterial({ color: 0x2457b8, roughness: .3, metalness: .15 }), dark = new T.MeshStandardMaterial({ color: 0x0f1f45, roughness: .5 });
  const shape = new T.Shape(); shape.moveTo(-3.62, -.12); shape.lineTo(3.62, -.12); shape.lineTo(3.62, 6.12); shape.lineTo(-3.62, 6.12); shape.closePath();
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const h = new T.Path(); h.absarc(cx(c), ROWS - 1 - r + .5, .45, 0, Math.PI * 2, true); shape.holes.push(h); }
  const frontGeo = new T.ExtrudeGeometry(shape, { depth: .2, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 3, curveSegments: low ? 20 : 40 });
  const front = new T.Mesh(frontGeo, wood); front.position.set(0, BASE, .16); front.castShadow = front.receiveShadow = true; scene.add(front);
  const back = new T.Mesh(new T.BoxGeometry(7.3, 6.3, .16), dark); back.position.set(0, BASE + 3, -.23); back.receiveShadow = true; scene.add(back);
  for (const s of [-1, 1]) { const post = new T.Mesh(new T.BoxGeometry(.3, 6.7, .66), wood); post.position.set(s * 3.78, BASE + 2.95, -.02); post.castShadow = post.receiveShadow = true; scene.add(post);
    const foot = new T.Mesh(new T.BoxGeometry(.5, .4, 1.9), wood); foot.position.set(s * 3.78, .2, 0); foot.castShadow = foot.receiveShadow = true; scene.add(foot); }
  const bar = new T.Mesh(new T.BoxGeometry(7.6, .4, 1.3), wood); bar.position.set(0, .2, 0); bar.castShadow = bar.receiveShadow = true; scene.add(bar);
  const ground = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: .35 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  /* discs: a coin with a raised rim and a stamped centre */
  const discGeo = new T.CylinderGeometry(.41, .41, .26, low ? 32 : 56), faceGeo = new T.CylinderGeometry(.27, .27, .29, low ? 24 : 40), rimGeo = new T.TorusGeometry(.37, .035, 10, low ? 32 : 56);
  const mats = [GOLD, RED].map(c => ({ body: new T.MeshStandardMaterial({ color: c, roughness: .25, metalness: .25 }), face: new T.MeshStandardMaterial({ color: new T.Color(c).multiplyScalar(.82), roughness: .3, metalness: .2, emissive: 0x000000 }) }));
  function makeDisc(p) {
    const g = new T.Group(), m = mats[p], body = new T.Mesh(discGeo, m.body), face = new T.Mesh(faceGeo, m.face);
    body.rotation.x = face.rotation.x = Math.PI / 2; body.castShadow = true; g.add(body, face);
    for (const z of [.135, -.135]) { const ring = new T.Mesh(rimGeo, m.body); ring.position.z = z; g.add(ring); }
    g.userData = { p, face: face.material }; return g;
  }
  /* things that animate: falling discs, landing rings, sparks */
  const discs = new Array(COLS * ROWS).fill(null), falling = [], fx = [];
  const ringGeo = new T.RingGeometry(.4, .5, 40);
  function landRing(x, y, color) { const m = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false })); m.position.set(x, y, .32); m.userData = { t: 0 }; scene.add(m); fx.push(m);
    for (let k = 0; k < 8; k++) { const s = new T.Mesh(new T.SphereGeometry(.05, 8, 6), new T.MeshBasicMaterial({ color, transparent: true })), a = k / 8 * 6.283; s.position.set(x, y, .35); s.userData = { t: 0, spark: true, vx: Math.cos(a) * (1 + Math.random()), vy: Math.sin(a) * (1 + Math.random()) + 1.2 }; scene.add(s); fx.push(s); } }

  /* markers: the hover ghost above a column and the green hint arrow */
  const ghost = makeDisc(0); ghost.visible = false; ghost.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .55; } }); ghost.castShadow = false; scene.add(ghost);
  const arrow = new T.Mesh(new T.ConeGeometry(.28, .5, 24), new T.MeshBasicMaterial({ color: 0x1fbf66 })); arrow.rotation.x = Math.PI; arrow.visible = false; scene.add(arrow);
  const lastRing = new T.Mesh(new T.RingGeometry(.43, .52, 48), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false })); lastRing.visible = false; scene.add(lastRing);

  let turn = 0, canPlay = false, hover = -1, hint = -1, win = null, lastSq = -1, azimuth = 0, elevation = .3, dist = 14.2, seenKey = '';
  function update(v) {
    turn = v.turn; canPlay = !!v.canPlay; hint = v.hint === undefined ? -1 : v.hint; win = v.win || null; lastSq = v.last === undefined ? -1 : v.last;
    for (let i = 0; i < COLS * ROWS; i++) {
      const want = v.b[i], have = discs[i];
      if (have && have.userData.p !== want) { scene.remove(have); discs[i] = null; falling.splice(0, falling.length, ...falling.filter(f => f.o !== have)); }
      if (want >= 0 && !discs[i]) {
        const d = makeDisc(want), c = i % COLS, r = Math.floor(i / COLS); d.position.set(cx(c), cy(r), 0); d.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(d); discs[i] = d; d.userData.idx = i;
        if (!v.jump && i === lastSq) { d.position.y = 8.2; falling.push({ o: d, y: 8.2, vy: 0, to: cy(r), bounces: 0, x: cx(c), p: want }); }
      } else if (want < 0 && discs[i]) { scene.remove(discs[i]); discs[i] = null; }
    }
    const key = (win || []).join(); if (key !== seenKey) seenKey = key;
  }

  let sized = ''; function resize() { const w = host.clientWidth; if (!w) return; const h = host.dataset.fill ? Math.round(host.clientHeight) : Math.round(Math.min(w * .82, innerHeight * .8)); if (!h) return; if (w + 'x' + h === sized) return; sized = w + 'x' + h; renderer.setPixelRatio(low ? 1 : Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (w * h))))); renderer.setSize(w, h);   /* a pixel budget keeps phones from running out of graphics memory */ camera.aspect = w / h; camera.fov = w / h < 1.1 ? 42 : 34; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(host);

  /* drag to turn (kept to the front half so the back plate never hides the game), pinch or wheel to zoom, tap a column to drop */
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 0, 1), 0), hit = new T.Vector3(), points = new Map(); let moved = 0, pinch = 0;
  function columnAt(e) { const q = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - q.left) / q.width * 2 - 1, y: -(e.clientY - q.top) / q.height * 2 + 1 }, camera); if (!ray.ray.intersectPlane(plane, hit)) return -1; const c = Math.round(hit.x + 3); return c >= 0 && c < COLS && Math.abs(hit.x) < 4.2 ? c : -1; }
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch (x) {} points.set(e.pointerId, [e.clientX, e.clientY]); if (points.size === 1) { moved = 0; if (e.pointerType !== 'mouse') hover = columnAt(e); } pinch = 0; });
  canvas.addEventListener('pointermove', e => {
    const p = points.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') hover = columnAt(e); return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; points.set(e.pointerId, [e.clientX, e.clientY]);
    if (points.size === 2) { const [a, b] = [...points.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) dist = Math.min(24, Math.max(8, dist * pinch / d)); pinch = d; moved = 99; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) { hover = -1; azimuth = Math.min(1.25, Math.max(-1.25, azimuth - dx * .008)); elevation = Math.min(1.2, Math.max(.05, elevation + dy * .006)); }
  });
  canvas.addEventListener('pointercancel', e => { points.delete(e.pointerId); hover = -1; });
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hover = -1; });
  canvas.addEventListener('pointerup', e => { points.delete(e.pointerId); if (moved > 8 || points.size) { hover = -1; return; } const c = columnAt(e); if (e.pointerType !== 'mouse') hover = -1; if (c >= 0) onSquare(c); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); dist = Math.min(24, Math.max(8, dist + e.deltaY * .012)); }, { passive: false });

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let before = performance.now();
  (function frame(now) {
    if (!alive) return; requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (now - before) / 1000) || 0); before = now || before; if (!host.getClientRects().length) return;
    for (let k = falling.length - 1; k >= 0; k--) { const f = falling[k];
      if (calm) { f.o.position.y = f.to; falling.splice(k, 1); continue; }
      f.vy -= 38 * dt; f.y += f.vy * dt;
      if (f.y <= f.to) { f.y = f.to; if (f.bounces < 2 && Math.abs(f.vy) > 3) { f.vy = -f.vy * (f.bounces ? .25 : .38); f.bounces++; if (f.bounces === 1) landRing(f.x, f.to, f.p ? RED : GOLD); } else { f.o.position.y = f.to; falling.splice(k, 1); continue; } }
      f.o.position.y = f.y; }
    for (let k = fx.length - 1; k >= 0; k--) { const m = fx[k], d = m.userData; d.t += dt;
      if (d.spark) { m.position.x += d.vx * dt; m.position.y += d.vy * dt; d.vy -= 6 * dt; m.material.opacity = Math.max(0, 1 - d.t / .7); if (d.t > .7) { scene.remove(m); fx.splice(k, 1); } }
      else { const q = Math.min(1, d.t / .6); m.scale.setScalar(1 + q * 1.6); m.material.opacity = .9 * (1 - q); if (q >= 1) { scene.remove(m); fx.splice(k, 1); } } }
    /* winning four pulse; everything else rests */
    const pulse = .5 + .5 * Math.sin(now / 160);
    for (let i = 0; i < discs.length; i++) { const d = discs[i]; if (!d) continue; const on = win && win.includes(i) && !calm;
      d.userData.face.emissive.setHex(on ? (d.userData.p ? 0xff5a2d : 0xffb000) : 0x000000); d.userData.face.emissiveIntensity = on ? .3 + pulse * .9 : 0; d.scale.setScalar(on ? 1 + pulse * .1 : 1); }
    ghost.visible = canPlay && hover >= 0 && !win; if (ghost.visible) { ghost.position.set(cx(hover), 7.1 + Math.sin(now / 240) * .08, 0); const col = turn ? RED : GOLD; ghost.traverse(o => { if (o.isMesh) o.material.color.setHex(col); }); }
    arrow.visible = hint >= 0 && canPlay && !win; if (arrow.visible) { arrow.position.set(cx(hint), 7.2 + Math.abs(Math.sin(now / 260)) * .35, 0); }
    lastRing.visible = lastSq >= 0 && !!discs[lastSq] && !falling.length; if (lastRing.visible) { lastRing.position.set(cx(lastSq % COLS), cy(Math.floor(lastSq / COLS)), .32); lastRing.material.opacity = .45 + pulse * .4; }
    const fit = Math.max(1, 4.9 / (camera.aspect * Math.tan(camera.fov * Math.PI / 360)) / 14.2), tv = Math.tan(camera.fov * Math.PI / 360), D = Math.max(dist * fit, (4.5 * Math.cos(elevation) + 1.2 * Math.sin(elevation)) * 1.12 / tv * (dist / 14.2)), r = D * Math.cos(elevation);   /* fit the height too, for short landscape screens */
    camera.position.set(Math.sin(azimuth) * r, 3.6 + Math.sin(elevation) * D, Math.cos(azimuth) * r); camera.lookAt(0, 3.75, 0);
    renderer.render(scene, camera);
  })(before);
  return { destroy() { alive = false; try { renderer.dispose(); } catch (e) {} canvas.remove(); }, update, resize, resetView() { azimuth = 0; elevation = .3; dist = 14.2; }, topView() { azimuth = 0; elevation = 1.15; dist = 14; } };
}
window.Four3D = { create };
})();
