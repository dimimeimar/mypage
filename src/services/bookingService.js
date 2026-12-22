import { supabase } from '../supabase';

/**
 * Κατειλημμένες ώρες (μόνο ώρες, χωρίς ονόματα) από τη βάση.
 * Περιλαμβάνει μαθήματα, αιτήματα σε αναμονή και τα events του Google Calendar μου.
 * Επιστρέφει { ok, events } ώστε η αποτυχία να μη μοιάζει με "άδειο ημερολόγιο".
 */
export const fetchBusy = async (from, to) => {
  const { data, error } = await supabase.rpc('public_busy', {
    from_ts: from.toISOString(),
    to_ts: to.toISOString(),
  });
  if (error || !Array.isArray(data)) {
    console.error('fetchBusy failed:', error?.message);
    return { ok: false, events: [] };
  }
  return {
    ok: true,
    events: data.map((r, i) => ({
      id: `busy-${i}-${r.starts_at}`,
      start: new Date(r.starts_at),
      end: new Date(r.ends_at),
      bookedBy: r.status === 'pending' ? 'pending_request' : 'admin',
      label: r.title || null,
    })),
  };
};

/**
 * Κράτηση. Χωρίς login: αίτημα "pending" (δεν πιάνει την ώρα μέχρι να το εγκρίνω).
 * Με direct=true (μόνο για whitelisted συνδεδεμένο χρήστη): "approved", πιάνει αμέσως την ώρα και
 * περνάει μόνο του στο Google Calendar (με πρόσκληση στο Gmail του μαθητή) στον επόμενο συγχρονισμό. Η βάση ελέγχει όλους τους κανόνες.
 */
export const createBookingRequest = async ({ title, studentEmail, startTime, endTime, notes, userId, direct }) => {
  // Το id και το μυστικό token φτιάχνονται εδώ, ώστε ο επισκέπτης (χωρίς login, χωρίς δικαίωμα ανάγνωσης)
  // να μπορεί να ακυρώσει τη μόλις γινόμενη κράτηση μέσα στο παράθυρο μετανοίας.
  const id = crypto.randomUUID();
  const cancelToken = crypto.randomUUID();
  const { error } = await supabase.from('lessons').insert({
    id,
    cancel_token: cancelToken,
    kind: 'lesson',
    status: direct ? 'approved' : 'pending',
    user_id: userId || null,
    student_name: title,
    student_email: studentEmail.toLowerCase(),
    notes: notes || null,
    starts_at: startTime.toISOString(),
    ends_at: endTime.toISOString(),
  });
  if (error) {
    console.error('createBookingRequest failed:', error.message);
    return { success: false, error };
  }
  return { success: true, id, cancelToken };
};

/** Ακύρωση της μόλις γινόμενης κράτησης (μέσα στο παράθυρο μετανοίας). */
export const cancelRecentBooking = async (id, cancelToken) => {
  const { error } = await supabase.rpc('cancel_recent_lesson', { p_id: id, p_token: cancelToken });
  if (error) {
    const closed = /cancel_window_closed/.test(error.message || '');
    if (!closed) console.error('cancelRecentBooking failed:', error.message);
    return { success: false, closed };
  }
  return { success: true };
};

/** Μετακίνηση της μόλις γινόμενης κράτησης (έως GRACE_MINUTES, και χωρίς λογαριασμό). Ισχύει αμέσως. */
export const moveRecentBooking = async (id, cancelToken, start) => {
  const { error } = await supabase.rpc('move_recent_lesson', { p_id: id, p_token: cancelToken, p_start: start.toISOString() });
  if (error) return { success: false, code: rpcCode(error) };
  return { success: true, moved: true };
};

/** Λίστα αναμονής: ένα email αν ελευθερωθεί μια κλεισμένη ώρα (021_move_mail_waitlist.sql). */
export const joinWaitlist = async (start, end, email) => {
  const { error } = await supabase.rpc('join_waitlist', { p_start: start.toISOString(), p_end: end.toISOString(), p_email: email });
  if (!error) return { success: true };
  return { success: false, code: (/(bad_email|too_soon|slot_free|rate_limit)/.exec(error.message || '') || [])[1] || 'generic' };
};

export const GRACE_MINUTES = 15; // ίδιο με το recent_window() στο 020

/** Εβδομαδιαία σειρά (μόνο για συνδεδεμένους). Επιστρέφει { success, rows:[{starts_at, ok, reason}], code } */
export const bookSeries = async ({ title, studentEmail, startTime, endTime, notes, weeks }) => {
  const { data, error } = await supabase.rpc('book_series', {
    p_start: startTime.toISOString(),
    p_minutes: Math.round((endTime - startTime) / 60000),
    p_weeks: weeks,
    p_name: title,
    p_email: studentEmail,
    p_notes: notes || null,
  });
  if (error) {
    const m = /(too_many_pending|login_required|bad_weeks|bad_duration|past)/.exec(error.message || '');
    console.error('book_series failed:', error.message);
    return { success: false, code: m ? m[1] : 'generic' };
  }
  return { success: true, rows: data || [] };
};

/* Η τελευταία κράτηση αυτού του browser, για το παράθυρο μετανοίας (επιβιώνει σε refresh). */
const RECENT_KEY = 'recent-booking-v1';
export const loadRecent = () => {
  try {
    const r = JSON.parse(localStorage.getItem(RECENT_KEY) || 'null');
    return r && r.until > Date.now() ? r : null;
  } catch { return null; }
};
export const saveRecent = (r) => {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(r)); } catch { /* ιδιωτική περιήγηση: δεν πειράζει */ }
  return r;
};
export const clearRecent = () => {
  try { localStorage.removeItem(RECENT_KEY); } catch { /* ignore */ }
};

/* ───────── «Τα μαθήματά μου» και αιτήματα αλλαγής ώρας (014_lesson_changes.sql) ───────── */

// Ο κωδικός σφάλματος που σηκώνει η βάση (too_soon, slot_taken, ...)
const rpcCode = (error) => {
  const m = /(too_soon|slot_taken|same_time|not_changeable|not_your_lesson|not_found|window_closed)/.exec(error?.message || '');
  return m ? m[1] : 'generic';
};

export const fetchMyLessons = async () => {
  const { data, error } = await supabase.rpc('my_lessons');
  if (error) { console.error('my_lessons failed:', error.message); return { ok: false, lessons: [] }; }
  return { ok: true, lessons: data || [] };
};

/** Επιστρέφει { success, moved } · moved = το μάθημα ήταν ακόμα αίτημα και άλλαξε απευθείας */
export const requestLessonChange = async (lessonId, start, message) => {
  const { data, error } = await supabase.rpc('request_lesson_change', {
    p_lesson: lessonId, p_start: start.toISOString(), p_message: message || null,
  });
  if (error) return { success: false, code: rpcCode(error) };
  return { success: true, moved: data === null };
};

export const withdrawLessonChange = async (changeId) => {
  const { error } = await supabase.rpc('withdraw_lesson_change', { p_change: changeId });
  return { success: !error };
};

export const cancelMyLesson = async (lessonId) => {
  const { error } = await supabase.rpc('cancel_my_lesson', { lesson_id: lessonId });
  return { success: !error };
};
