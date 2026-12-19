import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Trash2, Copy, RefreshCw } from 'lucide-react';
import { supabase } from '../../supabase';
import { errText, fmt } from './adminUtils';
import BlocklyEditor from '../loona/BlocklyEditor';
import LoonaSim from '../loona/LoonaSim';
import { programText } from '../loona/loonaBlocks';
import { loonaPageData, loonaBlocksText } from '../../data/loona_data';
import '../../styles/loona.css';

/* Admin: τα προγράμματα της Loona που αποθήκευσαν τα παιδιά, ομαδοποιημένα ανά όνομα.
   Επιλέγεις ένα και βλέπεις τα blocks, το πρόγραμμα ως κείμενο και την προσομοίωση. */

const RobotPrograms = ({ notify }) => {
  const [rows, setRows] = useState(null);
  const [sel, setSel] = useState(null);
  const [program, setProgram] = useState(null);
  const [lang, setLang] = useState('el');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const wsRef = useRef(null);
  const getWorkspace = useCallback(() => wsRef.current, []);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('robot_programs')
      .select('id, kid_name, title, blocks, created_at')
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) { notify(errText(error), 'err'); setRows([]); return; }
    setRows(data);
  }, [notify]);

  useEffect(() => { load(); }, [load]);

  const open = async (row) => {
    setSel(row);
    setProgram(null);
    setText('');
    const { data, error } = await supabase.from('robot_programs').select('program').eq('id', row.id).single();
    if (error) { notify(errText(error), 'err'); return; }
    setProgram(data.program);
  };

  const remove = async () => {
    if (!sel || !window.confirm(`Διαγραφή του προγράμματος «${sel.title || 'χωρίς όνομα'}» του/της ${sel.kid_name};`)) return;
    const { error } = await supabase.from('robot_programs').delete().eq('id', sel.id);
    if (error) { notify(errText(error), 'err'); return; }
    setRows((r) => r.filter((x) => x.id !== sel.id));
    setSel(null);
    setProgram(null);
    notify('Διαγράφηκε.');
  };

  const groups = useMemo(() => {
    const m = new Map();
    for (const r of rows || []) {
      if (q && !`${r.kid_name} ${r.title || ''}`.toLowerCase().includes(q.toLowerCase())) continue;
      const k = r.kid_name.trim().toLowerCase();
      if (!m.has(k)) m.set(k, { name: r.kid_name, items: [] });
      m.get(k).items.push(r);
    }
    return [...m.values()];
  }, [rows, q]);

  const onReady = useCallback((ws) => {
    wsRef.current = ws;
    if (ws) setText(programText(ws));
  }, []);

  return (
    <div className="robo">
      <div className="robo-list">
        <div className="robo-list__head">
          <input type="search" placeholder="Αναζήτηση ονόματος" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="loona-btn" onClick={load} title="Ανανέωση" aria-label="Ανανέωση"><RefreshCw size={15} /></button>
        </div>
        {!rows ? <p className="adm-muted">Φόρτωση...</p> : !groups.length ? (
          <p className="adm-muted">Δεν υπάρχουν ακόμη προγράμματα. Τα παιδιά αποθηκεύουν από τη σελίδα Loona Lab.</p>
        ) : groups.map((g) => (
          <div key={g.name} className="robo-kid">
            <h4>{g.name} <small>{g.items.length}</small></h4>
            <ul>
              {g.items.map((r) => (
                <li key={r.id}>
                  <button type="button" className={sel?.id === r.id ? 'is-active' : ''} onClick={() => open(r)}>
                    <span>{r.title || 'Χωρίς όνομα'}</span>
                    <small>{fmt(r.created_at)} · {r.blocks} blocks</small>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="robo-view">
        {!sel ? <p className="adm-muted">Διάλεξε ένα πρόγραμμα από τη λίστα.</p> : (
          <>
            <div className="robo-view__head">
              <div>
                <h3>{sel.title || 'Χωρίς όνομα'}</h3>
                <p className="adm-muted">{sel.kid_name} · {fmt(sel.created_at)}</p>
              </div>
              <div className="robo-view__actions">
                <div className="loona-lang">
                  {['el', 'en'].map((l) => (
                    <button key={l} type="button" className={lang === l ? 'is-active' : ''} onClick={() => setLang(l)}>{l === 'en' ? 'EN' : 'ΕΛ'}</button>
                  ))}
                </div>
                <button type="button" className="loona-btn" onClick={remove}><Trash2 size={15} /> Διαγραφή</button>
              </div>
            </div>
            {program && (
              <div className="robo-view__grid">
                <BlocklyEditor key={`${sel.id}-${lang}`} lang={lang} state={program} readOnly onReady={onReady} className="robo-editor" />
                <div className="robo-view__side">
                  <LoonaSim getWorkspace={getWorkspace} t={loonaPageData.el} bt={loonaBlocksText[lang]} />
                  <div className="robo-text">
                    <div className="robo-text__head">
                      <strong>Το πρόγραμμα ως βήματα</strong>
                      <button type="button" className="loona-btn" onClick={() => navigator.clipboard?.writeText(text).then(() => notify('Αντιγράφηκε.'))}><Copy size={14} /> Αντιγραφή</button>
                    </div>
                    <pre>{text}</pre>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default RobotPrograms;
