import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, MousePointerClick, Play, Square, Volume2, Maximize2, Minimize2, Settings2, RotateCcw, Star } from 'lucide-react';
import LoonaStage from './LoonaStage';
import useEngine from './useEngine';
import { freeWorld } from './worlds';
import { startTracking, BONES } from './handTracker';
import { makeTask, choices, readHand, LEVELS, TOPIC_IDS, TOPICS } from './says';
import { playFx, isMuted } from './audio';

/* «Loona Says»: η Loona δίνει εντολές στα αγγλικά και τα παιδιά τις κάνουν στον αέρα, μπροστά στην κάμερα.
   Όλη η παρτίδα ζει στο ref G και ζωγραφίζεται σε έναν καμβά. Το React ξέρει μόνο ό,τι φαίνεται γύρω του.
   Η εικόνα αναλύεται στη συσκευή και δεν αποθηκεύεται. */

const W = 1280; const H = 720;
const ROUNDS = 10;
const LIMIT = { pop: 14, sign: 11, trap: 4.2 };   // δευτερόλεπτα για κάθε εντολή
const HOLD = { pop: 0.4, sign: 0.6 };             // πόσο κρατάμε το δάχτυλο ή το σήμα, για να μη σκάει τίποτα κατά λάθος
const TEAM = ['#ff4d5e', '#3d8bff'];
const PRAISE = ['Great job!', 'Well done!', 'Yes! Perfect!', 'You are fast!', 'Awesome!'];
const NOTES = { NEUTRAL: '', HAPPY: 'EARS', SAD: 'SHAKE' };

const AirGame = ({ t: page, gt: t, bt }) => {
  const video = useRef(null); const canvas = useRef(null);
  const stopCam = useRef(null); const alive = useRef(true);
  const hands = useRef([]);          // [{ pts, tip, side, info }]
  const pointer = useRef(null);      // χωρίς κάμερα: το ποντίκι είναι το δάχτυλο
  const G = useRef({ phase: 'idle' });

  const [source, setSource] = useState('off');  // off | loading | cam | touch | camera / load (σφάλμα)
  const [level, setLevel] = useState('words');
  const [topic, setTopic] = useState('robots');
  const [teams, setTeams] = useState(1);
  const [listen, setListen] = useState(false);
  const [full, setFull] = useState(false);
  const [stageFull, setStageFull] = useState(false);
  const [ui, setUi] = useState({ phase: 'idle', score: [0, 0], round: 0, text: '', note: '', kind: '' });
  const [sees, setSees] = useState('');
  const seesAt = useRef(0);

  const { engine, state, world, load, stage } = useEngine({ texts: { bump: page.bump, sounds: bt.sounds_shown } });
  useEffect(() => { load(freeWorld('room')); }, [load]);

  const speak = useCallback((text, rate = 0.9) => {
    stage.current?.fx('say', { text, rate });
  }, [stage]);
  const react = (face, bubble, trick) => engine.express({ face, bubble, trick: trick ?? NOTES[face] ?? '' });
  const sync = (more) => { const g = G.current; setUi((u) => ({ ...u, phase: g.phase, score: [...g.score], round: g.round, ...more })); };

  /* ───── Ροή της παρτίδας ───── */
  const nextRound = () => {
    const g = G.current;
    g.round += 1;
    if (g.round > ROUNDS) { finish(); return; }
    const task = makeTask({ level: g.level, topic: g.topic, used: g.used, hands: hands.current.map((h) => h.info).filter(Boolean), camera: g.camera, traps: g.traps, last: g.last });
    g.task = task; g.last = task.id; g.used.push(task.word); g.traps = task.trap ? g.traps + 1 : 0;
    g.phase = 'play'; g.t = 0; g.limit = task.trap ? LIMIT.trap : LIMIT[task.kind] + (g.level === 'riddles' ? 6 : 0);
    g.hold = [0, 0]; g.slipped = false; g.lock = [0, 0]; g.tries = [0, 0];
    g.bubbles = [];
    if (task.kind === 'pop') {
      const zones = g.teams === 2 ? [[0, W / 2], [W / 2, W]] : [[0, W]];
      const n = g.teams === 2 ? 4 : 5;
      zones.forEach(([a, b], team) => {
        choices(task, n).forEach((item, i) => {
          const col = g.teams === 2 ? i % 2 : i; const row = g.teams === 2 ? Math.floor(i / 2) : i % 2;
          const cols = g.teams === 2 ? 2 : n; const w = (b - a) / cols;
          g.bubbles.push({ item, team, x: a + w * (col + 0.5) + (g.teams === 2 ? (team ? 38 : -38) : 0), y: g.teams === 2 ? 270 + row * 235 : 300 + row * 190, r: g.teams === 2 ? 88 : 92, ph: Math.random() * 6, hold: 0, off: false, born: -i * 0.07 });
        });
      });
    }
    react('NEUTRAL', g.listen && !isMuted() ? '👂' : task.say);
    speak(task.say, g.level === 'riddles' ? 0.85 : 0.92);
    sync({ text: task.say, note: '', kind: '' });
  };

  // good: πέτυχε. team: ποια ομάδα έκανε την κίνηση (null αν τέλειωσε ο χρόνος)
  const resolve = (good, team, at) => {
    const g = G.current; const { task } = g;
    g.phase = 'reveal'; g.t = 0;
    let note; let kind = good ? 'ok' : 'bad';
    if (task.trap) {
      if (good) { g.score[0] += 1; if (g.teams === 2) g.score[1] += 1; note = 'Good! I didn’t say “Loona says”.'; } else { if (g.teams === 2) g.score[1 - team] += 1; g.slipped = true; note = 'Oh no! I didn’t say “Loona says”!'; }
    } else if (good && g.teams === 1 && g.tries[0]) { note = `Yes, that’s it! First try gets the point.`; } else if (good) { g.score[team] += 1; note = PRAISE[Math.floor(Math.random() * PRAISE.length)]; } else { note = task.kind === 'pop' ? `Time’s up! It was: ${task.word}` : 'Time’s up!'; kind = 'bad'; }
    if (!good || g.slipped) g.missed.add(task.kind === 'pop' && !task.trap ? task.word : null);
    if (good) { playFx(task.kind === 'pop' && !task.trap ? 'pop' : 'collect'); if (at) burst(at.x, at.y, g.teams === 2 ? TEAM[team] : '#4dffb4'); } else playFx('wrong');
    react(good ? 'HAPPY' : 'SAD', note);
    if (!good) speak(note, 1);
    g.reveal = good ? 1.5 : 2.6;
    sync({ note, kind, text: task.say });
  };

  const finish = () => {
    const g = G.current; g.phase = 'over'; g.bubbles = [];
    playFx('win'); react('LOVE', '♪ ♫', 'DANCE');
    sync({ text: '', note: '', kind: '', missed: [...g.missed].filter(Boolean) });
  };
  const start = () => {
    const touch = source === 'touch';
    const lv = touch && (level === 'signs' || level === 'says') ? 'words' : level;
    G.current = { phase: 'count', t: 0, round: 0, score: [0, 0], used: [], missed: new Set(), traps: 0, last: '', bubbles: [], parts: [], level: lv, topic, teams: touch ? 1 : teams, listen, camera: !touch };
    react('HAPPY', 'Are you ready?'); speak('Are you ready?', 1);
    sync({ text: '', note: '', kind: '' });
  };
  const quit = useCallback(() => {
    G.current = { phase: 'idle', score: [0, 0], round: 0, bubbles: [], parts: [] };
    window.speechSynthesis?.cancel();
    engine.express({ face: 'NEUTRAL', bubble: '' });
    setUi({ phase: 'idle', score: [0, 0], round: 0, text: '', note: '', kind: '' });
  }, [engine]);

  /* ───── Σχέδιο ───── */
  const burst = (x, y, color) => {
    const g = G.current;
    for (let i = 0; i < 34; i += 1) { const a = Math.random() * 6.283; const v = 160 + Math.random() * 520; g.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 1, r: 4 + Math.random() * 9, c: Math.random() < 0.6 ? color : ['#ffd60a', '#ff7ab8', '#7ef0ff'][i % 3] }); }
  };
  const drawBubble = (c, b, g) => {
    const s = Math.min(1, Math.max(0, (g.t - b.born) * 4)); if (s <= 0) return;
    const reveal = g.phase === 'reveal'; const right = b.item === g.task.target;
    if (reveal && right && b.popped) return;
    const x = b.x + Math.sin(g.clock * 0.9 + b.ph) * 14 + (b.shake > 0 ? Math.sin(g.clock * 60) * 9 * b.shake : 0); const y = b.y + Math.cos(g.clock * 1.2 + b.ph) * 16;
    b.sx = x; b.sy = y;
    const r = b.r * s * (reveal && right ? 1.12 + Math.sin(g.clock * 9) * 0.04 : 1);
    c.globalAlpha = b.off ? 0.55 : reveal && !right ? 0.3 : 1;
    const q = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.55, 'rgba(224,244,255,.78)'); q.addColorStop(1, 'rgba(120,205,255,.6)');
    c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.95)'; c.stroke();
    if (b.item.colour) { c.fillStyle = b.item.colour; c.beginPath(); c.arc(x, y, r * 0.66, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(20,26,36,.25)'; c.stroke(); } else { c.fillStyle = '#141a24'; c.font = `${r * 1.02}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.item.emoji, x, y + r * 0.06); }
    c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(x - r * 0.42, y - r * 0.55, r * 0.2, r * 0.1, -0.7, 0, 7); c.fill();
    if (b.hold > 0) { c.lineWidth = 12; c.lineCap = 'round'; c.strokeStyle = '#1fd18f'; c.beginPath(); c.arc(x, y, r + 9, -Math.PI / 2, -Math.PI / 2 + Math.min(1, b.hold / HOLD.pop) * 6.283); c.stroke(); }
    // μετά από λάθος (ή στο τέλος του γύρου) φαίνεται η λέξη: το λάθος μαθαίνει κι αυτό κάτι
    if (b.off || (reveal && right)) {
      c.globalAlpha = 1; c.font = '800 34px Inter,system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const w = c.measureText(b.item.en).width + 34; c.fillStyle = right ? '#12936b' : 'rgba(20,26,36,.9)'; c.beginPath(); c.roundRect(x - w / 2, y + r - 14, w, 50, 25); c.fill(); c.fillStyle = '#fff'; c.fillText(b.item.en, x, y + r + 12);
    }
    c.globalAlpha = 1;
  };
  const draw = (c, g) => {
    const v = video.current;
    if (source === 'cam' && v?.videoWidth) {
      const k = Math.max(W / v.videoWidth, H / v.videoHeight); const w = v.videoWidth * k; const h = v.videoHeight * k;
      c.save(); c.translate(W, 0); c.scale(-1, 1); c.drawImage(v, (W - w) / 2, (H - h) / 2, w, h); c.restore();
      c.fillStyle = 'rgba(10,14,28,.22)'; c.fillRect(0, 0, W, H);
    } else {
      const q = c.createLinearGradient(0, 0, W, H); q.addColorStop(0, '#132a5c'); q.addColorStop(1, '#3b1c5e'); c.fillStyle = q; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 60; i += 1) { const r = 1 + ((i * 7) % 3); c.fillRect((i * 211) % W, (i * 97) % H, r, r); }
    }
    if (g.teams === 2 && g.phase !== 'idle') {
      [0, 1].forEach((s) => { const q = c.createLinearGradient(s ? W : 0, 0, s ? W - 150 : 150, 0); q.addColorStop(0, `${TEAM[s]}aa`); q.addColorStop(1, `${TEAM[s]}00`); c.fillStyle = q; c.fillRect(s ? W - 150 : 0, 0, 150, H); });
      c.setLineDash([18, 16]); c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke(); c.setLineDash([]);
    }
    if (g.phase === 'play' || g.phase === 'reveal') g.bubbles.forEach((b) => drawBubble(c, b, g));
    hands.current.forEach((h) => {
      const color = g.teams === 2 ? TEAM[h.side] : '#5ef2c6';
      if (h.pts) {
        c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = color; c.globalAlpha = 0.8;
        c.beginPath(); BONES.forEach(([a, b]) => { c.moveTo(h.pts[a].px, h.pts[a].py); c.lineTo(h.pts[b].px, h.pts[b].py); }); c.stroke();
        c.globalAlpha = 1; c.fillStyle = '#fff'; h.pts.forEach((p) => { c.beginPath(); c.arc(p.px, p.py, 5, 0, 7); c.fill(); });
      }
      c.fillStyle = `${color}66`; c.beginPath(); c.arc(h.tip.x, h.tip.y, 26, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(h.tip.x, h.tip.y, 11, 0, 7); c.fill();
    });
    // πόσο έμεινε για να μετρήσει το σήμα
    if (g.phase === 'play' && g.task.kind === 'sign') [0, 1].forEach((s) => {
      if (!g.hold[s]) return; const h = hands.current.find((q) => q.side === s || g.teams === 1); if (!h) return;
      c.lineWidth = 14; c.strokeStyle = '#1fd18f'; c.beginPath(); c.arc(h.mid.x, h.mid.y, 120, -Math.PI / 2, -Math.PI / 2 + Math.min(1, g.hold[s] / HOLD.sign) * 6.283); c.stroke();
    });
    g.parts?.forEach((p) => { c.globalAlpha = Math.max(0, p.life); c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r * p.life, 0, 7); c.fill(); });
    c.globalAlpha = 1;
    if (g.phase === 'count') { c.fillStyle = 'rgba(10,14,28,.4)'; c.fillRect(0, 0, W, H); const f = g.t % 0.9; c.fillStyle = '#fff'; c.font = `800 ${Math.round(300 - f * 90)}px Inter,system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(Math.max(1, 3 - Math.floor(g.t / 0.9))), W / 2, H / 2); }
    if (g.phase === 'play') { const k = Math.max(0, 1 - g.t / g.limit); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, H - 12, W, 12); c.fillStyle = g.task.trap || k > 0.3 ? '#4dffb4' : '#ff8c42'; c.fillRect(0, H - 12, W * (g.task.trap ? Math.max(0, 1 - g.t / LIMIT.sign) : k), 12); }
  };

  /* ───── Κάθε καρέ ───── */
  const step = (dt) => {
    const g = G.current; g.t = (g.t || 0) + dt; g.clock = (g.clock || 0) + dt;
    if (g.parts) { g.parts.forEach((p) => { p.life -= dt * 1.5; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; }); g.parts = g.parts.filter((p) => p.life > 0); }
    if (g.phase === 'count' && g.t > 2.7) { nextRound(); return; }
    if (g.phase === 'reveal' && g.t > g.reveal) { nextRound(); return; }
    if (g.phase !== 'play') return;
    const { task } = g; const settled = g.t > 0.7; // λίγος χρόνος να ακουστεί η εντολή πριν μετρήσει οτιδήποτε
    const list = hands.current;
    if (task.kind === 'pop') {
      for (const b of g.bubbles) {
        b.shake = Math.max(0, (b.shake || 0) - dt * 2.5);
        if (b.off || !settled || g.t < g.lock[b.team]) continue;
        const h = list.find((q) => (g.teams === 1 || q.side === b.team) && Math.hypot(q.tip.x - b.sx, q.tip.y - b.sy) < b.r * 1.02);
        b.hold = h ? b.hold + dt : Math.max(0, b.hold - dt * 2.5);
        if (h && (b.hold >= HOLD.pop || h.click)) {
          if (task.trap) { resolve(false, b.team); return; }
          if (b.item === task.target) { b.popped = true; resolve(true, b.team, { x: b.sx, y: b.sy }); return; }
          b.off = true; b.hold = 0; b.shake = 1; g.tries[b.team] += 1; g.lock[b.team] = g.t + 1.2; g.missed.add(task.word); playFx('wrong');
          react('SURPRISED', `That’s ${b.item.colour ? '' : /^[aeiou]/.test(b.item.en) ? 'an ' : /s$/.test(b.item.en) && b.item.en !== 'bus' ? '' : 'a '}${b.item.en}!`);
        }
      }
    } else if (settled) {
      for (let s = 0; s < g.teams; s += 1) {
        const h = list.find((q) => q.info && (g.teams === 1 || q.side === s) && task.sign.ok(q.info));
        g.hold[s] = h ? g.hold[s] + dt : Math.max(0, g.hold[s] - dt * 2);
        if (g.hold[s] >= HOLD.sign) { if (task.trap) resolve(false, s); else resolve(true, s, h?.mid); return; }
      }
    }
    if (g.t > g.limit) resolve(!!task.trap, null);
  };

  const run = useRef(() => {});
  run.current = (dt) => {
    if (source === 'touch') { const p = pointer.current; hands.current = p ? [{ tip: p, mid: p, side: p.x < W / 2 ? 0 : 1, click: p.click }] : []; }
    step(dt);
    if (pointer.current) pointer.current.click = false;
    const c = canvas.current?.getContext('2d'); if (c) draw(c, G.current);
  };
  useEffect(() => {
    let id = 0; let last = 0;
    const loop = (now) => { id = requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; run.current(dt); };
    id = requestAnimationFrame(loop);
    alive.current = true;
    return () => { alive.current = false; cancelAnimationFrame(id); stopCam.current?.(); window.speechSynthesis?.cancel(); };
  }, []);

  const onHands = useRef(() => {});
  onHands.current = (list) => {
    const v = video.current; if (!v?.videoWidth) return;
    const k = Math.max(W / v.videoWidth, H / v.videoHeight); const w = v.videoWidth * k; const h = v.videoHeight * k; const ratio = v.videoWidth / v.videoHeight;
    hands.current = list.map((raw) => {
      // καθρέφτης: το δεξί χέρι του παιδιού φαίνεται δεξιά
      const pts = raw.map((p) => ({ x: 1 - p.x, y: p.y, px: (1 - p.x) * w + (W - w) / 2, py: p.y * h + (H - h) / 2 }));
      const mid = { x: pts[9].px, y: pts[9].py };
      return { pts, tip: { x: pts[8].px, y: pts[8].py }, mid, side: mid.x < W / 2 ? 0 : 1, info: readHand(pts, ratio) };
    });
    const now = performance.now();
    if (now - seesAt.current > 200) {
      seesAt.current = now;
      setSees(hands.current.length ? hands.current.map(({ info: i }) => (i.thumbUp ? '👍' : i.fist ? '✊' : i.point ? { left: '👈', right: '👉', up: '👆', down: '👇' }[i.point] : `${i.count} ${t.fingers}`)).join(' + ') : t.noHand);
    }
  };
  const openCam = async () => {
    setSource('loading');
    try {
      const stop = await startTracking(video.current, (l) => onHands.current(l), 2);
      if (!alive.current) { stop(); return; }
      stopCam.current = stop; setSource('cam');
    } catch (e) { console.warn('camera:', e); setSource(e.message === 'camera' ? 'camera' : 'load'); }
  };
  const move = (e, click) => {
    if (source !== 'touch') return;
    const r = canvas.current.getBoundingClientRect();
    pointer.current = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, click: click || pointer.current?.click };
  };

  useEffect(() => {
    if (!full) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', onKey); document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [full]);

  const on = source === 'cam' || source === 'touch';
  const playing = ui.phase === 'count' || ui.phase === 'play' || ui.phase === 'reveal';
  const showText = !listen || isMuted() || ui.phase === 'reveal';
  const chip = (list, value, set, label, names, off = () => false) => (
    <div className="air-pick" role="group" aria-label={label}><span>{label}</span>
      {list.map((id) => <button key={id} type="button" className={value === id ? 'is-active' : ''} aria-pressed={value === id} disabled={off(id)} onClick={() => set(id)}>{names[id]}</button>)}
    </div>
  );
  const noSigns = source === 'touch';
  const lv = noSigns && (level === 'signs' || level === 'says') ? 'words' : level;
  const stars = ui.score[0] >= 9 ? 3 : ui.score[0] >= 6 ? 2 : ui.score[0] >= 3 ? 1 : 0;
  const twoTeams = G.current.teams === 2;

  return (
    <div className="ai air">
      <p className="ai-lead">{t.lead}</p>
      <div className={`air-grid${full ? ' is-full' : ''}`}>
        <div className="air-view">
          <video ref={video} playsInline muted aria-hidden="true" />
          <canvas ref={canvas} width={W} height={H} role="img" aria-label={t.levels[lv]} onPointerMove={(e) => move(e, false)} onPointerDown={(e) => move(e, true)} onPointerLeave={() => { pointer.current = null; }} />

          {playing && (
            <div className="air-top">
              {twoTeams ? <b className="air-score" style={{ background: TEAM[0] }}>{ui.score[0]}</b> : <b className="air-score">{ui.score[0]}</b>}
              {ui.text && <div className={`air-say${ui.kind ? ` is-${ui.kind}` : ''}`} role="status">{ui.note || (showText ? ui.text : '👂 Listen!')}</div>}
              {twoTeams ? <b className="air-score" style={{ background: TEAM[1] }}>{ui.score[1]}</b> : <b className="air-score air-score--round">{Math.min(ui.round, ROUNDS)}/{ROUNDS}</b>}
            </div>
          )}

          {!on && (
            <div className="air-panel">
              {source === 'camera' && <p role="alert">{page.ai.errCamera}</p>}
              {source === 'load' && <p role="alert">{page.ai.errLoad}</p>}
              <button type="button" className="loona-btn loona-btn--go loona-btn--big" onClick={openCam} disabled={source === 'loading'}><Camera size={19} /> {source === 'loading' ? t.loading : t.withCam}</button>
              <small>{page.ai.private}</small>
              <button type="button" className="loona-btn" onClick={() => setSource('touch')} disabled={source === 'loading'}><MousePointerClick size={16} /> {t.noCam}</button>
            </div>
          )}
          {on && ui.phase === 'idle' && (
            <div className="air-panel air-panel--setup">
              {chip(LEVELS, lv, setLevel, t.level, t.levels, (id) => noSigns && (id === 'signs' || id === 'says'))}
              {lv !== 'signs' && chip(TOPIC_IDS, topic, setTopic, t.topic, t.topics)}
              {!noSigns && chip([1, 2], teams, setTeams, t.players, { 1: t.one, 2: t.two })}
              <p>{t.how[lv]}{teams === 2 && !noSigns ? ` ${t.teamsNote}` : ''}{noSigns ? ` ${t.noCamNote}` : ''}</p>
              <label className="air-check"><input type="checkbox" checked={listen} onChange={(e) => setListen(e.target.checked)} /> {t.listen}</label>
              <button type="button" className="loona-btn loona-btn--go loona-btn--big" onClick={start}><Play size={19} /> {t.play}</button>
            </div>
          )}
          {ui.phase === 'over' && (
            <div className="air-panel">
              {twoTeams
                ? <h3>{ui.score[0] === ui.score[1] ? t.tie : `${t.wins} ${ui.score[0] > ui.score[1] ? t.red : t.blue}! 🏆`}</h3>
                : <><div className="loona-win__stars" aria-label={`${stars}/3`}>{[1, 2, 3].map((n) => <Star key={n} size={44} className={n <= stars ? 'is-on' : ''} />)}</div><h3>{t.done}</h3></>}
              <p className="air-final">{twoTeams ? <><b style={{ color: '#ff8d98' }}>{ui.score[0]}</b> : <b style={{ color: '#8dbaff' }}>{ui.score[1]}</b></> : <><b>{ui.score[0]}</b>/{ROUNDS} {t.points}</>}</p>
              {ui.missed?.length > 0
                ? <div className="air-words"><small>{t.practise}. {t.tapWord}</small><div>{ui.missed.map((w) => { const it = TOPICS[G.current.topic]?.find((q) => q.en === w); return <button key={w} type="button" onClick={() => speak(w, 0.75)}>{it?.emoji} {w}</button>; })}</div></div>
                : <small>{t.perfect}</small>}
              <div className="air-row"><button type="button" className="loona-btn" onClick={quit}><Settings2 size={16} /> {t.change}</button><button type="button" className="loona-btn loona-btn--go" onClick={start}><RotateCcw size={16} /> {t.again}</button></div>
            </div>
          )}

          <div className="air-tools">
            {ui.phase === 'play' && <button type="button" onClick={() => speak(G.current.task.say, 0.75)} title={t.repeat} aria-label={t.repeat}><Volume2 size={18} /></button>}
            {playing && <button type="button" onClick={quit} title={t.stop} aria-label={t.stop}><Square size={16} /></button>}
            <button type="button" onClick={() => setFull(!full)} title={full ? page.exitFull : page.goFull} aria-label={full ? page.exitFull : page.goFull}>{full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
          </div>
        </div>

        <aside className="air-side">
          <div className={`loona-sim${stageFull ? ' is-full' : ''}`}>
            <LoonaStage ref={stage} world={world} state={state} t={page} onTouch={engine.touch} full={stageFull} setFull={setStageFull} />
          </div>
          <div className="air-info">
            <h3>{t.seeTitle}</h3>
            {source === 'cam' && <p className="air-sees">{t.sees}: <b>{sees || t.noHand}</b></p>}
            <p>{t.see}</p>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default AirGame;
