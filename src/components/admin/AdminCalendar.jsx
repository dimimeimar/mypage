import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import withDragAndDrop from 'react-big-calendar/lib/addons/dragAndDrop';
import moment from 'moment';
import 'moment/dist/locale/el';
import { Plus, RefreshCw } from 'lucide-react';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';
import '../../styles/calendar.css';
import { supabase } from '../../supabase';
import CalToolbar from '../common/CalToolbar';
import LessonEditor from './LessonEditor';
import { ChangeModal, ChangeStrip } from './ChangeRequests';
import { fetchPendingChanges } from './changeApi';
import { errText, fmt, lessonTitle, minutesBetween } from './adminUtils';

/* Πρόγραμμα διαχείρισης: το ίδιο ημερολόγιο με των μαθητών, αλλά με ονόματα και επεξεργασία.
   Κλικ σε κενό = νέο μάθημα, κλικ σε μάθημα = επεξεργασία, σύρσιμο = μετακίνηση, άκρη = διάρκεια. */

moment.updateLocale('el', { week: { dow: 1 } });
const localizer = momentLocalizer(moment);
const DnDCalendar = withDragAndDrop(Calendar);

const MOBILE_QUERY = '(max-width: 767px)';
const MESSAGES = {
  next: 'Επόμενο', previous: 'Προηγούμενο', today: 'Σήμερα',
  month: 'Μήνας', week: 'Εβδομάδα', day: 'Ημέρα', agenda: 'Λίστα',
  date: 'Ημερομηνία', time: 'Ώρα', event: 'Μάθημα',
  noEventsInRange: 'Τίποτα σε αυτό το διάστημα', showMore: (n) => `+${n} ακόμα`,
};

// Το διάστημα που φορτώνουμε γύρω από την ημερομηνία που φαίνεται
const windowFor = (d) => {
  const from = new Date(d.getFullYear(), d.getMonth(), 1); from.setDate(from.getDate() - 7);
  const to = new Date(d.getFullYear(), d.getMonth() + 1, 1); to.setDate(to.getDate() + 14);
  return { from, to, key: `${d.getFullYear()}-${d.getMonth()}` };
};

const EventBody = ({ event }) => (
  <span className="adm-ev">
    <span className="adm-ev__title">{event.title}</span>
    {event.note && <span className="adm-ev__note">{event.note}</span>}
  </span>
);

const AdminCalendar = ({ notify, sync, onCountsChange }) => {
  const [date, setDate] = useState(new Date());
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
  const [view, setView] = useState(() => (window.matchMedia(MOBILE_QUERY).matches ? 'day' : 'week'));
  const [lessons, setLessons] = useState([]);
  const [google, setGoogle] = useState([]);
  const [changes, setChanges] = useState([]);
  const [waits, setWaits] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [editor, setEditor] = useState(null);
  const [known, setKnown] = useState(new Map());
  const [syncing, setSyncing] = useState(false);
  const win = useMemo(() => windowFor(date), [date]);
  const winRef = useRef(win);
  winRef.current = win;

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const load = useCallback(async () => {
    const { from, to } = winRef.current;
    const [l, g, ch, w] = await Promise.all([
      supabase.from('lessons').select('*')
        .in('status', ['pending', 'booked', 'approved'])
        .lt('starts_at', to.toISOString()).gt('ends_at', from.toISOString())
        .order('starts_at').limit(2000),
      supabase.from('external_busy').select('google_event_id, starts_at, ends_at, title')
        .lt('starts_at', to.toISOString()).gt('ends_at', from.toISOString()).limit(2000),
      fetchPendingChanges(),
      // Ποιοι περιμένουν να ελευθερωθεί μια ώρα (αν λείπει το 021, απλά άδειο)
      supabase.from('waitlist').select('email, starts_at, ends_at').is('notified_at', null).gt('starts_at', new Date().toISOString()).limit(500),
    ]);
    if (l.error) { notify(errText(l.error), 'err'); return; }
    if (g.error) notify(errText(g.error), 'err');
    setLessons(l.data || []);
    setGoogle(g.data || []);
    setChanges(ch);
    setWaits(w.data || []);
    setLoaded(true);
  }, [notify]);

  useEffect(() => { load(); }, [win.key, load]);

  // Ανανέωση κάθε λεπτό όσο η καρτέλα είναι ανοιχτή (αλλαγές από μαθητές ή από το Google)
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) load(); }, 60000);
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVisible); };
  }, [load]);

  // Γνωστοί μαθητές για αυτόματη συμπλήρωση (email, μάθημα, συνηθισμένη διάρκεια)
  useEffect(() => {
    supabase.from('lessons').select('student_name, student_email, subject, starts_at, ends_at')
      .eq('kind', 'lesson').in('status', ['approved', 'booked'])
      .order('starts_at', { ascending: false }).limit(1500)
      .then(({ data }) => {
        const m = new Map();
        (data || []).forEach((r) => {
          const k = (r.student_name || '').trim().toLowerCase();
          if (!k || m.has(k)) return;
          m.set(k, { name: r.student_name.trim(), email: r.student_email, subject: r.subject, minutes: minutesBetween(r.starts_at, r.ends_at) });
        });
        setKnown(m);
      });
  }, []);

  const now = Date.now();
  const unsynced = lessons.filter((l) => l.status === 'approved' && !l.gcal_event_id && new Date(l.ends_at).getTime() > now).length;
  const pending = lessons.filter((l) => l.status === 'pending' && new Date(l.ends_at).getTime() > now).length + changes.length;

  const events = useMemo(() => {
    const asking = new Set(changes.map((c) => c.lesson_id));
    return [
    ...lessons.map((l) => ({
      id: l.id,
      type: 'lesson',
      lesson: l,
      title: l.kind === 'block' ? l.student_name : lessonTitle(l),
      asking: asking.has(l.id),
      note: asking.has(l.id) ? '⇄ Ζητά αλλαγή ώρας' : l.status === 'pending' ? (l.moved_from ? `Αίτημα, άλλαξε ώρα (ήταν ${fmt(l.moved_from)})` : 'Αίτημα') : l.status === 'booked' ? 'Άμεση κράτηση'
        : (l.status === 'approved' && !l.gcal_event_id) ? 'Όχι ακόμα στο Google' : null,
      start: new Date(l.starts_at),
      end: new Date(l.ends_at),
    })),
    ...google.map((g) => ({
      id: `g-${g.google_event_id}-${g.starts_at}`,
      type: 'google',
      ext: g,
      title: g.title || 'Google Calendar',
      note: null,
      start: new Date(g.starts_at),
      end: new Date(g.ends_at),
    })),
    // Προτεινόμενη νέα ώρα από μαθητή: «φάντασμα» μέχρι να απαντήσεις
    ...changes.map((c) => ({
      id: `c-${c.id}`,
      type: 'change',
      change: c,
      title: `${c.lesson.student_name}`,
      note: `⇄ Θέλει εδώ (από ${fmt(c.old_starts_at)})`,
      start: new Date(c.new_starts_at),
      end: new Date(c.new_ends_at),
    })),
    ];
  }, [lessons, google, changes]);

  // «⏳ 2» πάνω στην ώρα που περιμένουν άλλοι
  const waitingFor = (a, b) => waits.filter((w) => new Date(w.starts_at) < b && new Date(w.ends_at) > a).map((w) => w.email);
  const shown = waits.length === 0 ? events : events.map((ev) => {
    const n = ev.type === 'change' ? 0 : waitingFor(ev.start, ev.end).length;
    return n ? { ...ev, note: [`⏳ ${n} σε αναμονή`, ev.note].filter(Boolean).join(' · ') } : ev;
  });

  const eventClass = (ev) => {
    const past = ev.end.getTime() < now ? ' is-past' : '';
    if (ev.type === 'google') return { className: `adm-evbox adm-evbox--google${past}` };
    if (ev.type === 'change') return { className: 'adm-evbox adm-evbox--change' };
    const l = ev.lesson;
    if (l.kind === 'block') return { className: `adm-evbox adm-evbox--block${past}` };
    return { className: `adm-evbox adm-evbox--${l.status}${l.status === 'approved' && !l.gcal_event_id ? ' is-unsynced' : ''}${ev.asking ? ' is-asking' : ''}${past}` };
  };

  const afterChange = useCallback(async (msg, kind = 'ok', action) => {
    setEditor(null);
    notify(msg, kind, action);
    await load();
    onCountsChange?.();
    sync();
  }, [load, notify, sync, onCountsChange]);

  const openNew = (start, end) => setEditor({ mode: 'new', start, end });

  const onSelectSlot = ({ start, end, action }) => {
    if (view === 'month') { setDate(start); setView('day'); return; }
    // Απλό κλικ πιάνει μισή ώρα: ξεκινάμε με μία ώρα, όπως στο Google
    const s = new Date(start);
    let e = new Date(end);
    if (action !== 'select' || minutesBetween(s, e) < 60) e = new Date(s.getTime() + 60 * 60000);
    openNew(s, e);
  };

  const onSelectEvent = (ev) => {
    if (ev.type === 'change') { setEditor({ mode: 'change', change: ev.change }); return; }
    setEditor(ev.type === 'google' ? { mode: 'google', ext: ev.ext } : { mode: 'edit', lesson: ev.lesson });
  };

  // Σύρσιμο / αλλαγή διάρκειας: γράφεται αμέσως, με «Αναίρεση» στο μήνυμα
  const move = async ({ event, start, end }) => {
    if (event.type !== 'lesson') return;
    const l = event.lesson;
    const s = new Date(start); const e = new Date(end);
    if (s.getTime() === new Date(l.starts_at).getTime() && e.getTime() === new Date(l.ends_at).getTime()) return;
    const clash = google.find((g) => new Date(g.starts_at) < e && new Date(g.ends_at) > s);
    if (clash && !window.confirm(`Πέφτει πάνω στο «${clash.title || 'γεγονός'}» του Google Calendar. Να μετακινηθεί κανονικά;`)) return;

    const prev = { starts_at: l.starts_at, ends_at: l.ends_at };
    const next = { starts_at: s.toISOString(), ends_at: e.toISOString() };
    setLessons((rows) => rows.map((r) => (r.id === l.id ? { ...r, ...next } : r)));
    const { error } = await supabase.from('lessons').update(next).eq('id', l.id);
    if (error) {
      setLessons((rows) => rows.map((r) => (r.id === l.id ? { ...r, ...prev } : r)));
      notify(errText(error), 'err');
      return;
    }
    const undo = async () => {
      const r = await supabase.from('lessons').update(prev).eq('id', l.id);
      if (r.error) { notify(errText(r.error), 'err'); return; }
      afterChange('Η αλλαγή αναιρέθηκε.');
    };
    const mailed = l.kind === 'lesson' && l.student_email && new Date(l.starts_at) > new Date();
    afterChange(`${l.student_name}: ${fmt(next.starts_at)}${mailed ? '. Ο μαθητής θα πάρει email σε λίγα λεπτά.' : ''}`, 'ok', { label: 'Αναίρεση', onClick: undo });
  };

  const syncNow = async () => {
    setSyncing(true);
    await sync();
    await load();
    setSyncing(false);
  };

  const newAtNextHour = () => {
    const s = new Date(date);
    const n = new Date();
    if (s.toDateString() === n.toDateString()) s.setHours(n.getHours() + 1, 0, 0, 0);
    else s.setHours(17, 0, 0, 0);
    openNew(s, new Date(s.getTime() + 60 * 60000));
  };

  const formats = useMemo(() => {
    const range = ({ start, end }, culture, loc) => `${loc.format(start, 'HH:mm', culture)} - ${loc.format(end, 'HH:mm', culture)}`;
    const base = { timeGutterFormat: 'HH:mm', eventTimeRangeFormat: range, selectRangeFormat: range, agendaTimeRangeFormat: range };
    if (!isMobile) return base;
    return {
      ...base,
      dayFormat: (d, c, loc) => loc.format(d, 'dd D', c),
      dayHeaderFormat: (d, c, loc) => loc.format(d, 'ddd D MMM', c),
      dayRangeHeaderFormat: ({ start, end }, c, loc) => `${loc.format(start, 'D', c)} - ${loc.format(end, 'D MMM', c)}`,
    };
  }, [isMobile]);

  return (
    <div className="cal-card adm-cal">
      <div className="cal-card__head">
        <div className="adm-cal__legend" aria-label="Υπόμνημα">
          <span><i className="adm-dot adm-dot--approved" />Μάθημα</span>
          <span><i className="adm-dot adm-dot--pending" />Αίτημα</span>
          <span><i className="adm-dot adm-dot--block" />Κλείσιμο</span>
          <span><i className="adm-dot adm-dot--google" />Μόνο Google</span>
          {changes.length > 0 && <span><i className="adm-dot adm-dot--change" />Ζητά αλλαγή</span>}
        </div>
        <div className="adm-cal__status">
          {pending > 0 && <span>{pending} {pending === 1 ? 'αίτημα περιμένει' : 'αιτήματα περιμένουν'}</span>}
          {unsynced > 0 && <span>{unsynced} όχι ακόμα στο Google</span>}
        </div>
        <button type="button" className="cal-card__book" onClick={syncNow} disabled={syncing} title="Συγχρονισμός με το Google Calendar τώρα">
          <RefreshCw size={15} className={syncing ? 'cal-sync__spin' : ''} /> Συγχρονισμός
        </button>
        <button type="button" className="cal-card__book" onClick={newAtNextHour}>
          <Plus size={16} /> Νέο μάθημα
        </button>
      </div>

      {changes.length > 0 && (
        <ChangeStrip changes={changes} notify={notify} onDone={(msg) => afterChange(msg)}
          onShow={(c) => { setDate(new Date(c.new_starts_at)); if (view === 'month' || view === 'agenda') setView(isMobile ? 'day' : 'week'); }} />
      )}

      <div className="cal-card__body" aria-busy={!loaded}>
        <DnDCalendar
          localizer={localizer}
          culture="el"
          events={shown}
          view={view}
          onView={setView}
          views={['month', 'week', 'day', 'agenda']}
          date={date}
          onNavigate={setDate}
          components={{ toolbar: CalToolbar, event: EventBody }}
          formats={formats}
          messages={MESSAGES}
          step={30}
          timeslots={2}
          min={new Date(2025, 1, 1, 7, 0, 0)}
          max={new Date(2025, 1, 1, 23, 0, 0)}
          scrollToTime={new Date(2025, 1, 1, 14, 0, 0)}
          showMultiDayTimes
          selectable
          longPressThreshold={250}
          onSelectSlot={onSelectSlot}
          onSelectEvent={onSelectEvent}
          eventPropGetter={eventClass}
          draggableAccessor={(ev) => ev.type === 'lesson'}
          resizableAccessor={(ev) => ev.type === 'lesson'}
          onEventDrop={move}
          onEventResize={move}
          style={{ height: isMobile ? 'max(560px, calc(100svh - 230px))' : 'clamp(600px, calc(100svh - 230px), 900px)' }}
        />
      </div>

      <datalist id="adm-known-names">
        {[...known.values()].map((k) => <option key={k.name} value={k.name} />)}
      </datalist>

      {editor?.mode === 'change' && (
        <ChangeModal change={editor.change} notify={notify} onClose={() => setEditor(null)} onDone={(msg) => afterChange(msg)} />
      )}
      {editor && editor.mode !== 'change' && (
        <LessonEditor
          key={editor.lesson?.id || editor.ext?.google_event_id || `${editor.start}`}
          state={editor}
          known={known}
          googleBusy={google}
          waiting={editor.mode === 'new' ? [] : waitingFor(new Date((editor.lesson || editor.ext).starts_at), new Date((editor.lesson || editor.ext).ends_at))}
          notify={notify}
          onClose={() => setEditor(null)}
          onChanged={afterChange}
        />
      )}
    </div>
  );
};

export default AdminCalendar;
