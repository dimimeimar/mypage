import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Volume2, Languages, Sparkles, Search } from 'lucide-react';
import LoonaStage from './LoonaStage';
import useEngine from './useEngine';
import { freeWorld } from './worlds';
import { ANIMALS, QUESTIONS, withArticle, shortAnswer, freshMind, learnAnswer, nextQuestion, topOf, fits, answerOf, expectedOut } from './mind';
import { playFx } from './audio';

/* «Mind Reader»: η Loona μαντεύει το ζώο που σκέφτεται το παιδί με ερωτήσεις στα αγγλικά, και μετά αλλάζουν ρόλους.
   Οι κάρτες γυρίζουν όσο αποκλείονται ζώα, ώστε να φαίνεται πώς σκέφτεται ένα AI. */

const SURE = 0.82; const MAX_Q = 14; const MAX_GUESS = 3;
const byId = (id) => QUESTIONS.find((q) => q.id === id);

const MindReader = ({ t: page, gt: t, bt }) => {
  const [role, setRole] = useState('ai');
  const [help, setHelp] = useState(false);
  const [full, setFull] = useState(false);
  const know = useRef(ANIMALS.map((a) => ({ ...a.k })));   // ό,τι ξέρει η Loona· αλλάζει όταν τη διδάσκει το παιδί
  const [g, setG] = useState({ phase: 'start' });

  const { engine, state, world, load, stage } = useEngine({ texts: { bump: page.bump, sounds: bt.sounds_shown } });
  useEffect(() => { load(freeWorld('room')); }, [load]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const say = (text, face = 'NEUTRAL', trick = '', rate = 0.88) => { engine.express({ face, bubble: text, trick }); stage.current?.fx('say', { text, rate }); };

  /* ───── Μαντεύει η Loona ───── */
  const advance = (p, asked, log, guesses) => {
    const best = topOf(p);
    const q = p[best] > SURE || log.length >= MAX_Q ? null : nextQuestion(p, know.current, asked);
    if (q) { setG({ phase: 'ask', p, asked, log, guesses, q }); say(q.en); } else {
      setG({ phase: 'guess', p, asked, log, guesses, animal: best });
      say(`I know! Is it ${withArticle(ANIMALS[best].en)}?`, 'HAPPY', 'EARS');
    }
  };
  const begin = () => { playFx('click'); advance(freshMind(), [], [], 0); };
  const answer = (a) => {
    playFx('flip');
    advance(learnAnswer(g.p, know.current, g.q.id, a), [...g.asked, g.q.id], [...g.log, { q: g.q.id, a }], g.guesses);
  };
  const onGuess = (yes) => {
    if (yes) { setG({ ...g, phase: 'won' }); playFx('win'); say('Yes! I can read your mind!', 'LOVE', 'DANCE'); return; }
    playFx('wrong');
    const p = g.p.map((q, i) => (i === g.animal ? 0 : q)); const sum = p.reduce((a, b) => a + b, 0);
    if (g.guesses + 1 >= MAX_GUESS || sum < 1e-9) { setG({ ...g, phase: 'lost', p: freshMind() }); say('You win! What was it?', 'SURPRISED', 'SHAKE'); return; }
    advance(p.map((q) => q / sum), g.asked, g.log, g.guesses + 1);
  };
  // Έχασε: το παιδί δείχνει το ζώο και η Loona διορθώνει ό,τι ήξερε αλλιώς
  const teach = (i) => {
    const diff = g.log.filter(({ q, a }) => a !== 0.5 && Math.abs(know.current[i][q] - a) > 0.6);
    g.log.forEach(({ q, a }) => { if (Math.abs(know.current[i][q] - a) > 0.4) know.current[i][q] = a === 0.5 ? 0.5 : (know.current[i][q] + a) / 2; });
    setG({ ...g, phase: 'learned', animal: i, diff });
    playFx('collect'); say(`${withArticle(ANIMALS[i].en).replace(/^a/, 'A')}! Thank you, now I know!`, 'HAPPY', 'NOD');
  };

  /* ───── Μαντεύει το παιδί ───── */
  const hide = () => {
    setG({ phase: 'detect', secret: ANIMALS[Math.floor(Math.random() * ANIMALS.length)], left: ANIMALS, asked: [], n: 0, note: null });
    say('I am thinking of an animal. Ask me!', 'HAPPY');
  };
  const askLoona = (q) => {
    const a = answerOf(g.secret, q.id);
    const left = g.left.filter((x) => fits(x.k[q.id], a));
    const open = QUESTIONS.filter((x) => !g.asked.includes(x.id)).map((x) => ({ x, e: expectedOut(g.left, x.id) })).sort((x, y) => y.e - x.e);
    const mine = expectedOut(g.left, q.id);
    const smart = mine >= open[0].e * 0.85;
    playFx('flip');
    setG({ ...g, left, asked: [...g.asked, q.id], n: g.n + 1, note: { out: g.left.length - left.length, smart: smart && open[0].e > 0, better: !smart && open[0].e > 0 ? open[0].x : null, q, a } });
    say(a === 0.5 ? 'Sometimes!' : shortAnswer(q.en, a === 1), 'NEUTRAL', a === 1 ? 'NOD' : a === 0 ? 'SHAKE' : 'EARS');
  };
  const accuse = (animal) => {
    if (animal.id === g.secret.id) { setG({ ...g, phase: 'found' }); playFx('win'); say(`Yes, it is! It’s ${withArticle(animal.en)}!`, 'LOVE', 'DANCE'); return; }
    playFx('wrong');
    setG({ ...g, n: g.n + 1, left: g.left.filter((x) => x.id !== animal.id), note: { wrong: true } });
    say('No, it isn’t. Try again!', 'SAD', 'SHAKE');
  };

  const pickRole = (r) => {
    setRole(r); window.speechSynthesis?.cancel();
    if (r === 'kid') hide(); else { setG({ phase: 'start' }); engine.express({ face: 'NEUTRAL', bubble: '' }); }
  };

  const out = useMemo(() => {
    if (g.left) return ANIMALS.map((a) => !g.left.includes(a));
    if (!g.p || g.phase === 'lost') return ANIMALS.map(() => false);
    const max = Math.max(...g.p);
    return g.p.map((q) => q < max * 0.09);
  }, [g]);
  const leftN = out.filter((x) => !x).length;
  const top = g.p ? g.p.map((q, i) => ({ q, i })).sort((a, b) => b.q - a.q).slice(0, 3) : [];
  const star = g.phase === 'won' || g.phase === 'learned' ? g.animal : g.phase === 'found' ? ANIMALS.indexOf(g.secret) : g.phase === 'guess' ? g.animal : -1;

  const click = (a, i) => {
    if (g.phase === 'lost') teach(i);
    else if (g.phase === 'detect' && !out[i]) accuse(a);
    else stage.current?.fx('say', { text: a.en, rate: 0.75 });
  };

  return (
    <div className="ai mind">
      <div className="mind-head">
        <p className="ai-lead">{t.lead}</p>
        <div className="mind-roles" role="group">
          {[['ai', Sparkles], ['kid', Search]].map(([r, Icon]) => <button key={r} type="button" className={role === r ? 'is-active' : ''} aria-pressed={role === r} onClick={() => pickRole(r)}><Icon size={17} /> {t.roles[r]}</button>)}
          <button type="button" className={help ? 'is-active' : ''} aria-pressed={help} onClick={() => setHelp(!help)}><Languages size={17} /> {t.help}</button>
        </div>
      </div>

      <div className="mind-grid">
        <div>
          <div className="mind-cards">
            {ANIMALS.map((a, i) => (
              <button key={a.id} type="button" className={`mind-card${out[i] && star !== i ? ' is-out' : ''}${star === i ? ' is-star' : ''}`} onClick={() => click(a, i)} aria-label={a.en} aria-disabled={out[i]}>
                <span className="mind-card__in"><span className="mind-card__front"><i>{a.emoji}</i><b>{a.en}</b>{help && <small>{a.el}</small>}</span><span className="mind-card__back" aria-hidden="true">?</span></span>
              </button>
            ))}
          </div>
          <p className="loona-sim__hint">{g.phase === 'detect' ? t.guess : t.tapCard}</p>
          {g.phase === 'detect' && (
            <div className="mind-ask">
              <p><strong>{t.ask}</strong> <span>{t.used} {g.n}</span></p>
              <div>{QUESTIONS.map((q) => <button key={q.id} type="button" disabled={g.asked.includes(q.id)} onClick={() => askLoona(q)}>{q.en}{help && <small>{q.el}</small>}</button>)}</div>
            </div>
          )}
        </div>

        <aside className="mind-side">
          <div className={`loona-sim${full ? ' is-full' : ''}`}>
            <LoonaStage ref={stage} world={world} state={state} t={page} onTouch={engine.touch} full={full} setFull={setFull} />
          </div>

          <div className="mind-talk" role="status">
            {g.phase === 'start' && (<><p>{t.start}</p><button type="button" className="loona-btn loona-btn--go loona-btn--big" onClick={begin}>{t.ready}</button></>)}
            {g.phase === 'ask' && (<>
              <small>{t.question} {g.log.length + 1}</small>
              <h3>{g.q.en} <button type="button" className="mind-again" onClick={() => say(g.q.en, 'NEUTRAL', '', 0.7)} aria-label={g.q.en}><Volume2 size={18} /></button></h3>
              {help && <p>{g.q.el}</p>}
              <div className="mind-answers">
                <button type="button" className="is-yes" onClick={() => answer(1)}>{shortAnswer(g.q.en, true)}</button>
                <button type="button" className="is-no" onClick={() => answer(0)}>{shortAnswer(g.q.en, false)}</button>
                <button type="button" onClick={() => answer(0.5)}>{t.some}</button>
              </div>
            </>)}
            {g.phase === 'guess' && (<>
              <h3>Is it {withArticle(ANIMALS[g.animal].en)}? {ANIMALS[g.animal].emoji}</h3>
              <div className="mind-answers"><button type="button" className="is-yes" onClick={() => onGuess(true)}>Yes, it is.</button><button type="button" className="is-no" onClick={() => onGuess(false)}>No, it isn’t.</button></div>
            </>)}
            {g.phase === 'won' && (<><h3>{t.won}</h3><p>{t.wonIn} {g.log.length} {t.questions}.</p><button type="button" className="loona-btn loona-btn--go" onClick={() => pickRole('ai')}><RotateCcw size={16} /> {t.again}</button></>)}
            {g.phase === 'lost' && <h3>{t.lost}</h3>}
            {g.phase === 'learned' && (<>
              {g.diff.length ? <><p><strong>{t.learned}</strong></p><ul>{g.diff.map(({ q, a }) => <li key={q}>{ANIMALS[g.animal].emoji} {byId(q).en} <b>{shortAnswer(byId(q).en, a === 1)}</b></li>)}</ul><p>{t.learnedNote}</p></> : <p>{t.agreed}</p>}
              <button type="button" className="loona-btn loona-btn--go" onClick={() => pickRole('ai')}><RotateCcw size={16} /> {t.again}</button>
            </>)}
            {g.phase === 'detect' && (<>
              {!g.note && <p>{t.startKid}</p>}
              {g.note?.wrong && <p><strong>{t.wrong}</strong></p>}
              {g.note?.q && (<>
                <h3>{g.note.a === 0.5 ? 'Sometimes!' : shortAnswer(g.note.q.en, g.note.a === 1)}</h3>
                <p>{g.note.out ? `${t.gone} ${g.note.out} ${t.cards}.` : t.none} {g.note.smart && <strong>{t.great}</strong>}{g.note.better && <>{t.better} <em>{g.note.better.en}</em></>}</p>
              </>)}
            </>)}
            {g.phase === 'found' && (<><h3>{t.found} {g.secret.emoji}</h3><p>{t.used} <b>{g.n}</b>. {t.par}</p><button type="button" className="loona-btn loona-btn--go" onClick={hide}><RotateCcw size={16} /> {t.again}</button></>)}
          </div>

          {role === 'ai' && top.length > 0 && g.phase !== 'lost' && g.phase !== 'learned' && (
            <div className="mind-brain">
              <h3>{t.brainTitle}</h3>
              {top.map(({ q, i }) => <div key={ANIMALS[i].id} className="mind-bar"><span>{ANIMALS[i].emoji}</span><i><b style={{ width: `${Math.round(q * 100)}%` }} /></i><em>{Math.round(q * 100)}%</em></div>)}
              <p>{t.left}: <b>{leftN}</b>. {t.brainText}</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

export default MindReader;
