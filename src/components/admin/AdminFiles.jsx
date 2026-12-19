import { useCallback, useEffect, useMemo, useState } from 'react';
import { Send, ChevronLeft } from 'lucide-react';
import { supabase } from '../../supabase';
import { errText } from './adminUtils';
import { listFiles, uploadFiles, downloadFile, deleteFile, fmtSize } from '../../services/filesService';
import FileList from '../files/FileList';
import FileDrop from '../files/FileDrop';

/* Admin: αποστολή αρχείων σε έναν ή πολλούς μαθητές και τα αρχεία κάθε μαθητή.
   Αρχεία παίρνει μόνο όποιος έχει συνδεθεί τουλάχιστον μία φορά (χρειάζεται λογαριασμό). */

const LABELS = {
  drop: 'Σύρε αρχεία εδώ ή', choose: 'διάλεξε από τον υπολογιστή',
  download: 'Λήψη', delete: 'Διαγραφή', isNew: 'Δεν το έχει ανοίξει',
};
const REASONS = {
  file_type: 'τύπος αρχείου που δεν επιτρέπεται', file_too_large: 'πάνω από 25 MB', empty: 'άδειο αρχείο',
  error: 'σφάλμα, δοκίμασε ξανά', daily_limit: 'όριο ημέρας', quota: 'όριο χώρου',
};

const AdminFiles = ({ notify }) => {
  const [people, setPeople] = useState(null);
  const [usage, setUsage] = useState({});
  const [q, setQ] = useState('');
  const [targets, setTargets] = useState([]);
  const [pending, setPending] = useState([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState(null);
  const [files, setFiles] = useState(null);

  const load = useCallback(async () => {
    const [u, f] = await Promise.all([supabase.rpc('admin_users'), supabase.rpc('admin_file_usage')]);
    if (u.error) { notify(errText(u.error), 'err'); setPeople([]); return; }
    setPeople((u.data || []).filter((p) => p.id && p.role !== 'admin'));
    setUsage(Object.fromEntries((f.data || []).map((r) => [r.student_id, r])));
  }, [notify]);

  useEffect(() => { load(); }, [load]);

  const openStudent = useCallback(async (p) => {
    setOpen(p);
    setFiles(null);
    try { setFiles(await listFiles(p.id)); } catch (e) { notify(errText(e), 'err'); setFiles([]); }
  }, [notify]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (people || [])
      .filter((p) => !s || `${p.full_name || ''} ${p.email}`.toLowerCase().includes(s))
      .sort((a, b) => (b.last_lesson_at || '').localeCompare(a.last_lesson_at || '') || (a.full_name || a.email).localeCompare(b.full_name || b.email));
  }, [people, q]);

  const toggle = (id) => setTargets((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const nameOf = (id) => { const p = people?.find((x) => x.id === id); return p ? (p.full_name || p.email) : '?'; };

  const send = async () => {
    if (!targets.length || !pending.length) return;
    const res = await uploadFiles({
      files: pending, studentIds: targets, note, admin: true,
      onStep: (i, name) => setBusy(`Ανέβασμα ${i + 1}/${pending.length}: ${name}`),
    });
    setBusy('');
    if (res.ok.length) notify(`Στάλθηκαν ${res.ok.length} αρχεία σε ${targets.length} μαθητ${targets.length > 1 ? 'ές' : 'ή'}. Θα πάρουν email.`);
    if (res.failed.length) notify(res.failed.map((f) => `${f.name}: ${REASONS[f.reason] || REASONS.error}`).join(' · '), 'err');
    setPending([]);
    setNote('');
    load();
    if (open && targets.includes(open.id)) openStudent(open);
  };

  const remove = async (f) => {
    if (!window.confirm(`Διαγραφή του «${f.file_name}»;`)) return;
    try {
      await deleteFile(f);
      setFiles((cur) => cur.filter((x) => x.id !== f.id));
      load();
    } catch (e) { notify(errText(e), 'err'); }
  };

  const download = (f) => downloadFile(f).catch((e) => notify(errText(e), 'err'));

  if (open) {
    const u = usage[open.id];
    const fromTeacher = (files || []).filter((f) => f.from_admin);
    const fromStudent = (files || []).filter((f) => !f.from_admin);
    return (
      <div className="afiles">
        <button type="button" className="afiles-back" onClick={() => { setOpen(null); setFiles(null); }}><ChevronLeft size={16} /> Όλοι οι μαθητές</button>
        <h3 className="afiles-h">{open.full_name || open.email}</h3>
        <p className="adm-muted">{open.email}{u ? ` · ${u.files} αρχεία · ${fmtSize(u.bytes)}` : ''}</p>
        {files === null ? <p className="adm-muted">Φόρτωση...</p> : (
          <div className="afiles-cols">
            <div>
              <h4>Από τον μαθητή ({fromStudent.length})</h4>
              <FileList files={fromStudent} labels={LABELS} empty="Δεν έχει ανεβάσει αρχεία." onDownload={download} onDelete={remove} canDelete={() => true} />
            </div>
            <div>
              <h4>Που του έστειλες ({fromTeacher.length})</h4>
              <FileList files={fromTeacher} labels={LABELS} empty="Δεν του έχεις στείλει αρχεία." onDownload={download} onDelete={remove} canDelete={() => true} isNew={(f) => !f.seen_at} />
            </div>
          </div>
        )}
        <button type="button" className="btn-outline afiles-sendto" onClick={() => { setTargets([open.id]); setOpen(null); setFiles(null); }}>
          <Send size={15} /> Στείλε αρχείο σε αυτόν τον μαθητή
        </button>
      </div>
    );
  }

  return (
    <div className="afiles">
      <div className="afiles-send">
        <h3 className="afiles-h">Αποστολή αρχείων</h3>
        <p className="adm-muted">
          {targets.length ? <>Σε: {targets.map((id) => <span key={id} className="afiles-chip">{nameOf(id)} <button type="button" onClick={() => toggle(id)} aria-label={`Αφαίρεση ${nameOf(id)}`}>✕</button></span>)}</>
            : 'Διάλεξε μαθητές από τη λίστα (τικ), μετά πρόσθεσε αρχεία.'}
        </p>
        <FileDrop files={pending} setFiles={setPending} labels={LABELS} disabled={!!busy} />
        <textarea className="files-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
          placeholder="Σημείωμα (προαιρετικό), π.χ. «Λύσε τις 1 έως 5 για την Τρίτη»" disabled={!!busy} />
        <button type="button" className="btn-primary files-send" onClick={send} disabled={!!busy || !targets.length || !pending.length}>
          <Send size={16} /> {busy || `Αποστολή${pending.length ? ` (${pending.length})` : ''}`}
        </button>
        <p className="adm-muted afiles-small">Έως 25 MB ανά αρχείο. Ο μαθητής παίρνει ένα email για όλα τα αρχεία μαζί.</p>
      </div>

      <div className="afiles-people">
        <input type="search" className="afiles-search" placeholder="Αναζήτηση μαθητή" value={q} onChange={(e) => setQ(e.target.value)} />
        {people === null ? <p className="adm-muted">Φόρτωση...</p> : !shown.length ? <p className="adm-muted">Κανένας μαθητής με λογαριασμό.</p> : (
          <table className="afiles-table">
            <thead><tr><th aria-label="Επιλογή" /><th>Μαθητής</th><th>Αρχεία</th><th>Χώρος</th><th /></tr></thead>
            <tbody>
              {shown.map((p) => {
                const u = usage[p.id];
                return (
                  <tr key={p.id} className={targets.includes(p.id) ? 'is-picked' : ''}>
                    <td><input type="checkbox" checked={targets.includes(p.id)} onChange={() => toggle(p.id)} aria-label={`Επιλογή ${p.full_name || p.email}`} /></td>
                    <td><strong>{p.full_name || p.email}</strong>{p.full_name && <small>{p.email}</small>}</td>
                    <td>{u ? <>{u.files}{u.from_student > 0 && <small>{u.from_student} από τον μαθητή</small>}{u.unseen > 0 && <small>{u.unseen} δεν τα άνοιξε</small>}</> : '0'}</td>
                    <td>{u ? fmtSize(u.bytes) : '-'}</td>
                    <td><button type="button" className="btn-outline afiles-open" onClick={() => openStudent(p)}>Αρχεία</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AdminFiles;
