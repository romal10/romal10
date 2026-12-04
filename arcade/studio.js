/* "Luxury studio": one shared look for every 3D game.
   A reflection map built from a small photo studio (soft boxes), a three-point light rig, a warm pool of light on the table,
   and procedural marble, wood and velvet textures, so no image files are needed.  Needs three.js (r128). */
(function () {
'use strict';
const lin = (T, h) => new T.Color(h).convertSRGBToLinear();     /* r128 does not convert hex colours itself */
const rng = seed => { let n = seed || 1; return () => (n = (n * 16807) % 2147483647) / 2147483647; };
const cache = new WeakMap();

/* reflections: a dark room with warm and cool soft boxes. Polished surfaces pick these up, which is what makes them look real. */
function env(T, renderer) {
  if (cache.has(renderer)) return cache.get(renderer);
  let tex = null;
  try {
    const room = new T.Scene(); room.background = lin(T, 0x140b0d);
    const box = (w, h, d, x, y, z, color, k) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: lin(T, color).multiplyScalar(k) })); m.position.set(x, y, z); room.add(m); };
    box(14, .3, 8, 0, 9, 0, 0xffe6c4, 7);       /* big warm soft box overhead */
    box(.3, 8, 7, -10, 3, 1, 0xfff4e6, 3.4);    /* tall strip on the left */
    box(.3, 8, 7, 10, 3, 1, 0xc4d8ff, 2.4);     /* cooler strip on the right */
    box(10, 4, .3, 0, 3, -10, 0xff9a5c, 2.8);   /* warm rim light behind */
    box(10, 3, .3, 0, 2, 10, 0xffd9b0, 1.3);    /* faint fill in front */
    const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ color: lin(T, 0x2a120d).multiplyScalar(.7) })); floor.rotation.x = -Math.PI / 2; floor.position.y = -4; room.add(floor);
    const pm = new T.PMREMGenerator(renderer); tex = pm.fromScene(room, .03).texture; pm.dispose();
  } catch (e) { tex = null; }          /* an old graphics card: the lights alone still look fine */
  cache.set(renderer, tex); return tex;
}

/* a pool of warm light on the table under the board */
function pool(T, scene, radius, y) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  r.addColorStop(0, 'rgba(255,170,90,.3)'); r.addColorStop(.5, 'rgba(190,84,40,.12)'); r.addColorStop(1, 'rgba(120,40,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const m = new T.Mesh(new T.CircleGeometry(radius, 64), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -1; scene.add(m); return m;
}

/* three-point lighting: a warm key that casts the shadows, a soft sky fill and an orange rim */
function rig(T, scene, o) {
  const low = !!o.low, range = o.range || 8, coarse = matchMedia('(pointer: coarse)').matches;
  scene.add(new T.HemisphereLight(0xfff1dd, 0x2a1008, o.fill === undefined ? .22 : o.fill));
  const key = new T.DirectionalLight(0xffe2bd, o.key || 1.15); key.position.set(-5, 12, 6); key.castShadow = !low; key.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -range, right: range, top: range, bottom: -range, near: 1, far: 40 }); key.shadow.bias = -.0003; scene.add(key);
  const rim = new T.DirectionalLight(0xff8a4a, o.rim === undefined ? .5 : o.rim); rim.position.set(7, 4, -8); scene.add(rim);
  return { key, rim };
}

/* renderer + scene: colour handling, reflections, lights and the glowing table */
function setup(T, renderer, scene, o) {
  o = o || {}; renderer.outputEncoding = T.sRGBEncoding;
  if (o.tone !== false) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = o.exposure || 1; }
  const e = env(T, renderer); if (e && o.sceneEnv !== false) scene.environment = e;
  const lights = rig(T, scene, o); if (o.pool !== false) pool(T, scene, o.poolRadius || 11, o.poolY === undefined ? -.56 : o.poolY);
  return { env: e, lights };
}

/* ---------- textures ---------- */
function finish(T, renderer, c, repeat) { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat, repeat); } return t; }
function marble(T, renderer, base, vein, seed, glow) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), rnd = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 46; i++) { const x = rnd() * 512, y = rnd() * 512, r = 40 + rnd() * 130, a = g.createRadialGradient(x, y, 0, x, y, r); a.addColorStop(0, vein + '22'); a.addColorStop(1, vein + '00'); g.fillStyle = a; g.fillRect(0, 0, 512, 512); }
  for (let v = 0; v < 12; v++) { let x = rnd() * 512, y = -10, ang = Math.PI / 2 + (rnd() - .5) * .9; g.beginPath(); g.moveTo(x, y);
    g.strokeStyle = glow && v % 3 === 0 ? glow : vein; g.globalAlpha = .12 + rnd() * .42; g.lineWidth = .5 + rnd() * 2.4;
    for (let s = 0; s < 60; s++) { ang += (rnd() - .5) * .7; x += Math.cos(ang) * 11; y += Math.sin(ang) * 11; g.lineTo(x, y); if (rnd() < .06) { g.stroke(); g.beginPath(); g.moveTo(x, y); g.lineWidth = Math.max(.4, g.lineWidth * .6); } } g.stroke(); }
  g.globalAlpha = 1; return finish(T, renderer, c);
}
function wood(T, renderer, base, grain, seed) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), rnd = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 150; i++) { g.strokeStyle = grain; g.globalAlpha = .04 + rnd() * .2; g.lineWidth = .5 + rnd() * 3.2; const y = rnd() * 512, a = rnd() * 14, p = rnd() * 6, f = 70 + rnd() * 60; g.beginPath(); for (let x = 0; x <= 512; x += 8) g.lineTo(x, y + Math.sin(x / f + p) * a); g.stroke(); }
  for (let i = 0; i < 5; i++) { const x = rnd() * 512, y = rnd() * 512, r = 16 + rnd() * 26; g.globalAlpha = .12; g.strokeStyle = grain; for (let k = 1; k < 5; k++) { g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, r * k * .5, r * k * .22, 0, 0, 7); g.stroke(); } }
  g.globalAlpha = 1; return finish(T, renderer, c);
}
function velvet(T, renderer, base, seed) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), rnd = rng(seed || 3);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) { g.fillStyle = rnd() < .5 ? '#ffffff' : '#000000'; g.globalAlpha = .025 + rnd() * .05; g.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5); }
  const v = g.createRadialGradient(128, 128, 30, 128, 128, 190); v.addColorStop(0, '#ffffff10'); v.addColorStop(1, '#00000030'); g.globalAlpha = 1; g.fillStyle = v; g.fillRect(0, 0, 256, 256);
  return finish(T, renderer, c, 3);
}

/* ---------- materials ---------- */
const brass = T => new T.MeshStandardMaterial({ color: lin(T, 0xd9a441), metalness: 1, roughness: .27, envMapIntensity: 1.25 });
const lacquer = (T, hex, rough) => new T.MeshPhysicalMaterial({ color: lin(T, hex), roughness: rough === undefined ? .2 : rough, metalness: 0, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1 });
const polished = (T, map, rough) => new T.MeshPhysicalMaterial({ map, roughness: rough === undefined ? .3 : rough, metalness: 0, clearcoat: .85, clearcoatRoughness: .1, envMapIntensity: 1 });

/* the table under the board: matte, so it does not mirror the soft boxes into a pale wash */
const table = (T, renderer) => new T.MeshStandardMaterial({ map: wood(T, renderer, '#2a120b', '#0c0402', 71), roughness: .7, metalness: 0, envMapIntensity: .2 });

window.Studio = { table, lin, env, pool, rig, setup, marble, wood, velvet, brass, lacquer, polished };
})();
