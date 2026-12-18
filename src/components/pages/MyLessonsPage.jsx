import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import 'moment/dist/locale/el';
import emailjs from '@emailjs/browser';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import '../../styles/calendar.css';
import '../../styles/admin.css';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from '../../hooks/useTranslation';
import { ROUTES } from '../../constants/routes';
import { myLessonsData } from '../../data/my_lessons_data';
import {
  fetchBusy, fetchMyLessons, requestLessonChange, withdrawLessonChange, cancelMyLesson,
} from '../../services/bookingService';
import PageHero from '../common/PageHero';
import CalToolbar from '../common/CalToolbar';
import { USE_EMAILJS } from '../../constants/features';

/* «Τα μαθήματά μου»: ο συνδεδεμένος μαθητής βλέπει τα μαθήματά του (και όσα του έκλεισε το admin με το email του),
   ζητάει αλλαγή ώρας πάνω στο ημερολόγιο και ακυρώνει όταν απομένουν ≥48 ώρες. */

moment.updateLocale('el', { week: { dow: 1 } });
const localizer = momentLocalizer(moment);
const MIN_NOTICE_MS = 12 * 3600 * 1000;
const CANCEL_MS = 48 * 3600 * 1000;
const MOBILE_QUERY = '(max-width: 767px)';

const ChangeModal = ({ lesson, t, onClose, onDone }) => {
  const durMs = new Date(lesson.ends_at) - new Date(lesson.starts_at);
  const lessonStart = new Date(lesson.starts_at);
  const [date, setDate] = useState(lessonStart);
  const [view, setView] = useState(() => (window.matchMedia(MOBILE_QUERY).matches ? 'day' : 'week'));
  const [busy, setBusy] = useState([]);
  const [pick, setPick] = useState(null);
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
    if (s.getTime() < Date.now() + MIN_NOTICE_MS) { setError(t.errors.too_soon); return; }
    if (others.some((b) => b.bookedBy !== 'pending_request' && b.start < e && b.end > s)) { setError(t.errors.slot_taken); return; }
    setPick(s);
  };

  const send = async () => {
    setSending(true);
    setError('');
    const r = await requestLessonChange(lesson.id, pick, message.trim());
    setSending(false);
    if (!r.success) { setError(t.errors[r.code] || t.errors.generic); return; }
    onDone(r.moved ? t.movedPending : t.sent, pick, message.trim(), r.moved);
  };

  const fmt = (d) => d.toLocaleString(t.locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const range = ({ start, end }, c, loc) => `${loc.format(start, 'HH:mm', c)} - ${loc.format(end, 'HH:mm', c)}`;

  return createPortal(
    <div className="adm-modal-wrap" role="dialog" aria-modal="true" aria-label={t.pickTitle}>
      <button type="button" className="adm-drawer__scrim" onClick={onClose} aria-label={t.close} />
      <div className="adm-modal adm-modal--wide">
        <header className="adm-modal__head">
          <h3>{t.pickTitle}</h3>
          <button type="button" className="adm-drawer__close" onClick={onClose} aria-label={t.close}>×</button>
        </header>
        <div className="adm-modal__body">
          <p className="adm-muted">{t.pickHelp(Math.round(durMs / 60000))}</p>
          <div className="my-pick-cal">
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
          </div>
          <dl className="my-pick-summary">
            <div><dt>{t.current}</dt><dd>{fmt(lessonStart)}</dd></div>
            <div><dt>{t.proposed}</dt><dd>{pick ? fmt(pick) : '-'}</dd></div>
          </dl>
          {lesson.status !== 'pending' && (
            <label className="adm-field">{t.message}
              <textarea rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t.messagePh} maxLength={500} />
            </label>
          )}
          {error && <p className="auth-card__err" role="alert">{error}</p>}
        </div>
        <footer className="adm-modal__foot">
          <button type="button" className="btn-primary" disabled={!pick || sending} onClick={send}>
            {lesson.status === 'pending' ? t.sendPending : t.send}
          </button>
          <button type="button" className="btn-outline" onClick={onClose}>{t.close}</button>
        </footer>
      </div>
    </div>,
    document.body,
  );
};

const MyLessonsPage = () => {
  const { language } = useTranslation();
  const t = myLessonsData[language] || myLessonsData.el;
  const { ready, user, signIn } = useAuth();
  const [state, setState] = useState({ loading: true, ok: true, lessons: [] });
  const [changing, setChanging] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => { moment.locale(language === 'en' ? 'en' : 'el'); }, [language]);

  const load = useCallback(async () => {
    const r = await fetchMyLessons();
    setState({ loading: false, ok: r.ok, lessons: r.lessons });
  }, []);

  useEffect(() => { if (ready && user) load(); }, [ready, user, load]);

  const say = (msg) => { setToast(msg); window.clearTimeout(say.t); say.t = window.setTimeout(() => setToast(''), 6000); };
  const fmt = (iso) => new Date(iso).toLocaleString(t.locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const fmtEnd = (iso) => new Date(iso).toLocaleTimeString(t.locale, { hour: '2-digit', minute: '2-digit' });

  const onCancel = async (l) => {
    if (!window.confirm(t.cancelConfirm(fmt(l.starts_at)))) return;
    const r = await cancelMyLesson(l.id);
    say(r.success ? t.cancelled : t.cancelFailed);
    if (r.success) {
      notifyAdmin(`Ακύρωση από μαθητή: ${l.student_name}`, 'Ο μαθητής ακύρωσε μάθημα από το «Τα μαθήματά μου».', l.starts_at, l.ends_at, '');
      load();
    }
  };

  const onWithdraw = async (l) => {
    const r = await withdrawLessonChange(l.change_id);
    say(r.success ? t.withdrawn : t.errors.generic);
    load();
  };

  // Email προς τον Δημήτρη με το ίδιο πρότυπο EmailJS που χρησιμοποιούν οι κρατήσεις
  const notifyAdmin = (subject, intro, startIso, endIso, notes) => {
    if (!USE_EMAILJS) return; // τα στέλνει πλέον η βάση (send-email)
    const s = new Date(startIso);
    emailjs.send(
      import.meta.env.VITE_EMAILJS_SERVICE_ID,
      import.meta.env.VITE_EMAILJS_TEMPLATE_ID,
      {
        title: subject,
        email_subject: subject,
        intro,
        kind: 'change',
        student_email: user?.email || '-',
        date: s.toLocaleDateString('el-GR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
        time: `${s.toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit' })} - ${new Date(endIso).toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit' })}`,
        notes: notes || '-',
      },
      import.meta.env.VITE_EMAILJS_PUBLIC_KEY,
    ).catch(() => { /* το αίτημα έχει ήδη αποθηκευτεί· φαίνεται στη διαχείριση */ });
  };

  const onChanged = (msg, pick, message, moved) => {
    const l = changing;
    const end = new Date(pick.getTime() + (new Date(l.ends_at) - new Date(l.starts_at)));
    notifyAdmin(
      `${moved ? 'Αλλαγή ώρας σε αίτημα' : 'Αίτημα αλλαγής ώρας'}: ${l.student_name}`,
      `Από ${new Date(l.starts_at).toLocaleString('el-GR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} σε (η νέα ώρα παρακάτω). ${moved ? '' : 'Αποδοχή ή απόρριψη από τη διαχείριση.'}`,
      pick.toISOString(), end.toISOString(), message,
    );
    setChanging(null);
    say(msg);
    load();
  };

  const now = Date.now();
  const upcoming = state.lessons.filter((l) => new Date(l.ends_at).getTime() > now && l.status !== 'cancelled');
  const recent = state.lessons.filter((l) => new Date(l.ends_at).getTime() <= now || l.status === 'cancelled').reverse().slice(0, 8);

  const head = (
    <>
      <Helmet><title>{t.title}</title><meta name="robots" content="noindex" /></Helmet>
      <PageHero compact title={t.title} subtitle={t.subtitle} />
    </>
  );

  if (!ready) return <div>{head}</div>;

  if (!user) {
    return (
      <div>
        {head}
        <section className="band"><div className="container">
          <div className="auth-card">
            <h2 className="my-h">{t.signInTitle}</h2>
            <p>{t.signInBody}</p>
            <button type="button" className="btn-primary" onClick={() => signIn()}>{t.signIn}</button>
          </div>
        </div></section>
      </div>
    );
  }

  const card = (l, past) => {
    const startMs = new Date(l.starts_at).getTime();
    const canCancel = !past && (l.status === 'pending' || startMs - now >= CANCEL_MS);
    const canChange = !past && startMs > now && !(l.change_status === 'pending');
    return (
      <li key={l.id} className={`my-lesson${past ? ' is-past' : ''}`}>
        <div className="my-lesson__when">
          <strong>{fmt(l.starts_at)}</strong> <span>- {fmtEnd(l.ends_at)}</span>
        </div>
        <div className="my-lesson__meta">
          {l.subject && <span>{l.subject}</span>}
          {(() => {
            const st = past && l.status !== 'cancelled' ? 'done' : l.status;
            return <span className={`adm-badge adm-badge--${st === 'done' ? 'idle' : st}`}>{t.status[st] || st}</span>;
          })()}
        </div>
        {!past && l.change_status === 'pending' && (
          <p className="my-lesson__note">
            {t.pendingChange(fmt(l.change_starts_at))}{' '}
            <button type="button" className="adm-link" onClick={() => onWithdraw(l)}>{t.withdraw}</button>
          </p>
        )}
        {!past && l.change_status === 'accepted' && <p className="my-lesson__note is-ok">{t.acceptedChange}</p>}
        {!past && l.change_status === 'declined' && (
          <p className="my-lesson__note">{t.declinedChange}{l.change_admin_note && ` ${t.note}: ${l.change_admin_note}`}</p>
        )}
        {!past && (
          <div className="my-lesson__actions">
            {canChange && <button type="button" className="btn-outline" onClick={() => setChanging(l)}>{t.change}</button>}
            {canCancel
              ? <button type="button" className="adm-link adm-link--danger" onClick={() => onCancel(l)}>{t.cancel}</button>
              : <span className="adm-muted my-lesson__hint">{t.cancelTooLate}</span>}
          </div>
        )}
      </li>
    );
  };

  return (
    <div>
      {head}
      <section className="band">
        <div className="container my-lessons">
          {state.loading && <p className="adm-muted">{t.loading}</p>}
          {!state.loading && !state.ok && <p className="auth-card__err">{t.loadError}</p>}
          {!state.loading && state.ok && upcoming.length === 0 && (
            <div className="auth-card">
              <p><strong>{t.empty}</strong></p>
              <p className="adm-muted">{t.emptyHint}</p>
              <Link to={ROUTES.CALENDAR} className="btn-primary">{t.toCalendar}</Link>
            </div>
          )}
          {upcoming.length > 0 && (
            <>
              <h2 className="my-h">{t.upcoming}</h2>
              <ul className="my-list">{upcoming.map((l) => card(l, false))}</ul>
            </>
          )}
          {recent.length > 0 && (
            <>
              <h2 className="my-h my-h--muted">{t.past}</h2>
              <ul className="my-list">{recent.map((l) => card(l, true))}</ul>
            </>
          )}
        </div>
      </section>
      {toast && <div className="adm-toast adm-toast--ok" role="status"><span>{toast}</span></div>}
      {changing && <ChangeModal lesson={changing} t={t} onClose={() => setChanging(null)} onDone={onChanged} />}
    </div>
  );
};

export default MyLessonsPage;
