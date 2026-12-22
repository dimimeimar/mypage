import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, CameraOff, Hand, RotateCcw, Trash2, Gamepad2, ArrowUp, CornerUpLeft, CornerUpRight, Music } from 'lucide-react';
import LoonaStage from './LoonaStage';
import useEngine from './useEngine';
import { COLS, ROWS } from './worlds';
import { startTracking, BONES } from './handTracker';
import { features, classify, selfTest, fitMap, MAX_SAMPLES, GOOD_SAMPLES } from './handModel';
import { playFx } from './audio';

/* «Δίδαξε το AI»: το παιδί δείχνει δικά του σήματα με το χέρι, το AI τα μαθαίνει και οδηγεί με αυτά το ρομπότ.
   Κρατιούνται μόνο οι αριθμοί των 21 σημείων, στη μνήμη της σελίδας. Καμία εικόνα δεν αποθηκεύεται ή στέλνεται. */

const ACTIONS = [
  { id: 'FORWARD', color: '#3d8bff', Icon: ArrowUp },
  { id: 'LEFT', color: '#ff9f1c', Icon: CornerUpLeft },
  { id: 'RIGHT', color: '#1fb489', Icon: CornerUpRight },
  { id: 'DANCE', color: '#c452e0', Icon: Music },
];
const COLOR = Object.fromEntries(ACTIONS.map((a) => [a.id, a.color]));
const TAKE = 30;           // παραδείγματα σε κάθε εγγραφή
const STABLE = 4;          // ίδια απάντηση σε τόσα καρέ στη σειρά πριν κουνηθεί το ρομπότ
const BEST_KEY = 'loona-ai-best';

// Πίστα με 5 μπαταρίες σε τυχαίες θέσεις. Το ρομπότ κοιτάει προς τα πάνω, ώστε το αριστερά να είναι αριστερά και στην οθόνη.
const aiWorld = () => {
  const walls = [[1, 1], [7, 1], [1, 5], [7, 5]];
  const start = { x: 4, y: 3, dir: 0 };
  const items = [];
  while (items.length < 5) {
    const x = Math.floor(Math.random() * COLS); const y = Math.floor(Math.random() * ROWS);
    const far = Math.abs(x - start.x) + Math.abs(y - start.y) > 1;
    if (far && !walls.some(([a, b]) => a === x && b === y) && !items.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 2)) items.push([x, y]);
  }
  return { theme: 'neon', start, goal: null, items, walls };
};

const AiTrainer = ({ t: page, bt }) => {
  const t = page.ai;
  const video = useRef(null);
  const overlay = useRef(null);
  const brain = useRef(null);
  const stopCam = useRef(null);
  const samples = useRef([]);
  const map = useRef(null);
  const rec = useRef(null);          // { label, left, take }
  const steady = useRef({ label: null, n: 0 });
  const lastUi = useRef(0);
  const driveRef = useRef(false);
  const startAt = useRef(0);

  const [cam, setCam] = useState('off');  // off | loading | on | camera (σφάλμα άδειας) | load (σφάλμα φόρτωσης)
  const [counts, setCounts] = useState({});
  const [teach, setTeach] = useState(null); // { label, count: 3..1 | 0 γράφει }
  const [guess, setGuess] = useState({ label: null, scores: {}, hand: false });
  const [drive, setDrive] = useState(false);
  const [test, setTest] = useState(null);
  const [full, setFull] = useState(false);
  const [time, setTime] = useState(null);
  const [best, setBest] = useState(() => { try { return Number(localStorage.getItem(BEST_KEY)) || null; } catch { return null; } });

  const onFx = (name) => {
    if (name !== 'win') return;
    const s = Math.round((performance.now() - startAt.current) / 100) / 10;
    driveRef.current = false; setDrive(false); setTime(s);
    if (!best || s < best) { setBest(s); try { localStorage.setItem(BEST_KEY, String(s)); } catch { /* δεν κρατιέται */ } }
  };
  const { engine, state, world, load, stage } = useEngine({ texts: { bump: page.bump, sounds: bt.sounds_shown }, onFx });
  useEffect(() => { load(aiWorld()); }, [load]);

  /* ───── Σχέδια ───── */
  const drawHand = (pts, color) => {
    const c = overlay.current; if (!c) return;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    if (!pts) return;
    const P = pts.map((p) => [p.x * c.width, p.y * c.height]);
    g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = color; g.shadowColor = color; g.shadowBlur = 14;
    BONES.forEach(([a, b]) => { g.beginPath(); g.moveTo(...P[a]); g.lineTo(...P[b]); g.stroke(); });
    g.shadowBlur = 0; g.fillStyle = '#fff';
    P.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); });
  };
  const drawBrain = useCallback((f, label) => {
    const c = brain.current; if (!c) return;
    const g = c.getContext('2d'); const w = c.width; const h = c.height;
    g.fillStyle = '#0b0f1f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(126,240,255,.09)'; g.lineWidth = 1;
    for (let i = 1; i < 10; i += 1) { g.beginPath(); g.moveTo((i * w) / 10, 0); g.lineTo((i * w) / 10, h); g.moveTo(0, (i * h) / 10); g.lineTo(w, (i * h) / 10); g.stroke(); }
    if (!map.current) return;
    const at = (q) => { const [x, y] = map.current(q); return [12 + x * (w - 24), 12 + y * (h - 24)]; };
    g.globalAlpha = 0.85;
    samples.current.forEach((s) => { const [x, y] = at(s.f); g.fillStyle = COLOR[s.label]; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); });
    g.globalAlpha = 1;
    if (f) {
      const [x, y] = at(f);
      if (label) samples.current.filter((s) => s.label === label).slice(-60).filter((_, i) => i % 8 === 0).forEach((s) => { const [a, b] = at(s.f); g.strokeStyle = `${COLOR[label]}66`; g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke(); });
      g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 18; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.shadowBlur = 0;
      g.strokeStyle = label ? COLOR[label] : '#ffffff88'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 14, 0, 7); g.stroke();
    }
  }, []);

  const retrain = useCallback(() => {
    const s = samples.current;
    map.current = fitMap(s);
    const c = {};
    s.forEach((q) => { c[q.label] = (c[q.label] || 0) + 1; });
    setCounts(c);
    setTest(Object.keys(c).length > 1 ? selfTest(s) : null);
    drawBrain(null);
  }, [drawBrain]);

  /* ───── Κάθε καρέ της κάμερας ───── */
  const frame = useRef(() => {});
  frame.current = (pts) => {
    const v = video.current;
    const f = pts ? features(pts, v?.videoWidth ? v.videoWidth / v.videoHeight : 4 / 3) : null;
    const r = rec.current;
    if (r && f) {
      samples.current.push({ label: r.label, f, take: r.take });
      r.left -= 1;
      drawHand(pts, COLOR[r.label]);
      if (r.left % 5 === 0) setTeach({ label: r.label, count: 0, done: 1 - r.left / TAKE });
      if (r.left <= 0) {
        rec.current = null;
        // κρατάμε τα πιο πρόσφατα: ένα κακό πρώτο μάθημα διορθώνεται με νέα παραδείγματα
        const mine = samples.current.filter((s) => s.label === r.label);
        const drop = new Set(mine.slice(0, Math.max(0, mine.length - MAX_SAMPLES)));
        samples.current = samples.current.filter((s) => !drop.has(s));
        setTeach(null); playFx('collect'); retrain();
      }
      return;
    }
    const g = f && samples.current.length ? classify(samples.current, f) : { label: null, scores: {} };
    drawHand(pts, g.label ? COLOR[g.label] : '#7ef0ff');
    drawBrain(f, g.label);
    if (steady.current.label === g.label) steady.current.n += 1; else steady.current = { label: g.label, n: 1 };
    if (driveRef.current && g.label && steady.current.n >= STABLE) engine.command(g.label);
    const now = performance.now();
    if (now - lastUi.current > 120) { lastUi.current = now; setGuess({ label: g.label, scores: g.scores, hand: !!f }); }
  };

  const openCam = async () => {
    setCam('loading');
    try {
      const stop = await startTracking(video.current, (p) => frame.current(p));
      if (!overlay.current) { stop(); return; } // έκλεισε η σελίδα στο μεταξύ
      stopCam.current = stop;
      setCam('on');
      drawBrain(null);
    } catch (e) { console.warn('camera:', e); setCam(e.message === 'camera' ? 'camera' : 'load'); }
  };
  const closeCam = useCallback(() => {
    stopCam.current?.(); stopCam.current = null; rec.current = null; driveRef.current = false;
    setTeach(null); setDrive(false); setCam('off'); setGuess({ label: null, scores: {}, hand: false });
  }, []);
  useEffect(() => () => stopCam.current?.(), []);

  // 3, 2, 1 και μετά γράφει μόνο του: το παιδί έχει τα χέρια ελεύθερα
  useEffect(() => {
    if (!teach || teach.count === 0) return undefined;
    playFx('click');
    const id = setTimeout(() => {
      if (teach.count > 1) setTeach({ ...teach, count: teach.count - 1 });
      else { rec.current = { label: teach.label, left: TAKE, take: Date.now() }; setTeach({ label: teach.label, count: 0, done: 0 }); }
    }, 750);
    return () => clearTimeout(id);
  }, [teach]);

  const beginTeach = (label) => { if (rec.current) return; driveRef.current = false; setDrive(false); setTeach({ label, count: 3 }); };
  const forget = (label) => { samples.current = samples.current.filter((s) => label && s.label !== label); retrain(); };

  const known = Object.keys(counts).length;
  const canDrive = cam === 'on' && known >= 2 && !teach;
  const toggleDrive = () => {
    if (drive) { driveRef.current = false; setDrive(false); return; }
    engine.stop(); load(aiWorld()); setTime(null);
    startAt.current = performance.now(); steady.current = { label: null, n: 0 };
    driveRef.current = true; setDrive(true);
  };

  const status = useMemo(() => {
    if (cam !== 'on') return '';
    if (teach) return teach.count ? `${t.getReady} ${teach.count}` : guess.hand || rec.current ? t.recording : t.noHand;
    if (!guess.hand) return t.noHand;
    if (!known) return t.teachFirst;
    return guess.label ? `${t.iSee} ${t.actions[guess.label]}` : t.dontKnow;
  }, [cam, teach, guess, known, t]);

  const got = state ? state.collected.length : 0;

  return (
    <div className="ai">
      <p className="ai-lead">{t.lead}</p>
      <div className="ai-grid">
        <div className="ai-left">
          <div className={`ai-cam${cam === 'on' ? ' is-on' : ''}`}>
            <video ref={video} playsInline muted aria-label={t.cameraLabel} />
            <canvas ref={overlay} width="640" height="480" aria-hidden="true" />
            {cam !== 'on' && (
              <div className="ai-cam__off">
                <Hand size={42} />
                {cam === 'camera' && <p role="alert">{t.errCamera}</p>}
                {cam === 'load' && <p role="alert">{t.errLoad}</p>}
                <button type="button" className="loona-btn loona-btn--go loona-btn--big" onClick={openCam} disabled={cam === 'loading'}><Camera size={18} /> {cam === 'loading' ? t.loading : t.open}</button>
                <small>{t.private}</small>
              </div>
            )}
            {cam === 'on' && teach?.count > 0 && <div className="ai-count" key={teach.count}>{teach.count}</div>}
            {cam === 'on' && teach?.count === 0 && <div className="ai-rec"><i style={{ width: `${(teach.done || 0) * 100}%`, background: COLOR[teach.label] }} /></div>}
            {cam === 'on' && <div className="ai-status" role="status" style={guess.label && !teach ? { background: COLOR[guess.label] } : undefined}>{status}</div>}
            {cam === 'on' && <button type="button" className="ai-cam__x" onClick={closeCam} title={t.close} aria-label={t.close}><CameraOff size={16} /></button>}
          </div>

          <div className="ai-teach">
            {ACTIONS.map(({ id, color, Icon }) => {
              const n = counts[id] || 0; const p = guess.scores[id] || 0;
              return (
                <div key={id} className={`ai-card${guess.label === id && !teach ? ' is-hot' : ''}`} style={{ '--c': color }}>
                  <div className="ai-card__top"><Icon size={18} /><strong>{t.actions[id]}</strong>
                    {n > 0 && <button type="button" onClick={() => forget(id)} title={t.forget} aria-label={`${t.forget}: ${t.actions[id]}`}><Trash2 size={14} /></button>}
                  </div>
                  <div className="ai-card__bar" aria-hidden="true"><i style={{ width: `${Math.round(p * 100)}%` }} /></div>
                  <small>{n ? `${n} ${t.examples}${n < GOOD_SAMPLES ? ` · ${t.needMore}` : ''}` : t.noExamples}</small>
                  <button type="button" className="loona-btn ai-card__teach" disabled={cam !== 'on' || !!teach} onClick={() => beginTeach(id)}>{n ? t.teachMore : t.teach}</button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ai-right">
          <div className={`loona-sim${full ? ' is-full' : ''}`}>
            <div className="loona-sim__bar">
              <strong>{t.driveTitle}</strong>
              <div className="loona-sim__ctrl">
                <button type="button" className={`loona-btn ${drive ? 'loona-btn--stop' : 'loona-btn--go'}`} disabled={!canDrive && !drive} onClick={toggleDrive}><Gamepad2 size={16} /> {drive ? page.stop : t.drive}</button>
              </div>
            </div>
            <LoonaStage ref={stage} world={world} state={state} t={page} onTouch={engine.touch} full={full} setFull={setFull}>
              <div className="loona-hud">🔋 {got}/5</div>
              {best && <div className="loona-hud loona-hud--right">🏆 {best}″</div>}
              {drive && <div className="ai-now" style={{ background: guess.label ? COLOR[guess.label] : undefined }}>{guess.label ? t.actions[guess.label] : guess.hand ? t.dontKnow : t.noHand}</div>}
              {time && (
                <div className="loona-win" role="status">
                  <h3>{t.winTitle}</h3>
                  <p>{t.winTime} {time}″{time === best ? ` ${t.record}` : ''}</p>
                  <button type="button" className="loona-btn loona-btn--go" onClick={toggleDrive} disabled={!canDrive}><RotateCcw size={16} /> {page.again}</button>
                </div>
              )}
            </LoonaStage>
            {!drive && !time && <p className="loona-sim__hint">{canDrive ? t.driveReady : t.driveWait}</p>}
          </div>

          <div className="ai-brain">
            <canvas ref={brain} width="420" height="240" aria-label={t.brainTitle} role="img" />
            <div>
              <h3>{t.brainTitle}</h3>
              <p>{t.brainText}</p>
              {test && (
                <p className={`ai-test${test.confused ? ' is-warn' : ''}`} role="status">
                  <b>{t.testScore} {Math.round(test.accuracy * 100)}%.</b>{' '}
                  {test.confused ? `${t.confuses} ${t.actions[test.confused[0]]} / ${t.actions[test.confused[1]]}. ${t.confusesFix}` : t.testGood}
                </p>
              )}
              {known > 0 && <button type="button" className="adm-link" onClick={() => forget(null)}>{t.forgetAll}</button>}
            </div>
          </div>
        </div>
      </div>

      <div className="ai-tries">
        <h3>{t.triesTitle}</h3>
        <ol>{t.tries.map((q) => <li key={q}>{q}</li>)}</ol>
      </div>
    </div>
  );
};

export default AiTrainer;
