import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import moment from 'moment';
import 'moment/dist/locale/el';
import '../../styles/calendar.css';
import '../../styles/admin.css';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from '../../hooks/useTranslation';
import { ROUTES } from '../../constants/routes';
import { myLessonsData } from '../../data/my_lessons_data';
import { fetchMyLessons, withdrawLessonChange, cancelMyLesson } from '../../services/bookingService';
import PageHero from '../common/PageHero';
import ChangeTimeModal from '../common/ChangeTimeModal';
import CalendarSubscribe from '../common/CalendarSubscribe';
import StudentFiles from '../files/StudentFiles';
import '../../styles/files.css';

/* «Τα μαθήματά μου»: ο συνδεδεμένος μαθητής βλέπει τα μαθήματά του (και όσα του έκλεισε το admin με το email του),
   ζητάει αλλαγή ώρας πάνω στο ημερολόγιο και ακυρώνει όταν απομένουν ≥48 ώρες. */

moment.updateLocale('el', { week: { dow: 1 } });
const CANCEL_MS = 48 * 3600 * 1000;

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
  const fmt = (iso) => new Date(iso).toLocaleString(t.locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const fmtEnd = (iso) => new Date(iso).toLocaleTimeString(t.locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

  const onCancel = async (l) => {
    if (!window.confirm(t.cancelConfirm(fmt(l.starts_at)))) return;
    const r = await cancelMyLesson(l.id);
    say(r.success ? t.cancelled : t.cancelFailed);
    if (r.success) {
      load();
    }
  };

  const onWithdraw = async (l) => {
    const r = await withdrawLessonChange(l.change_id);
    say(r.success ? t.withdrawn : t.errors.generic);
    load();
  };

  // Το email προς τον Δημήτρη το στέλνει η βάση (send-email)
  const onChanged = (msg) => {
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
          {!state.loading && state.ok && <StudentFiles t={t.files} language={language} />}
          {!state.loading && state.ok && <CalendarSubscribe t={t.sub} language={language} />}
        </div>
      </section>
      {toast && <div className="adm-toast adm-toast--ok" role="status"><span>{toast}</span></div>}
      {changing && <ChangeTimeModal lesson={changing} t={t} onClose={() => setChanging(null)} onDone={onChanged} />}
    </div>
  );
};

export default MyLessonsPage;
