/* Avatar 3D: recebe os dados do modelo (malhas, cores e pesos), monta o esqueleto e anima.
   Uso: const a = mountAvatar(div, dados); a.enter() acena; a.stop() pausa; a.destroy() remove.
   O modelo em si não fica neste repositório: quem guarda é meu-avatar.js, no aparelho. */
import * as THREE from './three.module.min.js';

const PARENT = {spine:'root', chest:'spine', head:'chest', LU:'chest', LV:'LU', LF:'LV', LH:'LF', LG:'LH', RU:'chest', RV:'RU', RF:'RV', RH:'RF', RG:'RH'};
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const rad = THREE.MathUtils.degToRad;
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export function mountAvatar(box, data) {
  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  /* ---------- Cena e luzes ---------- */
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(24, 1, .1, 20);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa89c98, 1.7));
  const key = new THREE.DirectionalLight(0xfff1e2, 2.5);
  key.position.set(-1.4, 3, 2.6); key.target.position.set(0, .9, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7;
  key.shadow.bias = -.0004; key.shadow.normalBias = .006;
  Object.assign(key.shadow.camera, {left: -1.1, right: 1.1, top: 1.2, bottom: -1.2, near: .5, far: 7});
  const rim = new THREE.DirectionalLight(0xcfe6ff, 1.6); rim.position.set(2, 2, -2.4);
  scene.add(key, key.target, rim);
  // sombra suave no chão
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sk = sc.getContext('2d'), gr = sk.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(8,24,42,.55)'); gr.addColorStop(.5, 'rgba(8,24,42,.22)'); gr.addColorStop(1, 'rgba(8,24,42,0)');
  sk.fillStyle = gr; sk.fillRect(0, 0, 128, 128);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.15, .8), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false}));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, .001, .02); scene.add(floor);

  /* ---------- Esqueleto ---------- */
  const bone = {};
  for (const n of data.bones) { bone[n] = new THREE.Bone(); bone[n].name = n; }
  for (const n of data.bones) {
    const p = data.pos[n], q = data.pos[PARENT[n]] || [0, 0, 0];
    bone[n].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (PARENT[n]) bone[PARENT[n]].add(bone[n]);
  }
  const body = new THREE.Group(); body.add(bone.root); scene.add(body); body.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(data.bones.map(n => bone[n]));

  /* ---------- Malhas ---------- */
  const lin = Array.from({length: 256}, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r);
  const rough = {pele: .62, rosto: .58, short: .85, cos: .8, meia: .95, cabelo: .7, barba: .85, sobrancelha: .85, tatuagem: .7};
  const smiles = [];
  for (const [name, m] of Object.entries(data.meshes)) {
    const g = new THREE.BufferGeometry(), p16 = new Uint16Array(bytes(m.p)), n = p16.length / 3;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c8 = new Uint8Array(bytes(m.c));
    for (let i = 0; i < n * 3; i++) { pos[i] = m.lo[i % 3] + p16[i] / 65535 * (m.hi[i % 3] - m.lo[i % 3]); col[i] = lin[c8[i]]; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(bytes(m.j)), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(bytes(m.w)), 4, true));
    g.setIndex(new THREE.BufferAttribute(m.wide ? new Uint32Array(bytes(m.i)) : new Uint16Array(bytes(m.i)), 1));
    if (m.n) g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(m.n)), 3, true)); else g.computeVertexNormals();
    if (name === 'rosto' || name === 'barba') { // sorriso: sobe os cantos da boca
      const d = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const x = pos[i*3], y = pos[i*3+1], z = pos[i*3+2], a = Math.abs(x);
        if (z < .03) continue;
        const k = Math.exp(-(((a - .026) / .013) ** 2) - ((y - 1.574) / .013) ** 2);
        d[i*3] = Math.sign(x) * .004 * k; d[i*3+1] = .0062 * k; d[i*3+2] = -.0015 * k;
      }
      g.morphAttributes.position = [new THREE.BufferAttribute(d, 3)]; g.morphTargetsRelative = true;
    }
    const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({vertexColors: true, roughness: rough[name] ?? .7}));
    mesh.bind(skeleton, new THREE.Matrix4()); mesh.frustumCulled = false;
    mesh.castShadow = true; mesh.receiveShadow = !['cabelo', 'barba', 'sobrancelha'].includes(name);
    if (g.morphAttributes.position) smiles.push(mesh);
    body.add(mesh);
  }

  /* ---------- Olhos, corrente, pulseira e aliança ---------- */
  const put = (obj, b, x, y, z) => { const p = data.pos[b]; obj.position.set(x - p[0], y - p[1], z - p[2]); bone[b].add(obj); return obj; };
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const k = c.getContext('2d');
    k.fillStyle = '#efe9e4'; k.fillRect(0, 0, 256, 256);
    const disc = (r, f) => { k.fillStyle = f; k.beginPath(); k.arc(128, 128, r, 0, 7); k.fill(); };
    disc(62, '#24140d'); disc(56, '#4a2a18'); disc(27, '#080606');
    k.fillStyle = '#fff'; k.beginPath(); k.arc(110, 106, 10, 0, 7); k.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const lids = [], eyes = [];
  for (const s of [1, -1]) {
    const [x, y, z] = data.olho, r = .0137, g = new THREE.SphereGeometry(r, 32, 24), uv = g.attributes.uv, P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.getZ(i) > 0 ? uv.setXY(i, .5 + P.getX(i) / r / 2, .5 + P.getY(i) / r / 2) : uv.setXY(i, .02, .02);
    eyes.push(put(new THREE.Mesh(g, new THREE.MeshStandardMaterial({map: tex, roughness: .2})), 'head', s * x, y, z));
    const lid = new THREE.Mesh(new THREE.SphereGeometry(.0143, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({color: 0xc59a7c, roughness: .6, side: THREE.DoubleSide}));
    lids.push(put(lid, 'head', s * x, y, z));
  }
  const silver = new THREE.MeshStandardMaterial({color: 0xe4e8ee, roughness: .3, metalness: .55});
  const chain = data.corrente.map(p => new THREE.Vector3(...p));
  put(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chain, true), 240, .0013, 6), silver), 'chest', 0, 0, 0);
  const low = data.corrente[48], cross = new THREE.Group();
  const v = new THREE.Mesh(new THREE.BoxGeometry(.0032, .030, .0025), silver), h = new THREE.Mesh(new THREE.BoxGeometry(.017, .0032, .0025), silver);
  v.position.y = -.015; h.position.y = -.010; cross.add(v, h); cross.rotation.x = -.12;
  put(cross, 'chest', low[0], low[1], low[2] + .002);
  const along = new THREE.Vector3(Math.sin(rad(40)), -Math.cos(rad(40)), 0), Z = new THREE.Vector3(0, 0, 1);
  const face = new THREE.Quaternion().setFromUnitVectors(Z, along);
  const w = data.pos.LH, band = put(new THREE.Mesh(new THREE.TorusGeometry(.0315, .0016, 8, 48), silver), 'LF', w[0] - along.x * .012, w[1] - along.y * .012, w[2]);
  band.quaternion.copy(face);
  const ring = put(new THREE.Mesh(new THREE.TorusGeometry(.0098, .0014, 8, 32), new THREE.MeshStandardMaterial({color: 0xe0b04a, roughness: .3, metalness: .5})), 'LG', ...data.anel);
  ring.quaternion.copy(face);

  // pelos do peito, barriga e pernas
  for (const [b, list] of Object.entries(data.pelos)) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.map(n => n / 1e4), 3));
    put(new THREE.LineSegments(g, new THREE.LineBasicMaterial({color: 0x2c1d17, transparent: true, opacity: .24})), b, 0, 0, 0);
  }

  /* ---------- Pose dos braços ----------
     lift: abertura do braço; twist: giro do ombro; bend: cotovelo; curl: dedos (graus) */
  const N = new THREE.Vector3(-Math.cos(rad(40)), -Math.sin(rad(40)), 0);
  const hinge = along.clone().cross(Z), curlAx = along.clone().cross(N);
  const q1 = new THREE.Quaternion(), ax = new THREE.Vector3();
  const rot = (side, axis, deg) => { ax.copy(axis); if (side === 'R') ax.set(axis.x, -axis.y, -axis.z); return q1.setFromAxisAngle(ax, rad(deg)); };
  function arm(side, {lift, twist, bend, wrist, curl}) {
    bone[side + 'U'].quaternion.copy(rot(side, Z, lift - 40)).multiply(rot(side, along, twist * .2));
    bone[side + 'V'].quaternion.copy(rot(side, along, twist * .8));
    bone[side + 'F'].quaternion.copy(rot(side, hinge, bend));
    bone[side + 'H'].quaternion.copy(rot(side, hinge, wrist));
    bone[side + 'G'].quaternion.copy(rot(side, curlAx, curl));
  }
  const REST = {lift: 13, twist: 0, bend: 12, wrist: 0, curl: 24}, UP = {lift: 66, twist: -90, bend: 108, wrist: 0, curl: 2};
  const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, a[k] + (b[k] - a[k]) * t]));

  /* ---------- Animação ---------- */
  const LEN = 4.2; // duração do aceno em segundos
  let waveAt = -99, clock = 0, last = 0, raf = 0, on = false, yaw = 0, goal = 0;
  function pose(t) {
    const live = calm.matches ? 0 : 1, u = t - waveAt, going = u >= 0 && u < LEN;
    const k = going ? ease(u / .75) * ease((LEN - u) / .85) : 0;
    const swing = going ? Math.sin((u - .6) * Math.PI * 2 * 1.35) * ease((u - .5) / .3) * ease((LEN - .8 - u) / .4) : 0;
    const br = Math.sin(t * 1.5) * live;
    const L = mix(REST, UP, k); L.bend += swing * 19; L.wrist += swing * 9; L.lift += br * .5;
    arm('L', L); arm('R', {...REST, lift: 13 + br * .5});
    bone.chest.scale.set(1 + br * .004, 1, 1 + br * .010);
    bone.spine.rotation.set(0, 0, k * .025); bone.chest.rotation.set(br * .004, 0, k * .02);
    bone.head.rotation.set(-.01 + br * .006, Math.sin(t * .43) * .05 * live * (1 - k), -k * .07);
    for (const m of smiles) m.morphTargetInfluences[0] = .25 + k * .95;
    const b = (t + .6) % 3.9, blink = live && b < .16 ? Math.sin(b / .16 * Math.PI) : 0;
    for (const l of lids) l.rotation.x = -.42 + k * .04 + blink * 1.35;
  }
  function draw() { body.rotation.y = yaw; renderer.render(scene, cam); }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
    yaw += (goal - yaw) * Math.min(1, dt * 9); pose(clock); draw();
  }
  function size() {
    const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H); cam.aspect = W / H;
    const half = Math.tan(rad(cam.fov / 2)), dist = Math.max(.97 / half, .70 / (half * cam.aspect));
    cam.position.set(0, 1.05, dist + .1); cam.lookAt(0, .90, 0); cam.updateProjectionMatrix(); draw();
  }
  box.append(renderer.domElement);
  const sizeObs = new ResizeObserver(size);
  pose(0); sizeObs.observe(box); size();

  /* ---------- Girar arrastando ou com as setas ---------- */
  let from = null; const el = renderer.domElement; el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', e => { from = {x: e.clientX, g: goal}; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (from) goal = from.g + (e.clientX - from.x) * .011; });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { from = null; });
  const keys = e => { const d = {ArrowLeft: -.4, ArrowRight: .4}[e.key]; if (d) { goal += d; e.preventDefault(); } };
  box.addEventListener('keydown', keys);
  const near = a => a + Math.round((goal - a) / (2 * Math.PI)) * 2 * Math.PI;

  const api = {
    start() { if (!on) { on = true; last = performance.now(); raf = requestAnimationFrame(frame); } },
    stop() { on = false; cancelAnimationFrame(raf); },
    wave() { goal = near(0); waveAt = clock + .15; },
    // ao entrar na área: fica de frente e acena (exceto se a pessoa pediu menos movimento)
    enter() { api.start(); goal = near(0); if (!calm.matches) waveAt = clock + .45; },
    turn(a) { goal = near(a); },
    // libera a placa de vídeo antes de trocar ou remover o modelo
    destroy() { api.stop(); sizeObs.disconnect(); box.removeEventListener('keydown', keys); renderer.dispose(); renderer.forceContextLoss(); el.remove(); }
  };
  return api;
}
