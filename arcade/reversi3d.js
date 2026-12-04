/* 3D Reversi: a felt board in a wooden frame, two-faced discs that really flip over, glowing move hints, free orbit camera.
   Same small interface as Board3D / Four3D: create(host, onSquare, opts) -> { update, resize, resetView, topView, destroy }. Needs three.js. */
(function () {
'use strict';
const N = 8, GOLD = 0xc98a12, RED = 0x9a0f22, DISC_Y = .09;
const sx = i => (i & 7) - 3.5, sz = i => (i >> 3) - 3.5;
function create(host, onSquare, opts) {
  const T = window.THREE; if (!T) return null; opts = opts || {}; const low = !!opts.low; let alive = true;
  let renderer; for (const o of [{ antialias: !low, alpha: true }, { antialias: false, alpha: true }, { antialias: false }]) { try { renderer = new T.WebGLRenderer(o); break; } catch (e) { renderer = null; } } if (!renderer) return null;
  if (!renderer.getContext() || renderer.getContext().isContextLost()) return null;
  renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = !low; renderer.shadowMap.type = T.PCFSoftShadowMap;
  
  const canvas = renderer.domElement; canvas.setAttribute('aria-label', '3D Reversi board. Use the 2D view for keyboard play.'); host.appendChild(canvas);
  let lostTimer = 0;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); clearTimeout(lostTimer); lostTimer = setTimeout(() => { if (alive && opts.onLost) opts.onLost(); }, 4000); });
  canvas.addEventListener('webglcontextrestored', () => clearTimeout(lostTimer));
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(34, 1.2, .1, 120);
  const S = window.Studio; if (!S) return null; S.setup(T, renderer, scene, { low, range: 8, exposure: .76, key: .85, fill: .14, rim: .38, poolY: -.52 });

  const lin = h => new T.Color(h).convertSRGBToLinear();      /* r128 does not convert hex colours itself, so without this everything looks washed out */
  /* board: frame, felt, thin grid lines, little corner studs */
  const wood = new T.MeshStandardMaterial({ map: S.wood(T, renderer, '#4a2412', '#150804', 47), roughness: .5, metalness: 0, envMapIntensity: .45 }), felt = new T.MeshStandardMaterial({ map: S.velvet(T, renderer, '#0e6a3a', 5), roughness: 1, metalness: 0, envMapIntensity: .1 }), line = new T.MeshStandardMaterial({ color: lin(0x0a3b21), roughness: 1 }), gold = S.brass(T);
  const frame = new T.Mesh(new T.BoxGeometry(9.7, .5, 9.7), wood); frame.position.y = -.27; frame.castShadow = frame.receiveShadow = true; scene.add(frame);
  const top = new T.Mesh(new T.BoxGeometry(8, .08, 8), felt); top.position.y = -.04; top.receiveShadow = true; scene.add(top);
  const inlay = new T.Mesh(new T.BoxGeometry(8.3, .05, 8.3), gold); inlay.position.y = -.07; scene.add(inlay);
  const edge = new T.Mesh(new T.BoxGeometry(9.8, .07, 9.8), gold); edge.position.y = -.5; scene.add(edge);
  for (let k = 0; k <= N; k++) { const a = new T.Mesh(new T.BoxGeometry(8, .02, .03), line), b = new T.Mesh(new T.BoxGeometry(.03, .02, 8), line); a.position.set(0, 0, k - 4); b.position.set(k - 4, 0, 0); scene.add(a, b); }
  for (const x of [-2, 2]) for (const z of [-2, 2]) { const s = new T.Mesh(new T.CylinderGeometry(.07, .07, .03, 16), line); s.position.set(x, .01, z); scene.add(s); }
  const ground = new T.Mesh(new T.CylinderGeometry(12, 12.4, .3, 72), S.table(T, renderer)); ground.position.y = -.69; ground.receiveShadow = true; scene.add(ground);

  /* discs: gold on one face, red on the other, so a flip really turns it over */
  const sideMat = new T.MeshPhysicalMaterial({ color: lin(0x2a1a0c), roughness: .25, metalness: .6, clearcoat: 1 });
  const goldMat = new T.MeshPhysicalMaterial({ color: lin(GOLD), roughness: .4, metalness: .3, clearcoat: .15, clearcoatRoughness: .25, envMapIntensity: .3 }), redMat = new T.MeshPhysicalMaterial({ color: lin(RED), roughness: .4, metalness: 0, clearcoat: .15, clearcoatRoughness: .25, envMapIntensity: .3 });
  const discGeo = new T.CylinderGeometry(.4, .4, .16, low ? 32 : 56), mats = [sideMat, goldMat, redMat];
  function makeDisc(p) { const m = new T.Mesh(discGeo, mats); m.castShadow = true; m.rotation.x = p ? Math.PI : 0; m.userData = { p, rx: m.rotation.x }; return m; }
  const discs = new Array(64).fill(null), anim = [];

  /* markers */
  const hintMat = new T.MeshBasicMaterial({ color: 0x1fbf66, transparent: true, opacity: .8, depthWrite: false }), hintGeo = new T.RingGeometry(.12, .2, 28);
  const hintMeshes = new Array(64).fill(null);
  for (let i = 0; i < 64; i++) { const h = new T.Mesh(hintGeo, hintMat); h.rotation.x = -Math.PI / 2; h.position.set(sx(i), .03, sz(i)); h.visible = false; scene.add(h); hintMeshes[i] = h; }
  const hoverMark = new T.Mesh(new T.PlaneGeometry(.94, .94), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .22, depthWrite: false })); hoverMark.rotation.x = -Math.PI / 2; hoverMark.position.y = .025; hoverMark.visible = false; scene.add(hoverMark);
  const lastRing = new T.Mesh(new T.RingGeometry(.43, .5, 48), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false })); lastRing.rotation.x = -Math.PI / 2; lastRing.visible = false; scene.add(lastRing);

  let wasFill = false, canPlay = false, hints = [], lastSq = -1, hover = -1, azimuth = 0, elevation = .95, dist = 13, turn = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function update(v) {
    canPlay = !!v.canPlay; hints = v.hints || []; lastSq = v.last === undefined ? -1 : v.last; turn = v.turn || 0;
    const lr = lastSq >= 0 ? lastSq >> 3 : 0, lc = lastSq >= 0 ? lastSq & 7 : 0;
    for (let i = 0; i < 64; i++) {
      const want = v.b[i], have = discs[i];
      if (want < 0) { if (have) { scene.remove(have); discs[i] = null; } continue; }
      if (!have) { const d = makeDisc(want); d.position.set(sx(i), DISC_Y, sz(i)); scene.add(d); discs[i] = d;
        if (!v.jump && !calm && i === lastSq) { d.position.y = 2.6; anim.push({ o: d, kind: 'drop', t: 0 }); } }
      else if (have.userData.p !== want) {
        have.userData.p = want; const to = want ? Math.PI : 0;
        if (v.jump || calm) { have.rotation.x = have.userData.rx = to; }
        else { const delay = lastSq >= 0 ? Math.max(Math.abs((i >> 3) - lr), Math.abs((i & 7) - lc)) * .09 : 0; anim.push({ o: have, kind: 'flip', t: -delay, from: have.userData.rx, to }); }
      }
    }
  }

  let sized = ''; function resize() { const w = host.clientWidth; if (!w) return; const h = host.dataset.fill ? Math.round(host.clientHeight) : Math.round(Math.min(w * .82, innerHeight * .8)); if (!h) return; if (w + 'x' + h === sized) return; sized = w + 'x' + h; renderer.setPixelRatio(low ? 1 : Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (w * h))))); renderer.setSize(w, h); const fl = !!host.dataset.fill; if (fl !== wasFill) { wasFill = fl; elevation = fl && w < h ? 1.15 : .95; dist = 13; } camera.aspect = w / h; camera.fov = w / h < 1.1 ? 42 : 34; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(host);

  /* drag to orbit, wheel / pinch to zoom, tap a square to play */
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3(), points = new Map(); let moved = 0, pinch = 0;
  function squareAt(e) { const q = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - q.left) / q.width * 2 - 1, y: -(e.clientY - q.top) / q.height * 2 + 1 }, camera); if (!ray.ray.intersectPlane(plane, hit)) return -1; const c = Math.floor(hit.x + 4), r = Math.floor(hit.z + 4); return c >= 0 && c < 8 && r >= 0 && r < 8 ? r * 8 + c : -1; }
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch (x) {} points.set(e.pointerId, [e.clientX, e.clientY]); if (points.size === 1) moved = 0; pinch = 0; });
  canvas.addEventListener('pointermove', e => {
    const p = points.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') hover = squareAt(e); return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; points.set(e.pointerId, [e.clientX, e.clientY]);
    if (points.size === 2) { const [a, b] = [...points.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) dist = Math.min(24, Math.max(8, dist * pinch / d)); pinch = d; moved = 99; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { hover = -1; azimuth -= dx * .008; elevation = Math.min(1.5, Math.max(.3, elevation + dy * .006)); }
  });
  canvas.addEventListener('pointercancel', e => { points.delete(e.pointerId); hover = -1; });
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hover = -1; });
  canvas.addEventListener('pointerup', e => { points.delete(e.pointerId); if (moved > 6 || points.size) return; const s = squareAt(e); if (s >= 0) onSquare(s); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); dist = Math.min(24, Math.max(8, dist + e.deltaY * .012)); }, { passive: false });

  let before = performance.now();
  (function frame(now) {
    if (!alive) return; requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (now - before) / 1000) || 0); before = now || before; if (!host.getClientRects().length) return;
    for (let k = anim.length - 1; k >= 0; k--) { const a = anim[k]; a.t += dt;
      if (a.kind === 'drop') { a.o.position.y = Math.max(DISC_Y, 2.6 - a.t * a.t * 38); if (a.o.position.y <= DISC_Y) { a.o.position.y = DISC_Y; anim.splice(k, 1); } }
      else if (a.t >= 0) { const q = Math.min(1, a.t / .6), e = q < .5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
        a.o.rotation.x = a.from + (a.to - a.from) * e; a.o.position.y = DISC_Y + Math.sin(q * Math.PI) * 1.1; if (q >= 1) { a.o.rotation.x = a.o.userData.rx = a.to; a.o.position.y = DISC_Y; anim.splice(k, 1); } } }
    const pulse = .5 + .5 * Math.sin(now / 240);
    for (let i = 0; i < 64; i++) { const h = hintMeshes[i], on = canPlay && hints.includes(i); h.visible = on; if (on) h.scale.setScalar(1 + pulse * .35); }
    hoverMark.visible = canPlay && hover >= 0 && hints.includes(hover); if (hoverMark.visible) hoverMark.position.set(sx(hover), .025, sz(hover));
    lastRing.visible = lastSq >= 0 && !!discs[lastSq] && !anim.length; if (lastRing.visible) { lastRing.position.set(sx(lastSq), .2, sz(lastSq)); lastRing.material.opacity = .45 + pulse * .4; }
    const fit = Math.max(1, (host.dataset.fill ? 4.35 : 5.6) / (camera.aspect * Math.tan(camera.fov * Math.PI / 360)) / 13), tv = Math.tan(camera.fov * Math.PI / 360), D = Math.max(dist * fit, (5.0 * Math.sin(elevation) + .8 * Math.cos(elevation)) * (host.dataset.fill ? 1.12 : 1.32) / tv * (dist / 13)), r = D * Math.cos(elevation);   /* fit the height too, for short landscape screens */
    camera.position.set(Math.sin(azimuth) * r, Math.sin(elevation) * D, Math.cos(azimuth) * r); camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  })(before);
  return { destroy() { alive = false; try { renderer.dispose(); } catch (e) {} canvas.remove(); }, update, resize, resetView() { azimuth = 0; elevation = host.dataset.fill && host.clientWidth < host.clientHeight ? 1.15 : .95; dist = 13; }, topView() { azimuth = 0; elevation = 1.5; dist = 12; } };
}
window.Reversi3D = { create };
})();
