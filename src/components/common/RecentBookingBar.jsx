import { useEffect, useState } from 'react';
import { CalendarClock, Undo2, X } from 'lucide-react';

const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/* Παράθυρο μετανοίας: δείχνει τη μόλις γινόμενη κράτηση με αντίστροφη μέτρηση και κουμπί ακύρωσης. */
const RecentBookingBar = ({ recent, t, onCancel, onMove, onExpire, onDismiss }) => {
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const left = recent.until - now;

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (left <= 0) onExpire();
  }, [left, onExpire]);

  if (left <= 0) return null;

  const cancel = async () => {
    setBusy(true);
    await onCancel();
    setBusy(false);
  };

  return (
    <div className="cal-undo" role="status">
      <div className="cal-undo__text">
        <strong>{recent.direct ? t.undo.booked : t.undo.requested}</strong>
        <span>{recent.label}</span>
        <span className="cal-undo__time">{t.undo.window} <b>{mmss(left)}</b></span>
      </div>
      <div className="cal-undo__actions">
        <button type="button" className="cal-undo__btn" onClick={onMove} disabled={busy}>
          <CalendarClock size={15} /> {t.undo.move}
        </button>
        <button type="button" className="cal-undo__btn" onClick={cancel} disabled={busy}>
          <Undo2 size={15} /> {busy ? t.undo.working : t.undo.button}
        </button>
        <button type="button" className="cal-undo__x" onClick={onDismiss} aria-label={t.undo.dismiss}><X size={16} /></button>
      </div>
    </div>
  );
};

export default RecentBookingBar;
