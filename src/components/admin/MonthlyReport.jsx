import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { supabase } from '../../supabase';
import { errText } from './adminUtils';

/* Μηνιαία αναφορά: ώρες και έσοδα ανά μαθητή για έναν μήνα, με εξαγωγή σε CSV.
   Μετράει τα μαθήματα του site, όσα γράφεις κατευθείαν στο Google Calendar και το παλιό ιστορικό (020).
   Οι τιμές ανά ώρα, οι συγχωνεύσεις και το «δεν είναι μάθημα» αποθηκεύονται, οπότε τα ορίζεις μία φορά. */

const MONTHS = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];

const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const shiftMonth = (key, n) => {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + n, 1));
};
const monthLabel = (key) => `${MONTHS[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`;

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const money = (v) => `${(Math.round(v * 100) / 100).toLocaleString('el-GR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} €`;
const hrs = (v) => (Math.round(v * 100) / 100).toLocaleString('el-GR', { maximumFractionDigits: 2 });
const dayFmt = (iso) => new Date(iso).toLocaleString('el-GR', { timeZone: 'Europe/Athens', weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const csvDate = (iso) => new Date(iso).toLocaleDateString('el-GR', { timeZone: 'Europe/Athens', day: '2-digit', month: '2-digit', year: 'numeric' });
const csvTime = (iso) => new Date(iso).toLocaleTimeString('el-GR', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/* Πεδίο τιμής: αποθηκεύει όταν φύγεις από το πεδίο ή πατήσεις Enter */
const RateInput = ({ value, placeholder, onSave, label }) => {
  const [v, setV] = useState(value ?? '');
  useEffect(() => { setV(value ?? ''); }, [value]);
  const commit = () => {
    const clean = String(v).replace(',', '.').trim();
    const next = clean === '' ? null : Number(clean);
    if (next !== null && (Number.isNaN(next) || next < 0)) { setV(value ?? ''); return; }
    if (next !== num(value)) onSave(next);
  };
  return (
    <input
      className="rep-rate" inputMode="decimal" aria-label={label}
      value={v} placeholder={placeholder}
      onChange={(e) => setV(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    />
  );
};

const MonthlyReport = ({ notify }) => {
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [data, setData] = useState(null);
  const [withPlanned, setWithPlanned] = useState(false);
  const [open, setOpen] = useState(null);
  const pickerRef = useRef(null);

  const load = useCallback(async () => {
    const { data: d, error } = await supabase.rpc('admin_month_report', { p_month: `${month}-01` });
    if (error) { notify(errText(error), 'err'); setData({ students: [], default_rate: null }); return; }
    setData(d);
  }, [month, notify]);

  useEffect(() => { setData(null); setOpen(null); load(); }, [load]);

  const saveRate = async (key, rate) => {
    const { error } = await supabase.rpc('set_student_rate', { p_key: key, p_rate: rate });
    if (error) { notify(errText(error), 'err'); return; }
    setData((d) => (key === '*'
      ? { ...d, default_rate: rate }
      : { ...d, students: d.students.map((s) => (s.key === key ? { ...s, rate } : s)) }));
    notify('Η τιμή αποθηκεύτηκε.');
  };

  const act = async (fn, args, msg) => {
    const { error } = await supabase.rpc(fn, args);
    if (error) { notify(errText(error), 'err'); return; }
    notify(msg);
    setOpen(null);
    load();
  };
  const setLesson = (r, yes) => act('report_set_lesson', { p_key: r.key, p_is_lesson: yes }, yes ? `«${r.name}»: μετράει ως μάθημα.` : `«${r.name}»: δεν μετράει πια στην αναφορά.`);
  const merge = (r, into) => act('report_merge', { p_key: r.key, p_into: into }, 'Συγχωνεύτηκαν. Ισχύει για όλους τους μήνες.');
  const unmerge = (r) => act('report_merge', { p_key: r.key, p_into: null }, 'Χωρίστηκαν ξανά.');

  const isPast = month < monthKey(new Date());
  const planned = data ? data.students.reduce((t, s) => t + (s.lessons - s.lessons_done), 0) : 0;
  const usePlanned = withPlanned || isPast;

  const rows = useMemo(() => {
    if (!data) return [];
    const def = num(data.default_rate);
    return data.students
      .map((s) => {
        const lessons = usePlanned ? s.lessons : s.lessons_done;
        const hours = Number(usePlanned ? s.hours : s.hours_done);
        const rate = num(s.rate) ?? def;
        return { ...s, lessons, hours, effRate: rate, amount: rate === null ? null : hours * rate };
      })
      .filter((s) => s.lessons > 0);
  }, [data, usePlanned]);

  const totals = rows.reduce((t, r) => ({
    lessons: t.lessons + r.lessons, hours: t.hours + r.hours,
    amount: t.amount + (r.amount ?? 0), missing: t.missing + (r.amount === null ? 1 : 0),
  }), { lessons: 0, hours: 0, amount: 0, missing: 0 });

  // Ώρες ανά εβδομάδα (Δευτέρα έως Κυριακή), μόνο οι μέρες που πέφτουν μέσα στον μήνα
  const weeks = useMemo(() => {
    const m = new Map();
    rows.forEach((r) => r.items.forEach((i) => {
      if (!usePlanned && !i.done) return;
      const d = new Date(i.start);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      m.set(+d, (m.get(+d) || 0) + Number(i.hours));
    }));
    return [...m].sort((a, b) => a[0] - b[0]).map(([k, h]) => {
      const a = new Date(k); const b = new Date(k); b.setDate(b.getDate() + 6);
      return { k, h, label: `${a.getDate()}/${a.getMonth() + 1} - ${b.getDate()}/${b.getMonth() + 1}` };
    });
  }, [rows, usePlanned]);

  // CSV για Excel στα ελληνικά: ; ως διαχωριστικό, κόμμα στα δεκαδικά, BOM για σωστούς χαρακτήρες
  const downloadCsv = () => {
    const dec = (v) => (v === null ? '' : String(Math.round(v * 100) / 100).replace('.', ','));
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      ['Μαθητής', 'Email', 'Μαθήματα', 'Ώρες', 'Τιμή/ώρα (€)', 'Σύνολο (€)'].map(cell).join(';'),
      ...rows.map((r) => [cell(r.name), cell(r.email), r.lessons, dec(r.hours), dec(r.effRate), dec(r.amount)].join(';')),
      [cell('ΣΥΝΟΛΟ'), '', totals.lessons, dec(totals.hours), '', dec(totals.amount)].join(';'),
      '',
      ['Μαθητής', 'Ημερομηνία', 'Ώρα', 'Ώρες', 'Κατάσταση'].map(cell).join(';'),
      ...rows.flatMap((r) => r.items
        .filter((i) => usePlanned || i.done)
        .map((i) => [cell(r.name), cell(csvDate(i.start)), cell(csvTime(i.start)), dec(Number(i.hours)), cell(i.done ? 'Έγινε' : 'Προγραμματισμένο')].join(';'))),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `anafora-${month}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="rep">
      <div className="rep-head">
        <div className="rep-month">
          <button type="button" onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Προηγούμενος μήνας"><ChevronLeft size={18} /></button>
          <input ref={pickerRef} type="month" tabIndex={-1} aria-hidden="true" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          <strong>
            <button type="button" className="rep-month__label" title="Επιλογή μήνα" onClick={() => { try { pickerRef.current?.showPicker(); } catch { /* παλιός browser: μένουν τα βελάκια */ } }}>
              {monthLabel(month)}
            </button>
          </strong>
          <button type="button" onClick={() => setMonth((m) => shiftMonth(m, 1))} aria-label="Επόμενος μήνας"><ChevronRight size={18} /></button>
        </div>
        <label className="rep-default">
          Προεπιλεγμένη τιμή
          <RateInput value={data?.default_rate} placeholder="€/ώρα" label="Προεπιλεγμένη τιμή ανά ώρα" onSave={(v) => saveRate('*', v)} />
          <span>€/ώρα</span>
        </label>
        <button type="button" className="btn-outline rep-csv" onClick={downloadCsv} disabled={!rows.length}>
          <Download size={15} /> CSV
        </button>
      </div>

      {!data ? <p className="adm-muted">Φόρτωση...</p> : (
        <>
          <div className="adm-cards">
            <div className="adm-card"><b>{totals.lessons}</b><span>μαθήματα</span></div>
            <div className="adm-card"><b>{hrs(totals.hours)}</b><span>ώρες</span></div>
            <div className="adm-card"><b>{money(totals.amount)}</b><span>έσοδα{totals.missing ? ` (λείπει τιμή σε ${totals.missing})` : ''}</span></div>
            <div className="adm-card"><b>{rows.length}</b><span>μαθητές</span></div>
          </div>

          {!isPast && planned > 0 && (
            <div className="adm-chips rep-chips">
              <button type="button" className={!withPlanned ? 'is-active' : ''} onClick={() => setWithPlanned(false)}>Μόνο όσα έγιναν</button>
              <button type="button" className={withPlanned ? 'is-active' : ''} onClick={() => setWithPlanned(true)}>Μαζί με τα προγραμματισμένα ({planned})</button>
            </div>
          )}

          {weeks.length > 0 && (
            <div className="rep-weeks" aria-label="Ώρες ανά εβδομάδα">
              {weeks.map((w) => <span key={w.k}>{w.label} <b>{hrs(w.h)} ώρ.</b></span>)}
            </div>
          )}

          {!rows.length ? <p className="adm-muted rep-empty">Δεν υπάρχουν μαθήματα σε αυτόν τον μήνα.</p> : (
            <div className="rep-table-wrap">
              <table className="rep-table">
                <thead>
                  <tr><th>Μαθητής</th><th>Μαθήματα</th><th>Ώρες</th><th>€/ώρα</th><th>Σύνολο</th></tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <FragmentRow key={r.key} r={r} open={open === r.key} usePlanned={usePlanned}
                      toggle={() => setOpen((o) => (o === r.key ? null : r.key))}
                      defaultRate={data.default_rate} onRate={(v) => saveRate(r.key, v)}
                      others={rows.filter((x) => x.key !== r.key)} onIgnore={() => setLesson(r, false)}
                      onMerge={(into) => merge(r, into)} onUnmerge={() => unmerge(r)} />
                  ))}
                </tbody>
                <tfoot>
                  <tr><td>Σύνολο</td><td>{totals.lessons}</td><td>{hrs(totals.hours)}</td><td /><td>{money(totals.amount)}</td></tr>
                </tfoot>
              </table>
            </div>
          )}
          {data.ignored?.length > 0 && (
            <details className="rep-ignored">
              <summary>Δεν μετράνε ως μαθήματα ({data.ignored.length})</summary>
              <ul>
                {data.ignored.map((g) => (
                  <li key={g.key}>
                    <span>{g.name || 'Χωρίς τίτλο'}</span><span className="adm-muted">{hrs(Number(g.hours))} ώρ.</span>
                    <button type="button" className="adm-link" onClick={() => setLesson(g, true)}>Είναι μάθημα</button>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="adm-muted rep-help">
            Η τιμή ανά ώρα ισχύει για όλους τους μήνες. Άφησέ την κενή για να πάρει ο μαθητής την προεπιλεγμένη.
            Μετράνε και όσα έχεις γράψει κατευθείαν στο Google Calendar. Κεφαλαία, τόνοι και κενά δεν παίζουν ρόλο στο όνομα.
            Πάτησε σε όνομα για τις ημερομηνίες, για να το ενώσεις με άλλον μαθητή ή να πεις ότι δεν είναι μάθημα.
          </p>
        </>
      )}
    </div>
  );
};

const FragmentRow = ({ r, open, toggle, usePlanned, defaultRate, onRate, others, onIgnore, onMerge, onUnmerge }) => (
  <>
    <tr className={open ? 'is-open' : ''}>
      <td>
        <button type="button" className="rep-name" onClick={toggle} aria-expanded={open}>
          {r.name}{r.email && <small>{r.email}</small>}{r.merged?.length > 0 && <small>μαζί με: {r.merged.join(', ')}</small>}
        </button>
      </td>
      <td>{r.lessons}</td>
      <td>{hrs(r.hours)}</td>
      <td>
        <RateInput value={r.rate} placeholder={defaultRate != null ? String(defaultRate) : '€'} label={`Τιμή ανά ώρα για ${r.name}`} onSave={onRate} />
      </td>
      <td>{r.amount === null ? <span className="adm-muted">χωρίς τιμή</span> : money(r.amount)}</td>
    </tr>
    {open && (
      <tr className="rep-detail">
        <td colSpan={5}>
          <ul>
            {r.items.filter((i) => usePlanned || i.done).map((i, n) => (
              <li key={`${i.start}-${n}`}>
                <span>{dayFmt(i.start)}</span>
                <span>{hrs(Number(i.hours))} ώρ.</span>
                {!i.done && <em>προγραμματισμένο</em>}
              </li>
            ))}
          </ul>
          <div className="rep-actions">
            <select value="" aria-label={`Ένωση του ${r.name} με άλλον μαθητή`} onChange={(e) => e.target.value && onMerge(e.target.value)}>
              <option value="">Είναι ο ίδιος με...</option>
              {[...others].sort((a, b) => a.name.localeCompare(b.name, 'el')).map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
            </select>
            {r.merged?.length > 0 && <button type="button" className="adm-link" onClick={onUnmerge}>Χώρισέ τους ξανά</button>}
            <button type="button" className="adm-link adm-link--danger" onClick={onIgnore}>Δεν είναι μάθημα</button>
          </div>
        </td>
      </tr>
    )}
  </>
);

export default MonthlyReport;
