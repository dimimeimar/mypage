import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarCheck, Repeat, ListChecks, Zap } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../../contexts/AuthContext';
import { useTranslation } from '../../hooks/useTranslation';
import { ROUTES } from '../../constants/routes';
import PageHero from '../common/PageHero';
import '../../styles/admin.css';

const TEXT = {
  el: {
    title: 'Σύνδεση',
    subtitle: 'Ένα κλικ με το Google σας. Χωρίς νέο κωδικό.',
    lead: 'Με λογαριασμό έχετε:',
    perks: [
      ['mine', 'Τα μαθήματά μου', 'Όλα τα επόμενα μαθήματά σας σε ένα σημείο, και όσα σας κλείνω εγώ.'],
      ['change', 'Αλλαγή ώρας με ένα κλικ', 'Διαλέγετε νέα ελεύθερη ώρα στο ημερολόγιο, χωρίς μηνύματα.'],
      ['repeat', 'Εβδομαδιαία μαθήματα', 'Κλείνετε την ίδια μέρα και ώρα για έως 6 μήνες, με μία κράτηση.'],
      ['fast', 'Γρηγορότερη κράτηση', 'Συμπληρώνονται αυτόματα τα στοιχεία σας και λαμβάνετε επιβεβαιώσεις με email.'],
    ],
    button: 'Σύνδεση με Google',
    note: 'Χρησιμοποιείται μόνο το όνομα και το email του λογαριασμού σας. Δεν χρειάζεται σύνδεση για ένα απλό αίτημα κράτησης.',
    working: 'Μεταφορά στο Google...',
    signedAs: 'Συνδεδεμένος ως',
    signOut: 'Αποσύνδεση',
    goCalendar: 'Μετάβαση στο ημερολόγιο',
    goAdmin: 'Μετάβαση στη διαχείριση',
    error: 'Η σύνδεση δεν ολοκληρώθηκε. Δοκιμάστε ξανά.',
  },
  en: {
    title: 'Sign in',
    subtitle: 'One click with your Google account. No new password.',
    lead: 'With an account you get:',
    perks: [
      ['mine', 'My lessons', 'All your upcoming lessons in one place, including the ones I book for you.'],
      ['change', 'Change a time in one click', 'Pick a new free time on the calendar, no messages needed.'],
      ['repeat', 'Weekly lessons', 'Book the same day and time for up to 6 months in one go.'],
      ['fast', 'Faster booking', 'Your details are filled in for you and you get email confirmations.'],
    ],
    button: 'Sign in with Google',
    note: 'Only your account name and email are used. You do not need to sign in for a simple booking request.',
    working: 'Redirecting to Google...',
    signedAs: 'Signed in as',
    signOut: 'Sign out',
    goCalendar: 'Go to the calendar',
    goAdmin: 'Go to administration',
    error: 'Sign-in did not complete. Please try again.',
  },
};

const PERK_ICONS = { mine: ListChecks, change: CalendarCheck, repeat: Repeat, fast: Zap };

const LoginPage = () => {
  const { language } = useTranslation();
  const t = TEXT[language] || TEXT.el;
  const { ready, user, isAdmin, signIn, signOut } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // Πού γυρνάμε μετά τη σύνδεση: η σελίδα από όπου ήρθε (κρατιέται όσο πάει και έρχεται από το Google)
  const nextParam = params.get('next');
  useEffect(() => {
    if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
      try { sessionStorage.setItem('login-next', nextParam); } catch { /* ignore */ }
    }
  }, [nextParam]);

  // Μόλις ολοκληρωθεί η σύνδεση, πάμε κατευθείαν εκεί που χρειάζεται ο χρήστης
  useEffect(() => {
    if (!ready || !user) return;
    let next = null;
    try { next = sessionStorage.getItem('login-next'); sessionStorage.removeItem('login-next'); } catch { /* ignore */ }
    navigate(next || (isAdmin ? ROUTES.ADMIN : ROUTES.MY_LESSONS), { replace: true });
  }, [ready, user, isAdmin, navigate]);

  const onSignIn = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await signIn();
    } catch {
      setBusy(false);
      setFailed(true);
    }
  };

  return (
    <div>
      <Helmet>
        <title>{t.title}</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <PageHero compact title={t.title} subtitle={t.subtitle} />
      <section className="band">
        <div className="container">
          <div className="auth-card auth-card--login">
            {!user && (
              <>
                <p className="login-lead">{t.lead}</p>
                <ul className="login-perks">
                  {t.perks.map(([k, title, text]) => {
                    const Icon = PERK_ICONS[k];
                    return (
                      <li key={k}>
                        <span className="login-perks__icon" aria-hidden="true"><Icon size={18} /></span>
                        <span><strong>{title}</strong><br />{text}</span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            {user ? (
              <>
                <p className="auth-card__who">{t.signedAs} {user.email}</p>
                <div className="auth-card__row">
                  <button type="button" className="btn-primary" onClick={() => navigate(isAdmin ? ROUTES.ADMIN : ROUTES.CALENDAR)}>
                    {isAdmin ? t.goAdmin : t.goCalendar}
                  </button>
                  <button type="button" className="btn-outline" onClick={signOut}>{t.signOut}</button>
                </div>
              </>
            ) : (
              <>
                <button type="button" className="btn-google" onClick={onSignIn} disabled={busy}>
                  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.6 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
                    <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z" />
                    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z" />
                  </svg>
                  {busy ? t.working : t.button}
                </button>
                <p className="login-note">{t.note}</p>
              </>
            )}
            {failed && <p className="auth-card__err">{t.error}</p>}
          </div>
        </div>
      </section>
    </div>
  );
};

export default LoginPage;
