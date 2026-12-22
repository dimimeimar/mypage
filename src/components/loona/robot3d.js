import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/* Το ρομπότ-κουτάβι: δικό μας σχέδιο, φτιαγμένο εξ ολοκλήρου με κώδικα (χωρίς αρχεία μοντέλων).
   Κοιτάει προς το -Z. Το πρόσωπο ζωγραφίζεται σε canvas και αλλάζει με την έκφραση. */

const CYAN = '#7ef0ff';

/* ───── Πρόσωπο ───── */
export function createFace() {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 224;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  let last = '';

  const eye = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, r); g.fill(); };
  const arc = (x, y, r, up) => { g.beginPath(); g.arc(x, y, r, up ? Math.PI * 1.12 : Math.PI * 0.12, up ? Math.PI * 1.88 : Math.PI * 0.88); g.stroke(); };
  const heart = (x, y, s) => {
    g.beginPath(); g.moveTo(x, y + s);
    g.bezierCurveTo(x - s * 1.7, y - s * 0.2, x - s * 0.9, y - s * 1.4, x, y - s * 0.4);
    g.bezierCurveTo(x + s * 0.9, y - s * 1.4, x + s * 1.7, y - s * 0.2, x, y + s); g.fill();
  };

  /* blink: 0 ανοιχτά έως 1 κλειστά. lx, ly: πού κοιτάει, -1 έως 1. talk: 0 έως 1 στόμα */
  const draw = (face, { blink = 0, lx = 0, ly = 0, talk = 0, beat = 0 } = {}) => {
    const key = [face, blink.toFixed(1), lx.toFixed(1), ly.toFixed(1), talk.toFixed(1), beat.toFixed(1)].join();
    if (key === last) return;
    last = key;
    g.fillStyle = '#05090f'; g.fillRect(0, 0, 320, 224);
    const color = face === 'LOVE' ? '#ff6b9a' : face === 'ANGRY' ? '#ff7a4d' : face === 'SAD' ? '#7ab6ff' : CYAN;
    g.fillStyle = color; g.strokeStyle = color; g.lineCap = 'round'; g.lineWidth = 15;
    g.shadowColor = color; g.shadowBlur = 22;
    const X = [98 + lx * 14, 222 + lx * 14];
    const Y = 98 + ly * 12;
    const open = Math.max(0.08, 1 - blink);
    X.forEach((x, i) => {
      const s = i ? 1 : -1;
      if (face === 'HAPPY') arc(x, Y + 16, 33, true);
      else if (face === 'SLEEPY') { g.beginPath(); g.moveTo(x - 30, Y + 10); g.quadraticCurveTo(x, Y + 24, x + 30, Y + 10); g.stroke(); }
      else if (face === 'LOVE') heart(x, Y, 34 + beat * 7);
      else if (face === 'SURPRISED') { g.beginPath(); g.ellipse(x, Y, 34, 40 * open, 0, 0, 7); g.stroke(); eye(x + lx * 6, Y, 15, 15 * open, 8); }
      else if (face === 'ANGRY') { g.save(); g.translate(x, Y); g.rotate(s * -0.34); eye(0, 0, 62, 34 * open, 10); g.restore(); }
      else if (face === 'SAD') { g.save(); g.translate(x, Y + 6); g.rotate(s * 0.3); eye(0, 0, 46, 50 * open, 23); g.restore(); }
      else {
        eye(x, Y, 48, 74 * open, 24);
        if (open > 0.5) { g.shadowBlur = 0; g.fillStyle = '#fff'; eye(x + 9, Y - 16, 12, 14, 6); g.fillStyle = color; g.shadowBlur = 22; }
      }
    });
    // στόμα
    g.lineWidth = 9;
    if (talk > 0.05) eye(160, 176, 34 + talk * 12, 8 + talk * 26, 14);
    else if (face === 'SAD') { g.beginPath(); g.arc(160, 196, 18, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
    else if (face === 'SURPRISED') { g.beginPath(); g.arc(160, 178, 11, 0, 7); g.stroke(); }
    else if (face !== 'ANGRY') { g.beginPath(); g.arc(160, 160, 20, Math.PI * 0.18, Math.PI * 0.82); g.stroke(); }
    if (face === 'HAPPY' || face === 'LOVE') {
      g.shadowBlur = 0; g.fillStyle = 'rgba(255,130,160,.55)';
      eye(46, 150, 36, 18, 9); eye(274, 150, 36, 18, 9);
    }
    g.shadowBlur = 0;
    // απαλές γραμμές οθόνης
    g.fillStyle = 'rgba(0,0,0,.13)';
    for (let y = 0; y < 224; y += 4) g.fillRect(0, y, 320, 1.4);
    tex.needsUpdate = true;
  };
  draw('NEUTRAL');
  return { tex, draw };
}

/* ───── Σώμα ───── */
export function createRobot() {
  const root = new THREE.Group();   // θέση και κατεύθυνση
  const body = new THREE.Group();   // κόλπα, κλίση, αναπνοή
  root.add(body);

  const white = new THREE.MeshPhysicalMaterial({ color: '#f4f6f8', roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 });
  const teal = new THREE.MeshPhysicalMaterial({ color: '#1fa7a0', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: '#20262e', roughness: 0.55, metalness: 0.25 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#14171b', roughness: 0.92 });
  const metal = new THREE.MeshStandardMaterial({ color: '#c9d1d9', roughness: 0.25, metalness: 0.95 });
  const glow = new THREE.MeshStandardMaterial({ color: '#0b3b3a', emissive: '#35f0e0', emissiveIntensity: 1.8, roughness: 0.4 });

  const add = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast; m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // κορμός
  const torso = add(body, new THREE.CapsuleGeometry(0.185, 0.24, 10, 28), white, 0, 0.36, 0.07);
  torso.rotation.x = Math.PI / 2;
  const belly = add(body, new THREE.CapsuleGeometry(0.172, 0.24, 8, 24), teal, 0, 0.332, 0.07);
  belly.rotation.x = Math.PI / 2;
  const saddle = add(body, new THREE.TorusGeometry(0.188, 0.011, 10, 40), glow, 0, 0.36, 0.17, false);
  saddle.scale.set(1, 1, 1);
  add(body, new THREE.CylinderGeometry(0.038, 0.038, 0.014, 24), glow, 0, 0.548, 0.02, false); // κουμπί στην πλάτη

  // πόδια με ρόδες
  const wheels = [];
  const legs = [];
  const tyre = new THREE.TorusGeometry(0.068, 0.031, 12, 28);
  const hub = new THREE.CylinderGeometry(0.05, 0.05, 0.05, 20);
  const spoke = new THREE.BoxGeometry(0.052, 0.085, 0.014);
  const thigh = new THREE.CapsuleGeometry(0.052, 0.09, 6, 16);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.175, 0.29, 0.07 + sz * 0.15);
    const th = add(leg, thigh, white, 0, -0.05, 0);
    th.rotation.x = sz * -0.28;
    add(leg, new THREE.SphereGeometry(0.056, 18, 14), teal, 0, 0.03, 0);
    const wheel = new THREE.Group();
    wheel.position.set(sx * 0.014, -0.19, sz * 0.02);
    const ty = add(wheel, tyre, rubber); ty.rotation.y = Math.PI / 2;
    const hb = add(wheel, hub, metal); hb.rotation.z = Math.PI / 2;
    add(wheel, spoke, teal); const sp2 = add(wheel, spoke, teal); sp2.rotation.x = Math.PI / 2;
    leg.add(wheel);
    body.add(leg);
    wheels.push(wheel); legs.push(leg);
  }

  // λαιμός, περιλαίμιο
  const neck = add(body, new THREE.CylinderGeometry(0.075, 0.1, 0.13, 20), dark, 0, 0.5, -0.14);
  neck.rotation.x = -0.35;
  const collar = add(body, new THREE.TorusGeometry(0.098, 0.018, 10, 30), teal, 0, 0.49, -0.135);
  collar.rotation.x = Math.PI / 2 - 0.35;
  add(body, new THREE.SphereGeometry(0.026, 16, 12), metal, 0, 0.445, -0.235);

  // κεφάλι
  const head = new THREE.Group();
  head.position.set(0, 0.6, -0.17);
  body.add(head);
  add(head, new RoundedBoxGeometry(0.5, 0.37, 0.35, 8, 0.14), white, 0, 0.12, 0);
  add(head, new RoundedBoxGeometry(0.42, 0.29, 0.06, 6, 0.03), dark, 0, 0.115, -0.16);
  const face = createFace();
  const screen = new THREE.Mesh(
    new RoundedBoxGeometry(0.385, 0.262, 0.012, 5, 0.006),
    new THREE.MeshBasicMaterial({ map: face.tex, toneMapped: false }),
  );
  screen.position.set(0, 0.115, -0.1915);
  screen.rotation.y = Math.PI;
  head.add(screen);
  // γυαλάδα πάνω από την οθόνη
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.385, 0.262), new THREE.MeshPhysicalMaterial({
    color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.04, metalness: 0, clearcoat: 1,
  }));
  glass.position.set(0, 0.115, -0.199); glass.rotation.y = Math.PI;
  head.add(glass);
  add(head, new THREE.SphereGeometry(0.021, 14, 10), dark, 0, 0.275, -0.158);       // κάμερα
  add(head, new THREE.SphereGeometry(0.009, 10, 8), glow, 0, 0.275, -0.178, false);

  // αυτιά
  const ears = [-1, 1].map((s) => {
    const e = new THREE.Group();
    e.position.set(s * 0.205, 0.255, 0.02);
    e.rotation.z = s * -0.42;
    const outer = add(e, new THREE.CapsuleGeometry(0.066, 0.15, 8, 20), teal, 0, 0.1, 0);
    outer.scale.z = 0.5;
    const inner = add(e, new THREE.CapsuleGeometry(0.036, 0.12, 6, 16), glow, 0, 0.1, -0.021, false);
    inner.scale.z = 0.42;
    head.add(e);
    return e;
  });

  // ουρά
  const tail = new THREE.Group();
  tail.position.set(0, 0.45, 0.34);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.02, -0.03), new THREE.Vector3(0, 0.05, 0.06), new THREE.Vector3(0, 0.16, 0.09), new THREE.Vector3(0, 0.25, 0.05)]);
  add(tail, new THREE.TubeGeometry(curve, 18, 0.019, 10), dark);
  const tip = add(tail, new THREE.SphereGeometry(0.04, 18, 14), glow, 0, 0.27, 0.045, false);
  body.add(tail);

  root.traverse((o) => { o.userData.robot = true; });
  return { root, body, head, ears, tail, tip, wheels, legs, face, glow, screen };
}
