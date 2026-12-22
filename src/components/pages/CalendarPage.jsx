import { useState, useEffect, useMemo, useCallback } from 'react';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import withDragAndDrop from 'react-big-calendar/lib/addons/dragAndDrop';
import moment from 'moment';
// Το 'moment/dist/locale/el' (και όχι 'moment/locale/el') ώστε τα ελληνικά να φορτώνουν στο ίδιο
// αντίγραφο του moment που χρησιμοποιεί το Vite - αλλιώς μέρες και μήνες βγαίνουν στα αγγλικά.
import 'moment/dist/locale/el';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';
import '../../styles/calendar.css';
import {
    Calendar as CalendarIcon,
    Info,
    Clock,
    CheckCircle,
    AlertCircle,
    Users,
    User,
    Plus,
    RefreshCw
} from 'lucide-react';
import BookingModal from '../common/BookingModal';
import CalToolbar from '../common/CalToolbar';
import { Link } from 'react-router-dom';
import { fetchBusy, createBookingRequest, bookSeries, cancelRecentBooking, moveRecentBooking, fetchMyLessons, cancelMyLesson, requestLessonChange, GRACE_MINUTES, loadRecent, saveRecent, clearRecent } from '../../services/bookingService';
import RecentBookingBar from '../common/RecentBookingBar';
import ChangeTimeModal from '../common/ChangeTimeModal';
import MyLessonModal from '../common/MyLessonModal';
import WaitlistModal from '../common/WaitlistModal';
import { myLessonsData } from '../../data/my_lessons_data';
import { accountEnabled } from '../../constants/features';
import { ROUTES } from '../../constants/routes';
import { useTranslation } from '../../hooks/useTranslation';
import { calendarData, STATUS_COLORS } from '../../data/calendar_data';
import PageHero from '../common/PageHero';
import { useAuth } from '../../contexts/AuthContext';

moment.updateLocale('el', { week: { dow: 1 } }); // Δευτέρα πρώτη
const localizer = momentLocalizer(moment);
const DnDCalendar = withDragAndDrop(Calendar);

const LEGEND_ICONS = { admin: User, mine: Users, pending_request: AlertCircle, available: CheckCircle };

const MOBILE_QUERY = '(max-width: 767px)';
const DAY_START = 8;   // πρώτη ώρα που δείχνει το ημερολόγιο
const DAY_END = 22;    // τελευταία

/* ── Προσωρινή αποθήκευση του προγράμματος ──
   Κρατάμε το τελευταίο επιτυχημένο φόρτωμα στον browser. Έτσι το ημερολόγιο γεμίζει
   αμέσως στην επόμενη επίσκεψη, ενώ στο παρασκήνιο φορτώνει η φρέσκια εκδοχή. */
const CACHE_KEY = 'busy-v2';
const CACHE_MAX_AGE = 12 * 60 * 60 * 1000; // 12 ώρες
const readCache = () => {
    try {
        const raw = JSON.parse(localStorage.getItem(CACHE_KEY));
        if (raw && Date.now() - raw.t < CACHE_MAX_AGE && Array.isArray(raw.events)) {
            return raw.events.map((e) => ({ ...e, start: new Date(e.start), end: new Date(e.end) }));
        }
    } catch { /* άδειο ή μη διαθέσιμο localStorage */ }
    return null;
};
const writeCache = (events) => {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), events })); } catch { /* αγνοείται */ }
};

// Πόσο περιμένουμε πριν από κάθε νέα προσπάθεια. Μετά την τελευταία τιμή συνεχίζει ανά 15s, χωρίς όριο.
const RETRY_DELAYS = [1000, 2000, 4000, 8000, 15000];
const RESYNC_AFTER = 3 * 60 * 1000; // όταν ο χρήστης επιστρέψει στην καρτέλα μετά από 3'

const CalendarPage = () => {
    const { language } = useTranslation();
    const t = calendarData[language] || calendarData.el;
    const { ready: authReady, user, profile, canBookDirect } = useAuth();
    const [recent, setRecent] = useState(loadRecent);
    const [mine, setMine] = useState([]);           // τα μαθήματα του συνδεδεμένου μαθητή
    const [opened, setOpened] = useState(null);     // μάθημα που πάτησε
    const [changing, setChanging] = useState(null); // { lesson, pick } στο παράθυρο αλλαγής ώρας
    const [waiting, setWaiting] = useState(null);   // κλεισμένη ώρα που πάτησε, για ειδοποίηση
    const [toast, setToast] = useState(null);
    const tm = myLessonsData[language] || myLessonsData.el;
    const prefill = useMemo(() => (user ? { email: user.email, name: profile?.full_name || '' } : null), [user, profile]);

    // Μία πηγή: η βάση (Supabase). Δείχνει μόνο ώρες, όχι ονόματα.
    const [events, setEvents] = useState(() => readCache() || []);
    // loading: πρώτη προσπάθεια, retrying: απέτυχε και ξαναδοκιμάζει, ok: όλα φορτώθηκαν
    const [sync, setSync] = useState('loading');
    // Γίνεται true στο πρώτο πλήρες φόρτωμα. Μέχρι τότε το πλέγμα καλύπτεται, ώστε κανείς
    // να μη δει ένα "άδειο" ημερολόγιο και νομίσει ότι όλες οι ώρες είναι ελεύθερες.
    const [hasSynced, setHasSynced] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    const [selectedSlot, setSelectedSlot] = useState(null);
    const [showBookingModal, setShowBookingModal] = useState(false);
    // ?date=2026-12-29: ο σύνδεσμος του email ανοίγει το ημερολόγιο στη σωστή μέρα
    const [currentDate, setCurrentDate] = useState(() => {
        const m = /^\d{4}-\d{2}-\d{2}$/.exec(new URLSearchParams(window.location.search).get('date') || '');
        const d = m ? new Date(`${m[0]}T12:00:00`) : null;
        return d && !Number.isNaN(+d) ? d : new Date();
    });
    const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
    // Σε κινητό ξεκινάμε σε προβολή Ημέρας - πιο ευανάγνωστο σε στενή οθόνη
    const [currentView, setCurrentView] = useState(() => (window.matchMedia(MOBILE_QUERY).matches ? 'day' : 'week'));

    useEffect(() => {
        const mq = window.matchMedia(MOBILE_QUERY);
        const onChange = (e) => setIsMobile(e.matches);
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    useEffect(() => {
        moment.locale(language);
        moment.updateLocale(language, { week: { dow: 1 } });
    }, [language]);

    /* ── Φόρτωση με δικλείδα ασφαλείας ──
       Αν η βάση δεν απαντήσει, ΔΕΝ δείχνουμε μισό ημερολόγιο σαν να είναι σωστό:
       ξαναδοκιμάζουμε αυτόματα μέχρι να φορτώσει. */
    useEffect(() => {
        let cancelled = false;
        let timer = 0;
        let attempt = 0;
        let lastOk = 0;

        const run = async () => {
            const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - 14);
            const to = new Date(from); to.setDate(to.getDate() + 14 + 270);
            const res = await fetchBusy(from, to);
            if (cancelled) return;

            if (res.ok) {
                setEvents(res.events);
                writeCache(res.events);
                lastOk = Date.now();
                attempt = 0;
                setSync('ok');
                setHasSynced(true);
                return;
            }
            setSync('retrying');
            const delay = RETRY_DELAYS[Math.min(attempt, RETRY_DELAYS.length - 1)];
            attempt += 1;
            timer = setTimeout(run, delay);
        };

        // Όταν ο χρήστης γυρίσει στην καρτέλα μετά από ώρα, φέρνουμε ξανά το πρόγραμμα
        const onVisible = () => {
            if (document.hidden || !lastOk || Date.now() - lastOk < RESYNC_AFTER) return;
            lastOk = 0;
            run();
        };

        setSync('loading');
        run();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            cancelled = true;
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [reloadKey]);

    const loadMine = useCallback(async () => {
        if (!user) { setMine([]); return; }
        const r = await fetchMyLessons();
        if (r.ok) setMine(r.lessons.filter((l) => l.status !== 'cancelled' && new Date(l.starts_at) > new Date()));
    }, [user]);
    useEffect(() => { loadMine(); }, [loadMine, reloadKey]);

    const say = (text) => { setToast(text); window.clearTimeout(say.t); say.t = window.setTimeout(() => setToast(null), 6000); };

    const dropRecent = useCallback(() => { clearRecent(); setRecent(null); }, []);

    const undoRecent = async () => {
        const r = await cancelRecentBooking(recent.id, recent.token);
        if (!r.success) {
            alert(r.closed ? t.undo.closed : t.undo.failed);
            if (r.closed) dropRecent();
            return;
        }
        setEvents((prev) => prev.filter((e) => e.id !== recent.id));
        dropRecent();
        setReloadKey((k) => k + 1);
    };

    const addLocalEvent = (ev) => setEvents((prev) => [...prev, ev]);

    // Τίτλος από το Google / το όνομα της κράτησης· αν λείπει, "Κλεισμένο". Τα αιτήματα σε αναμονή δείχνουν μόνο "Σε αναμονή"
    const displayEvents = useMemo(
        () => {
            // Η κράτηση που μόλις έγινε μετακινείται και χωρίς λογαριασμό, άρα μετράει κι αυτή ως «δική μου»
            const own = [...mine];
            if (recent && !own.some((l) => l.id === recent.id)) {
                own.push({ id: recent.id, starts_at: recent.startIso, ends_at: recent.endIso, status: recent.direct ? 'approved' : 'pending' });
            }
            const key = (a, b) => `${+new Date(a)}|${+new Date(b)}`;
            const ownKeys = new Set(own.map((l) => key(l.starts_at, l.ends_at)));
            const others = events
                .filter((e) => !ownKeys.has(key(e.start, e.end)))
                .map((e) => ({ ...e, title: e.bookedBy === 'pending_request' ? t.eventLabels.pending : (e.label || t.eventLabels.busy) }));
            const ownEvents = own.map((l) => ({
                id: `mine-${l.id}`, start: new Date(l.starts_at), end: new Date(l.ends_at), bookedBy: 'mine', lesson: l,
                title: l.status === 'pending' ? `${t.mine.label} (${t.eventLabels.pending})` : t.mine.label,
            }));
            const asked = own.filter((l) => l.change_status === 'pending').map((l) => ({
                id: `asked-${l.id}`, start: new Date(l.change_starts_at), end: new Date(l.change_ends_at), bookedBy: 'asked', lesson: l, title: t.mine.asked,
            }));
            return [...others, ...ownEvents, ...asked];
        },
        [events, t, mine, recent]
    );

    // Μέσα στα 15 λεπτά η αλλαγή ισχύει αμέσως· αλλιώς πάει ως αίτημα (ή αλλάζει απευθείας αν δεν έχει εγκριθεί ακόμα)
    const isRecent = (l) => !!recent && recent.id === l.id && recent.until > Date.now();
    const startChange = (lesson, pick = null) => { setOpened(null); setChanging({ lesson, pick }); };
    const submitChange = async (id, start, message) => {
        if (!isRecent(changing.lesson)) return requestLessonChange(id, start, message);
        const r = await moveRecentBooking(id, recent.token, start);
        if (r.success) {
            const end = new Date(start.getTime() + (new Date(recent.endIso) - new Date(recent.startIso)));
            const dateOpts = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
            setRecent(saveRecent({ ...recent, startIso: start.toISOString(), endIso: end.toISOString(), label: start.toLocaleString(t.booking.dateLocale, dateOpts) }));
        } else if (r.code === 'window_closed') dropRecent();
        return r;
    };
    const changeDone = (msg) => {
        say(isRecent(changing.lesson) ? t.undo.moved : msg);
        setChanging(null);
        setReloadKey((k) => k + 1);
    };
    const onDropEvent = ({ event, start }) => {
        if (event.bookedBy !== 'mine' || +new Date(start) === +event.start) return;
        const s = new Date(start);
        const e = new Date(s.getTime() + (event.end - event.start));
        const notice = isRecent(event.lesson) ? (recent.direct ? 48 : 0) : 12;
        if (s.getTime() <= Date.now() + notice * 3600e3) { say(tm.errors.too_soon); return; }
        if (events.some((x) => x.bookedBy !== 'pending_request' && x.start < e && x.end > s && !(+x.start === +event.start && +x.end === +event.end))) {
            say(tm.errors.slot_taken);
            return;
        }
        startChange(event.lesson, s);
    };
    const cancelMine = async (l) => {
        setOpened(null);
        if (isRecent(l)) { undoRecent(); return; }
        const r = await cancelMyLesson(l.id);
        say(r.success ? tm.cancelled : tm.cancelFailed);
        setReloadKey((k) => k + 1);
    };

    const hasOverlap = (start, end) => events.some((event) => {
        if (!event.start || !event.end || event.bookedBy === 'pending_request') return false;
        return start < event.end && end > event.start;
    });

    const eventStyleGetter = (event) => ({
        className: event.bookedBy === 'mine' ? 'cal-mine' : event.bookedBy === 'asked' ? 'cal-asked' : '',
        style: {
            backgroundColor: event.bookedBy === 'asked' ? 'transparent' : (STATUS_COLORS[event.bookedBy] || STATUS_COLORS.available),
            borderRadius: '6px',
            opacity: 0.92,
            color: event.bookedBy === 'asked' ? STATUS_COLORS.mine : 'white',
            border: event.bookedBy === 'asked' ? `2px dashed ${STATUS_COLORS.mine}` : '0px',
            display: 'block',
            padding: isMobile ? '2px 4px' : '4px 8px',
            fontSize: isMobile ? '11px' : '13px',
            fontWeight: '500'
        }
    });

    const openBooking = (slot) => {
        // Όσο το πρόγραμμα δεν έχει φορτώσει πλήρως, μια "κενή" ώρα μπορεί στην πραγματικότητα να είναι πιασμένη
        if (sync !== 'ok') {
            alert(t.sync.blocked);
            return;
        }
        if (slot.start <= new Date()) {
            alert(t.alerts.pastTime);
            return;
        }
        if (hasOverlap(slot.start, slot.end)) {
            alert(t.alerts.overlapSelect);
            return;
        }
        setSelectedSlot(slot);
        setShowBookingModal(true);
    };

    const handleSelectSlot = (slotInfo) => {
        // Στην προβολή Μήνα, το πάτημα σε μια μέρα ανοίγει εκείνη τη μέρα (όπως στο Google Calendar)
        if (currentView === 'month') {
            setCurrentDate(slotInfo.start);
            setCurrentView('day');
            return;
        }
        // Απλό κλικ πιάνει μισή ώρα (για ακρίβεια στο σύρσιμο): η κράτηση ξεκινά πάντα με τουλάχιστον μία ώρα
        const start = new Date(slotInfo.start);
        const end = new Date(Math.max(+new Date(slotInfo.end), +start + 60 * 60000));
        openBooking({ ...slotInfo, start, end });
    };

    // Κουμπί "Νέα κράτηση": ανοίγει τη φόρμα με την επόμενη ακέραια ώρα της μέρας που φαίνεται
    const handleNewBooking = () => {
        const start = new Date(currentDate);
        const now = new Date();
        const isToday = start.toDateString() === now.toDateString();
        // Σήμερα: η επόμενη ώρα. Αν η μέρα τελείωσε (ή η ημερομηνία είναι παρελθοντική), πάμε στην επόμενη μέρα στις 17:00
        let hour = Math.min(Math.max(isToday ? now.getHours() + 1 : 17, DAY_START), DAY_END - 1);
        start.setHours(hour, 0, 0, 0);
        if (start <= now) {
            start.setTime(now.getTime());
            start.setDate(start.getDate() + 1);
            hour = 17;
            start.setHours(hour, 0, 0, 0);
        }
        const end = new Date(start);
        end.setHours(hour + 1);
        if (sync !== 'ok') { alert(t.sync.blocked); return; }
        setSelectedSlot({ start, end });
        setShowBookingModal(true);
    };

    // Τα δικά μου ανοίγουν επιλογές (αλλαγή ώρας, ακύρωση)· τα κλεισμένα, ειδοποίηση αν ελευθερωθούν
    const handleSelectEvent = (event) => {
        if (event.lesson) { setOpened(event.lesson); return; }
        if (event.bookedBy === 'pending_request' || +event.start < Date.now() + 3 * 3600e3) return;
        setWaiting({ start: event.start, end: event.end });
    };

    const formats = useMemo(() => {
        const range = ({ start, end }, culture, loc) => `${loc.format(start, 'HH:mm', culture)} - ${loc.format(end, 'HH:mm', culture)}`;
        // 24ωρη μορφή ώρας παντού
        const base = { timeGutterFormat: 'HH:mm', eventTimeRangeFormat: range, selectRangeFormat: range, agendaTimeRangeFormat: range };
        if (!isMobile) return base;
        return {
            ...base,
            // στενές στήλες: "Δε 16" αντί για "Δευτέρα 16/11"
            dayFormat: (date, culture, loc) => loc.format(date, 'dd D', culture),
            dayHeaderFormat: (date, culture, loc) => loc.format(date, 'ddd D MMM', culture),
            dayRangeHeaderFormat: ({ start, end }, culture, loc) => `${loc.format(start, 'D', culture)} - ${loc.format(end, 'D MMM', culture)}`,
        };
    }, [isMobile]);

    // Handle booking submission
    const handleBookingSubmit = async (bookingData) => {

        if (bookingData.startTime <= new Date()) {
            alert(t.alerts.pastTime);
            return;
        }
        if (hasOverlap(bookingData.startTime, bookingData.endTime)) {
            alert(t.alerts.overlapSubmit);
            return;
        }
        // Εβδομαδιαία σειρά: η βάση κλείνει όσες εβδομάδες είναι ελεύθερες και λέει ποιες παραλείφθηκαν
        if (user && bookingData.repeatWeeks > 1) {
            const r = await bookSeries({ ...bookingData, weeks: bookingData.repeatWeeks });
            if (!r.success) {
                alert(r.code === 'too_many_pending' ? t.booking.seriesTooMany : t.alerts.genericError);
                return;
            }
            const okRows = r.rows.filter((x) => x.ok);
            if (!okRows.length) { alert(t.booking.seriesNone); return; }
            const skipped = r.rows.filter((x) => !x.ok)
                .map((x) => new Date(x.starts_at).toLocaleDateString(t.booking.dateLocale, { day: 'numeric', month: 'short' }))
                .join(', ');
            alert(t.booking.seriesResult(okRows.length, r.rows.length, skipped));
            setReloadKey((k) => k + 1);
            return;
        }
        try {
            // Άμεση κράτηση μόνο αν ο χρήστης είναι συνδεδεμένος, έχει δικαίωμα και η ώρα είναι ≥48 ώρες μπροστά
            const direct = canBookDirect && !!user && bookingData.startTime.getTime() >= Date.now() + 48 * 3600 * 1000;
            const result = await createBookingRequest({ ...bookingData, userId: user?.id, direct });
            if (!result.success) {
                if (result.error?.code === '23P01') { alert(t.alerts.overlapSubmit); return; }
                throw result.error || new Error('Failed to create booking request');
            }


            const dateOpts = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
            setRecent(saveRecent({
                id: result.id,
                token: result.cancelToken,
                until: Date.now() + GRACE_MINUTES * 60 * 1000,
                direct,
                title: bookingData.title,
                label: bookingData.startTime.toLocaleString(t.booking.dateLocale, dateOpts),
                startIso: bookingData.startTime.toISOString(),
                endIso: bookingData.endTime.toISOString(),
            }));

            addLocalEvent({
                id: result.id,
                start: bookingData.startTime,
                end: bookingData.endTime,
                bookedBy: direct ? 'verified_user' : 'pending_request'
            });
        } catch (error) {
            console.error('Booking error:', error);
            alert(/rate_limit/.test(error?.message || '') ? t.alerts.tooMany : t.alerts.genericError);
        }
    };

    return (
        <div className="min-h-screen">

            {/* ── HERO ── */}
            <PageHero seo="calendar" slim title={t.hero.title} subtitle={t.hero.subtitle} />

            {/* Calendar Section */}
            <section className="cal-section">
                <div className="cal-card">
                    <div className="cal-card__head">
                        <h2><CalendarIcon size={20} /> {t.cardHeader.title}</h2>
                        <span className="cal-card__tz"><Clock size={14} /> {t.cardHeader.timezone}</span>
                        <button type="button" className="cal-card__book" onClick={handleNewBooking}>
                            <Plus size={16} /> {t.bookButton}
                        </button>
                    </div>

                    {canBookDirect && <p className="cal-direct">{t.directBanner}</p>}
                    {accountEnabled && authReady && !user && (
                        <p className="cal-direct cal-direct--hint">{t.signInHint.text} <Link to={ROUTES.LOGIN}>{t.signInHint.link}</Link></p>
                    )}
                    {recent && (
                        <RecentBookingBar recent={recent} t={t} onCancel={undoRecent} onMove={() => startChange({ id: recent.id, starts_at: recent.startIso, ends_at: recent.endIso, status: recent.direct ? 'approved' : 'pending' })} onExpire={dropRecent} onDismiss={dropRecent} />
                    )}

                    {mine.length > 0 && <p className="cal-direct cal-direct--mine">{isMobile ? t.mine.hintMobile : t.mine.hint}</p>}

                    {/* Μπάρα κατάστασης: όταν μια προσπάθεια αποτύχει, ή σε ανανέωση μετά το πρώτο φόρτωμα */}
                    {sync !== 'ok' && (hasSynced || sync === 'retrying') && (
                        <div className={`cal-sync cal-sync--${sync}`} role="status">
                            <RefreshCw size={15} className="cal-sync__spin" />
                            <span>{sync === 'loading' ? t.sync.loading : t.sync.retrying}</span>
                            {sync === 'retrying' && (
                                <button type="button" onClick={() => setReloadKey((k) => k + 1)}>{t.sync.retryButton}</button>
                            )}
                        </div>
                    )}

                    <div className="cal-card__body" aria-busy={!hasSynced}>
                        {!hasSynced && (
                            <div className="cal-loading" role="status">
                                <RefreshCw size={26} className="cal-sync__spin" />
                                <p>{t.sync.loading}</p>
                            </div>
                        )}
                        <DnDCalendar
                            localizer={localizer}
                            culture={language === 'en' ? 'en' : 'el'}
                            events={displayEvents}
                            startAccessor="start"
                            endAccessor="end"
                            style={{ height: isMobile ? 'max(520px, calc(100svh - 210px))' : 'clamp(540px, calc(100svh - 250px), 820px)' }}
                            view={currentView}
                            onView={setCurrentView}
                            views={['month', 'week', 'day']}
                            components={{ toolbar: CalToolbar }}
                            formats={formats}
                            step={30}
                            timeslots={2}
                            showMultiDayTimes
                            date={currentDate}
                            onNavigate={setCurrentDate}
                            onSelectSlot={handleSelectSlot}
                            onSelectEvent={handleSelectEvent}
                            draggableAccessor={(e) => e.bookedBy === 'mine'}
                            resizable={false}
                            onEventDrop={onDropEvent}
                            selectable
                            longPressThreshold={120}
                            eventPropGetter={eventStyleGetter}
                            messages={t.calendarMessages}
                            min={new Date(2025, 1, 1, DAY_START, 0, 0)}
                            max={new Date(2025, 1, 1, DAY_END, 0, 0)}
                            startOfWeek={1}
                        />
                    </div>
                </div>
            </section>


            {/* Legend Section */}
            <section style={{ padding: '3rem 0' }}>
                <div className="container">
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem', maxWidth: '900px', margin: '0 auto' }}>
                        {t.legend.map((item) => {
                            const Icon = LEGEND_ICONS[item.key];
                            return (
                                <div key={item.key} style={{ backgroundColor: 'var(--color-surface)', padding: '1.5rem', textAlign: 'center' }}>
                                    <div style={{ width: '2.25rem', height: '2.25rem', borderRadius: '50%', backgroundColor: STATUS_COLORS[item.key], display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.75rem' }}>
                                        <Icon className="h-4 w-4" style={{ color: '#ffffff' }} />
                                    </div>
                                    <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-muted)', margin: 0 }}>
                                        {item.label}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Info Box */}
            <section className="container" style={{ marginBottom: '3rem' }}>
                <div style={{ maxWidth: '700px', margin: '0 auto', backgroundColor: 'var(--color-teal-pale)', borderLeft: '3px solid var(--color-teal)', borderRadius: '4px', padding: '1.5rem 1.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                        <Info className="h-5 w-5" style={{ color: 'var(--color-teal)', flexShrink: 0, marginTop: '2px' }} />
                        <div>
                            <h3 style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text)', margin: '0 0 0.75rem' }}>
                                {t.infoBox.title}
                            </h3>
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                {t.infoBox.items.map((text, i) => (
                                    <li key={i} style={{ display: 'flex', gap: '0.6rem', fontFamily: 'var(--font-body)', fontSize: '0.85rem', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
                                        <span style={{ color: 'var(--color-teal)', flexShrink: 0 }}>-</span>
                                        {text}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </section>

            {/* Booking Modal */}
            <BookingModal
                directBooking={canBookDirect}
                canRepeat={!!user}
                prefill={prefill}
                isOpen={showBookingModal}
                onClose={() => setShowBookingModal(false)}
                selectedSlot={selectedSlot}
                onSubmit={handleBookingSubmit}
            />
            {opened && (
                <MyLessonModal lesson={opened} recent={isRecent(opened)} t={tm} tc={t}
                    onChange={() => startChange(opened)} onCancel={() => cancelMine(opened)} onClose={() => setOpened(null)} />
            )}
            {waiting && (
                <WaitlistModal slot={waiting} email={user?.email} t={t.wait} locale={tm.locale}
                    onClose={() => setWaiting(null)} onDone={(m) => { setWaiting(null); say(m); }} />
            )}
            {changing && (
                <ChangeTimeModal lesson={changing.lesson} t={tm} initialPick={changing.pick} submit={submitChange}
                    direct={isRecent(changing.lesson) || changing.lesson.status === 'pending'}
                    minNoticeMs={(isRecent(changing.lesson) ? (recent.direct ? 48 : 0) : 12) * 3600e3}
                    onClose={() => setChanging(null)} onDone={changeDone} />
            )}
            {toast && <div className="adm-toast adm-toast--ok" role="status"><span>{toast}</span></div>}
        </div>

    );
};

export default CalendarPage;
