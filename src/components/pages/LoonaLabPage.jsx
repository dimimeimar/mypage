import { useCallback, useEffect, useRef, useState } from 'react';
import { Save, FilePlus2, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { loonaPageData, loonaBlocksText } from '../../data/loona_data';
import { supabase } from '../../supabase';
import PageHero from '../common/PageHero';
import BlocklyEditor from '../loona/BlocklyEditor';
import LoonaSim from '../loona/LoonaSim';
import { usefulBlockCount } from '../loona/loonaBlocks';
import '../../styles/loona.css';

/* Loona Lab: blocks + προσομοίωση + αποθήκευση με όνομα (χωρίς λογαριασμό).
   Το πρόχειρο μένει στη συσκευή (localStorage), ώστε να μη χάνεται αν κλείσει η σελίδα. */

const DRAFT = 'loona-draft';
const readDraft = () => {
  try { return JSON.parse(localStorage.getItem(DRAFT)) || {}; } catch { return {}; }
};
const writeDraft = (d) => {
  try { localStorage.setItem(DRAFT, JSON.stringify(d)); } catch { /* ιδιωτική περιήγηση: απλά δεν κρατιέται */ }
};

const LoonaLabPage = () => {
  const { language } = useTranslation();
  const t = loonaPageData[language] || loonaPageData.el;
  const draft = useRef(readDraft());
  const [blocksLang, setBlocksLang] = useState(draft.current.blocksLang || language);
  const [program, setProgram] = useState(draft.current.program || null);
  const [name, setName] = useState(draft.current.name || '');
  const [title, setTitle] = useState(draft.current.title || '');
  const [msg, setMsg] = useState({ text: '', kind: '' });
  const [busy, setBusy] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [showSim, setShowSim] = useState(draft.current.showSim !== false);
  const wsRef = useRef(null);
  const getWorkspace = useCallback(() => wsRef.current, []);

  useEffect(() => {
    writeDraft({ program, name, title, blocksLang, showSim });
  }, [program, name, title, blocksLang, showSim]);

  const onChange = useCallback((state) => {
    setProgram(state);
    setMsg((m) => (m.kind === 'ok' ? { text: '', kind: '' } : m));
  }, []);

  const save = async () => {
    const ws = wsRef.current;
    const kid = name.trim();
    if (!kid) { setMsg({ text: t.needName, kind: 'err' }); return; }
    const count = ws ? usefulBlockCount(ws) : 0;
    if (!count) { setMsg({ text: t.empty, kind: 'err' }); return; }
    setBusy(true);
    const { error } = await supabase.rpc('save_robot_program', {
      p_name: kid,
      p_title: title.trim() || null,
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
        <ol className="loona-steps">
          {t.steps.map((s) => <li key={s}>{s}</li>)}
        </ol>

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
            key={editorKey}
            lang={blocksLang}
            state={program}
            onChange={onChange}
            onReady={(ws) => { wsRef.current = ws; }}
            className="loona-editor"
          />
          {/* Η προσομοίωση μένει πάντα στη σελίδα (κρυφή όταν κλείνει), για να μη χάνεται η θέση της Loona */}
          <aside className="loona-side" hidden={!showSim}>
            <LoonaSim getWorkspace={getWorkspace} t={t} bt={loonaBlocksText[blocksLang]} />
          </aside>
        </div>

        <div className="loona-save">
          <label>
            <span>{t.nameLabel}</span>
            <input value={name} maxLength={40} placeholder={t.namePh} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
          </label>
          <label>
            <span>{t.titleLabel}</span>
            <input value={title} maxLength={60} placeholder={t.titlePh} onChange={(e) => setTitle(e.target.value)} autoComplete="off" />
          </label>
          <div className="loona-save__row">
            <button type="button" className="loona-btn loona-btn--go loona-btn--big" onClick={save} disabled={busy}>
              <Save size={17} /> {busy ? t.saving : t.save}
            </button>
            <button type="button" className="loona-btn" onClick={clear}><FilePlus2 size={16} /> {t.clear}</button>
          </div>
          {msg.text && <p className={`loona-msg loona-msg--${msg.kind}`} role="status">{msg.text}</p>}
          <p className="loona-note">{t.privacy} {t.draftNote}</p>
        </div>
      </section>
    </div>
  );
};

export default LoonaLabPage;
