import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmt, fmtTime } from './adminUtils';
import { decideChange } from './changeApi';

/* Αιτήματα αλλαγής ώρας από μαθητές (πίνακας lesson_changes, 014_lesson_changes.sql). */

const Summary = ({ c }) => (
  <>
    <div><span className="adm-muted">Από </span><s>{fmt(c.old_starts_at)}</s></div>
    <div><span className="adm-muted">Σε </span><strong>{fmt(c.new_starts_at)} - {fmtTime(c.new_ends_at)}</strong></div>
    {c.message && <div className="adm-muted">«{c.message}»</div>}
    <div className="adm-muted">Στάλθηκε {fmt(c.created_at)}</div>
  </>
);

const useDecision = (change, notify, onDone) => {
  const [busy, setBusy] = useState(false);
  const decide = async (accept, note) => {
    setBusy(true);
    const r = await decideChange(change, accept, note);
    setBusy(false);
    if (!r.ok) { notify(r.msg, 'err'); return; }
    onDone(accept ? `${change.lesson.student_name}: μεταφέρθηκε. Ενημερώνεται και το Google Calendar.` : 'Το αίτημα απορρίφθηκε. Το μάθημα μένει όπως ήταν.');
  };
  return [busy, decide];
};

/* Γραμμή στη λίστα «Αιτήματα» */
export const ChangeItem = ({ change, notify, onDone }) => {
  const [busy, decide] = useDecision(change, notify, onDone);
  const decline = () => {
    const note = window.prompt('Απόρριψη. Μήνυμα για τον μαθητή (προαιρετικό):', '');
    if (note !== null) decide(false, note);
  };
  return (
    <li className="adm-item">
      <div className="adm-item__main">
        <strong>{change.lesson.student_name}</strong>
        <span className="adm-badge adm-badge--pending">Αλλαγή ώρας</span>
        <Summary c={change} />
      </div>
      <div className="adm-item__actions">
        <button type="button" className="btn-primary" disabled={busy} onClick={() => decide(true)}>Αποδοχή</button>
        <button type="button" className="btn-outline" disabled={busy} onClick={decline}>Απόρριψη</button>
      </div>
    </li>
  );
};

/* Παράθυρο από το ημερολόγιο (κλικ στην προτεινόμενη ώρα) */
export const ChangeModal = ({ change, notify, onClose, onDone }) => {
  const [busy, decide] = useDecision(change, notify, onDone);
  const [note, setNote] = useState('');
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="adm-modal-wrap" role="dialog" aria-modal="true" aria-label="Αίτημα αλλαγής ώρας">
      <button type="button" className="adm-drawer__scrim" onClick={onClose} aria-label="Κλείσιμο" />
      <div className="adm-modal">
        <header className="adm-modal__head">
          <h3>{change.lesson.student_name}</h3>
          <span className="adm-badge adm-badge--pending">Αλλαγή ώρας</span>
          <button type="button" className="adm-drawer__close" onClick={onClose} aria-label="Κλείσιμο">×</button>
        </header>
        <div className="adm-modal__body">
          <Summary c={change} />
          <label className="adm-field">Μήνυμα για τον μαθητή (προαιρετικό)
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </div>
        <footer className="adm-modal__foot">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => decide(true, note)}>Αποδοχή</button>
          <button type="button" className="btn-outline" disabled={busy} onClick={() => decide(false, note)}>Απόρριψη</button>
        </footer>
      </div>
    </div>,
    document.body,
  );
};
