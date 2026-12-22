import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Save, FilePlus2, PanelRightClose, PanelRightOpen, Blocks, Rocket, BrainCircuit, Hand, WandSparkles, Star, Lightbulb } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { loonaPageData, loonaBlocksText } from '../../data/loona_data';
import { supabase } from '../../supabase';
import PageHero from '../common/PageHero';
import BlocklyEditor from '../loona/BlocklyEditor';
import LoonaSim from '../loona/LoonaSim';
import AiTrainer from '../loona/AiTrainer';
import AirGame from '../loona/AirGame';
import MindReader from '../loona/MindReader';
import { loonaGamesData } from '../../data/loona_games_data';
import { MISSIONS } from '../loona/worlds';
import { usefulBlockCount } from '../loona/loonaBlocks';
import '../../styles/loona.css';

/* Loona Lab, πέντε λειτουργίες (?mode=): free (blocks + 3D προσομοίωση), missions (αποστολές με αστέρια), ai (εκπαίδευση AI με την κάμερα),
   says (αγγλικές εντολές στον αέρα, με την κάμερα) και mind (η Loona μαντεύει ζώα με ερωτήσεις).
   Αποθήκευση με όνομα, χωρίς λογαριασμό.
   Το πρόχειρο μένει στη συσκευή (localStorage), ώστε να μη χάνεται αν κλείσει η σελίδα. */

const DRAFT = 'loona-draft';
const readDraft = () => {
  try { return JSON.parse(localStorage.getItem(DRAFT)) || {}; } catch { return {}; }
};
const writeDraft = (d) => {
  try { localStorage.setItem(DRAFT, JSON.stringify(d)); } catch { /* ιδιωτική περιήγηση: απλά δεν κρατιέται */ }
};

const MODES = [{ id: 'free', Icon: Blocks }, { id: 'missions', Icon: Rocket }, { id: 'ai', Icon: BrainCircuit }, { id: 'says', Icon: Hand }, { id: 'mind', Icon: WandSparkles }];

const LoonaLabPage = () => {
  const { language } = useTranslation();
  const t = loonaPageData[language] || loonaPageData.el;
  const gt = loonaGamesData[language] || loonaGamesData.el;
  const draft = useRef(readDraft());
  const [blocksLang, setBlocksLang] = useState(draft.current.blocksLang || language);
  // Ένα πρόχειρο για το ελεύθερο παιχνίδι και ένα για κάθε αποστολή
  const [params, setParams] = useSearchParams();
  const mode = MODES.some((m) => m.id === params.get('mode')) ? params.get('mode') : 'free';
  const [mi, setMi] = useState(() => { const n = Number(params.get('m')); return n >= 1 && n <= MISSIONS.length ? n - 1 : draft.current.mi || 0; });
  const mission = mode === 'missions' ? MISSIONS[mi] : null;
  const slot = mission ? mission.id : 'free';
  const [programs, setPrograms] = useState(() => draft.current.programs || { free: draft.current.program || null });
  const program = programs[slot] || null;
  const setProgram = useCallback((p) => setPrograms((all) => ({ ...all, [slot]: p })), [slot]);
  const [stars, setStars] = useState(() => draft.current.stars || {});
  const [help, setHelp] = useState(false);
  const [name, setName] = useState(draft.current.name || '');
  const [title, setTitle] = useState(draft.current.title || '');
  const [msg, setMsg] = useState({ text: '', kind: '' });
  const [busy, setBusy] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [showSim, setShowSim] = useState(draft.current.showSim !== false);
  const wsRef = useRef(null);
  const getWorkspace = useCallback(() => wsRef.current, []);

  useEffect(() => {
    writeDraft({ programs, stars, mi, name, title, blocksLang, showSim });
  }, [programs, stars, mi, name, title, blocksLang, showSim]);

  const onChange = useCallback((state) => {
    setProgram(state);
    setMsg((m) => (m.kind === 'ok' ? { text: '', kind: '' } : m));
  }, [setProgram]);

  const goMode = (id) => { setParams((p) => { const n = new URLSearchParams(p); if (id === 'free') n.delete('mode'); else n.set('mode', id); n.delete('m'); return n; }, { replace: true, preventScrollReset: true }); setMsg({ text: '', kind: '' }); setHelp(false); };
  const goMission = (i) => { setMi(i); setHelp(false); setMsg({ text: '', kind: '' }); };
  const won = useCallback((n) => setStars((s) => ({ ...s, [slot]: Math.max(n, s[slot] || 0) })), [slot]);

  const save = async () => {
    const ws = wsRef.current;
    const kid = name.trim();
    if (!kid) { setMsg({ text: t.needName, kind: 'err' }); return; }
    const count = ws ? usefulBlockCount(ws) : 0;
    if (!count) { setMsg({ text: t.empty, kind: 'err' }); return; }
    setBusy(true);
    const { error } = await supabase.rpc('save_robot_program', {
      p_name: kid,
      p_title: (mission ? t.missions[mission.id].title : title.trim()).slice(0, 60) || null,
      p_program: program,
      p_blocks: count,
    });
    setBusy(false);
    if (error) {
      setMsg({ text: /rate_limit/.test(error.message || '') ? t.tooMany : t.error, kind: 'err' });
      return;
    }
    setMsg({ text: t.saved, kind: 'ok' });
  };

  const clear = () => {
    if (!window.confirm(t.clearConfirm)) return;
    setProgram(null);
    setTitle('');
    setMsg({ text: '', kind: '' });
    setEditorKey((k) => k + 1);
  };

  return (
    <div className="loona-page">
      <PageHero seo="loona" art="circuit" slim eyebrow={t.hero.eyebrow} title={t.hero.title} subtitle={t.hero.subtitle} />

      <section className="loona-wrap">
        <div className="loona-modes" role="tablist">
          {MODES.map(({ id, Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={mode === id} className={mode === id ? 'is-active' : ''} onClick={() => goMode(id)}><Icon size={19} /> {t.modes[id]}</button>
          ))}
        </div>

        {mode === 'ai' ? <AiTrainer t={t} bt={loonaBlocksText[blocksLang]} />
          : mode === 'says' ? <AirGame t={t} gt={gt.says} bt={loonaBlocksText[blocksLang]} />
            : mode === 'mind' ? <MindReader t={t} gt={gt.mind} bt={loonaBlocksText[blocksLang]} /> : (<>
        {mode === 'free' && (
          <ol className="loona-steps">
            {t.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
        )}
        {mission && (
          <div className="loona-missions">
            <div className="loona-missions__list" role="group" aria-label={t.missionsTitle}>
              {MISSIONS.map((m, i) => (
                <button key={m.id} type="button" className={i === mi ? 'is-active' : ''} aria-pressed={i === mi} onClick={() => goMission(i)} aria-label={`${t.missions[m.id].title}, ${stars[m.id] || 0}/3`}>
                  <b>{i + 1}</b>
                  <span>{[1, 2, 3].map((n) => <Star key={n} size={11} className={n <= (stars[m.id] || 0) ? 'is-on' : ''} />)}</span>
                </button>
              ))}
            </div>
            <div className="loona-missions__goal">
              <p><strong>{t.missions[mission.id].goal}</strong></p>
              {help ? <p className="loona-missions__hint">{t.missions[mission.id].hint}</p>
                : <button type="button" className="loona-btn" onClick={() => setHelp(true)}><Lightbulb size={16} /> {t.hint}</button>}
            </div>
          </div>
        )}

        <div className="loona-toolbar">
          <div className="loona-lang" role="group" aria-label={t.blocksLang}>
            <span>{t.blocksLang}</span>
            {['en', 'el'].map((l) => (
              <button key={l} type="button" className={blocksLang === l ? 'is-active' : ''} aria-pressed={blocksLang === l} onClick={() => setBlocksLang(l)}>
                {l === 'en' ? 'English' : 'Ελληνικά'}
              </button>
            ))}
          </div>
          <button type="button" className="loona-btn loona-simtoggle" aria-expanded={showSim} onClick={() => setShowSim((v) => !v)}>
            {showSim ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />} {showSim ? t.hideSim : t.showSim}
          </button>
        </div>

        <div className={`loona-grid${showSim ? '' : ' loona-grid--nosim'}`}>
          <BlocklyEditor
            key={`${slot}-${editorKey}`}
            lang={blocksLang}
            state={program}
            onChange={onChange}
            onReady={(ws) => { wsRef.current = ws; }}
            className="loona-editor"
          />
          {/* Η προσομοίωση μένει πάντα στη σελίδα (κρυφή όταν κλείνει), για να μη χάνεται η θέση της Loona */}
          <aside className="loona-side" hidden={!showSim}>
            <LoonaSim getWorkspace={getWorkspace} t={t} bt={loonaBlocksText[blocksLang]} mission={mission}
              onWin={won} onNext={mission && mi < MISSIONS.length - 1 ? () => goMission(mi + 1) : null} />
          </aside>
        </div>

        <div className="loona-save">
          <label>
            <span>{t.nameLabel}</span>
            <input value={name} maxLength={40} placeholder={t.namePh} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
          </label>
          {!mission && <label>
            <span>{t.titleLabel}</span>
            <input value={title} maxLength={60} placeholder={t.titlePh} onChange={(e) => setTitle(e.target.value)} autoComplete="off" />
          </label>}
          <div className="loona-save__row">
            <button type="button" className="loona-btn loona-btn--go loona-btn--big" onClick={save} disabled={busy}>
              <Save size={17} /> {busy ? t.saving : t.save}
            </button>
            <button type="button" className="loona-btn" onClick={clear}><FilePlus2 size={16} /> {t.clear}</button>
          </div>
          {msg.text && <p className={`loona-msg loona-msg--${msg.kind}`} role="status">{msg.text}</p>}
          <p className="loona-note">{t.privacy} {t.draftNote}</p>
        </div>
        </>)}
      </section>
    </div>
  );
};

export default LoonaLabPage;
