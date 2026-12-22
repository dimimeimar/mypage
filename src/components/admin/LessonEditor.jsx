import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../../supabase';
import {
  errText, fmt, STATUS_EL, toDateInput, toTimeInput, fromInputs, addDays, minutesBetween,
} from './adminUtils';

/* Παράθυρο νέου μαθήματος / επεξεργασίας, όπως στο Google Calendar.
   Κάθε ενέργεια γράφει στη βάση· το gcal-sync μεταφέρει την αλλαγή στο Google Calendar. */

const DURATIONS = [30, 45, 60, 90, 120, 150, 180, 240];

const googleDayUrl = (d) => `https://calendar.google.com/calendar/r/day/${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;

const LessonEditor = ({ state, known, googleBusy, waiting = [], onClose, onChanged, notify }) => {
  const { mode, lesson, ext } = state;
  const isNew = mode === 'new';
  const start0 = new Date(isNew ? state.start : (lesson || ext).starts_at);
  const end0 = new Date(isNew ? state.end : (lesson || ext).ends_at);

  const initial = useMemo(() => ({
    kind: lesson?.kind || 'lesson',
    name: lesson?.student_name || '',
    email: lesson?.student_email || '',
    subject: lesson?.subject || '',
    notes: lesson?.notes || '',
    date: toDateInput(start0),
    time: toTimeInput(start0),
    minutes: Math.max(15, minutesBetween(start0, end0)),
    repeat: 1,
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const firstField = useRef(null);
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const close = () => {
    if (dirty && !busy && !window.confirm('Υπάρχουν αλλαγές που δεν αποθηκεύτηκαν. Κλείσιμο;')) return;
    onClose();
  };

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => { firstField.current?.focus(); }, []);

  // Επιλογή γνωστού μαθητή: συμπληρώνει email, μάθημα και τη συνηθισμένη διάρκεια
  const onName = (e) => {
    const name = e.target.value;
    const k = known.get(name.trim().toLowerCase());
    setF((p) => ({
      ...p,
      name,
      ...(k && isNew ? { email: p.email || k.email || '', subject: p.subject || k.subject || '', minutes: k.minutes || p.minutes } : {}),
    }));
  };

  const times = () => {
    const s = fromInputs(f.date, f.time);
    return [s, new Date(s.getTime() + Number(f.minutes) * 60000)];
  };

  // Το Google Calendar δεν το ελέγχει η βάση: προειδοποίηση αν πέφτει πάνω σε δικό σου event
  const googleClash = (s, e) => googleBusy.find((g) => new Date(g.starts_at) < e && new Date(g.ends_at) > s);

  const fields = () => ({
    kind: f.kind,
    student_name: f.name.trim(),
    student_email: f.kind === 'lesson' ? (f.email.trim().toLowerCase() || null) : null,
    subject: f.kind === 'lesson' ? (f.subject.trim() || null) : null,
    notes: f.notes.trim() || null,
  });

  const run = async (fn) => {
    setBusy(true);
    try { await fn(); } finally { setBusy(false); }
  };

  const create = () => run(async () => {
    const [s, e] = times();
    if (Number.isNaN(s.getTime()) || !f.name.trim()) { notify('Συμπλήρωσε όνομα, ημερομηνία και ώρα.', 'err'); return; }
    const clash = googleClash(s, e);
    if (clash && !window.confirm(`Πέφτει πάνω στο «${clash.title || 'γεγονός'}» του Google Calendar. Να μπει κανονικά;`)) return;

    const n = Math.max(1, Math.min(52, Number(f.repeat) || 1));
    const seriesId = n > 1 ? crypto.randomUUID() : null;
    const failed = [];
    let ok = 0;
    for (let i = 0; i < n; i++) {
      const si = addDays(s, 7 * i);
      const ei = addDays(e, 7 * i);
      const { error } = await supabase.from('lessons').insert({
        ...fields(), status: 'approved', starts_at: si.toISOString(), ends_at: ei.toISOString(),
        ...(seriesId ? { series_id: seriesId } : {}),
      });
      if (error) failed.push(`${fmt(si.toISOString())} (${errText(error)})`);
      else ok += 1;
    }
    if (!ok) { notify(failed.length === 1 ? failed[0] : `Δεν μπήκε κανένα: ${failed.join(', ')}`, 'err'); return; }
    onChanged(
      failed.length
        ? `Μπήκαν ${ok} από ${n}. Δεν μπήκαν: ${failed.join(', ')}`
        : n > 1 ? `Μπήκαν ${n} μαθήματα, κάθε εβδομάδα.` : 'Μπήκε. Στέλνεται στο Google Calendar.',
      failed.length ? 'warn' : 'ok',
    );
  });

  const save = (extra = {}) => run(async () => {
    const [s, e] = times();
    if (Number.isNaN(s.getTime()) || !f.name.trim()) { notify('Συμπλήρωσε όνομα, ημερομηνία και ώρα.', 'err'); return; }
    const timeChanged = s.getTime() !== start0.getTime() || e.getTime() !== end0.getTime();
    if (timeChanged) {
      const clash = googleClash(s, e);
      if (clash && !window.confirm(`Πέφτει πάνω στο «${clash.title || 'γεγονός'}» του Google Calendar. Να αλλάξει κανονικά;`)) return;
    }
    const patch = { ...fields(), starts_at: s.toISOString(), ends_at: e.toISOString(), ...extra };
    // Αλλαγή μόνο στο κείμενο: σβήνουμε το «τελευταίο συγχρονισμένο» ώστε το sync να ενημερώσει και τον τίτλο στο Google
    const textChanged = ['student_name', 'student_email', 'subject', 'notes'].some((k) => (patch[k] || null) !== (lesson[k] || null));
    if (lesson.gcal_event_id && textChanged && !timeChanged) patch.gcal_synced_start = null;
    const { error } = await supabase.from('lessons').update(patch).eq('id', lesson.id);
    if (error) { notify(errText(error), 'err'); return; }
    onChanged(extra.status === 'approved' ? 'Εγκρίθηκε. Στέλνεται στο Google Calendar.' : timeChanged && patch.student_email && patch.kind === 'lesson' && start0 > new Date() ? 'Αποθηκεύτηκε. Ο μαθητής θα πάρει email σε λίγα λεπτά.' : 'Αποθηκεύτηκε.');
  });

  const setStatus = (status, question, msg) => run(async () => {
    if (question && !window.confirm(question)) return;
    const { error } = await supabase.from('lessons').update({ status }).eq('id', lesson.id);
    if (error) { notify(errText(error), 'err'); return; }
    onChanged(msg);
  });

  // Όλη η σειρά του μαθητή (όσα μαθήματα της περιμένουν ακόμα έγκριση)
  const approveSeries = () => run(async () => {
    const { error, count } = await supabase.from('lessons').update({ status: 'approved' }, { count: 'exact' })
      .eq('series_id', lesson.series_id).in('status', ['pending', 'booked']).gte('ends_at', new Date().toISOString());
    if (error) { notify(errText(error), 'err'); return; }
    onChanged(`Εγκρίθηκαν ${count ?? ''} μαθήματα της σειράς.`);
  });

  const purge = () => run(async () => {
    if (!window.confirm(`Οριστική διαγραφή: ${lesson.student_name}, ${fmt(lesson.starts_at)}.\nΣβήνεται από τη βάση και από το Google Calendar και δεν μετράει στα στατιστικά. Δεν αναιρείται.`)) return;
    let { error } = await supabase.from('lessons').update({ status: 'cancelled', purge: true }).eq('id', lesson.id);
    if (error && /purge/.test(error.message || '')) {
      // Το 013_admin_calendar.sql δεν έχει τρέξει ακόμα: ακυρώνουμε, ώστε τουλάχιστον να φύγει από το πρόγραμμα
      ({ error } = await supabase.from('lessons').update({ status: 'cancelled' }).eq('id', lesson.id));
      if (!error) { onChanged('Ακυρώθηκε. Για οριστική διαγραφή τρέξε πρώτα το 013_admin_calendar.sql.', 'warn'); return; }
    }
    if (error) { notify(errText(error), 'err'); return; }
    onChanged('Διαγράφηκε. Σβήνεται και από το Google Calendar.');
  });

  const copyNextWeek = () => run(async () => {
    const s = addDays(start0, 7);
    const e = addDays(end0, 7);
    const { error } = await supabase.from('lessons').insert({
      kind: lesson.kind, student_name: lesson.student_name, student_email: lesson.student_email,
      subject: lesson.subject, notes: lesson.notes, user_id: lesson.user_id,
      status: 'approved', starts_at: s.toISOString(), ends_at: e.toISOString(),
    });
    if (error) { notify(errText(error), 'err'); return; }
    onChanged(`Αντιγράφηκε στις ${fmt(s.toISOString())}.`);
  });

  const durations = DURATIONS.includes(Number(f.minutes)) ? DURATIONS : [...DURATIONS, Number(f.minutes)].sort((a, b) => a - b);
  const durLabel = (m) => (m < 60 ? `${m} λεπτά` : m % 60 ? `${Math.floor(m / 60)} ώρ. ${m % 60} λ.` : `${m / 60} ${m === 60 ? 'ώρα' : 'ώρες'}`);
  const [, previewEnd] = times();
  const isBlock = f.kind === 'block';

  /* Γεγονός μόνο του Google Calendar: δεν αλλάζει από εδώ */
  if (mode === 'google') {
    return createPortal(
      <div className="adm-modal-wrap" role="dialog" aria-modal="true" aria-label="Γεγονός Google Calendar">
        <button type="button" className="adm-drawer__scrim" onClick={onClose} aria-label="Κλείσιμο" />
        <div className="adm-modal">
          <header className="adm-modal__head">
            <h3>{ext.title || 'Γεγονός Google Calendar'}</h3>
            <button type="button" className="adm-drawer__close" onClick={onClose} aria-label="Κλείσιμο">×</button>
          </header>
          <div className="adm-modal__body">
            <p>{fmt(ext.starts_at)} - {new Date(ext.ends_at).toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}</p>
            <p className="adm-muted">Αυτό υπάρχει μόνο στο Google Calendar και κλείνει την ώρα στο site. Αλλάζει ή σβήνεται από εκεί, και το site ενημερώνεται μέσα σε 5 λεπτά.</p>
            {waiting.length > 0 && <p className="adm-muted adm-hint">⏳ Περιμένουν αυτή την ώρα: {waiting.join(', ')}. Αν ελευθερωθεί, παίρνουν email.</p>}
          </div>
          <footer className="adm-modal__foot">
            <a className="btn-outline" href={googleDayUrl(start0)} target="_blank" rel="noreferrer">Άνοιγμα στο Google Calendar</a>
          </footer>
        </div>
      </div>,
      document.body,
    );
  }

  const status = lesson?.status;
  const title = isNew ? (isBlock ? 'Κλείσιμο ώρας' : 'Νέο μάθημα') : (lesson.student_name || 'Μάθημα');

  return createPortal(
    <div className="adm-modal-wrap" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="adm-drawer__scrim" onClick={close} aria-label="Κλείσιμο" />
      <form className="adm-modal" onSubmit={(e) => { e.preventDefault(); if (isNew) create(); else save(); }}>
        <header className="adm-modal__head">
          <h3>{title}</h3>
          {!isNew && (
            <span className={`adm-badge adm-badge--${status}`}>{lesson.kind === 'block' ? 'Κλείσιμο ώρας' : STATUS_EL[status]}</span>
          )}
          <button type="button" className="adm-drawer__close" onClick={close} aria-label="Κλείσιμο">×</button>
        </header>

        <div className="adm-modal__body">
          <div className="adm-seg" role="radiogroup" aria-label="Τύπος">
            <button type="button" role="radio" aria-checked={!isBlock} className={!isBlock ? 'is-active' : ''} onClick={() => setF((p) => ({ ...p, kind: 'lesson' }))}>Μάθημα</button>
            <button type="button" role="radio" aria-checked={isBlock} className={isBlock ? 'is-active' : ''} onClick={() => setF((p) => ({ ...p, kind: 'block' }))}>Κλείσιμο ώρας</button>
          </div>

          <label className="adm-field">{isBlock ? 'Τίτλος (π.χ. ταξίδι)' : 'Όνομα μαθητή'}
            <input ref={firstField} value={f.name} onChange={onName} list={isBlock ? undefined : 'adm-known-names'} autoComplete="off" required />
          </label>
          {!isBlock && (
            <div className="adm-row">
              <label className="adm-field">Μάθημα<input value={f.subject} onChange={set('subject')} placeholder="π.χ. Java" /></label>
              <label className="adm-field">Email<input type="email" value={f.email} onChange={set('email')} placeholder="για πρόσκληση στο Google" /></label>
            </div>
          )}

          <div className="adm-row adm-row--3">
            <label className="adm-field">Ημερομηνία<input type="date" value={f.date} onChange={set('date')} required /></label>
            <label className="adm-field">Ώρα<input type="time" step="900" value={f.time} onChange={set('time')} required /></label>
            <label className="adm-field">Διάρκεια
              <select value={f.minutes} onChange={set('minutes')}>
                {durations.map((m) => <option key={m} value={m}>{durLabel(m)}</option>)}
              </select>
            </label>
          </div>
          {!Number.isNaN(previewEnd.getTime()) && <p className="adm-muted adm-hint">Τελειώνει {toTimeInput(previewEnd)}</p>}

          {isNew && (
            <label className="adm-field adm-field--inline">Επανάληψη
              <select value={f.repeat} onChange={set('repeat')}>
                <option value={1}>Μία φορά</option>
                {[2, 3, 4, 6, 8, 10, 12, 16, 20, 26].map((n) => <option key={n} value={n}>Κάθε εβδομάδα, {n} φορές</option>)}
              </select>
            </label>
          )}

          <label className="adm-field">Σημειώσεις<textarea rows={2} value={f.notes} onChange={set('notes')} /></label>

          {waiting.length > 0 && <p className="adm-muted adm-hint">⏳ Περιμένουν αυτή την ώρα: {waiting.join(', ')}. Αν ελευθερωθεί, παίρνουν email.</p>}
          {!isNew && (
            <p className="adm-muted adm-hint">
              {lesson.gcal_event_id ? 'Υπάρχει στο Google Calendar.' : status === 'approved' ? 'Δεν έχει περάσει ακόμα στο Google Calendar.' : 'Δεν είναι στο Google Calendar μέχρι να εγκριθεί.'}
              {lesson.created_at && ` Καταχωρήθηκε ${fmt(lesson.created_at)}.`}
            </p>
          )}
        </div>

        <footer className="adm-modal__foot">
          {isNew ? (
            <button type="submit" className="btn-primary" disabled={busy}>{Number(f.repeat) > 1 ? `Προσθήκη ${f.repeat} μαθημάτων` : 'Προσθήκη'}</button>
          ) : (
            <>
              {(status === 'pending' || status === 'booked') ? (
                <button type="button" className="btn-primary" disabled={busy} onClick={() => save({ status: 'approved' })}>Αποδοχή</button>
              ) : (
                <button type="submit" className="btn-primary" disabled={busy || !dirty}>Αποθήκευση</button>
              )}
              {(status === 'pending' || status === 'booked') && lesson.series_id && !dirty && (
                <button type="button" className="btn-outline" disabled={busy} onClick={approveSeries}>Αποδοχή όλης της σειράς</button>
              )}
              {(status === 'pending' || status === 'booked') && dirty && (
                <button type="submit" className="btn-outline" disabled={busy}>Αποθήκευση χωρίς αποδοχή</button>
              )}
              {status === 'pending' ? (
                <button type="button" className="btn-outline" disabled={busy} onClick={() => setStatus('rejected', 'Απόρριψη του αιτήματος;', 'Απορρίφθηκε.')}>Απόρριψη</button>
              ) : (
                <button type="button" className="btn-outline" disabled={busy} onClick={() => setStatus('cancelled', `Ακύρωση: ${lesson.student_name}, ${fmt(lesson.starts_at)};`, 'Ακυρώθηκε. Σβήνεται και από το Google Calendar.')}>Ακύρωση μαθήματος</button>
              )}
              <span className="adm-modal__spacer" />
              {status === 'approved' && (
                <button type="button" className="adm-link" disabled={busy} onClick={copyNextWeek}>Αντιγραφή +1 εβδομάδα</button>
              )}
              <button type="button" className="adm-link adm-link--danger" disabled={busy} onClick={purge}>Διαγραφή</button>
            </>
          )}
        </footer>
      </form>
    </div>,
    document.body,
  );
};

export default LessonEditor;
