/* 3D Ludo table: painted board, turned pawns, a tumbling die and name badges. Needs three.js. */
(function () {
'use strict';
const TRACK = [[0,4],[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[4,0],[5,0],[6,0],[6,1],[6,2],[6,3],[6,4],[7,4],[8,4],[9,4],[10,4],[10,5],[10,6],[9,6],[8,6],[7,6],[6,6],[6,7],[6,8],[6,9],[6,10],[5,10],[4,10],[4,9],[4,8],[4,7],[4,6],[3,6],[2,6],[1,6],[0,6],[0,5]];
const HOME = [[[1,5],[2,5],[3,5],[4,5]], [[5,1],[5,2],[5,3],[5,4]], [[9,5],[8,5],[7,5],[6,5]], [[5,9],[5,8],[5,7],[5,6]]];
const CORNER = [[0,0],[9,0],[9,9],[0,9]], START = [0,10,20,30];
const cell = (p, i, prog) => prog < 0 ? [CORNER[p][0] + (i % 2), CORNER[p][1] + (i >> 1)] : prog >= 40 ? HOME[p][prog - 40] : TRACK[(START[p] + prog) % 40];
/* which yard slot each pawn sits in while at home: players can rearrange them, and the arrangement stays */
const slots = [[0,1,2,3],[0,1,2,3],[0,1,2,3],[0,1,2,3]];
try { const s = JSON.parse(localStorage.getItem('ludo.slots') || 'null'); if (Array.isArray(s) && s.length === 4 && s.every(a => Array.isArray(a) && a.length === 4 && [0,1,2,3].every(k => a.includes(k)))) s.forEach((a, p) => a.forEach((k, i) => { slots[p][i] = k; })); } catch (e) {}
const saveSlots = () => { try { localStorage.setItem('ludo.slots', JSON.stringify(slots)); } catch (e) {} };
const cellOf = (p, i, prog) => cell(p, prog < 0 ? slots[p][i] : i, prog);
function create(host, onPawn, onDie, onStep, opts) {
  const T = window.THREE; if (!T) return null; opts = opts || {}; const low = !!opts.low; let alive = true;
  let renderer; for (const o of [{ antialias: !low, alpha: true }, { antialias: false, alpha: true }, { antialias: false }]) { try { renderer = new T.WebGLRenderer(o); break; } catch (e) { renderer = null; } } if (!renderer) return null;   /* if one setting is refused, try plainer ones before giving up on 3D */
  if (!renderer.getContext() || renderer.getContext().isContextLost()) return null;
  renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = !low; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.outputEncoding = T.sRGBEncoding;
  const canvas = renderer.domElement; canvas.setAttribute('aria-label', '3D Ludo board'); host.appendChild(canvas);
  let lostTimer = 0;      /* a lost context usually comes back by itself: only give up on 3D if it does not */
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); clearTimeout(lostTimer); lostTimer = setTimeout(() => { if (alive && opts.onLost) opts.onLost(); }, 4000); });
  canvas.addEventListener('webglcontextrestored', () => clearTimeout(lostTimer));
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1.2, .1, 120);
  const S = window.Studio; if (!S) return null; S.setup(T, renderer, scene, { low, range: 8.5, exposure: .92, key: .95, fill: .2, rim: .4, poolY: -.52, poolRadius: 13 });
  const at = c => new T.Vector3(c[0] - 5, 0, c[1] - 5);
  const shadowed = m => { m.castShadow = m.receiveShadow = true; return m; };

  /* board painted on a canvas so it follows the chosen colours */
  const paint = document.createElement('canvas'); paint.width = paint.height = 2200; const tex = new T.CanvasTexture(paint); tex.encoding = T.sRGBEncoding; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  function paintBoard(colors, wood) {
    const g = paint.getContext('2d'), U = 100, mid = v => v * U + U / 2; g.setTransform(2, 0, 0, 2, 0, 0);
    g.fillStyle = wood; g.fillRect(0, 0, 1100, 1100);
    const shine = g.createRadialGradient(550, 550, 100, 550, 550, 780); shine.addColorStop(0, '#ffffff55'); shine.addColorStop(1, '#00000022'); g.fillStyle = shine; g.fillRect(0, 0, 1100, 1100);
    g.strokeStyle = '#3a1c1066'; g.lineWidth = 8; g.beginPath(); TRACK.forEach((c, k) => g[k ? 'lineTo' : 'moveTo'](mid(c[0]), mid(c[1]))); g.closePath(); g.stroke();
    const dot = (c, fill, r) => { g.beginPath(); g.arc(mid(c[0]), mid(c[1]), r || 42, 0, 7); g.fillStyle = fill; g.shadowColor = '#0007'; g.shadowBlur = 10; g.shadowOffsetY = 4; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 5; g.strokeStyle = '#3a1c10'; g.stroke(); };
    CORNER.forEach((c, p) => { g.fillStyle = colors[p] + 'cc'; g.beginPath(); g.arc((c[0] + 1) * U, (c[1] + 1) * U, 98, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#3a1c10'; g.stroke(); g.fillStyle = '#00000038'; g.beginPath(); g.arc((c[0] + 1) * U, (c[1] + 1) * U, 78, 0, 7); g.fill(); for (let i = 0; i < 4; i++) dot([c[0] + (i % 2), c[1] + (i >> 1)], colors[p]); });
    TRACK.forEach((c, k) => { const p = START.indexOf(k); dot(c, p >= 0 ? colors[p] : '#fffaf0'); if (p >= 0) { g.fillStyle = '#fff'; g.font = '700 56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(['▶', '▼', '◀', '▲'][p], mid(c[0]), mid(c[1]) + 3); } });
    HOME.forEach((list, p) => list.forEach(c => dot(c, colors[p], 34)));
    g.fillStyle = '#3a1c10'; g.font = '700 110px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', 550, 558);
    tex.needsUpdate = true;
  }
  const frameMat = S.polished(T, S.wood(T, renderer, '#5a2d17', '#1b0a04', 47), .3), gold = S.brass(T);
  const frame = shadowed(new T.Mesh(new T.BoxGeometry(11.8, .45, 11.8), frameMat)); frame.position.y = -.28; scene.add(frame);
  const edge = new T.Mesh(new T.BoxGeometry(11.9, .07, 11.9), gold); edge.position.y = -.5; scene.add(edge);
  const table = new T.Mesh(new T.CylinderGeometry(13.5, 13.9, .3, 72), S.table(T, renderer)); table.position.y = -.68; table.receiveShadow = true; scene.add(table);
  const top = new T.Mesh(new T.PlaneGeometry(11, 11), new T.MeshPhysicalMaterial({ map: tex, roughness: .4, clearcoat: .6, clearcoatRoughness: .15, envMapIntensity: .6 })); top.rotation.x = -Math.PI / 2; top.position.y = -.048; top.receiveShadow = true; scene.add(top);

  /* pawns */
  const body = new T.LatheGeometry([[0,0],[.33,0],[.34,.07],[.24,.13],[.13,.42],[.1,.5],[.17,.55],[0,.57]].map(p => new T.Vector2(p[0], p[1])), 32), head = new T.SphereGeometry(.19, 28, 20), halo = new T.RingGeometry(.4, .52, 40);
  const hitGeo = new T.CylinderGeometry(.62, .62, 1.3, 12), hitMat = new T.MeshBasicMaterial({ visible: false });
  const pawns = [0,1,2,3].map(p => [0,1,2,3].map(i => {
    const material = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .36, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.2 }), g = new T.Group();   /* moulded plastic with a glossy lacquer, not metal */
    const bm = shadowed(new T.Mesh(body, material)); bm.scale.setScalar(1.14); g.add(bm); const h = shadowed(new T.Mesh(head, material)); h.scale.setScalar(1.14); h.position.y = .68 * 1.14; g.add(h);
    const ring = new T.Mesh(halo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .95, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .02; ring.visible = false; g.add(ring);
    const hit = new T.Mesh(hitGeo, hitMat); hit.position.y = .6; g.add(hit);   /* an invisible, generous target so a fingertip finds the pawn */
    g.userData = { p, i, material, ring, prog: -1, queue: [], t: 0 }; g.position.copy(at(cellOf(p, i, -1))); scene.add(g); return g;
  }));

  /* die: rounded cube with painted pips */
  const FACE = [3, 4, 1, 6, 2, 5];                 // box face order +x -x +y -y +z -z
  const PIPS = { 1: [4], 2: [0,8], 3: [0,4,8], 4: [0,2,6,8], 5: [0,2,4,6,8], 6: [0,2,3,5,6,8] };
  function faceTex(v, bg, pip) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(90, 80, 20, 128, 128, 210); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.35, bg); gr.addColorStop(1, bg); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.lineWidth = 22; g.strokeStyle = '#7a4a1f'; g.strokeRect(0, 0, 256, 256); g.lineWidth = 6; g.strokeStyle = '#d9a441'; g.strokeRect(16, 16, 224, 224);
    for (const k of PIPS[v]) { const x = 64 + (k % 3) * 64, y = 64 + Math.floor(k / 3) * 64, d = g.createRadialGradient(x, y + 5, 2, x, y, 27); d.addColorStop(0, pip); d.addColorStop(.75, pip); d.addColorStop(1, '#00000088'); g.fillStyle = d; g.beginPath(); g.arc(x, y, v === 1 ? 34 : 25, 0, 7); g.fill(); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; }
  const dieGeo = new T.BoxGeometry(1.15, 1.15, 1.15, 12, 12, 12);
  { const a = dieGeo.attributes.position, v = new T.Vector3(), inner = new T.Vector3(), R = .2, h = .575 - R; for (let k = 0; k < a.count; k++) { v.fromBufferAttribute(a, k); inner.set(Math.max(-h, Math.min(h, v.x)), Math.max(-h, Math.min(h, v.y)), Math.max(-h, Math.min(h, v.z))); v.sub(inner).normalize().multiplyScalar(R).add(inner); a.setXYZ(k, v.x, v.y, v.z); } dieGeo.computeVertexNormals(); }
  const die = shadowed(new T.Mesh(dieGeo, FACE.map(() => new T.MeshPhysicalMaterial({ roughness: .3, metalness: 0, clearcoat: .8, clearcoatRoughness: .12, envMapIntensity: .3 })))); die.position.set(2.2, .55, 3.4); die.userData.die = true; scene.add(die);
  function dieColors(bg, pip) { die.material.forEach((m, k) => { if (m.map) m.map.dispose(); m.map = faceTex(FACE[k], bg, pip); m.needsUpdate = true; }); }
  const NORMAL = { 3: [1,0,0], 4: [-1,0,0], 1: [0,1,0], 6: [0,-1,0], 2: [0,0,1], 5: [0,0,-1] };
  let spin = null;
  function throwDie(value) {
    const up = new T.Quaternion().setFromUnitVectors(new T.Vector3(...NORMAL[value]), new T.Vector3(0, 1, 0));
    const end = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), (Math.random() - .5) * .9).multiply(up);
    spin = { t: 0, end, axis: new T.Vector3(Math.random() - .5, Math.random() * .4, Math.random() - .5).normalize() };
  }

  /* name badges are ordinary HTML laid over the canvas: nothing extra for the graphics card */
  host.style.position = 'relative';
  const badgeAt = [[-3.25, -6.3], [3.25, -6.3], [3.25, 6.5], [-3.25, 6.5]];
  const badges = [0,1,2,3].map(() => { const b = document.createElement('div'); b.className = 'badge3d'; b.style.cssText = 'position:absolute;left:0;top:0;display:none;align-items:center;gap:6px;padding:3px 12px 3px 4px;border-radius:99px;font:700 14px -apple-system,sans-serif;color:#fff;border:3px solid;pointer-events:none;white-space:nowrap;transform:translate(-50%,-50%);box-shadow:0 4px 12px #0008;max-width:160px'; host.appendChild(b); return b; });
  function badge(p, who, color, active, mine) {
    const b = badges[p]; if (!who) { b.style.display = 'none'; return; } b.style.display = 'flex';
    const key = who.name + '|' + who.avatar.length + '|' + color + '|' + active + '|' + mine; if (b.dataset.key === key) return; b.dataset.key = key;
    b.style.background = active ? color : '#160b0be8'; b.style.borderColor = active ? '#fff' : color; b.textContent = '';
    const face = document.createElement('span'); face.style.cssText = 'width:30px;height:30px;border-radius:50%;display:grid;place-items:center;overflow:hidden;font-size:20px;background:#ffffff30;flex:none';
    if (who.avatar.startsWith('data:image/jpeg;base64,')) { const im = new Image(); im.src = who.avatar; im.alt = ''; im.style.cssText = 'width:100%;height:100%;object-fit:cover'; face.appendChild(im); } else face.textContent = who.avatar;
    const name = document.createElement('span'); name.textContent = who.name.slice(0, 14); name.style.cssText = 'overflow:hidden;text-overflow:ellipsis'; b.append(face, name); if (mine) { const y = document.createElement('span'); y.textContent = active ? 'YOUR TURN' : 'YOU'; y.style.cssText = 'flex:none;font-size:11px;letter-spacing:.6px;padding:3px 8px;border-radius:99px;background:' + (active ? '#fff' : color) + ';color:' + (active ? '#160b0b' : '#fff') + ';border:2px solid ' + (active ? color : '#fff'); b.append(y); } b.style.animation = mine && active ? 'ludoyou .8s ease-in-out infinite alternate' : ''; b.style.fontSize = mine ? '16px' : '14px';
  }
  const pin = new T.Vector3();
  function placeBadges() { const w = canvas.clientWidth, h = canvas.clientHeight; badges.forEach((b, p) => { if (b.style.display === 'none') return; pin.set(badgeAt[p][0], .2, badgeAt[p][1]).project(camera); b.style.left = (pin.x + 1) / 2 * w + 'px'; b.style.top = (1 - pin.y) / 2 * h + 'px'; }); }

  /* landing ripples and little bursts, drawn as flat rings that grow and fade */
  const fx = [], v0colors = ['#e5482d', '#3d8bfd', '#2fae62', '#f2b21b'], rippleGeo = new T.RingGeometry(.3, .4, 40);
  function ripple(at3, color, size) { const m = new T.Mesh(rippleGeo, new T.MeshBasicMaterial({ color: new T.Color(color), transparent: true, opacity: .85, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(at3.x, .03, at3.z); m.userData = { t: 0, size }; scene.add(m); fx.push(m); }
  function burst(at3, color) { for (let k = 0; k < 10; k++) { const m = new T.Mesh(new T.SphereGeometry(.07, 8, 6), new T.MeshBasicMaterial({ color: new T.Color(color), transparent: true })); const a = k / 10 * 6.283; m.position.set(at3.x, .4, at3.z); m.userData = { t: 0, spark: true, vx: Math.cos(a) * (1.5 + Math.random()), vz: Math.sin(a) * (1.5 + Math.random()), vy: 3 + Math.random() * 2 }; scene.add(m); fx.push(m); } ripple(at3, color, 2.4); }
  /* screen colours look 'digital'; real board-game plastic is a little deeper and less neon */
  const TINT = [[1, 1.06], [.84, .9], [.96, 1], [.7, .82]];   /* each pawn of a colour is a slightly different strength: some bold, some softer */
  const plastic = (hex, i) => { const c = new T.Color(hex), hsl = { h: 0, s: 0, l: 0 }, t = TINT[i % 4]; c.getHSL(hsl); c.setHSL(hsl.h, Math.min(1, hsl.s * .8 * t[0]), Math.min(.64, hsl.l * .92 * t[1])); return c.convertSRGBToLinear(); };
  let fillMode = false, look = '', azimuth = 0, elevation = 1.0, dist = 18.5, style = 'hop', seen = 0;
  function update(v) {
    v.colors.forEach((c, k) => { v0colors[k] = c; }); const key = v.colors.join() + v.wood + v.dieBg + v.diePip;
    if (key !== look) { look = key; paintBoard(v.colors, v.wood); dieColors(v.dieBg, v.diePip); pawns.forEach((a, p) => a.forEach((g, i) => g.userData.material.color.copy(plastic(v.colors[p], i)))); }
    style = v.style;
    for (let p = 0; p < 4; p++) {
      badge(p, v.players[p], v.colors[p], v.turn === p, !!(v.mine && v.mine[p]));
      for (let i = 0; i < 4; i++) {
        const g = pawns[p][i], u = g.userData, prog = v.pieces[p][i]; g.visible = v.seats.includes(p);
        u.ring.visible = v.turn === p && v.can.includes(i);
        if (u.drag) continue;
        if (prog === u.prog) continue;
        const path = [];
        if (!v.jump && u.prog >= 0 && prog > u.prog) for (let k = u.prog + 1; k <= prog; k++) path.push({ to: at(cellOf(p, i, k)), hop: .55, speed: 5.5, step: true });
        else if (!v.jump && prog < 0) { burst(g.position, v.colors[p]); path.push({ to: at(cellOf(p, i, -1)), hop: 3.2, speed: 1.4, tumble: true }); }
        else path.push({ to: at(cellOf(p, i, prog)), hop: v.jump ? 0 : 1.4, speed: v.jump ? 100 : 2.4 });
        u.prog = prog; u.queue = path; u.t = 0; u.from = g.position.clone();
      }
    }
    if (v.rollSerial !== seen) { if (v.die && !v.jump) throwDie(v.die); else if (v.die) die.quaternion.setFromUnitVectors(new T.Vector3(...NORMAL[v.die]), new T.Vector3(0, 1, 0)); seen = v.rollSerial; }
  }
  let sized = ''; function resize() { const w = host.clientWidth; if (!w) return; const f = !!host.dataset.fill; if (f !== fillMode) { fillMode = f; azimuth = 0; elevation = f && w < innerHeight ? 1.45 : 1.0; dist = f && w < innerHeight ? 17 : 18.5; } const h = host.dataset.fill ? Math.round(host.clientHeight) : Math.round(Math.min(w * .86, innerHeight * .82)); if (!h) return; if (w + 'x' + h === sized) return; sized = w + 'x' + h; renderer.setPixelRatio(low ? 1 : Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (w * h))))); renderer.setSize(w, h);   /* a pixel budget keeps phones from running out of graphics memory */ camera.aspect = w / h; camera.fov = w / h < 1.1 ? 43 : 36; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(host);
  const ray = new T.Raycaster(), points = new Map(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0), spot = new T.Vector3(), proj = new T.Vector3(); let moved = 0, pinch = 0, drag = null;
  const aim = e => { const q = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - q.left) / q.width * 2 - 1, y: -(e.clientY - q.top) / q.height * 2 + 1 }, camera); return q; };
  const pawnAt = e => { aim(e); for (const hit of ray.intersectObjects(pawns.flat().filter(g => g.visible), true)) { let o = hit.object; while (o && o.userData.i === undefined) o = o.parent; if (o) return o; } return null; };
  const settle = (g, hop) => { const u = g.userData; u.from = g.position.clone(); u.t = 0; u.queue = [{ to: at(cellOf(u.p, u.i, -1)), hop, speed: 3.2 }]; };
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch (x) {} points.set(e.pointerId, [e.clientX, e.clientY]); if (points.size === 1) { moved = 0; const g = pawnAt(e); if (g && g.userData.prog < 0 && !g.userData.queue.length) drag = { g, x: e.clientX, y: e.clientY, on: false, id: e.pointerId }; } else if (drag) { if (drag.on) { drag.g.userData.drag = false; settle(drag.g, .3); } drag = null; } pinch = 0; });
  canvas.addEventListener('pointermove', e => { const q = points.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; points.set(e.pointerId, [e.clientX, e.clientY]);
    if (points.size === 2) { const [a, b] = [...points.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) dist = Math.min(28, Math.max(12, dist * pinch / d)); pinch = d; moved = 99; return; }
    moved += Math.abs(dx) + Math.abs(dy);
    if (drag && drag.id === e.pointerId) {   /* a pawn in its yard can be picked up and set down in another spot; it stays there until it leaves home */
      if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 9) { drag.on = true; drag.g.userData.drag = true; drag.g.userData.queue = []; canvas.style.cursor = 'grabbing'; }
      if (drag.on) { aim(e); if (ray.ray.intersectPlane(ground, spot)) { const u = drag.g.userData, c = at(CORNER[u.p]); drag.g.position.set(Math.max(c.x - .9, Math.min(c.x + 1.9, spot.x)), .55, Math.max(c.z - .9, Math.min(c.z + 1.9, spot.z))); } return; } }
    if (moved > 12) { azimuth -= dx * .008; elevation = Math.min(1.5, Math.max(.45, elevation + dy * .006)); } });
  const release = e => { canvas.style.cursor = ''; if (drag && drag.on && drag.id === e.pointerId) { const g = drag.g, u = g.userData; u.drag = false; let best = 0, bd = 1e9; for (let s = 0; s < 4; s++) { const d = g.position.distanceTo(at(cell(u.p, s, -1))); if (d < bd) { bd = d; best = s; } }
      const j = slots[u.p].findIndex((s, k) => s === best && k !== u.i); if (j >= 0) { slots[u.p][j] = slots[u.p][u.i]; settle(pawns[u.p][j], .45); } slots[u.p][u.i] = best; saveSlots(); settle(g, .35); ripple(at(cell(u.p, best, -1)), look && v0colors[u.p], .6); drag = null; return true; }
    drag = null; return false; };
  canvas.addEventListener('pointercancel', e => { points.delete(e.pointerId); release(e); });
  canvas.addEventListener('pointerup', e => { points.delete(e.pointerId); const wasDrag = release(e); if (wasDrag || moved > 12 || points.size) return; const q = aim(e); const px = e.clientX - q.left, py = e.clientY - q.top;
    /* a fingertip is fat: the nearest pawn that can move, within a thumb's width, is the one meant */
    let near = null, nd = 1e9; for (const g of pawns.flat()) { if (!g.visible) continue; proj.copy(g.position); proj.y += .4; proj.project(camera); const d = Math.hypot((proj.x + 1) / 2 * q.width - px, (1 - proj.y) / 2 * q.height - py); if (d < nd) { nd = d; near = g; } }
    if (near && nd < 46 && near.userData.ring.visible) return onPawn(near.userData.i);
    for (const hit of ray.intersectObjects([die, ...pawns.flat().filter(g => g.visible)], true)) { let o = hit.object; while (o && !o.userData.die && o.userData.i === undefined) o = o.parent; if (!o) continue; if (o.userData.die) return onDie(); if (o.userData.ring.visible) return onPawn(o.userData.i); o.userData.squash = 1; return; }   /* a pawn that cannot move just wobbles when touched */
    if (near && nd < 30) { near.userData.squash = 1; return; } onDie(); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); dist = Math.min(28, Math.max(12, dist + e.deltaY * .015)); }, { passive: false });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let before = performance.now();
  (function frame(now) {
    if (!alive) return; requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (now - before) / 1000) || 0); before = now || before; if (!host.getClientRects().length) return;
    for (const g of pawns.flat()) { const u = g.userData, leg = u.queue[0];
      if (leg) { u.t = Math.min(1, u.t + dt * (calm ? 100 : leg.speed)); const k = u.t; g.position.lerpVectors(u.from, leg.to, style === 'glide' ? k * k * (3 - 2 * k) : k); g.position.y += Math.sin(Math.PI * k) * (style === 'glide' && leg.step ? 0 : leg.hop);
        g.rotation.y = (style === 'spin' || leg.tumble) ? k * Math.PI * 2 : 0; g.rotation.z = leg.tumble ? Math.sin(Math.PI * k) * 1.2 : 0;
        if (!leg.tumble && !calm) { const dx = leg.to.x - u.from.x, dz = leg.to.z - u.from.z, n = Math.hypot(dx, dz) || 1, lean = Math.sin(Math.PI * k) * .3; g.rotation.z = -dx / n * lean; g.rotation.x = dz / n * lean; }   /* the pawn leans into each hop */
        if (u.t >= 1) { u.queue.shift(); u.t = 0; u.from = g.position.clone(); g.rotation.set(0, 0, 0); ripple(g.position, v0colors[u.p], leg.step ? .6 : 1.2); u.squash = 1; if (leg.step && onStep) onStep(); } }
      if (u.ring.visible) { u.ring.scale.setScalar(1 + Math.sin(now / 130) * .13); if (!leg) g.position.y = calm ? 0 : Math.abs(Math.sin(now / 260)) * .16; } else if (!leg) g.position.y = 0; }
    for (let k = fx.length - 1; k >= 0; k--) { const m = fx[k], d = m.userData; d.t += dt; if (d.spark) { m.position.x += d.vx * dt; m.position.z += d.vz * dt; d.vy -= 9 * dt; m.position.y = Math.max(.05, m.position.y + d.vy * dt); m.material.opacity = Math.max(0, 1 - d.t / .8); if (d.t > .8) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); fx.splice(k, 1); } } else { const q = Math.min(1, d.t / .7); m.scale.setScalar(1 + q * 2.2 * d.size); m.material.opacity = .85 * (1 - q); if (q >= 1) { scene.remove(m); m.material.dispose(); fx.splice(k, 1); } } }
    for (const g of pawns.flat()) { const u = g.userData; if (u.squash > 0 && !calm) { u.squash = Math.max(0, u.squash - dt * 5); const q = Math.sin(u.squash * Math.PI) * .18; g.scale.set(1 + q, 1 - q, 1 + q); } else g.scale.set(1, 1, 1); }
    if (spin) { spin.t = Math.min(1, spin.t + dt * (calm ? 100 : 1.35)); const k = 1 - Math.pow(1 - spin.t, 3); die.quaternion.setFromAxisAngle(spin.axis, (1 - k) * Math.PI * 7).multiply(spin.end); die.position.y = .55 + Math.abs(Math.sin(spin.t * Math.PI * 2.5)) * (1 - spin.t) * 3.2; if (spin.t >= 1) spin = null; }
    const fit = Math.max(1, (fillMode ? 6.3 : 6.5) / (camera.aspect * Math.tan(camera.fov * Math.PI / 360)) / 18.5), tv = Math.tan(camera.fov * Math.PI / 360), D = Math.max(dist * fit, (6.9 * Math.sin(elevation) + 1.0 * Math.cos(elevation)) * 1.04 / tv * (dist / 18.5)), r = D * Math.cos(elevation);   /* fit the height too, for short landscape screens */ camera.position.set(Math.sin(azimuth) * r, Math.sin(elevation) * D, Math.cos(azimuth) * r); camera.lookAt(0, -.4, .2); renderer.render(scene, camera); placeBadges();
  })(before);
  return { destroy() { alive = false; try { renderer.dispose(); } catch (e) {} canvas.remove(); badges.forEach(b => b.remove()); }, update, resize, resetView() { azimuth = 0; elevation = fillMode && host.clientWidth < innerHeight ? 1.45 : 1.0; dist = fillMode && host.clientWidth < innerHeight ? 17 : 18.5; }, topView() { azimuth = 0; elevation = 1.5; dist = 20; } };
}
window.Ludo3D = { create };
})();
