import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import 'moment/dist/locale/el';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import '../../styles/calendar.css';
import '../../styles/admin.css';
import { fetchBusy, requestLessonChange } from '../../services/bookingService';
import CalToolbar from './CalToolbar';

const localizer = momentLocalizer(moment);
const MOBILE_QUERY = '(max-width: 767px)';

/* Αλλαγή ώρας ενός μαθήματος: διαλέγεις νέα ώρα στο ημερολόγιο και στέλνεις.
   initialPick: η ώρα όπου το έσυρε ήδη ο μαθητής (τότε το μικρό ημερολόγιο ανοίγει μόνο αν θέλει άλλη ώρα).
   submit: άλλος τρόπος αποστολής (π.χ. μόλις γινόμενη κράτηση χωρίς λογαριασμό). minNoticeMs: ελάχιστη προειδοποίηση. */
const ChangeTimeModal = ({ lesson, t, onClose, onDone, initialPick = null, submit = requestLessonChange, minNoticeMs = 12 * 3600 * 1000, direct = lesson.status === 'pending' }) => {
  const durMs = new Date(lesson.ends_at) - new Date(lesson.starts_at);
  const lessonStart = new Date(lesson.starts_at);
  const [date, setDate] = useState(initialPick || lessonStart);
  const [showCal, setShowCal] = useState(!initialPick);
  const [view, setView] = useState(() => (window.matchMedia(MOBILE_QUERY).matches ? 'day' : 'week'));
  const [busy, setBusy] = useState([]);
  const [pick, setPick] = useState(initialPick);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const from = moment(date).startOf('week').subtract(1, 'day').toDate();
    const to = moment(date).endOf('week').add(1, 'day').toDate();
    fetchBusy(from, to).then((r) => setBusy(r.events));
  }, [date]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Τα κλεισμένα, χωρίς το ίδιο το μάθημα (αυτό φαίνεται ξεχωριστά)
  const others = useMemo(() => busy.filter((b) => !(b.start.getTime() === lessonStart.getTime()
    && b.end.getTime() === new Date(lesson.ends_at).getTime())), [busy]); // eslint-disable-line react-hooks/exhaustive-deps

  const events = [
    ...others.map((b) => ({ ...b, title: t.busy, kind: 'busy' })),
    { id: 'mine', title: t.yourLesson, start: lessonStart, end: new Date(lesson.ends_at), kind: 'mine' },
    ...(pick ? [{ id: 'pick', title: t.proposed, start: pick, end: new Date(pick.getTime() + durMs), kind: 'pick' }] : []),
  ];

  const choose = ({ start }) => {
    setError('');
    const s = new Date(start);
    const e = new Date(s.getTime() + durMs);
    if (s.getTime() < Date.now() + minNoticeMs) { setError(t.errors.too_soon); return; }
    if (others.some((b) => b.bookedBy !== 'pending_request' && b.start < e && b.end > s)) { setError(t.errors.slot_taken); return; }
    setPick(s);
  };

  const send = async () => {
    setSending(true);
    setError('');
    const r = await submit(lesson.id, pick, message.trim());
    setSending(false);
    if (!r.success) { setError(t.errors[r.code] || t.errors.generic); return; }
    onDone(r.moved ? t.movedPending : t.sent);
  };

  const fmt = (d) => d.toLocaleString(t.locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const range = ({ start, end }, c, loc) => `${loc.format(start, 'HH:mm', c)} - ${loc.format(end, 'HH:mm', c)}`;

  return createPortal(
    <div className="adm-modal-wrap" role="dialog" aria-modal="true" aria-label={initialPick ? t.confirmTitle : t.pickTitle}>
      <button type="button" className="adm-drawer__scrim" onClick={onClose} aria-label={t.close} />
      <div className={`adm-modal${showCal ? ' adm-modal--wide' : ''}`}>
        <header className="adm-modal__head">
          <h3>{initialPick ? t.confirmTitle : t.pickTitle}</h3>
          <button type="button" className="adm-drawer__close" onClick={onClose} aria-label={t.close}>×</button>
        </header>
        <div className="adm-modal__body">
          {showCal && <p className="adm-muted">{t.pickHelp(Math.round(durMs / 60000), Math.round(minNoticeMs / 3600000))}</p>}
          {showCal && <div className="my-pick-cal">
            <Calendar
              localizer={localizer}
              culture={t.locale.startsWith('el') ? 'el' : 'en'}
              events={events}
              view={view}
              onView={setView}
              views={['week', 'day']}
              date={date}
              onNavigate={setDate}
              components={{ toolbar: CalToolbar }}
              messages={t.calendarMessages}
              formats={{ timeGutterFormat: 'HH:mm', eventTimeRangeFormat: range }}
              step={30}
              timeslots={2}
              min={new Date(2025, 1, 1, 8, 0, 0)}
              max={new Date(2025, 1, 1, 23, 0, 0)}
              scrollToTime={new Date(2025, 1, 1, 14, 0, 0)}
              selectable
              longPressThreshold={150}
              onSelectSlot={choose}
              onSelectEvent={() => {}}
              eventPropGetter={(ev) => ({ className: `my-ev my-ev--${ev.kind}` })}
              style={{ height: 'min(520px, 60svh)' }}
            />
          </div>}
          <dl className="my-pick-summary">
            <div><dt>{t.current}</dt><dd>{fmt(lessonStart)}</dd></div>
            <div><dt>{t.proposed}</dt><dd>{pick ? fmt(pick) : '-'}</dd></div>
          </dl>
          {!showCal && <button type="button" className="adm-link" onClick={() => setShowCal(true)}>{t.otherTime}</button>}
          {!direct && <p className="adm-muted">{t.needsApproval}</p>}
          {!direct && (
            <label className="adm-field">{t.message}
              <textarea rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t.messagePh} maxLength={500} />
            </label>
          )}
          {error && <p className="auth-card__err" role="alert">{error}</p>}
        </div>
        <footer className="adm-modal__foot">
          <button type="button" className="btn-primary" disabled={!pick || sending} onClick={send}>
            {direct ? t.sendPending : t.send}
          </button>
          <button type="button" className="btn-outline" onClick={onClose}>{t.close}</button>
        </footer>
      </div>
    </div>,
    document.body,
  );
};

export default ChangeTimeModal;
