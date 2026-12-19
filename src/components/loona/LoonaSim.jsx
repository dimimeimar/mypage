import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Square, RotateCcw, Smile, Hand, Circle, Mic } from 'lucide-react';

/* Προσομοίωση της Loona σε ένα πλέγμα: εκτελεί τα blocks του workspace βήμα βήμα.
   Δεν είναι ακριβής αντιγραφή του ρομπότ, δείχνει όμως στο παιδί αν η λογική του προγράμματος δουλεύει. */

const COLS = 9;
const ROWS = 7;
const CELL = 44;
const START = { x: 4, y: 3, dir: 0 };
const OBSTACLES = [[1, 1], [7, 1], [2, 5], [6, 5]];
const isBlocked = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS || OBSTACLES.some(([ox, oy]) => ox === x && oy === y);

const sleep = (ms, run) => new Promise((resolve) => {
  const id = setTimeout(resolve, ms);
  run.timers.add(id);
});

const ahead = (s, sign = 1) => {
  const rad = (s.dir * Math.PI) / 180;
  return { x: s.x + sign * Math.round(Math.sin(rad)), y: s.y - sign * Math.round(Math.cos(rad)) };
};

/* Το πρόσωπο της Loona: μάτια στην οθόνη του κεφαλιού */
const Eyes = ({ face }) => {
  const c = '#7ef0ff';
  switch (face) {
    case 'HAPPY': return <g stroke={c} strokeWidth="2.6" fill="none" strokeLinecap="round"><path d="M-9 1 q4 -6 8 0" /><path d="M1 1 q4 -6 8 0" /></g>;
    case 'SAD': return <g stroke={c} strokeWidth="2.6" fill="none" strokeLinecap="round"><path d="M-9 -2 q4 5 8 0" /><path d="M1 -2 q4 5 8 0" /></g>;
    case 'ANGRY': return <g fill={c}><path d="M-10 -3 l8 3 v3 h-8z" /><path d="M10 -3 l-8 3 v3 h8z" /></g>;
    case 'SURPRISED': return <g fill="none" stroke={c} strokeWidth="2.4"><circle cx="-5" cy="0" r="3.6" /><circle cx="5" cy="0" r="3.6" /></g>;
    case 'LOVE': return <g fill="#ff6b9a"><path d="M-5 3 l-4 -4 a2.3 2.3 0 0 1 4 -2.5 a2.3 2.3 0 0 1 4 2.5z" /><path d="M5 3 l-4 -4 a2.3 2.3 0 0 1 4 -2.5 a2.3 2.3 0 0 1 4 2.5z" /></g>;
    case 'SLEEPY': return <g stroke={c} strokeWidth="2.6" strokeLinecap="round"><path d="M-9 1 h7" /><path d="M2 1 h7" /></g>;
    default: return <g fill={c}><rect x="-8" y="-4" width="5" height="8" rx="2.5" /><rect x="3" y="-4" width="5" height="8" rx="2.5" /></g>;
  }
};

const LoonaSim = ({ getWorkspace, t, bt }) => {
  const [s, setS] = useState({ ...START, face: 'NEUTRAL', bubble: '', trick: '', seeing: '', running: false });
  const run = useRef(null);
  const state = useRef({ ...START, touched: false, seeing: '' });

  const patch = useCallback((p) => setS((o) => ({ ...o, ...p })), []);

  const stop = useCallback(() => {
    const r = run.current;
    if (r) {
      r.stopped = true;
      r.timers.forEach(clearTimeout);
      r.timers.clear();
    }
    run.current = null;
    getWorkspace()?.highlightBlock(null);
    patch({ running: false, trick: '' });
  }, [getWorkspace, patch]);

  const reset = useCallback(() => {
    stop();
    state.current = { ...START, touched: false, seeing: '' };
    setS({ ...START, face: 'NEUTRAL', bubble: '', trick: '', seeing: '', running: false });
  }, [stop]);

  useEffect(() => stop, [stop]);

  const evalBool = (b) => {
    if (!b) return false;
    const st = state.current;
    switch (b.type) {
      case 'loona_sense_obstacle': { const n = ahead(st); return isBlocked(n.x, n.y); }
      case 'loona_sense_touch': return st.touched;
      case 'loona_sense_sees': return st.seeing === b.getFieldValue('THING');
      case 'loona_not': return !evalBool(b.getInputTargetBlock('A'));
      default: return false;
    }
  };

  const exec = async (b, r) => {
    const ws = getWorkspace();
    if (r.stopped) return;
    ws?.highlightBlock(b.id);
    const st = state.current;
    switch (b.type) {
      case 'loona_move': {
        const sign = b.getFieldValue('DIR') === 'BACKWARD' ? -1 : 1;
        for (let i = 0; i < Number(b.getFieldValue('STEPS')) && !r.stopped; i += 1) {
          const n = ahead(st, sign);
          if (isBlocked(n.x, n.y)) {
            patch({ bubble: t.bump, face: 'SURPRISED' });
            await sleep(900, r);
            patch({ bubble: '' });
            break;
          }
          st.x = n.x; st.y = n.y;
          patch({ x: st.x, y: st.y });
          await sleep(420, r);
        }
        break;
      }
      case 'loona_turn': {
        const deg = Number(b.getFieldValue('DEG')) * (b.getFieldValue('DIR') === 'LEFT' ? -1 : 1);
        st.dir += deg;
        patch({ dir: st.dir });
        await sleep(380, r);
        break;
      }
      case 'loona_spin':
        st.dir += 360;
        patch({ dir: st.dir });
        await sleep(700, r);
        break;
      case 'loona_face':
        patch({ face: b.getFieldValue('FACE') });
        await sleep(400, r);
        break;
      case 'loona_trick': {
        const trick = b.getFieldValue('TRICK');
        patch({ trick });
        await sleep(1100, r);
        patch({ trick: trick === 'SIT' ? 'SIT' : '' });
        break;
      }
      case 'loona_say':
        patch({ bubble: b.getFieldValue('TEXT') || '...' });
        await sleep(1500, r);
        patch({ bubble: '' });
        break;
      case 'loona_sound':
        patch({ bubble: `🔊 ${bt.sounds_shown[b.getFieldValue('SOUND')] || ''}` });
        await sleep(1000, r);
        patch({ bubble: '' });
        break;
      case 'loona_wait':
        await sleep(Number(b.getFieldValue('SECS')) * 1000, r);
        break;
      case 'loona_repeat':
        for (let i = 0; i < Number(b.getFieldValue('TIMES')) && !r.stopped; i += 1) {
          await seq(b.getInputTargetBlock('DO'), r);
          await sleep(30, r);
        }
        break;
      case 'loona_forever':
        while (!r.stopped) {
          await seq(b.getInputTargetBlock('DO'), r);
          await sleep(60, r); // πάντα μια μικρή παύση, για να μην παγώσει η σελίδα με άδειο «για πάντα»
        }
        break;
      case 'loona_if':
        if (evalBool(b.getInputTargetBlock('COND'))) await seq(b.getInputTargetBlock('DO'), r);
        break;
      case 'loona_ifelse':
        await seq(b.getInputTargetBlock(evalBool(b.getInputTargetBlock('COND')) ? 'DO' : 'ELSE'), r);
        break;
      case 'loona_end':
        stop();
        break;
      default:
        break;
    }
  };

  // Εκτελεί μια σειρά από blocks (ενωμένα το ένα κάτω από το άλλο)
  const seq = async (first, r) => {
    for (let b = first; b && !r.stopped; b = b.getNextBlock()) {
      if (b.isEnabled()) await exec(b, r);
    }
  };

  // Τρέχει όλα τα σενάρια που ξεκινούν με ένα γεγονός (π.χ. όλα τα «όταν αγγίξω το κεφάλι»)
  const newRun = (ws) => {
    const r = { stopped: false, timers: new Set(), active: new Set() };
    // Αν υπάρχουν γεγονότα (άγγιγμα, «βλέπει» κ.λπ.), το πρόγραμμα μένει ενεργό και τα περιμένει μέχρι το Στοπ
    r.hasListeners = ws.getTopBlocks(false).some((h) => ['loona_touch', 'loona_sees', 'loona_hears'].includes(h.type) && h.getNextBlock());
    run.current = r;
    patch({ running: true });
    return r;
  };

  const fire = (type, thing) => {
    const ws = getWorkspace();
    if (!ws) return;
    // Γεγονός χωρίς πατημένο «Έναρξη»: ξεκινά μόνο το αντίστοιχο σενάριο
    const r = run.current || (type !== 'loona_start' ? newRun(ws) : null);
    if (!r) return;
    ws.getTopBlocks(true)
      .filter((h) => h.type === type && (!thing || h.getFieldValue('THING') === thing) && !r.active.has(h.id))
      .forEach((h) => {
        r.active.add(h.id);
        seq(h.getNextBlock(), r).finally(() => {
          r.active.delete(h.id);
          if (run.current === r && r.active.size === 0 && !r.hasListeners) stop();
          else if (run.current === r && r.active.size === 0) getWorkspace()?.highlightBlock(null);
        });
      });
  };

  const start = () => {
    reset();
    const ws = getWorkspace();
    if (!ws) return;
    const r = newRun(ws);
    fire('loona_start');
    if (r.active.size === 0 && !r.hasListeners) stop();
  };

  const touch = () => {
    state.current.touched = true;
    const r = run.current;
    if (r) r.timers.add(setTimeout(() => { state.current.touched = false; }, 1500));
    else setTimeout(() => { state.current.touched = false; }, 1500);
    fire('loona_touch');
  };

  const show = (thing) => {
    state.current.seeing = thing;
    patch({ seeing: thing });
    setTimeout(() => {
      if (state.current.seeing === thing) { state.current.seeing = ''; patch({ seeing: '' }); }
    }, 3000);
    fire('loona_sees', thing);
  };

  const px = s.x * CELL + CELL / 2;
  const py = s.y * CELL + CELL / 2;
  const thingIcon = { FACE: '🙂', HAND: '✋', BALL: '⚽' }[s.seeing];

  return (
    <div className="loona-sim">
      <div className="loona-sim__bar">
        <strong>{t.simTitle}</strong>
        <div className="loona-sim__ctrl">
          {!s.running
            ? <button type="button" className="loona-btn loona-btn--go" onClick={start}><Play size={16} /> {t.run}</button>
            : <button type="button" className="loona-btn loona-btn--stop" onClick={stop}><Square size={15} /> {t.stop}</button>}
          <button type="button" className="loona-btn" onClick={reset} title={t.reset} aria-label={t.reset}><RotateCcw size={16} /></button>
        </div>
      </div>

      <svg className="loona-sim__stage" viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`} role="img" aria-label={t.simTitle}>
        {Array.from({ length: COLS * ROWS }, (_, i) => (
          <rect key={i} x={(i % COLS) * CELL} y={Math.floor(i / COLS) * CELL} width={CELL} height={CELL}
            fill={(i + Math.floor(i / COLS)) % 2 ? '#eef3f7' : '#f6f9fb'} />
        ))}
        {OBSTACLES.map(([x, y]) => (
          <g key={`${x}-${y}`} transform={`translate(${x * CELL + 6} ${y * CELL + 6})`}>
            <rect width={CELL - 12} height={CELL - 12} rx="5" fill="#d9a66b" stroke="#b07f45" strokeWidth="2" />
            <path d={`M4 ${(CELL - 12) / 2} H${CELL - 16}`} stroke="#b07f45" strokeWidth="2" />
          </g>
        ))}

        <g className="loona-bot" style={{ transform: `translate(${px}px, ${py}px)` }} onClick={touch} role="button" aria-label={t.simHint}>
          <g className={`loona-bot__turn${s.trick ? ` is-${s.trick.toLowerCase()}` : ''}`} style={{ transform: `rotate(${s.dir}deg) scale(1.2)` }}>
            <ellipse cx="-11" cy="-15" rx="5" ry="8" fill="#e9edf2" stroke="#9aa7b5" strokeWidth="1.5" className="loona-ear loona-ear--l" />
            <ellipse cx="11" cy="-15" rx="5" ry="8" fill="#e9edf2" stroke="#9aa7b5" strokeWidth="1.5" className="loona-ear loona-ear--r" />
            <rect x="-17" y="-13" width="34" height="30" rx="14" fill="#ffffff" stroke="#9aa7b5" strokeWidth="1.5" />
            <rect x="-13" y="-9" width="26" height="16" rx="7" fill="#1d2733" />
            <g transform="translate(0 -1)"><Eyes face={s.face} /></g>
            <path d="M-4 -20 l4 -5 l4 5" fill="#4c7ff0" />
          </g>
        </g>
        {thingIcon && <text x={px} y={py - 30} textAnchor="middle" fontSize="22">{thingIcon}</text>}
        {s.bubble && (
          <g transform={`translate(${Math.min(Math.max(px, 90), COLS * CELL - 90)} ${Math.max(py - 40, 24)})`}>
            <rect x="-86" y="-17" width="172" height="28" rx="14" fill="#fff" stroke="#1d2733" strokeWidth="1.5" />
            <text y="2" textAnchor="middle" fontSize="13" fontWeight="600" fill="#1d2733">{s.bubble.length > 26 ? `${s.bubble.slice(0, 25)}…` : s.bubble}</text>
          </g>
        )}
      </svg>

      <p className="loona-sim__hint">{t.simHint}</p>
      <div className="loona-sim__events">
        <button type="button" onClick={() => show('FACE')}><Smile size={15} /> {t.events.FACE}</button>
        <button type="button" onClick={() => show('HAND')}><Hand size={15} /> {t.events.HAND}</button>
        <button type="button" onClick={() => show('BALL')}><Circle size={15} /> {t.events.BALL}</button>
        <button type="button" onClick={() => fire('loona_hears')}><Mic size={15} /> {t.events.HEAR}</button>
      </div>
    </div>
  );
};

export default LoonaSim;
