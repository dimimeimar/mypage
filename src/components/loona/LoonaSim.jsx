import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, RotateCcw, Smile, Hand, Circle, Mic, ArrowRight, Star } from 'lucide-react';
import LoonaStage from './LoonaStage';
import useEngine from './useEngine';
import { freeWorld, missionWorld, THEMES } from './worlds';
import { usefulBlockCount } from './loonaBlocks';

/* Εκτελεί τα blocks του workspace μέσα στη 3D σκηνή.
   mission: αποστολή από το worlds.js (αλλιώς ελεύθερο παιχνίδι). onWin(stars), onNext: για τις αποστολές. */
const LoonaSim = ({ getWorkspace, t, bt, mission = null, onWin, onNext }) => {
  const [theme, setTheme] = useState('room');
  const [full, setFull] = useState(false);
  const [result, setResult] = useState(null);   // { stars, used }
  const [round, setRound] = useState(0);        // αποστολή με πολλούς χάρτες: πόσοι βγήκαν στη σειρά
  const order = useRef([0]);
  const roundRef = useRef(0);
  const next = useRef(0);

  const onFx = (name) => {
    if (name !== 'win' || !mission) return;
    const done = roundRef.current + 1;
    if (done < order.current.length) {
      // Ο χάρτης αλλάζει και το ίδιο πρόγραμμα ξανατρέχει: φαίνεται αν δουλεύει στ' αλήθεια
      roundRef.current = done;
      setRound(done);
      next.current = window.setTimeout(() => {
        const w = missionWorld(mission, order.current[done]);
        load(w);
        engine.start(w);
      }, 1500);
      return;
    }
    const used = usefulBlockCount(getWorkspace());
    const stars = used <= mission.best ? 3 : used <= mission.best + 3 ? 2 : 1;
    next.current = window.setTimeout(() => { setResult({ stars, used }); onWin?.(stars); }, 2200);
  };
  const { engine, state, world, load, stage } = useEngine({ getWorkspace, texts: { bump: t.bump, sounds: bt.sounds_shown }, onFx });

  const shuffle = useCallback(() => {
    order.current = mission ? mission.maps.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 3) : [0];
    roundRef.current = 0;
    setRound(0);
    setResult(null);
    window.clearTimeout(next.current);
  }, [mission]);

  useEffect(() => {
    shuffle();
    load(mission ? missionWorld(mission, order.current[0]) : freeWorld(theme));
    return () => window.clearTimeout(next.current);
  }, [mission, theme, load, shuffle]);

  const start = () => {
    shuffle();
    if (mission && mission.maps.length > 1) { const w = missionWorld(mission, order.current[0]); load(w); engine.start(w); } else engine.start();
  };
  const reset = () => { shuffle(); engine.reset(); };
  const stop = () => { window.clearTimeout(next.current); engine.stop(); };

  const left = useMemo(() => (world && state ? world.items.length - state.collected.length : 0), [world, state]);
  const running = state?.running;

  return (
    <div className={`loona-sim${full ? ' is-full' : ''}`}>
      <div className="loona-sim__bar">
        {mission ? <strong>{t.missions[mission.id].title}</strong> : (
          <div className="loona-worlds" role="group" aria-label={t.worldLabel}>
            {THEMES.map((k) => <button key={k} type="button" className={theme === k ? 'is-active' : ''} aria-pressed={theme === k} onClick={() => setTheme(k)}>{t.worlds[k]}</button>)}
          </div>
        )}
        <div className="loona-sim__ctrl">
          {!running
            ? <button type="button" className="loona-btn loona-btn--go" onClick={start}><Play size={16} /> {t.run}</button>
            : <button type="button" className="loona-btn loona-btn--stop" onClick={stop}><Square size={15} /> {t.stop}</button>}
          <button type="button" className="loona-btn" onClick={reset} title={t.reset} aria-label={t.reset}><RotateCcw size={16} /></button>
        </div>
      </div>

      <LoonaStage ref={stage} world={world} state={state} t={t} onTouch={engine.touch} full={full} setFull={setFull}>
        {mission && world?.items.length > 0 && <div className="loona-hud">🔋 {world.items.length - left}/{world.items.length}</div>}
        {mission && order.current.length > 1 && <div className="loona-hud loona-hud--right">{t.round} {Math.min(round + 1, order.current.length)}/{order.current.length}</div>}
        {result && (
          <div className="loona-win" role="status">
            <div className="loona-win__stars" aria-label={`${result.stars}/3`}>
              {[1, 2, 3].map((n) => <Star key={n} size={46} className={n <= result.stars ? 'is-on' : ''} style={{ animationDelay: `${n * 0.16}s` }} />)}
            </div>
            <h3>{t.winTitle}</h3>
            <p>{result.stars === 3 ? t.winBest : `${t.winUsed} ${result.used}. ${t.winTry} ${mission.best}.`}</p>
            <div className="loona-win__row">
              <button type="button" className="loona-btn" onClick={reset}>{t.again}</button>
              {onNext && <button type="button" className="loona-btn loona-btn--go" onClick={() => { setFull(false); onNext(); }}>{t.nextMission} <ArrowRight size={16} /></button>}
            </div>
          </div>
        )}
      </LoonaStage>

      {!mission && (
        <>
          <p className="loona-sim__hint">{t.simHint}</p>
          <div className="loona-sim__events">
            <button type="button" onClick={() => engine.show('FACE')}><Smile size={15} /> {t.events.FACE}</button>
            <button type="button" onClick={() => engine.show('HAND')}><Hand size={15} /> {t.events.HAND}</button>
            <button type="button" onClick={() => engine.show('BALL')}><Circle size={15} /> {t.events.BALL}</button>
            <button type="button" onClick={engine.hear}><Mic size={15} /> {t.events.HEAR}</button>
          </div>
        </>
      )}
    </div>
  );
};

export default LoonaSim;
