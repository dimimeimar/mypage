import { useState } from 'react';
import { CalendarPlus, Copy, RefreshCw } from 'lucide-react';
import { supabase } from '../../supabase';

/* «Τα μαθήματα στο ημερολόγιό σας»: προσωπικός σύνδεσμος iCal (Edge Function «ical», 017_ical.sql).
   Ο σύνδεσμος δημιουργείται μόνο όταν ο μαθητής πατήσει το κουμπί. */

const FEED = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ical`;

const CalendarSubscribe = ({ t, language }) => {
  const [token, setToken] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const getToken = async (reset = false) => {
    setBusy(true);
    setMsg('');
    const { data, error } = await supabase.rpc('my_ical_token', { p_reset: reset });
    setBusy(false);
    if (error || !data) { setMsg(t.error); return; }
    setToken(data);
    if (reset) setMsg(t.resetDone);
  };

  const https = token ? `${FEED}?t=${token}&lang=${language === 'en' ? 'en' : 'el'}` : '';
  const webcal = https.replace(/^https?:/, 'webcal:');
  const links = token ? [
    { key: 'google', href: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`, label: t.google, external: true },
    { key: 'apple', href: webcal, label: t.apple },
    { key: 'outlook', href: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(https)}&name=${encodeURIComponent(t.title)}`, label: t.outlook, external: true },
  ] : [];

  const copy = async () => {
    try { await navigator.clipboard.writeText(https); setMsg(t.copied); } catch { window.prompt(t.copy, https); }
  };

  return (
    <section className="cal-sub" aria-labelledby="cal-sub-title">
      <div className="cal-sub__icon"><CalendarPlus size={22} /></div>
      <div className="cal-sub__main">
        <h2 id="cal-sub-title" className="cal-sub__title">{t.title}</h2>
        <p className="cal-sub__body">{t.body}</p>

        {!token ? (
          <button type="button" className="btn-primary cal-sub__open" onClick={() => getToken(false)} disabled={busy}>
            {t.open}
          </button>
        ) : (
          <>
            <div className="cal-sub__links">
              {links.map((l) => (
                <a key={l.key} className="btn-outline" href={l.href} {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{l.label}</a>
              ))}
              <button type="button" className="btn-outline" onClick={copy}><Copy size={14} /> {t.copy}</button>
            </div>
            <p className="cal-sub__note">{t.note}</p>
            <button type="button" className="cal-sub__reset" disabled={busy}
              onClick={() => { if (window.confirm(t.resetConfirm)) getToken(true); }}>
              <RefreshCw size={13} /> {t.reset}
            </button>
          </>
        )}
        {msg && <p className="cal-sub__msg" role="status">{msg}</p>}
      </div>
    </section>
  );
};

export default CalendarSubscribe;
