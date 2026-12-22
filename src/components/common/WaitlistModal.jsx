import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { joinWaitlist } from '../../services/bookingService';

/* Πάτημα σε κλεισμένη ώρα: ένα πεδίο και ένα κουμπί, για email αν ελευθερωθεί. */
const WaitlistModal = ({ slot, email: initial, t, locale, onClose, onDone }) => {
  const [email, setEmail] = useState(initial || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await joinWaitlist(slot.start, slot.end, email.trim());
    setBusy(false);
    if (r.success) onDone(t.done); else setError(t.errors[r.code]);
  };

  const hm = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  return createPortal(
    <div className="adm-modal-wrap" role="dialog" aria-modal="true" aria-label={t.title}>
      <button type="button" className="adm-drawer__scrim" onClick={onClose} aria-label={t.close} />
      <form className="adm-modal" onSubmit={send}>
        <header className="adm-modal__head">
          <h3>{t.title}</h3>
          <button type="button" className="adm-drawer__close" onClick={onClose} aria-label={t.close}>×</button>
        </header>
        <div className="adm-modal__body">
          <p><strong>{slot.start.toLocaleString(locale, { weekday: 'long', day: 'numeric', month: 'long', ...hm })}</strong> - {slot.end.toLocaleTimeString(locale, hm)}</p>
          <label className="adm-field">{t.body}
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.email} autoComplete="email" />
          </label>
          {error && <p className="auth-card__err" role="alert">{error}</p>}
        </div>
        <footer className="adm-modal__foot">
          <button type="submit" className="btn-primary" disabled={busy}>{t.send}</button>
          <button type="button" className="btn-outline" onClick={onClose}>{t.close}</button>
        </footer>
      </form>
    </div>,
    document.body,
  );
};

export default WaitlistModal;
