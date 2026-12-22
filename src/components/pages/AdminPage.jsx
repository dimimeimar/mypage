import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '../../supabase';
import { useAuth } from '../../contexts/AuthContext';
import { ROUTES } from '../../constants/routes';
import PageHero from '../common/PageHero';
import AdminCalendar from '../admin/AdminCalendar';
import MonthlyReport from '../admin/MonthlyReport';
import AdminFiles from '../admin/AdminFiles';
import { ChangeItem } from '../admin/ChangeRequests';
import { fetchPendingChanges } from '../admin/changeApi';
import { fmt, fmtTime, errText } from '../admin/adminUtils';
import '../../styles/admin.css';
import '../../styles/files.css';

/* Σελίδα διαχείρισης (μόνο για τον admin). Η πραγματική προστασία είναι οι κανόνες της βάσης (RLS):
   ακόμα κι αν κάποιος ανοίξει αυτή τη σελίδα, δεν μπορεί να διαβάσει ή να αλλάξει τίποτα. */

const DAYS = ['Δευ', 'Τρι', 'Τετ', 'Πεμ', 'Παρ', 'Σαβ', 'Κυρ'];
const MONTHS = ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μαϊ', 'Ιουν', 'Ιουλ', 'Αυγ', 'Σεπ', 'Οκτ', 'Νοε', 'Δεκ'];


// Η καρτέλα Loona φορτώνει το Blockly μόνο όταν ανοίξει
const RobotPrograms = lazy(() => import('../admin/RobotPrograms'));
const RobotTab = (props) => <Suspense fallback={<p className="adm-muted">Φόρτωση...</p>}><RobotPrograms {...props} /></Suspense>;

const TABS = [
  ['schedule', 'Πρόγραμμα'],
  ['requests', 'Αιτήματα'],
  ['users', 'Χρήστες'],
  ['assistant', 'Γραμματεία'],
  ['whitelist', 'Whitelist'],
  ['bulk', 'Μαζική ακύρωση'],
  ['files', 'Αρχεία'],
  ['report', 'Μηνιαία αναφορά'],
  ['loona', 'Loona'],
  ['stats', 'Στατιστικά'],
];

/* ───────── Αιτήματα και άμεσες κρατήσεις που περιμένουν αποδοχή ───────── */
const Requests = ({ notify, sync, onCountsChange }) => {
  const [rows, setRows] = useState(null);
  const [changes, setChanges] = useState([]);

  const load = useCallback(async () => {
    const [{ data, error }, ch] = await Promise.all([
      supabase.from('lessons').select('*')
        .in('status', ['pending', 'booked']).eq('kind', 'lesson')
        .gte('ends_at', new Date().toISOString()).order('starts_at'),
      fetchPendingChanges(),
    ]);
    if (error) notify(errText(error), 'err');
    setRows(data || []);
    setChanges(ch);
  }, [notify]);

  const changeDone = async (msg) => {
    notify(msg);
    await load();
    onCountsChange?.();
    sync();
  };

  useEffect(() => { load(); }, [load]);

  const decide = async (row, status) => {
    // Σειρά: όλα τα αιτήματα της σειράς μαζί, με μία εντολή (και ένα email στον μαθητή)
    const q = supabase.from('lessons').update({ status });
    const { error } = row.series
      ? await q.eq('series_id', row.series_id).in('status', ['pending', 'booked']).gte('ends_at', new Date().toISOString())
      : await q.eq('id', row.id);
    if (error) { notify(errText(error), 'err'); return; }
    notify(status === 'approved' ? 'Εγκρίθηκε. Στέλνεται στο Google Calendar.' : 'Απορρίφθηκε.');
    await load();
    onCountsChange?.();
    if (status === 'approved') sync();
  };

  if (!rows) return <p className="adm-muted">Φόρτωση...</p>;
  // Τα αιτήματα μιας εβδομαδιαίας σειράς φαίνονται ως ένα
  const items = [];
  const seen = new Map();
  rows.forEach((r) => {
    if (!r.series_id) { items.push(r); return; }
    const g = seen.get(r.series_id);
    if (g) { g.all.push(r); return; }
    const item = { ...r, series: true, all: [r] };
    seen.set(r.series_id, item);
    items.push(item);
  });

  if (!rows.length && !changes.length) return <p className="adm-muted">Δεν υπάρχουν αιτήματα που περιμένουν.</p>;

  return (
    <ul className="adm-list">
      {changes.map((c) => <ChangeItem key={c.id} change={c} notify={notify} onDone={changeDone} />)}
      {items.map((r) => (
        <li key={r.id} className="adm-item">
          <div className="adm-item__main">
            <strong>{r.student_name}</strong>
            <span className={`adm-badge${r.status === 'booked' ? ' adm-badge--direct' : ''}`}>
              {r.series ? `Εβδομαδιαία σειρά, ${r.all.length} μαθήματα` : r.status === 'booked' ? 'Άμεση κράτηση (πιάνει την ώρα)' : 'Αίτημα'}
            </span>
            {r.series ? (
              <div>
                {r.all.map((x) => <div key={x.id}>{fmt(x.starts_at)} - {fmtTime(x.ends_at)}</div>)}
              </div>
            ) : <div>{fmt(r.starts_at)} - {fmtTime(r.ends_at)}</div>}
            {r.student_email && <div className="adm-muted">{r.student_email}</div>}
            {r.notes && <div className="adm-muted">{r.notes}</div>}
          </div>
          <div className="adm-item__actions">
            <button type="button" className="btn-primary" onClick={() => decide(r, 'approved')}>{r.series ? 'Αποδοχή όλων' : 'Αποδοχή'}</button>
            <button type="button" className="btn-outline" onClick={() => decide(r, 'rejected')}>{r.series ? 'Απόρριψη όλων' : 'Απόρριψη'}</button>
          </div>
        </li>
      ))}
    </ul>
  );
};

/* ───────── Whitelist ───────── */
const Whitelist = ({ notify }) => {
  const [list, setList] = useState([]);
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    const w = await supabase.from('whitelist_emails').select('*').order('created_at', { ascending: false });
    if (w.error) notify(errText(w.error), 'err');
    setList(w.data || []);
  }, [notify]);

  useEffect(() => { load(); }, [load]);

  const add = async (e) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { notify('Μη έγκυρο email.', 'err'); return; }
    const { error } = await supabase.from('whitelist_emails').insert({ email: clean, note: note.trim() || null });
    if (error) { notify(error.code === '23505' ? 'Το email υπάρχει ήδη.' : errText(error), 'err'); return; }
    notify('Προστέθηκε. Μπορεί να κλείνει άμεσα μόλις συνδεθεί με αυτό το Google account.');
    setEmail(''); setNote('');
    load();
  };

  const remove = async (row) => {
    if (!window.confirm(`Αφαίρεση ${row.email} από το whitelist;`)) return;
    const { error } = await supabase.from('whitelist_emails').delete().eq('email', row.email);
    if (error) { notify(errText(error), 'err'); return; }
    notify('Αφαιρέθηκε.');
    load();
  };

  return (
    <div>
      <form className="adm-form adm-form--inline" onSubmit={add}>
        <label>Email μαθητή (το Google account που θα χρησιμοποιεί)
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>Σημείωση (προαιρετικό)<input value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <button type="submit" className="btn-primary">Προσθήκη</button>
      </form>

      <h3 className="adm-h">Με δικαίωμα άμεσης κράτησης</h3>
      {!list.length ? <p className="adm-muted">Κανείς ακόμα.</p> : (
        <ul className="adm-list">
          {list.map((w) => (
            <li key={w.email} className="adm-item">
              <div className="adm-item__main"><strong>{w.email}</strong>{w.note && <div className="adm-muted">{w.note}</div>}</div>
              <div className="adm-item__actions"><button type="button" className="btn-outline" onClick={() => remove(w)}>Αφαίρεση</button></div>
            </li>
          ))}
        </ul>
      )}

      <p className="adm-muted" style={{ marginTop: '1.5rem' }}>Όλοι οι χρήστες και οι ρυθμίσεις τους είναι στην καρτέλα «Χρήστες».</p>
    </div>
  );
};

/* ───────── Χρήστες ───────── */
const STATUS_EL = { approved: 'Εγκεκριμένο', booked: 'Κλεισμένο', pending: 'Αίτημα', rejected: 'Απορρίφθηκε', cancelled: 'Ακυρώθηκε' };
const fmtDay = (iso) => (iso ? new Date(iso).toLocaleDateString('el-GR', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
const nameOf = (u) => u.full_name || u.email;

const UserDrawer = ({ user, onClose, notify, reload }) => {
  const [lessons, setLessons] = useState(null);
  const [note, setNote] = useState(user.note || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let alive = true;
    const byEmail = `student_email.eq."${user.email}"`;
    supabase.from('lessons')
      .select('id, starts_at, ends_at, status, subject, notes')
      .eq('kind', 'lesson')
      .or(user.id ? `user_id.eq.${user.id},${byEmail}` : byEmail)
      .order('starts_at', { ascending: false }).limit(60)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) notify(errText(error), 'err');
        setLessons(data || []);
      });
    return () => { alive = false; };
  }, [user.id, user.email, notify]);

  const setDirect = async (on) => {
    setBusy(true);
    const res = on
      ? await supabase.from('whitelist_emails').insert({ email: user.email, note: note.trim() || null })
      : await supabase.from('whitelist_emails').delete().eq('email', user.email);
    setBusy(false);
    if (res.error && res.error.code !== '23505') { notify(errText(res.error), 'err'); return; }
    notify(on ? 'Μπορεί πλέον να κλείνει άμεσα.' : 'Αφαιρέθηκε το δικαίωμα άμεσης κράτησης.');
    reload();
  };

  const saveNote = async () => {
    if (!user.whitelisted || note.trim() === (user.note || '')) return;
    const { error } = await supabase.from('whitelist_emails').update({ note: note.trim() || null }).eq('email', user.email);
    if (error) notify(errText(error), 'err'); else { notify('Η σημείωση αποθηκεύτηκε.'); reload(); }
  };

  const now = Date.now();
  const upcoming = (lessons || []).filter((l) => new Date(l.starts_at).getTime() > now && ['approved', 'booked', 'pending'].includes(l.status)).reverse();
  const past = (lessons || []).filter((l) => !upcoming.includes(l));
  const isAdminUser = user.role === 'admin';

  const lessonRow = (l) => (
    <li key={l.id} className="adm-item adm-item--slim">
      <div className="adm-item__main">
        <span>{fmt(l.starts_at)} - {fmtTime(l.ends_at)}{l.subject ? `, ${l.subject}` : ''}</span>
      </div>
      <span className={`adm-badge adm-badge--${l.status}`}>{STATUS_EL[l.status] || l.status}</span>
    </li>
  );

  // Portal στο body: το main έχει δικό του stacking context και το πάνελ θα έμενε κάτω από το μενού
  return createPortal(
    <div className="adm-drawer-wrap" role="dialog" aria-modal="true" aria-label={`Χρήστης ${nameOf(user)}`}>
      <button type="button" className="adm-drawer__scrim" onClick={onClose} aria-label="Κλείσιμο" />
      <aside className="adm-drawer">
        <header className="adm-drawer__head">
          <span className="adm-avatar adm-avatar--lg">{nameOf(user).charAt(0).toUpperCase()}</span>
          <div className="adm-drawer__title">
            <h3>{nameOf(user)}</h3>
            {user.full_name && <span className="adm-muted">{user.email}</span>}
            <div className="adm-badges">
              {isAdminUser && <span className="adm-badge">Admin</span>}
              {user.can_book_direct && <span className="adm-badge adm-badge--direct">Άμεση κράτηση</span>}
              {!user.signed_in && <span className="adm-badge adm-badge--idle">Δεν έχει συνδεθεί ακόμα</span>}
            </div>
          </div>
          <button type="button" className="adm-drawer__close" onClick={onClose} aria-label="Κλείσιμο">×</button>
        </header>

        <div className="adm-drawer__body">
          <dl className="adm-facts">
            <div><dt>Μαθήματα</dt><dd>{user.lessons_total}</dd></div>
            <div><dt>Ώρες</dt><dd>{Number(user.hours)}</dd></div>
            <div><dt>Επόμενα</dt><dd>{user.upcoming}</dd></div>
            <div><dt>Εγγραφή</dt><dd>{fmtDay(user.signed_in ? user.created_at : null)}</dd></div>
            <div><dt>Τελευταία σύνδεση</dt><dd>{fmtDay(user.last_sign_in_at)}</dd></div>
            <div><dt>Τελευταίο μάθημα</dt><dd>{fmtDay(user.last_lesson_at)}</dd></div>
          </dl>

          {!isAdminUser && (
            <section className="adm-box">
              <label className="adm-switch">
                <input type="checkbox" checked={!!user.whitelisted} disabled={busy} onChange={(e) => setDirect(e.target.checked)} />
                <span className="adm-switch__track" aria-hidden="true" />
                <span>
                  <strong>Άμεση κράτηση</strong>
                  <small>Κλείνει μόνος του, τουλάχιστον 48 ώρες νωρίτερα, με αυτόματη πρόσκληση στο Google Calendar.</small>
                </span>
              </label>
              {user.whitelisted && (
                <label className="adm-note">Σημείωση
                  <input value={note} onChange={(e) => setNote(e.target.value)} onBlur={saveNote} placeholder="π.χ. ποιος είναι, τι μάθημα κάνει" />
                </label>
              )}
              {!user.signed_in && <p className="adm-muted">Η άμεση κράτηση θα ισχύσει μόλις συνδεθεί με αυτό το Google account.</p>}
            </section>
          )}

          <h4 className="adm-h2">Επόμενα</h4>
          {!lessons ? <p className="adm-muted">Φόρτωση...</p> : !upcoming.length ? <p className="adm-muted">Κανένα προγραμματισμένο μάθημα.</p> : <ul className="adm-list adm-list--compact">{upcoming.map(lessonRow)}</ul>}

          <h4 className="adm-h2">Ιστορικό</h4>
          {!lessons ? null : !past.length ? <p className="adm-muted">Κανένα ακόμα.</p> : <ul className="adm-list adm-list--compact">{past.map(lessonRow)}</ul>}
        </div>

        <footer className="adm-drawer__foot">
          <a className="btn-outline" href={`mailto:${user.email}`}>Στείλε email</a>
        </footer>
      </aside>
    </div>,
    document.body
  );
};

const FILTERS = [['all', 'Όλοι'], ['direct', 'Άμεση κράτηση'], ['never', 'Δεν έχουν συνδεθεί']];

const Users = ({ notify }) => {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [openEmail, setOpenEmail] = useState(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_users');
    if (error) notify(errText(error), 'err');
    setRows(data || []);
  }, [notify]);

  useEffect(() => { load(); }, [load]);

  if (!rows) return <p className="adm-muted">Φόρτωση...</p>;

  const needle = q.trim().toLowerCase();
  const shown = rows
    .filter((u) => (filter === 'direct' ? u.can_book_direct : filter === 'never' ? !u.signed_in : true))
    .filter((u) => !needle || `${u.full_name || ''} ${u.email}`.toLowerCase().includes(needle))
    .sort((a, b) => (b.last_lesson_at || b.created_at || '').localeCompare(a.last_lesson_at || a.created_at || ''));
  const current = rows.find((u) => u.email === openEmail);

  return (
    <div>
      <div className="adm-toolbar">
        <input type="search" className="adm-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Αναζήτηση με όνομα ή email" aria-label="Αναζήτηση χρήστη" />
        <div className="adm-chips" role="group" aria-label="Φίλτρο">
          {FILTERS.map(([key, label]) => (
            <button key={key} type="button" className={filter === key ? 'is-active' : ''} onClick={() => setFilter(key)}>{label}</button>
          ))}
        </div>
      </div>
      <p className="adm-muted adm-count">{shown.length} {shown.length === 1 ? 'χρήστης' : 'χρήστες'}</p>

      {!shown.length ? <p className="adm-muted">Κανένας χρήστης δεν ταιριάζει.</p> : (
        <ul className="adm-list">
          {shown.map((u) => (
            <li key={u.email}>
              <button type="button" className="adm-user" onClick={() => setOpenEmail(u.email)}>
                <span className="adm-avatar">{nameOf(u).charAt(0).toUpperCase()}</span>
                <span className="adm-user__main">
                  <strong>{nameOf(u)}</strong>
                  {u.full_name && <span className="adm-muted">{u.email}</span>}
                </span>
                <span className="adm-badges">
                  {u.role === 'admin' && <span className="adm-badge">Admin</span>}
                  {u.can_book_direct && <span className="adm-badge adm-badge--direct">Άμεση κράτηση</span>}
                  {!u.signed_in && <span className="adm-badge adm-badge--idle">Δεν έχει συνδεθεί</span>}
                </span>
                <span className="adm-user__meta">
                  {u.lessons_total > 0 ? `${u.lessons_total} μαθ.` : 'Χωρίς μαθήματα'}
                  {u.upcoming > 0 && <em>{u.upcoming} επόμενα</em>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {current && <UserDrawer key={current.email} user={current} onClose={() => setOpenEmail(null)} notify={notify} reload={load} />}
    </div>
  );
};

/* ───────── Ψηφιακή Γραμματεία: τι ρωτάνε οι επισκέπτες ───────── */
const ASK_STATUS = {
  ok: ['Απαντήθηκε', 'approved'],
  declined: ['Εκτός θέματος', 'pending'],
  no_context: ['Χωρίς πληροφορία', 'pending'],
  user_limit: ['Όριο χρήστη', 'cancelled'],
  global_limit: ['Ημερήσιο όριο', 'cancelled'],
  error: ['Σφάλμα', 'cancelled'],
};
const ASK_FILTERS = [['all', 'Όλες'], ['unanswered', 'Χωρίς απάντηση'], ['ok', 'Απαντήθηκαν']];
const PAGE = 100;
const norm = (q) => q.toLowerCase().replace(/[;?.!,]+/g, '').replace(/\s+/g, ' ').trim();
const fmtFull = (iso) => new Date(iso).toLocaleString('el-GR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const Assistant = ({ notify }) => {
  const [rows, setRows] = useState(null);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [view, setView] = useState('recent');
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async (from = 0) => {
    const { data, error, count } = await supabase
      .from('assistant_log').select('*', { count: 'exact' })
      .order('created_at', { ascending: false }).range(from, from + PAGE - 1);
    if (error) { notify(errText(error), 'err'); setRows((r) => r || []); return; }
    setTotal(count || 0);
    setRows((prev) => (from === 0 ? data : [...(prev || []), ...data]));
  }, [notify]);

  useEffect(() => { load(0); }, [load]);

  const remove = async (row) => {
    if (!window.confirm('Διαγραφή αυτής της ερώτησης από το αρχείο;')) return;
    const { error } = await supabase.from('assistant_log').delete().eq('id', row.id);
    if (error) { notify(errText(error), 'err'); return; }
    setRows((r) => r.filter((x) => x.id !== row.id));
    setTotal((n) => n - 1);
  };

  if (!rows) return <p className="adm-muted">Φόρτωση...</p>;

  const real = rows.filter((r) => !['user_limit', 'global_limit'].includes(r.status));
  const unanswered = (r) => r.status === 'no_context' || r.status === 'declined' || r.status === 'error';
  const needle = q.trim().toLowerCase();
  const shown = rows
    .filter((r) => (filter === 'unanswered' ? unanswered(r) : filter === 'ok' ? r.status === 'ok' : true))
    .filter((r) => !needle || (r.question || '').toLowerCase().includes(needle));

  const dayAgo = Date.now() - 864e5;
  const weekAgo = Date.now() - 7 * 864e5;
  const todayCount = rows.filter((r) => new Date(r.created_at).getTime() > dayAgo).length;
  const weekCount = rows.filter((r) => new Date(r.created_at).getTime() > weekAgo).length;
  const noAnswer = real.length ? Math.round((real.filter(unanswered).length / real.length) * 100) : 0;

  // "Πιο συχνές": ομαδοποίηση ίδιων ερωτήσεων
  const groups = Object.values(shown.reduce((acc, r) => {
    const k = norm(r.question || '');
    if (!k) return acc;
    acc[k] = acc[k] || { key: k, text: r.question, count: 0, last: r.created_at, status: r.status };
    acc[k].count += 1;
    return acc;
  }, {})).sort((a, b) => b.count - a.count || b.last.localeCompare(a.last));

  return (
    <div>
      <div className="adm-cards">
        <div className="adm-card"><b>{total}</b><span>ερωτήσεις συνολικά</span></div>
        <div className="adm-card"><b>{todayCount}</b><span>τελευταίο 24ωρο</span></div>
        <div className="adm-card"><b>{weekCount}</b><span>τελευταίες 7 ημέρες</span></div>
        <div className="adm-card"><b>{noAnswer}%</b><span>χωρίς απάντηση</span></div>
      </div>

      <div className="adm-toolbar">
        <input type="search" className="adm-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Αναζήτηση στις ερωτήσεις" aria-label="Αναζήτηση ερώτησης" />
        <div className="adm-chips" role="group" aria-label="Φίλτρο">
          {ASK_FILTERS.map(([key, label]) => (
            <button key={key} type="button" className={filter === key ? 'is-active' : ''} onClick={() => setFilter(key)}>{label}</button>
          ))}
        </div>
        <div className="adm-chips" role="group" aria-label="Προβολή">
          <button type="button" className={view === 'recent' ? 'is-active' : ''} onClick={() => setView('recent')}>Πρόσφατες</button>
          <button type="button" className={view === 'top' ? 'is-active' : ''} onClick={() => setView('top')}>Πιο συχνές</button>
        </div>
      </div>
      <p className="adm-muted adm-count">
        Οι ερωτήσεις αποθηκεύονται χωρίς όνομα ή IP. «Χωρίς απάντηση» δείχνει τι ψάχνουν οι επισκέπτες και δεν υπάρχει στο site.
      </p>

      {!shown.length ? <p className="adm-muted">Καμία ερώτηση ακόμα.</p> : view === 'top' ? (
        <ul className="adm-list">
          {groups.slice(0, 60).map((g) => (
            <li key={g.key} className="adm-item adm-item--slim">
              <div className="adm-item__main"><strong>{g.text}</strong><span className="adm-muted">τελευταία φορά {fmtFull(g.last)}</span></div>
              <span className="adm-badge">{g.count}×</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="adm-list">
          {shown.map((r) => {
            const [label, tone] = ASK_STATUS[r.status] || [r.status, 'cancelled'];
            const open = openId === r.id;
            return (
              <li key={r.id} className="adm-ask">
                <div className="adm-ask__row">
                  <div className="adm-item__main">
                    <strong>{r.question}</strong>
                    <span className="adm-muted">
                      {fmtFull(r.created_at)} · {r.lang === 'en' ? 'English' : 'Ελληνικά'}
                      {r.top_sim != null && ` · ομοιότητα ${Number(r.top_sim).toFixed(2)}`}
                    </span>
                  </div>
                  <span className={`adm-badge adm-badge--${tone}`}>{label}</span>
                </div>
                {(r.answer || r.sources?.length > 0) && (
                  <>
                    <button type="button" className="adm-ask__toggle" onClick={() => setOpenId(open ? null : r.id)} aria-expanded={open}>
                      {open ? 'Απόκρυψη απάντησης' : 'Δες την απάντηση'}
                    </button>
                    {open && (
                      <div className="adm-ask__answer">
                        {r.answer ? <p>{r.answer}</p> : <p className="adm-muted">Η απάντηση δεν αποθηκεύτηκε (παλιά εγγραφή).</p>}
                        {r.sources?.length > 0 && <p className="adm-muted">Πηγές: {r.sources.join(', ')}</p>}
                        <button type="button" className="adm-ask__del" onClick={() => remove(r)}>Διαγραφή ερώτησης</button>
                      </div>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {rows.length < total && (
        <div style={{ marginTop: '1.25rem' }}>
          <button type="button" className="btn-outline" onClick={() => load(rows.length)}>Φόρτωση παλαιότερων ({total - rows.length})</button>
        </div>
      )}
    </div>
  );
};

/* ───────── Μαζική ακύρωση ───────── */
const Bulk = ({ notify, sync }) => {
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [found, setFound] = useState(null);

  const preview = async (e) => {
    e.preventDefault();
    if (!q.trim() && !from && !to) { notify('Βάλε τουλάχιστον ένα φίλτρο (όνομα ή ημερομηνίες).', 'err'); return; }
    let query = supabase.from('lessons')
      .select('id, student_name, starts_at, ends_at, status')
      .in('status', ['pending', 'booked', 'approved']).eq('kind', 'lesson')
      .order('starts_at').limit(500);
    if (q.trim()) query = query.ilike('student_name', `%${q.trim()}%`);
    if (from) query = query.gte('starts_at', new Date(`${from}T00:00:00`).toISOString());
    if (to) query = query.lte('starts_at', new Date(`${to}T23:59:59`).toISOString());
    const { data, error } = await query;
    if (error) { notify(errText(error), 'err'); return; }
    setFound(data || []);
  };

  const run = async () => {
    if (!found?.length) return;
    if (!window.confirm(`Θα ακυρωθούν ${found.length} μαθήματα και θα σβηστούν από το Google Calendar. Συνέχεια;`)) return;
    const { error } = await supabase.from('lessons').update({ status: 'cancelled' }).in('id', found.map((r) => r.id));
    if (error) { notify(errText(error), 'err'); return; }
    notify(`Ακυρώθηκαν ${found.length} μαθήματα.`);
    setFound(null);
    sync();
  };

  return (
    <div>
      <form className="adm-form adm-form--inline" onSubmit={preview}>
        <label>Όνομα περιέχει<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="π.χ. Νεκτάριος" /></label>
        <label>Από<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>Μέχρι<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <button type="submit" className="btn-outline">Προεπισκόπηση</button>
      </form>

      {found && (
        <>
          <p><strong>{found.length}</strong> μαθήματα ταιριάζουν{found.length === 500 ? ' (εμφανίζονται τα πρώτα 500)' : ''}.</p>
          {found.length > 0 && (
            <>
              <ul className="adm-list adm-list--compact">
                {found.slice(0, 60).map((r) => (
                  <li key={r.id} className="adm-item"><div className="adm-item__main">{r.student_name}: {fmt(r.starts_at)}</div></li>
                ))}
              </ul>
              {found.length > 60 && <p className="adm-muted">... και άλλα {found.length - 60}</p>}
              <button type="button" className="btn-primary" onClick={run}>Ακύρωση {found.length} μαθημάτων</button>
            </>
          )}
        </>
      )}
    </div>
  );
};

/* ───────── Στατιστικά ───────── */
const Bars = ({ items, label, value, unit }) => {
  const max = Math.max(1, ...items.map((i) => Number(i[value])));
  return (
    <div className="adm-bars">
      {items.map((i) => (
        <div key={i.k} className="adm-bar" title={`${label(i)}: ${i[value]} ${unit}`}>
          <div className="adm-bar__fill" style={{ height: `${(Number(i[value]) / max) * 100}%` }} />
          <span className="adm-bar__label">{label(i)}</span>
        </div>
      ))}
    </div>
  );
};

const Stats = ({ notify }) => {
  const [s, setS] = useState(null);

  useEffect(() => {
    supabase.rpc('admin_stats').then(({ data, error }) => {
      if (error) notify(errText(error), 'err');
      else setS(data);
    });
  }, [notify]);

  if (!s) return <p className="adm-muted">Φόρτωση...</p>;

  const monthLabel = (i) => `${MONTHS[Number(i.k.slice(5)) - 1]} ${i.k.slice(2, 4)}`;
  // Μόνο ό,τι έχει ήδη γίνει: μήνες μέχρι τον τρέχοντα (το 013_admin_calendar.sql κόβει και τα μελλοντικά του τρέχοντος μήνα)
  const nowD = new Date();
  const thisMonth = `${nowD.getFullYear()}-${String(nowD.getMonth() + 1).padStart(2, '0')}`;
  const monthly = s.monthly.filter((m) => m.k <= thisMonth);
  const last = monthly.slice(-24);
  const byYear = {};
  monthly.forEach((m) => {
    const y = m.k.slice(0, 4);
    byYear[y] = byYear[y] || { lessons: 0, hours: 0 };
    byYear[y].lessons += Number(m.lessons);
    byYear[y].hours += Number(m.hours);
  });
  const sum = (key) => monthly.reduce((t, m) => t + Number(m[key]), 0);

  return (
    <div>
      <div className="adm-cards">
        <div className="adm-card"><b>{s.upcoming ? s.totals.lessons : sum('lessons')}</b><span>μαθήματα που έγιναν</span></div>
        <div className="adm-card"><b>{Math.round(s.upcoming ? s.totals.hours : sum('hours'))}</b><span>ώρες συνολικά</span></div>
        {Object.entries(byYear).map(([y, v]) => (
          <div key={y} className="adm-card"><b>{Math.round(v.hours)}</b><span>ώρες το {y}{y === String(nowD.getFullYear()) ? ' (μέχρι σήμερα)' : ''}</span></div>
        ))}
        {s.upcoming && (
          <div className="adm-card adm-card--ahead"><b>{Math.round(s.upcoming.hours)}</b><span>ώρες προγραμματισμένες ({s.upcoming.lessons} μαθήματα)</span></div>
        )}
      </div>

      <h3 className="adm-h">Ώρες ανά μήνα (τελευταίοι 24)</h3>
      <Bars items={last} label={monthLabel} value="hours" unit="ώρες" />

      <h3 className="adm-h">Μαθήματα ανά ημέρα της εβδομάδας</h3>
      <Bars items={s.weekday} label={(i) => DAYS[i.k - 1]} value="lessons" unit="μαθήματα" />

      <h3 className="adm-h">Μαθήματα ανά ώρα έναρξης</h3>
      <Bars items={s.hour} label={(i) => `${i.k}`} value="lessons" unit="μαθήματα" />
    </div>
  );
};

/* ───────── Σελίδα ───────── */
const AdminPage = () => {
  const { ready, user, isAdmin, signOut } = useAuth();
  const [tab, setTab] = useState('schedule');
  const [toast, setToast] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);

  // Μήνυμα στην κορυφή. action: προαιρετικό κουμπί (π.χ. «Αναίρεση»)
  const notify = useCallback((text, kind = 'ok', action = null) => {
    setToast({ text, kind, action });
    window.clearTimeout(notify.t);
    notify.t = window.setTimeout(() => setToast(null), action ? 10000 : 6000);
  }, []);

  // Πόσα αιτήματα περιμένουν: αριθμός στην καρτέλα και στον τίτλο του browser
  const refreshCounts = useCallback(async () => {
    const { count } = await supabase.from('lessons').select('id', { count: 'exact', head: true })
      .in('status', ['pending', 'booked']).eq('kind', 'lesson').gte('ends_at', new Date().toISOString());
    const ch = await fetchPendingChanges();
    setPendingCount((count || 0) + ch.length);
  }, []);

  useEffect(() => {
    if (!isAdmin) return undefined;
    refreshCounts();
    const t = setInterval(() => { if (!document.hidden) refreshCounts(); }, 60000);
    return () => clearInterval(t);
  }, [isAdmin, refreshCounts]);

  // Στέλνει τις αλλαγές στο Google Calendar. Αν άλλο sync τρέχει ή κάτι αποτύχει, ξαναδοκιμάζει μόνο του
  // (και ούτως ή άλλως το αυτόματο sync τρέχει κάθε 5 λεπτά).
  const sync = useCallback(async () => {
    for (let i = 0; i < 4; i++) {
      const { data, error } = await supabase.functions.invoke('gcal-sync');
      const safety = (data?.errors || []).find((e) => String(e).startsWith('safety'));
      if (safety) {
        notify('Λείπουν αρκετά μαθήματα από το Google Calendar ταυτόχρονα, οπότε δεν ακυρώθηκαν αυτόματα στο site. Αν τα έσβησες εσύ, ακύρωσέ τα από το Πρόγραμμα.', 'warn');
        return;
      }
      const pending = error || data?.retry || (data?.errors?.length ?? 0) > 0;
      if (!pending) return;
      if (i === 3) break;
      await new Promise((r) => setTimeout(r, 15000));
    }
    notify('Αποθηκεύτηκε. Ο συγχρονισμός με το Google Calendar θα ολοκληρωθεί σε λίγα λεπτά.', 'warn');
  }, [notify]);

  const header = <PageHero compact title="Διαχείριση" />;
  const head = (<Helmet><title>{pendingCount ? `(${pendingCount}) Διαχείριση` : 'Διαχείριση'}</title><meta name="robots" content="noindex" /></Helmet>);

  if (!ready) return <div>{head}{header}<section className="band"><div className="container"><p className="adm-muted">Φόρτωση...</p></div></section></div>;

  if (!user || !isAdmin) {
    return (
      <div>
        {head}{header}
        <section className="band"><div className="container">
          <div className="auth-card">
            <p>{user ? `Ο λογαριασμός ${user.email} δεν έχει δικαίωμα διαχείρισης.` : 'Χρειάζεται σύνδεση.'}</p>
            <Link className="btn-primary" to={ROUTES.LOGIN}>{user ? 'Αλλαγή λογαριασμού' : 'Σύνδεση'}</Link>
          </div>
        </div></section>
      </div>
    );
  }

  const Active = { requests: Requests, schedule: AdminCalendar, users: Users, assistant: Assistant, whitelist: Whitelist, bulk: Bulk, report: MonthlyReport, files: AdminFiles, loona: RobotTab, stats: Stats }[tab];

  return (
    <div>
      {head}{header}
      <section className="band">
        <div className="container">
          <div className="adm-top">
            <span className="adm-muted">{user.email}</span>
            <button type="button" className="btn-outline" onClick={signOut}>Αποσύνδεση</button>
          </div>
          <div className="adm-tabs" role="tablist">
            {TABS.map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'is-active' : ''} onClick={() => setTab(key)}>
                {label}
                {key === 'requests' && pendingCount > 0 && <span className="adm-tabs__count">{pendingCount}</span>}
              </button>
            ))}
          </div>
          {toast && (
            <div className={`adm-toast adm-toast--${toast.kind}`} role="status">
              <span>{toast.text}</span>
              {toast.action && (
                <button type="button" className="adm-toast__action" onClick={() => { setToast(null); toast.action.onClick(); }}>{toast.action.label}</button>
              )}
            </div>
          )}
          <Active notify={notify} sync={sync} onCountsChange={refreshCounts} />
        </div>
      </section>
    </div>
  );
};

export default AdminPage;
