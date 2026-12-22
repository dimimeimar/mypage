import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/* Πάτημα σε δικό μου μάθημα στο ημερολόγιο: πότε είναι, αλλαγή ώρας, ακύρωση. */
const MyLessonModal = ({ lesson: l, recent, t, tc, onChange, onCancel, onClose }) => {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const start = new Date(l.starts_at);
  const when = start.toLocaleString(t.locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const canCancel = recent || l.status === 'pending' || start.getTime() - Date.now() >= 48 * 3600e3;

  return createPortal(
    <div className="adm-modal-wrap" role="dialog" aria-modal="true" aria-label={tc.mine.label}>
      <button type="button" className="adm-drawer__scrim" onClick={onClose} aria-label={t.close} />
      <div className="adm-modal">
        <header className="adm-modal__head">
          <h3>{tc.mine.label}</h3>
          <span className={`adm-badge adm-badge--${l.status}`}>{t.status[l.status] || l.status}</span>
          <button type="button" className="adm-drawer__close" onClick={onClose} aria-label={t.close}>×</button>
        </header>
        <div className="adm-modal__body">
          <p><strong>{when}</strong> - {new Date(l.ends_at).toLocaleTimeString(t.locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}</p>
          {l.subject && <p>{l.subject}</p>}
          {l.change_status === 'pending' && <p className="adm-muted">{tc.mine.alreadyAsked}</p>}
          {!canCancel && <p className="adm-muted">{t.cancelTooLate}</p>}
        </div>
        <footer className="adm-modal__foot">
          <button type="button" className="btn-primary" onClick={onChange}>{t.change}</button>
          {canCancel && (
            <button type="button" className="btn-outline" onClick={() => { if (window.confirm(t.cancelConfirm(when))) onCancel(); }}>{t.cancel}</button>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  );
};

export default MyLessonModal;
