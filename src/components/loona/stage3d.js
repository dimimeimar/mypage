import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createRobot } from './robot3d';
import { SETS, cx, cz, battery, star, ball, emojiSprite } from './sets3d';
import { STEP_MS } from './engine';

/* Η 3D σκηνή του Loona Lab. Δεν ξέρει τίποτα από blocks: παίρνει την κατάσταση του engine (update)
   και τα στιγμιαία εφέ (fx) και τα δείχνει. Σταματά να ζωγραφίζει όταν δεν φαίνεται και
   ρίχνει μόνη της την ποιότητα σε αργούς υπολογιστές. */

const D2R = Math.PI / 180;
const SCALE = 1.32; // μέγεθος ρομπότ: γεμίζει ένα κελί
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createStage(host, { onTouch, onProject }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let ratio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(ratio);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  const envRT = pm.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pm.dispose();

  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 120);
  // Κατεύθυνση της κάμερας. Η απόσταση βγαίνει από το πλαίσιο, ώστε να χωράει όλο το πλέγμα σε κάθε οθόνη.
  const AIM = new THREE.Vector3(0.13, 0.56, 1).normalize();
  const TARGET = new THREE.Vector3(0, 0.1, 0.25);
  const CORNERS = [[-4.7, 0, -3.7], [4.7, 0, -3.7], [-4.7, 0, 3.7], [4.7, 0, 3.7], [-4.5, 1.1, -3.5], [4.5, 1.1, -3.5]].map((q) => new THREE.Vector3(...q));
  let close = 1;
  const home = () => {
    AIM.set(0.13, close < 1 ? 0.56 : 0.92, 1).normalize();
    let d = 5;
    for (; d < 26; d += 0.25) {
      camera.position.copy(TARGET).addScaledVector(AIM, d); camera.lookAt(TARGET); camera.updateMatrixWorld();
      if (CORNERS.every((q) => { const v = q.clone().project(camera); return Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.93; })) break;
    }
    camera.position.copy(TARGET).addScaledVector(AIM, d * close);
    controls.target.copy(TARGET); controls.maxDistance = d * 1.25;
  };
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 2.4;
  controls.minPolarAngle = 0.25; controls.maxPolarAngle = 1.42;
  controls.minAzimuthAngle = -1.15; controls.maxAzimuthAngle = 1.15;

  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 24 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
  const hemi = new THREE.HemisphereLight();
  scene.add(sun, sun.target, hemi);

  const bot = createRobot();
  bot.root.scale.setScalar(SCALE);
  scene.add(bot.root);

  // φώτα χορού
  const disco = [['#ff3fa4', 0], ['#35f0e0', 2.1], ['#ffc928', 4.2]].map(([c, a]) => {
    const l = new THREE.SpotLight(c, 0, 9, 0.42, 0.6, 1.2); l.userData.a = a; scene.add(l, l.target); return l;
  });

  // κομφετί και σκόνη
  const CONF = 170;
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.055), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), CONF);
  conf.frustumCulled = false; conf.visible = false;
  const pal = ['#ff3f6e', '#ffc928', '#1fd1a5', '#3d8bff', '#a45bff', '#ffffff'].map((c) => new THREE.Color(c));
  const cp = Array.from({ length: CONF }, (_, i) => { conf.setColorAt(i, pal[i % pal.length]); return { p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, s: 0 }; });
  scene.add(conf);
  let confT = 0;
  const PUFF = 40;
  const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const puffs = Array.from({ length: PUFF }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; s.userData = { life: 0, v: new THREE.Vector3() }; scene.add(s); return s; });
  let puffI = 0;
  const puff = (x, y, z, color, size = 0.16, up = 0.35) => {
    const s = puffs[puffI++ % PUFF];
    s.position.set(x, y, z); s.material.color.set(color); s.visible = true; s.scale.setScalar(size);
    s.userData.life = 1; s.userData.size = size;
    s.userData.v.set((Math.random() - 0.5) * 0.5, up * (0.6 + Math.random()), (Math.random() - 0.5) * 0.5);
  };

  let set = null; let setName = ''; let items = []; let goal = null; let level = new THREE.Group();
  scene.add(level);
  let state = null;
  let prev = null;
  let view = 'orbit';
  let touched = false; // γύρισε το παιδί την κάμερα; τότε δεν την ξαναβάζουμε μόνοι μας στη θέση της
  const props = { FACE: emojiSprite('🙂'), HAND: emojiSprite('✋'), BALL: ball() };
  Object.values(props).forEach((o) => { o.visible = false; scene.add(o); });

  const free = (o) => o.traverse((m) => {
    m.geometry?.dispose();
    (Array.isArray(m.material) ? m.material : [m.material]).forEach((q) => { if (!q) return; q.map?.dispose(); q.bumpMap?.dispose(); q.dispose(); });
    if (m.isInstancedMesh) m.dispose();
  });

  const setWorld = (world) => {
    close = world.free ? 0.7 : 1;
    if (view === 'orbit') { touched = false; home(); }
    if (world.theme !== setName) {
      if (set) { scene.remove(set.group); free(set.group); }
      set = SETS[world.theme]();
      setName = world.theme;
      scene.add(set.group);
      scene.background = new THREE.Color(set.bg);
      scene.fog = set.fog ? new THREE.Fog(...set.fog) : null;
      scene.environmentIntensity = set.env;
      sun.color.set(set.sun[0]); sun.intensity = set.sun[1]; sun.position.set(...set.sun[2]);
      hemi.color.set(set.hemi[0]); hemi.groundColor.set(set.hemi[1]); hemi.intensity = set.hemi[2];
    }
    scene.remove(level); free(level);
    level = new THREE.Group();
    world.walls.forEach(([x, y], i) => { const o = set.wall(i); o.position.set(cx(x), 0, cz(y)); level.add(o); });
    items = world.items.map(([x, y]) => { const o = battery(); o.position.set(cx(x), 0, cz(y)); level.add(o); return o; });
    goal = null;
    if (world.goal) { goal = star(); goal.position.set(cx(world.goal[0]), 0, cz(world.goal[1])); level.add(goal); }
    scene.add(level);
    prev = null; // το ρομπότ πάει στην αρχή χωρίς κίνηση
  };

  /* ───── Κίνηση ───── */
  const pos = new THREE.Vector3(); const from = new THREE.Vector3(); const to = new THREE.Vector3();
  let dir = 0; let dirFrom = 0; let dirTo = 0; let tMove = 1; let tTurn = 1; let turnMs = 420;
  let dim = 1; let bump = 0; let bumpSign = 1; let trickT = 0; let pet = 0; let talk = 0; let blinkAt = 2; let blink = 0;
  const lean = { x: 0, z: 0 }; const look = { x: 0, y: 0 }; const pointer = { x: 0, y: 0, on: false };

  const update = (s) => {
    if (prev && s.steps === 0 && prev.steps > 0) prev = null; // «από την αρχή»: κατευθείαν στη θέση εκκίνησης
    if (!prev) {
      pos.set(cx(s.x), 0, cz(s.y)); from.copy(pos); to.copy(pos);
      dir = dirFrom = dirTo = s.dir; tMove = tTurn = 1; confT = 0; conf.visible = false;
      items.forEach((o) => { o.visible = true; o.userData.got = 0; });
    } else {
      if (s.x !== prev.x || s.y !== prev.y) { from.copy(pos); to.set(cx(s.x), 0, cz(s.y)); tMove = 0; }
      if (s.dir !== prev.dir) { dirFrom = dir; dirTo = s.dir; tTurn = 0; turnMs = Math.abs(dirTo - dirFrom) > 200 ? 950 : 400; }
      if (s.trick !== prev.trick) trickT = 0;
    }
    prev = s; state = s;
  };

  const fx = (name, data) => {
    if (name === 'bump') { bump = 1; bumpSign = data.sign; for (let i = 0; i < 7; i++) puff(pos.x + Math.sin(dir * D2R) * 0.5 * data.sign, 0.35, pos.z - Math.cos(dir * D2R) * 0.5 * data.sign, '#ffffff', 0.14, 0.7); }
    if (name === 'collect') { const o = items.find((q) => !q.userData.got && Math.abs(q.position.x - cx(data[0])) < 0.1 && Math.abs(q.position.z - cz(data[1])) < 0.1); if (o) o.userData.got = 0.001; for (let i = 0; i < 9; i++) puff(cx(data[0]), 0.4, cz(data[1]), '#4dffb4', 0.13, 1.1); }
    if (name === 'say') talk = 1;
    if (name === 'touch') pet = 1;
    if (name === 'win') {
      confT = 4.2; conf.visible = true;
      cp.forEach((c) => { c.p.set(pos.x + (Math.random() - 0.5) * 0.5, 0.7, pos.z + (Math.random() - 0.5) * 0.5); c.v.set((Math.random() - 0.5) * 5, 3.4 + Math.random() * 4, (Math.random() - 0.5) * 5); c.r = Math.random() * 6; c.s = 3 + Math.random() * 8; });
    }
  };

  const tmp = new THREE.Vector3(); const camTo = new THREE.Vector3(); const obj = new THREE.Object3D();
  const animate = (dt, now) => {
    if (!state) return;
    const s = state;
    // μετακίνηση και στροφή
    if (tMove < 1) {
      tMove = Math.min(1, tMove + (dt * 1000) / (STEP_MS * 0.97));
      const before = tmp.copy(pos);
      // συνεχόμενα βήματα: σταθερή ταχύτητα, χωρίς φρενάρισμα σε κάθε κελί
      pos.lerpVectors(from, to, s.moving ? tMove : ease(tMove));
      const d = before.distanceTo(pos) * (s.moving || 1);
      bot.wheels.forEach((w) => { w.rotation.x -= d / 0.1; });
      if (Math.random() < dt * (set.dust ? 26 : 7)) puff(pos.x + (Math.random() - 0.5) * 0.3, 0.05, pos.z + (Math.random() - 0.5) * 0.3, set.dust || (set.night ? '#7ef0ff' : '#ffffff'), set.dust ? 0.26 : 0.1, 0.25);
    }
    let turning = 0;
    if (tTurn < 1) {
      tTurn = Math.min(1, tTurn + (dt * 1000) / turnMs);
      const d0 = dir; dir = dirFrom + (dirTo - dirFrom) * ease(tTurn); turning = dir - d0;
      bot.wheels.forEach((w, i) => { w.rotation.x += turning * D2R * 2.1 * (i % 2 ? 1 : -1); });
    }
    bot.root.position.copy(pos);
    bot.root.rotation.y = -dir * D2R;

    const moving = tMove < 1;
    trickT += dt; bump = Math.max(0, bump - dt * 2.2); pet = Math.max(0, pet - dt * 0.7); talk = Math.max(0, talk - dt * 0.45);
    const asleep = s.face === 'SLEEPY';
    const T = s.trick;
    const beat = Math.abs(Math.sin(now * 7.2));

    // κορμός: αναπνοή, κλίση στην κίνηση, σύγκρουση
    const breathe = Math.sin(now * (asleep ? 1.3 : 2.5)) * (asleep ? 0.012 : 0.006);
    lean.x += ((moving ? -0.075 * (s.moving || 1) : 0) - lean.x) * Math.min(1, dt * 9);
    lean.z += (clamp(turning * 0.02, -0.12, 0.12) - lean.z) * Math.min(1, dt * 9);
    const b = bot.body;
    b.position.set(0, breathe + (moving ? Math.abs(Math.sin(now * 15)) * 0.012 : 0), -Math.sin(bump * Math.PI) * 0.17 * bumpSign);
    b.rotation.set(lean.x + Math.sin(bump * Math.PI * 2) * 0.1 * bumpSign, 0, lean.z);
    b.scale.set(1, 1, 1);
    let hx = 0; let hy = 0; let hz = 0; let ear = Math.sin(now * 1.7) * 0.05 + (moving ? Math.sin(now * 17) * 0.09 : 0);
    let low = asleep ? 0.5 : 0;

    if (T === 'DANCE') {
      const q = now * 7.2;
      b.position.y += beat * 0.11; b.position.x = Math.sin(q) * 0.09;
      b.rotation.z += Math.sin(q) * 0.2; b.rotation.y = Math.sin(q / 2) * 0.55 + (trickT > 1.5 ? ease(clamp((trickT - 1.5) / 1, 0, 1)) * 6.283 : 0);
      hz = -Math.sin(q) * 0.28; hx = -beat * 0.16; ear = Math.sin(q * 2) * 0.5;
    } else if (T === 'EARS') ear = Math.sin(now * 26) * 0.55;
    else if (T === 'NOD') hx = Math.sin(trickT * 15) * 0.3;
    else if (T === 'SHAKE') hy = Math.sin(trickT * 16) * 0.5;
    else if (T === 'STAND') { const k = Math.sin(clamp(trickT / 0.7, 0, 1) * Math.PI); b.rotation.x += k * 0.42; b.position.y += k * 0.12; }
    if (T === 'SIT') low = clamp(trickT / 0.4, 0, 1);
    if (s.won) { b.position.y += Math.abs(Math.sin(now * 6)) * 0.13; ear = Math.sin(now * 14) * 0.35; }
    bot.legs.forEach((l, i) => { l.rotation.x = low * (i < 2 ? 0.95 : -0.95); l.position.y = 0.29; });
    b.position.y -= low * 0.105;

    // κεφάλι: όταν κάθεται ήσυχο κοιτάει το παιδί (κάμερα) και ακολουθεί το ποντίκι
    let ty = 0; let tx = 0;
    if (!moving && !T && !asleep && tTurn >= 1) {
      tmp.copy(camera.position).sub(pos);
      let a = Math.atan2(-tmp.x, -tmp.z) + dir * D2R;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) < 2.2) ty = clamp(a, -1.05, 1.05);
      if (pointer.on) { ty = clamp(ty - pointer.x * 0.35 * Math.cos(a), -1.15, 1.15); tx = clamp(pointer.y * 0.22, -0.2, 0.3); }
      tx += 0.12;
      if (view === 'eyes') { ty = 0; tx = 0; }
    }
    look.y += (ty - look.y) * Math.min(1, dt * 5); look.x += (tx - look.x) * Math.min(1, dt * 5);
    bot.head.rotation.set(look.x + hx + (asleep ? -0.24 : 0) + pet * 0.12, look.y + hy, hz + Math.sin(now * 0.8) * 0.02 + Math.sin(pet * 9) * pet * 0.16);
    bot.ears.forEach((e, i) => { const q = i ? 1 : -1; e.rotation.z = q * (-0.42 - (s.face === 'SAD' || asleep ? 0.85 : 0) + ear * (T === 'EARS' ? (i ? 1 : -1) : 1) + pet * 0.3 - (s.face === 'SURPRISED' ? -0.25 : 0)); });
    const wag = s.face === 'HAPPY' || s.face === 'LOVE' || pet > 0 || s.won ? 13 : asleep || s.face === 'SAD' ? 0.8 : 4;
    bot.tail.rotation.z = Math.sin(now * wag) * (wag > 10 ? 0.75 : 0.28); bot.tail.rotation.x = s.face === 'SAD' ? 0.9 : 0;
    bot.glow.emissive.set(T === 'DANCE' ? pal[Math.floor(now * 5) % 5] : s.face === 'ANGRY' ? '#ff5a36' : s.face === 'LOVE' ? '#ff5b8f' : '#35f0e0');
    bot.glow.emissiveIntensity = (set.night ? 2.6 : 1.5) + Math.sin(now * 3) * 0.35;

    // πρόσωπο
    blinkAt -= dt; if (blinkAt < 0) { blink = 1; blinkAt = 1.8 + Math.random() * 3.6; }
    blink = Math.max(0, blink - dt * 6.5);
    const mood = pet > 0.1 && s.face === 'NEUTRAL' ? 'HAPPY' : s.face;
    bot.face.draw(mood, { blink: Math.sin(blink * Math.PI), lx: clamp(look.y * -0.7 + (pointer.on ? pointer.x * 0.6 : 0), -1, 1), ly: pointer.on ? -pointer.y * 0.6 : 0, talk: talk > 0 && s.bubble ? Math.abs(Math.sin(now * 19)) * 0.9 : 0, beat: Math.max(0, Math.sin(now * 6)) });

    // χορός: χαμηλώνουν τα φώτα του δωματίου και ανάβουν τα χρωματιστά
    dim += ((T === 'DANCE' ? 0.22 : 1) - dim) * Math.min(1, dt * 5);
    sun.intensity = set.sun[1] * dim; hemi.intensity = set.hemi[2] * dim; scene.environmentIntensity = set.env * (0.35 + 0.65 * dim);
    disco.forEach((l) => { const on = T === 'DANCE'; l.intensity += ((on ? 34 : 0) - l.intensity) * Math.min(1, dt * 7); const a = l.userData.a + now * 2.4; l.position.set(pos.x + Math.sin(a) * 2.5, 4, pos.z + Math.cos(a) * 2.5); l.target.position.set(pos.x - Math.sin(a) * 0.5, 0, pos.z - Math.cos(a) * 0.5); });

    // μπαταρίες, αστέρι
    items.forEach((o, i) => {
      if (o.userData.got) { o.userData.got += dt * 2.4; const k = o.userData.got; o.position.y = k * 1.1; o.scale.setScalar(Math.max(0.001, 1 - k)); if (k >= 1) o.visible = false; } else { o.position.y = 0.07 + Math.sin(now * 2.6 + i) * 0.045; o.scale.setScalar(1); }
      o.rotation.y = now * 1.6 + i;
    });
    if (goal) { const m = goal.getObjectByName('star'); m.rotation.y = now * 1.7; m.position.y = 0.72 + Math.sin(now * 2.2) * 0.06; }

    // ό,τι «δείχνει» το παιδί, μπροστά στο ρομπότ
    Object.entries(props).forEach(([k, o]) => {
      const on = s.seeing === k; o.visible = on; if (!on) return;
      const q = dir * D2R; const y = k === 'BALL' ? 0.2 + Math.abs(Math.sin(now * 5)) * 0.4 : 0.85 + Math.sin(now * 3) * 0.05;
      o.position.set(pos.x + Math.sin(q) * 0.95, y, pos.z - Math.cos(q) * 0.95); if (k === 'BALL') o.rotation.x = now * 4;
    });

    // σωματίδια
    puffs.forEach((o) => { if (!o.visible) return; const u = o.userData; u.life -= dt * 1.5; if (u.life <= 0) { o.visible = false; return; } o.position.addScaledVector(u.v, dt); u.v.multiplyScalar(1 - dt * 1.4); o.scale.setScalar(u.size * (1 + (1 - u.life) * 1.9)); o.material.opacity = u.life * 0.65; });
    if (confT > 0) {
      confT -= dt; if (confT <= 0) conf.visible = false;
      cp.forEach((c, i) => { c.v.y -= dt * 7.5; c.v.multiplyScalar(1 - dt * 0.9); if (c.v.y < -1.5) c.v.y = -1.5; c.p.addScaledVector(c.v, dt); if (c.p.y < 0.02) { c.p.y = 0.02; c.v.set(0, 0, 0); } else c.r += dt * c.s; obj.position.copy(c.p); obj.rotation.set(c.r, c.r * 0.7, c.r * 0.3); obj.scale.setScalar(Math.min(1, confT)); obj.updateMatrix(); conf.setMatrixAt(i, obj.matrix); });
      conf.instanceMatrix.needsUpdate = true;
    }

    // κάμερα
    if (view === 'eyes') {
      const q = dir * D2R;
      camera.position.set(pos.x + Math.sin(q) * 0.36, 0.92 + b.position.y, pos.z - Math.cos(q) * 0.36);
      camTo.set(pos.x + Math.sin(q) * 4, 0.45, pos.z - Math.cos(q) * 4); camera.lookAt(camTo);
      bot.root.visible = false;
    } else {
      bot.root.visible = true;
      if (view === 'follow') {
        const q = dir * D2R; camTo.set(pos.x - Math.sin(q) * 3.3, 2.2, pos.z + Math.cos(q) * 3.3);
        camera.position.lerp(camTo, Math.min(1, dt * 3)); tmp.set(pos.x + Math.sin(q) * 0.8, 0.35, pos.z - Math.cos(q) * 0.8);
        controls.target.lerp(tmp, Math.min(1, dt * 5)); camera.lookAt(controls.target);
      } else {
        // ελεύθερο παιχνίδι: η κάμερα ακολουθεί απαλά το ρομπότ, για να μη βγει από το κάδρο
        if (close < 1) { tmp.set(clamp(pos.x * 0.55, -2.2, 2.2), 0.1, 0.25 + clamp(pos.z * 0.55, -1.7, 1.9)).sub(controls.target).multiplyScalar(Math.min(1, dt * 2.2)); controls.target.add(tmp); camera.position.add(tmp); }
        controls.update();
      }
    }
    tmp.set(pos.x, 1.55, pos.z).project(camera);
    onProject?.((tmp.x + 1) / 2, (1 - tmp.y) / 2);
  };

  /* ───── Βρόχος ───── */
  let raf = 0; let lastT = 0; let onScreen = true; let clock = 0; let slow = 0; let frames = 0; let quality = 2;
  const downgrade = () => {
    quality -= 1; slow = 0; frames = 0;
    if (quality === 1) { ratio = Math.min(ratio, 1); renderer.setPixelRatio(ratio); sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } else { ratio = 0.7; renderer.setPixelRatio(ratio); sun.castShadow = false; }
    resize();
  };
  const loop = (t) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (t - lastT) / 1000 || 0.016); lastT = t; clock += dt;
    frames += 1; if (frames > 25 && quality > 0) { slow = slow * 0.95 + (dt > 0.036 ? 0.05 : 0); if (slow > 0.6) downgrade(); }
    animate(dt, clock);
    renderer.render(scene, camera);
  };
  const play = () => { const go = onScreen && !document.hidden; if (go && !raf) { lastT = performance.now(); raf = requestAnimationFrame(loop); } else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; } };
  function resize() {
    const w = host.clientWidth; const h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = view === 'eyes' ? 66 : 40;
    camera.updateProjectionMatrix();
    if (view === 'orbit' && !touched) home();
  }
  const ro = new ResizeObserver(resize); ro.observe(host);
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; play(); }); io.observe(host);
  document.addEventListener('visibilitychange', play);
  controls.addEventListener('start', () => { touched = true; });

  // άγγιγμα: κλικ πάνω στο ρομπότ (όχι σύρσιμο της κάμερας)
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); let downAt = null;
  const toNdc = (e) => { const q = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - q.left) / q.width) * 2 - 1, 1 - ((e.clientY - q.top) / q.height) * 2); };
  const hit = () => { ray.setFromCamera(ndc, camera); return bot.root.visible && ray.intersectObject(bot.root, true).length > 0; };
  const el = renderer.domElement;
  const onDown = (e) => { downAt = [e.clientX, e.clientY]; };
  const onUp = (e) => { if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 7) return; toNdc(e); if (hit()) { fx('touch'); onTouch?.(); } };
  const onMove = (e) => { toNdc(e); pointer.x = ndc.x; pointer.y = ndc.y; pointer.on = e.pointerType === 'mouse'; if (pointer.on && !e.buttons) el.style.cursor = hit() ? 'pointer' : 'grab'; };
  const onLeave = () => { pointer.on = false; };
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointerup', onUp); el.addEventListener('pointermove', onMove); el.addEventListener('pointerleave', onLeave);
  el.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;outline:none';

  const setView = (v) => {
    view = v; controls.enabled = v === 'orbit';
    resize();
    if (v === 'orbit') home();
  };
  resize(); play();

  return {
    setWorld, update, fx, setView, el,
    get quality() { return quality; },
    dispose() {
      cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', play);
      controls.dispose(); free(scene); envRT.dispose(); renderer.dispose(); renderer.forceContextLoss(); el.remove();
    },
  };
}
