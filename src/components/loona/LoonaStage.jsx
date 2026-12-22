import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Eye, Maximize2, Minimize2, Video, Rotate3d, Volume2, VolumeX } from 'lucide-react';
import { createStage } from './stage3d';
import { playFx, isMuted, setMuted } from './audio';
import Stage2D from './Stage2D';

/* Το «παράθυρο» της προσομοίωσης: 3D σκηνή, συννεφάκι, κουμπιά κάμερας, ήχος, πλήρης οθόνη.
   Από έξω: ref.fx(name, data) για εφέ. children: ό,τι θέλει κάθε λειτουργία να βάλει πάνω από τη σκηνή. */
const LoonaStage = forwardRef(({ world, state, t, onTouch, children, full, setFull }, ref) => {
  const host = useRef(null);
  const stage = useRef(null);
  const bubble = useRef(null);
  const touchRef = useRef(onTouch);
  touchRef.current = onTouch;
  const [flat, setFlat] = useState(false);
  const [view, setView] = useState('orbit');
  const [quiet, setQuiet] = useState(isMuted());

  const touch = useCallback(() => { playFx('touch'); touchRef.current?.(); }, []);

  useEffect(() => {
    try {
      stage.current = createStage(host.current, {
        onTouch: touch,
        onProject: (x, y) => {
          const b = bubble.current;
          if (b) { b.style.left = `${Math.min(84, Math.max(16, x * 100))}%`; b.style.top = `${Math.max(13, y * 100)}%`; }
        },
      });
    } catch (e) { console.warn('3D μη διαθέσιμο:', e?.message); setFlat(true); }
    return () => { stage.current?.dispose(); stage.current = null; };
  }, [touch]);

  // Πρώτα ο κόσμος, μετά η κατάσταση: με νέο κόσμο το ρομπότ ξεκινά στη θέση του χωρίς να «γλιστρήσει»
  useEffect(() => { if (world) stage.current?.setWorld(world); }, [world]);
  useEffect(() => { if (state) stage.current?.update(state); }, [state, world]);
  useEffect(() => { stage.current?.setView(view); }, [view]);

  useImperativeHandle(ref, () => ({
    fx(name, data) { stage.current?.fx(name, data); playFx(name, data); },
  }), []);

  useEffect(() => {
    if (!full) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [full, setFull]);

  const cam = (v, Icon, label) => (
    <button type="button" className={view === v ? 'is-active' : ''} aria-pressed={view === v} onClick={() => setView(v)} title={label} aria-label={label}><Icon size={17} /></button>
  );

  return (
    <div className={`loona-stage${view === 'eyes' && !flat ? ' is-eyes' : ''}`}>
      <div ref={host} className="loona-stage__gl" aria-label={t.simTitle} role="img" hidden={flat} />
      {flat && world && state && <Stage2D world={world} state={state} onTouch={touch} label={t.simTitle} />}
      {state?.bubble && <div ref={bubble} className={`loona-bubble${flat ? ' loona-bubble--flat' : ''}`}>{state.bubble}</div>}
      {children}
      <div className="loona-stage__tools">
        {!flat && <>{cam('orbit', Rotate3d, t.camOrbit)}{cam('follow', Video, t.camFollow)}{cam('eyes', Eye, t.camEyes)}<i /></>}
        <button type="button" onClick={() => { setMuted(!quiet); setQuiet(!quiet); }} aria-pressed={quiet} title={quiet ? t.soundOn : t.soundOff} aria-label={quiet ? t.soundOn : t.soundOff}>{quiet ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
        <button type="button" onClick={() => setFull(!full)} title={full ? t.exitFull : t.goFull} aria-label={full ? t.exitFull : t.goFull}>{full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
      </div>
    </div>
  );
});
LoonaStage.displayName = 'LoonaStage';
export default LoonaStage;
