import { useState } from 'react';
import { Link } from 'react-router-dom';
import { User, CalendarDays, Settings, LogOut, ListChecks } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { ROUTES } from '../../constants/routes';
import { accountEnabled } from '../../constants/features';

const TEXT = {
  el: { signIn: 'Σύνδεση', account: 'Λογαριασμός', mine: 'Τα μαθήματά μου', calendar: 'Ημερολόγιο', admin: 'Διαχείριση', signOut: 'Αποσύνδεση', direct: 'Άμεση κράτηση ενεργή' },
  en: { signIn: 'Sign in', account: 'Account', mine: 'My lessons', calendar: 'Calendar', admin: 'Administration', signOut: 'Sign out', direct: 'Direct booking enabled' },
};

/* Μικρό εικονίδιο λογαριασμού στη γραμμή πλοήγησης.
   Χωρίς σύνδεση: οδηγεί στη σελίδα σύνδεσης. Με σύνδεση: μενού με τα βασικά και αποσύνδεση. */
const AccountMenu = () => {
  const { language } = useLanguage();
  const t = TEXT[language === 'en' ? 'en' : 'el'];
  const { ready, user, profile, isAdmin, canBookDirect, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  if (!accountEnabled || !ready) return null;

  if (!user) {
    return (
      <Link to={ROUTES.LOGIN} className="nav__account" aria-label={t.signIn} title={t.signIn}>
        <User size={17} />
      </Link>
    );
  }

  const name = profile?.full_name || user.email;
  const initial = (name || '?').trim().charAt(0).toUpperCase();

  return (
    <div style={{ position: 'relative' }}>
      <button type="button" className="nav__account nav__account--on" onClick={() => setOpen(!open)} aria-label={t.account} aria-expanded={open} title={name}>
        {initial}
      </button>
      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 10 }} />
          <div className="menu-pop menu-pop--right" style={{ minWidth: '15rem' }}>
            <div className="account-pop__who">
              <strong>{name}</strong>
              {name !== user.email && <span>{user.email}</span>}
              {canBookDirect && <em>{t.direct}</em>}
            </div>
            <Link to={ROUTES.MY_LESSONS} className="menu-pop__item" onClick={() => setOpen(false)}><ListChecks size={16} />{t.mine}</Link>
            <Link to={ROUTES.CALENDAR} className="menu-pop__item" onClick={() => setOpen(false)}><CalendarDays size={16} />{t.calendar}</Link>
            {isAdmin && <Link to={ROUTES.ADMIN} className="menu-pop__item" onClick={() => setOpen(false)}><Settings size={16} />{t.admin}</Link>}
            <button type="button" className="menu-pop__item" onClick={() => { setOpen(false); signOut(); }}><LogOut size={16} />{t.signOut}</button>
          </div>
        </>
      )}
    </div>
  );
};

/* Στο κινητό μενού: απλή γραμμή κάτω από τη γλώσσα */
export const AccountMobile = ({ onNavigate }) => {
  const { language } = useLanguage();
  const t = TEXT[language === 'en' ? 'en' : 'el'];
  const { ready, user, isAdmin, signOut } = useAuth();
  if (!accountEnabled || !ready) return null;
  if (!user) {
    return <Link to={ROUTES.LOGIN} className="mobile-menu__account" onClick={onNavigate}><User size={18} />{t.signIn}</Link>;
  }
  return (
    <div className="mobile-menu__account-group">
      <Link to={ROUTES.MY_LESSONS} className="mobile-menu__account" onClick={onNavigate}><ListChecks size={18} />{t.mine}</Link>
      <Link to={ROUTES.CALENDAR} className="mobile-menu__account" onClick={onNavigate}><CalendarDays size={18} />{t.calendar}</Link>
      {isAdmin && <Link to={ROUTES.ADMIN} className="mobile-menu__account" onClick={onNavigate}><Settings size={18} />{t.admin}</Link>}
      <button type="button" className="mobile-menu__account" onClick={() => { onNavigate(); signOut(); }}><LogOut size={18} />{t.signOut}</button>
    </div>
  );
};

export default AccountMenu;
