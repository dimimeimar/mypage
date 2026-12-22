import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { COLS, ROWS } from './worlds';

/* Τα σκηνικά: παιδικό δωμάτιο, Άρης, νυχτερινή πόλη. Όλα από κώδικα, με υφές ζωγραφισμένες σε canvas.
   Κελί (x, y) του χάρτη -> θέση (x - 4, y - 3) στη σκηνή. */

export const cx = (x) => x - (COLS - 1) / 2;
export const cz = (y) => y - (ROWS - 1) / 2;

// ψευδοτυχαίοι με σπόρο: το σκηνικό βγαίνει ίδιο κάθε φορά
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

const canvasTex = (w, h, draw, { repeat, color = true } = {}) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};

const mesh = (geo, mat, x = 0, y = 0, z = 0, shadow = true) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  return m;
};
const std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

/* ══════════ ΔΩΜΑΤΙΟ ══════════ */
function room() {
  const g = new THREE.Group();
  const r = rng(7);
  const wood = canvasTex(1024, 1024, (c) => {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 3; j++) {
        const x = i * 128; const y = j * 342 + (i % 2) * 171 - 171;
        const l = 58 + r() * 9;
        c.fillStyle = `hsl(${29 + r() * 5} 46% ${l}%)`; c.fillRect(x, y, 128, 342); c.fillRect(x, y + 1026, 128, 342);
        for (let k = 0; k < 26; k++) {
          c.strokeStyle = `rgba(96,58,24,${0.05 + r() * 0.11})`; c.lineWidth = 0.6 + r() * 1.6;
          const gx = x + r() * 128; c.beginPath(); c.moveTo(gx, y); c.bezierCurveTo(gx + r() * 14 - 7, y + 110, gx + r() * 14 - 7, y + 230, gx, y + 342); c.stroke();
        }
        c.strokeStyle = 'rgba(60,34,12,.5)'; c.lineWidth = 2; c.strokeRect(x, y, 128, 342); c.strokeRect(x, y + 1026, 128, 342);
      }
    }
  }, { repeat: [3, 3] });
  const floor = mesh(new THREE.PlaneGeometry(18, 15), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.42 }), 0, -0.012, 0.6, false);
  floor.rotation.x = -Math.PI / 2; g.add(floor);

  // χαλί με τα κελιά: κάθε τετράγωνο είναι ένα «βήμα»
  const rug = canvasTex(1152, 896, (c, w, h) => {
    const pal = ['#f3e6cb', '#bfe0d6'];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      c.fillStyle = pal[(x + y) % 2]; c.fillRect(x * 128, y * 128, 128, 128);
      c.strokeStyle = 'rgba(31,140,134,.28)'; c.lineWidth = 3; c.setLineDash([9, 9]); c.strokeRect(x * 128 + 9, y * 128 + 9, 110, 110);
    }
    c.setLineDash([]);
    for (let i = 0; i < 26000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(80,60,30,.07)'; c.fillRect(r() * w, r() * h, 2, 2); }
  });
  const base = mesh(new RoundedBoxGeometry(COLS + 0.5, 0.06, ROWS + 0.5, 3, 0.03), std('#1f8c86', 0.95), 0, -0.022, 0, false);
  g.add(base);
  const mat = mesh(new THREE.PlaneGeometry(COLS, ROWS), new THREE.MeshStandardMaterial({ map: rug, roughness: 1 }), 0, 0.0095, 0, false);
  mat.rotation.x = -Math.PI / 2; g.add(mat);

  // τοίχοι: φαίνονται μόνο από μέσα, ώστε να μην κρύβουν τη σκηνή όταν γυρίζει η κάμερα
  const wallTex = canvasTex(512, 512, (c) => {
    c.fillStyle = '#9fd0da'; c.fillRect(0, 0, 512, 512);
    c.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 46; i++) { const x = r() * 512; const y = r() * 512; const s = 3 + r() * 5; c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5; const q = k % 2 ? s * 0.45 : s; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.fill(); }
  }, { repeat: [4, 1.4] });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
  const back = mesh(new THREE.PlaneGeometry(18, 6), wallMat, 0, 3, -5.4, false); g.add(back);
  const left = mesh(new THREE.PlaneGeometry(15, 6), wallMat, -7.6, 3, 0.6, false); left.rotation.y = Math.PI / 2; g.add(left);
  const right = mesh(new THREE.PlaneGeometry(15, 6), wallMat, 7.6, 3, 0.6, false); right.rotation.y = -Math.PI / 2; g.add(right);
  const front = mesh(new THREE.PlaneGeometry(18, 6), wallMat, 0, 3, 8.1, false); front.rotation.y = Math.PI; g.add(front);
  // πόρτα και αφίσες στον τοίχο που βλέπει μόνο το ρομπότ με τα μάτια του
  const art = (bg, em) => canvasTex(256, 320, (c) => { c.fillStyle = bg; c.fillRect(0, 0, 256, 320); c.strokeStyle = '#fff'; c.lineWidth = 14; c.strokeRect(7, 7, 242, 306); c.font = '130px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(em, 128, 165); });
  [[-3.6, '#3d7edb', '🚀'], [-1.5, '#f2b632', '🤖'], [0.6, '#e4574c', '⚽']].forEach(([x, bg, em]) => { const a = mesh(new THREE.PlaneGeometry(1.35, 1.7), new THREE.MeshStandardMaterial({ map: art(bg, em), roughness: 0.6 }), x, 2.3, 8.07, false); a.rotation.y = Math.PI; g.add(a); });
  const door = mesh(new THREE.PlaneGeometry(1.7, 3.4), std('#f4f1ea', 0.45), 4.2, 1.7, 8.07, false); door.rotation.y = Math.PI; g.add(door);
  const knob = mesh(new THREE.SphereGeometry(0.08, 16, 12), std('#d9b45a', 0.25, { metalness: 0.9 }), 3.55, 1.6, 8.02, false); g.add(knob);
  const skirt = std('#ffffff', 0.5);
  g.add(mesh(new THREE.BoxGeometry(18, 0.24, 0.07), skirt, 0, 0.11, -5.36, false));
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.24, 15), skirt, -7.56, 0.11, 0.6, false), mesh(new THREE.BoxGeometry(0.07, 0.24, 15), skirt, 7.56, 0.11, 0.6, false));

  // παράθυρο με ουρανό
  const sky = canvasTex(512, 384, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#58b4ee'); gr.addColorStop(1, '#e6f7ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.95)'; for (const [x, y, s] of [[110, 110, 34], [360, 80, 26], [270, 190, 22]]) for (const [a, b, q] of [[0, 0, 1], [1, -0.3, 1.2], [2.1, 0, 1], [1, 0.35, 1]]) { c.beginPath(); c.arc(x + a * s, y + b * s, s * q, 0, 7); c.fill(); }
    c.fillStyle = '#7cc46b'; c.beginPath(); c.ellipse(130, 410, 260, 90, 0, 0, 7); c.fill(); c.fillStyle = '#5fb05a'; c.beginPath(); c.ellipse(430, 420, 230, 100, 0, 0, 7); c.fill();
  });
  const pane = mesh(new THREE.PlaneGeometry(2.9, 2.1), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }), -2.6, 2.75, -5.36, false); g.add(pane);
  for (const [w, h, x, y] of [[3.16, 0.13, 0, 1.08], [3.16, 0.13, 0, -1.08], [0.13, 2.28, -1.5, 0], [0.13, 2.28, 1.5, 0], [0.07, 2.1, 0, 0], [2.9, 0.07, 0, 0]]) g.add(mesh(new THREE.BoxGeometry(w, h, 0.12), skirt, -2.6 + x, 2.75 + y, -5.31));
  const curtain = std('#f3a65a', 0.95, { side: THREE.DoubleSide });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.add(mesh(new THREE.CylinderGeometry(0.1, 0.13, 2.7, 10), curtain, -2.6 + s * (1.62 + i * 0.13), 2.7, -5.22 + (i % 2) * 0.05));

  // ράφι με βιβλία
  const shelfM = std('#c98f55', 0.6);
  const cols = ['#e4574c', '#3d7edb', '#f2b632', '#3aa76d', '#8c5bd0', '#ef7fa8', '#2fa4b5'];
  for (const y of [1.85, 2.85]) {
    g.add(mesh(new THREE.BoxGeometry(3.4, 0.09, 0.5), shelfM, 3, y, -5.13));
    let x = 1.42;
    while (x < 3.5) { const w = 0.08 + r() * 0.09; const h = 0.45 + r() * 0.26; const b = mesh(new THREE.BoxGeometry(w, h, 0.34), std(cols[(r() * 7) | 0], 0.75), x + w / 2, y + 0.045 + h / 2, -5.12); if (r() > 0.88) b.rotation.z = -0.16; g.add(b); x += w + 0.012; }
  }
  g.add(mesh(new THREE.SphereGeometry(0.25, 28, 20), std('#3d8fd9', 0.4), 4.1, 2.16, -5.1)); // υδρόγειος
  const ring = mesh(new THREE.TorusGeometry(0.3, 0.018, 8, 40), std('#d9b45a', 0.3, { metalness: 0.8 }), 4.1, 2.16, -5.1); ring.rotation.set(0.3, 0.5, 0); g.add(ring);
  const rocket = new THREE.Group(); rocket.position.set(4.1, 2.9, -5.1);
  rocket.add(mesh(new THREE.CapsuleGeometry(0.13, 0.36, 8, 20), std('#f5f5f5', 0.3), 0, 0.42), mesh(new THREE.ConeGeometry(0.132, 0.26, 20), std('#e4574c', 0.4), 0, 0.78));
  for (let i = 0; i < 3; i++) { const f = mesh(new THREE.BoxGeometry(0.03, 0.24, 0.17), std('#e4574c', 0.4), Math.sin(i * 2.09) * 0.15, 0.16, Math.cos(i * 2.09) * 0.15); f.rotation.y = i * 2.09; rocket.add(f); }
  g.add(rocket);

  // φυτό, λάμπα, πουφ
  g.add(mesh(new THREE.CylinderGeometry(0.36, 0.27, 0.55, 26), std('#f4f1ea', 0.5), -6.6, 0.27, -4.3));
  const leaf = std('#3f9b57', 0.7, { side: THREE.DoubleSide });
  for (let i = 0; i < 13; i++) { const l = mesh(new THREE.SphereGeometry(0.2, 12, 8), leaf, -6.6 + Math.sin(i * 2.4) * (0.12 + i * 0.028), 0.75 + i * 0.09, -4.3 + Math.cos(i * 2.4) * (0.12 + i * 0.028)); l.scale.set(0.55, 1.75, 0.16); l.rotation.set(Math.cos(i * 2.4) * 0.8, i * 2.4, -Math.sin(i * 2.4) * 0.8); g.add(l); }
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 12), std('#444', 0.4, { metalness: 0.7 }), 6.5, 1.25, -4.4), mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.05, 26), std('#444', 0.4), 6.5, 0.02, -4.4));
  g.add(mesh(new THREE.CylinderGeometry(0.27, 0.45, 0.5, 28, 1, true), std('#fff1d0', 0.9, { emissive: '#ffcf7a', emissiveIntensity: 0.75, side: THREE.DoubleSide }), 6.5, 2.6, -4.4, false));
  const pouf = mesh(new THREE.SphereGeometry(0.72, 28, 20), std('#e4574c', 0.95), -6.35, 0.36, 2.6); pouf.scale.y = 0.62; g.add(pouf);

  const crate = canvasTex(256, 256, (c) => {
    c.fillStyle = '#c98d4e'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) { c.fillStyle = `hsl(31 52% ${50 + (i % 2) * 6}%)`; c.fillRect(0, i * 64, 256, 62); }
    c.strokeStyle = 'rgba(80,45,15,.25)'; for (let i = 0; i < 60; i++) { c.beginPath(); const y = r() * 256; c.moveTo(0, y); c.bezierCurveTo(80, y + 5, 170, y - 5, 256, y); c.stroke(); }
    c.strokeStyle = '#9a6530'; c.lineWidth = 26; c.strokeRect(13, 13, 230, 230); c.beginPath(); c.moveTo(20, 236); c.lineTo(236, 20); c.stroke();
    c.fillStyle = '#5b3a18'; for (const a of [14, 242]) for (const b of [14, 242]) { c.beginPath(); c.arc(a, b, 5, 0, 7); c.fill(); }
  });
  const letter = (ch, bg) => canvasTex(128, 128, (c) => { c.fillStyle = bg; c.fillRect(0, 0, 128, 128); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 9; c.strokeRect(9, 9, 110, 110); c.fillStyle = '#fff'; c.font = '800 76px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, 64, 70); });
  const cubes = ['A', 'B', 'C', '1', '2', '3'].map((ch, i) => new THREE.MeshStandardMaterial({ map: letter(ch, cols[i]), roughness: 0.45 }));
  const crateM = new THREE.MeshStandardMaterial({ map: crate, roughness: 0.75 });

  const wall = (i) => {
    const o = new THREE.Group();
    if (i % 3 === 0) o.add(mesh(new RoundedBoxGeometry(0.78, 0.78, 0.78, 3, 0.03), crateM, 0, 0.39));
    else if (i % 3 === 1) {
      const cg = new RoundedBoxGeometry(0.38, 0.38, 0.38, 4, 0.04);
      [[-0.2, 0.19, -0.18, 0.1], [0.21, 0.19, -0.16, -0.2], [-0.17, 0.19, 0.23, -0.12], [0.23, 0.19, 0.24, 0.25], [0.02, 0.57, 0.02, 0.5]].forEach(([x, y, z, a], k) => { const m = mesh(cg, cubes[(i + k) % 6], x, y, z); m.rotation.y = a; o.add(m); });
    } else {
      [0.72, 0.66, 0.7, 0.6, 0.52].forEach((w, k) => { const b = mesh(new RoundedBoxGeometry(w, 0.13, w * 0.72, 2, 0.02), std(cols[(k * 3 + i) % 7], 0.6), 0, 0.066 + k * 0.133); b.rotation.y = Math.sin(k * 2 + i) * 0.35; o.add(b); });
    }
    return o;
  };
  return { group: g, wall, bg: '#dcecef', env: 0.34, sun: ['#ffe9c2', 2.5, [-5, 7, 3.4]], hemi: ['#e9f3ff', '#b98f5e', 0.42], accent: '#1fa7a0' };
}

/* ══════════ ΑΡΗΣ ══════════ */
function mars() {
  const g = new THREE.Group();
  const r = rng(21);
  const n = (x, z) => Math.sin(x * 0.9 + z * 0.4) * 0.5 + Math.sin(x * 0.37 - z * 0.71 + 2) + Math.sin(x * 2.1 + z * 1.7) * 0.18;
  const soil = canvasTex(1024, 1024, (c) => {
    c.fillStyle = '#a4583a'; c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 21000; i++) { const s = r() * 3.4; c.fillStyle = `hsla(${14 + r() * 12} ${32 + r() * 18}% ${24 + r() * 34}% / .34)`; c.beginPath(); c.arc(r() * 1024, r() * 1024, s, 0, 7); c.fill(); }
    for (let i = 0; i < 34; i++) { const x = r() * 1024; const y = r() * 1024; const s = 9 + r() * 30; const q = c.createRadialGradient(x, y, s * 0.2, x, y, s); q.addColorStop(0, 'rgba(70,24,10,.42)'); q.addColorStop(0.75, 'rgba(70,24,10,.18)'); q.addColorStop(0.86, 'rgba(255,190,140,.3)'); q.addColorStop(1, 'rgba(255,190,140,0)'); c.fillStyle = q; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); }
  }, { repeat: [5, 5] });
  const geo = new THREE.PlaneGeometry(60, 60, 110, 110); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i); const z = p.getZ(i);
    const d = Math.max(Math.abs(x) - 5, Math.abs(z) - 4, 0); const k = Math.min(1, d / 3);
    p.setY(i, -0.05 + k * (n(x * 0.6, z * 0.6) * 0.5 + 0.1) + Math.max(0, d - 10) * 0.16 * (1 + n(x * 0.3, z * 0.3) * 0.7));
  }
  geo.computeVertexNormals();
  const ground = mesh(geo, new THREE.MeshStandardMaterial({ map: soil, bumpMap: soil, bumpScale: 2.2, roughness: 1 }), 0, 0, 0, false); g.add(ground);

  const grid = canvasTex(1152, 896, (c) => {
    c.clearRect(0, 0, 1152, 896);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      c.fillStyle = (x + y) % 2 ? 'rgba(255,214,176,.10)' : 'rgba(60,16,4,.12)'; c.fillRect(x * 128, y * 128, 128, 128);
      c.strokeStyle = 'rgba(255,226,196,.55)'; c.lineWidth = 3;
      for (const [a, b, u, v] of [[8, 8, 1, 1], [120, 8, -1, 1], [8, 120, 1, -1], [120, 120, -1, -1]]) { c.beginPath(); c.moveTo(x * 128 + a + u * 17, y * 128 + b); c.lineTo(x * 128 + a, y * 128 + b); c.lineTo(x * 128 + a, y * 128 + b + v * 17); c.stroke(); }
    }
  });
  const gm = mesh(new THREE.PlaneGeometry(COLS, ROWS), new THREE.MeshStandardMaterial({ map: grid, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0.006, 0, false);
  gm.rotation.x = -Math.PI / 2; g.add(gm);
  // επίπεδο έδαφος κάτω από τα κελιά
  const pad = mesh(new THREE.PlaneGeometry(COLS + 1, ROWS + 1), new THREE.MeshStandardMaterial({ map: soil, bumpMap: soil, bumpScale: 2.2, roughness: 1 }), 0, 0, 0, false); pad.rotation.x = -Math.PI / 2; g.add(pad);

  const rockG = [0, 1, 2].map((k) => { const q = new THREE.IcosahedronGeometry(0.42, 3); const a = q.attributes.position; const v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const f = 1 + Math.sin(v.x * 7 + k * 3) * 0.1 + Math.sin(v.y * 9 + k) * 0.08 + Math.sin(v.z * 8 + k * 5) * 0.1; a.setXYZ(i, v.x * f, v.y * f * 0.86, v.z * f); } q.computeVertexNormals(); return q; });
  const rockM = new THREE.MeshStandardMaterial({ color: '#8f4a2c', bumpMap: soil, bumpScale: 3, roughness: 0.95 });
  for (let i = 0; i < 46; i++) { const a = r() * 6.28; const d = 6.5 + r() * 15; const s = 0.25 + r() * r() * 3.4; const x = Math.sin(a) * d * 1.15; const z = Math.cos(a) * d; if (Math.abs(x) < 6 && z > -4.6 && z < 7) continue; const m = mesh(rockG[i % 3], rockM, x, s * 0.1 + n(x * 0.6, z * 0.6) * 0.4, z); m.scale.setScalar(s); m.rotation.set(r(), r() * 6, r()); g.add(m); }

  // βάση με θόλους
  const shell = new THREE.MeshPhysicalMaterial({ color: '#eef2f5', roughness: 0.35, clearcoat: 0.6 });
  const lit = std('#ffe2a6', 0.4, { emissive: '#ffb84d', emissiveIntensity: 1.6 });
  for (const [x, z, s] of [[-5.4, -7.6, 1.6], [-2.6, -9, 1.15]]) {
    const d = mesh(new THREE.SphereGeometry(s, 36, 20, 0, 6.29, 0, 1.57), shell, x, 0, z); g.add(d);
    const ringM = mesh(new THREE.TorusGeometry(s, 0.07, 10, 48), std('#ef7d32', 0.5), x, 0.12, z); ringM.rotation.x = Math.PI / 2; g.add(ringM);
    for (let i = -1; i < 2; i++) { const w = mesh(new THREE.CylinderGeometry(0.16 * s, 0.16 * s, 0.06, 20), lit, x + Math.sin(i * 0.5) * s * 0.88, s * 0.46, z + Math.cos(i * 0.5) * s * 0.88, false); w.rotation.set(Math.PI / 2, 0, -i * 0.5); g.add(w); }
  }
  // πύραυλος
  const ship = new THREE.Group(); ship.position.set(4.9, 0, -8.6);
  ship.add(mesh(new THREE.CylinderGeometry(0.62, 0.72, 3, 32), shell, 0, 2.2), mesh(new THREE.ConeGeometry(0.62, 1.4, 32), std('#e2483d', 0.35), 0, 4.4));
  const win = mesh(new THREE.TorusGeometry(0.24, 0.05, 10, 30), std('#cdd5dc', 0.2, { metalness: 0.9 }), 0, 2.9, 0.64); ship.add(win, mesh(new THREE.CircleGeometry(0.23, 26), lit, 0, 2.9, 0.65, false));
  for (let i = 0; i < 4; i++) { const f = mesh(new THREE.BoxGeometry(0.09, 1.2, 0.85), std('#e2483d', 0.35), Math.sin(i * 1.571 + 0.785) * 0.88, 0.7, Math.cos(i * 1.571 + 0.785) * 0.88); f.rotation.y = i * 1.571 + 0.785; ship.add(f); }
  g.add(ship);

  // ουρανός: θόλος με διαβάθμιση, Γη, άστρα
  const dome = canvasTex(1024, 512, (c, w, h) => {
    const q = c.createLinearGradient(0, 0, 0, h * 0.56); q.addColorStop(0, '#1b0f1e'); q.addColorStop(0.45, '#5a2a2c'); q.addColorStop(0.8, '#c8703f'); q.addColorStop(1, '#f2b27a'); c.fillStyle = q; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.8})`; c.fillRect(r() * w, r() * h * 0.26, 1.4, 1.4); }
  });
  const sky = mesh(new THREE.SphereGeometry(45, 40, 24), new THREE.MeshBasicMaterial({ map: dome, side: THREE.BackSide, fog: false, toneMapped: false }), 0, 0, 0, false); sky.receiveShadow = false; g.add(sky);
  g.add(mesh(new THREE.SphereGeometry(1.1, 30, 20), new THREE.MeshBasicMaterial({ color: '#8fc7ff', fog: false, toneMapped: false }), 15, 20, -34, false));

  const wall = (i) => { const o = new THREE.Group(); const m = mesh(rockG[i % 3], rockM, 0, 0.3, 0); m.scale.set(1, 1 + (i % 3) * 0.16, 1); m.rotation.y = i * 1.9; o.add(m); const s = mesh(rockG[(i + 1) % 3], rockM, 0.26 * (i % 2 ? 1 : -1), 0.09, 0.27); s.scale.setScalar(0.34); o.add(s); return o; };
  return { group: g, wall, bg: '#d98a58', fog: ['#d08050', 14, 46], env: 0.3, sun: ['#ffe2c4', 3, [-6.5, 5.6, 2.6]], hemi: ['#ffc9a4', '#5a2c1c', 0.5], accent: '#ffb84d', dust: '#d9814e' };
}

/* ══════════ ΝΥΧΤΕΡΙΝΗ ΠΟΛΗ ══════════ */
function neon() {
  const g = new THREE.Group();
  const r = rng(99);
  const floorT = canvasTex(1152, 896, (c) => {
    c.fillStyle = '#0a0c1c'; c.fillRect(0, 0, 1152, 896);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if ((x + y) % 2) { c.fillStyle = '#0f1330'; c.fillRect(x * 128, y * 128, 128, 128); }
      c.strokeStyle = 'rgba(53,240,224,.24)'; c.lineWidth = 9; c.strokeRect(x * 128 + 2, y * 128 + 2, 124, 124);
      c.strokeStyle = 'rgba(120,255,244,.95)'; c.lineWidth = 2; c.strokeRect(x * 128 + 2, y * 128 + 2, 124, 124);
    }
  });
  const fm = mesh(new THREE.PlaneGeometry(COLS, ROWS), new THREE.MeshStandardMaterial({ map: floorT, emissiveMap: floorT, emissive: '#ffffff', emissiveIntensity: 0.85, roughness: 0.22, metalness: 0.55 }), 0, 0, 0, false);
  fm.rotation.x = -Math.PI / 2; g.add(fm);
  g.add(mesh(new RoundedBoxGeometry(COLS + 0.4, 0.5, ROWS + 0.4, 3, 0.06), std('#14172b', 0.35, { metalness: 0.7 }), 0, -0.262, 0, false));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(COLS + 0.42, 0.035, 0.035), new THREE.MeshBasicMaterial({ color: '#ff3fa4', toneMapped: false }), 0, 0.01, s * (ROWS / 2 + 0.17), false));
    g.add(mesh(new THREE.BoxGeometry(0.035, 0.035, ROWS + 0.42), new THREE.MeshBasicMaterial({ color: '#ff3fa4', toneMapped: false }), s * (COLS / 2 + 0.17), 0.01, 0, false));
  }
  // κτίρια με φωτισμένα παράθυρα
  const winT = canvasTex(128, 256, (c) => { c.fillStyle = '#0b0d1d'; c.fillRect(0, 0, 128, 256); for (let y = 0; y < 21; y++) for (let x = 0; x < 9; x++) if (r() > 0.42) { c.fillStyle = ['#ffd27a', '#7ef0ff', '#ff8ac6', '#fff3cf'][(r() * 4) | 0]; c.globalAlpha = 0.35 + r() * 0.65; c.fillRect(8 + x * 13, 8 + y * 12, 7, 6); } });
  const bM = new THREE.MeshStandardMaterial({ map: winT, emissiveMap: winT, emissive: '#ffffff', emissiveIntensity: 1.1, roughness: 0.5 });
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const inst = new THREE.InstancedMesh(box, bM, 150); const d = new THREE.Object3D(); let k = 0;
  while (k < 150) { const a = r() * 6.283; const q = 10 + r() * 20; const x = Math.sin(a) * q * 1.1; const z = Math.cos(a) * q; if (z > 3) continue; d.position.set(x, -9, z); d.scale.set(1.4 + r() * 1.8, 6 + r() * r() * 14 + Math.max(0, -z) * 0.2, 1.4 + r() * 1.8); d.rotation.y = 0; d.updateMatrix(); inst.setMatrixAt(k++, d.matrix); }
  g.add(inst);
  const starG = new THREE.BufferGeometry(); const a = new Float32Array(900);
  for (let i = 0; i < 300; i++) { const t = r() * 6.283; const h = 8 + r() * 26; a.set([Math.sin(t) * 38, h, Math.cos(t) * 38], i * 3); }
  starG.setAttribute('position', new THREE.BufferAttribute(a, 3));
  g.add(new THREE.Points(starG, new THREE.PointsMaterial({ color: '#cfe4ff', size: 0.16, fog: false })));
  g.add(mesh(new THREE.SphereGeometry(2.4, 32, 24), new THREE.MeshBasicMaterial({ color: '#ffe9c4', fog: false, toneMapped: false }), -13, 19, -30, false));

  const wall = (i) => {
    const o = new THREE.Group(); const col = i % 2 ? '#ff3fa4' : '#8d5bff';
    o.add(mesh(new RoundedBoxGeometry(0.84, 0.44, 0.84, 3, 0.05), new THREE.MeshPhysicalMaterial({ color: '#1a1d38', roughness: 0.25, metalness: 0.6, clearcoat: 1 }), 0, 0.22));
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.86, 0.46, 0.86)), new THREE.LineBasicMaterial({ color: col, toneMapped: false })); e.position.y = 0.23; o.add(e);
    o.add(mesh(new THREE.BoxGeometry(0.87, 0.06, 0.87), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }), 0, 0.23, 0, false));
    return o;
  };
  return { group: g, wall, bg: '#070818', fog: ['#0b0a24', 12, 40], env: 0.32, sun: ['#a9b8ff', 1.5, [-4, 8, 5]], hemi: ['#6f7dff', '#ff3fa4', 0.75], accent: '#35f0e0', night: true };
}

export const SETS = { room, mars, neon };

/* ───── Αντικείμενα αποστολής ───── */
export function battery() {
  const o = new THREE.Group();
  const cell = std('#0a9c62', 0.35, { emissive: '#00c46a', emissiveIntensity: 0.55 });
  o.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 26), cell, 0, 0.16));
  o.add(mesh(new THREE.CylinderGeometry(0.133, 0.133, 0.05, 26), std('#e9eef2', 0.25, { metalness: 0.8 }), 0, 0.025), mesh(new THREE.CylinderGeometry(0.133, 0.133, 0.05, 26), std('#e9eef2', 0.25, { metalness: 0.8 }), 0, 0.3), mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 18), std('#ffc93d', 0.3, { metalness: 0.6 }), 0, 0.345));
  return o;
}
export function star() {
  const o = new THREE.Group();
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; const q = i % 2 ? 0.16 : 0.34; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }); geo.center();
  const m = mesh(geo, std('#ffc928', 0.25, { emissive: '#ff8a00', emissiveIntensity: 0.4, metalness: 0.45 }), 0, 0.62); m.name = 'star'; o.add(m);
  for (const [q, op] of [[0.4, 0.9], [0.3, 0.45]]) { const t = mesh(new THREE.TorusGeometry(q, 0.014, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: op, toneMapped: false }), 0, 0.02, 0, false); t.rotation.x = Math.PI / 2; o.add(t); }
  const beam = canvasTex(8, 128, (c) => { const q = c.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,210,70,0)'); q.addColorStop(1, 'rgba(255,190,40,.42)'); c.fillStyle = q; c.fillRect(0, 0, 8, 128); });
  o.add(mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.7, 36, 1, true), new THREE.MeshBasicMaterial({ map: beam, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }), 0, 0.86, 0, false));
  return o;
}
export function ball() {
  const t = canvasTex(256, 128, (c) => { ['#e4574c', '#ffffff', '#f2b632', '#ffffff', '#3d7edb', '#ffffff'].forEach((q, i) => { c.fillStyle = q; c.fillRect(i * 42.7, 0, 43, 128); }); });
  return mesh(new THREE.SphereGeometry(0.2, 32, 22), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.3, clearcoat: 0.8 }), 0, 0.2);
}
export function emojiSprite(ch) {
  const t = canvasTex(160, 160, (c) => { c.font = '124px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, 80, 90); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, toneMapped: false })); s.scale.setScalar(0.62); return s;
}
