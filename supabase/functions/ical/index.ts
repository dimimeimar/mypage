// Edge Function «ical»: ημερολόγιο συνδρομής (.ics) με τα μαθήματα ενός μαθητή.
// GET /functions/v1/ical?t=<token>&lang=el|en
// Deploy: supabase functions deploy ical --no-verify-jwt   (τα ημερολόγια δεν στέλνουν login, ο token είναι το κλειδί)
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SITE_URL = (Deno.env.get('SITE_URL') || 'https://meimaridistutor.com').replace(/\/$/, '');

const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const T = {
  el: {
    cal: 'Μαθήματα με τον Δημήτρη',
    lesson: 'Μάθημα',
    pending: 'Αναμένει έγκριση',
    desc: 'Διαχείριση, αλλαγή ώρας ή ακύρωση:',
    book: 'Κλείσε νέο μάθημα:',
  },
  en: {
    cal: 'Lessons with Dimitris',
    lesson: 'Lesson',
    pending: 'Awaiting approval',
    desc: 'Manage, reschedule or cancel:',
    book: 'Book another lesson:',
  },
};

// Κείμενο iCal: διαφυγή ειδικών χαρακτήρων
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Γραμμές έως 75 bytes (RFC 5545), χωρίς να κόβεται χαρακτήρας UTF-8 στη μέση
const fold = (line: string) => {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  let limit = 75;
  for (const ch of line) {
    if (enc.encode(cur + ch).length > limit) {
      out.push(cur);
      cur = ch;
      limit = 74; // οι επόμενες γραμμές ξεκινούν με κενό
    } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
};

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const token = url.searchParams.get('t') || '';
  const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'el';
  const t = T[lang];

  if (!UUID.test(token)) return new Response('Not found', { status: 404 });

  const { data, error } = await db.rpc('ical_feed', { p_token: token });
  if (error) {
    console.error(error);
    return new Response('Temporary error', { status: 503, headers: { 'Retry-After': '600' } });
  }

  const manage = `${SITE_URL}/my-lessons${lang === 'en' ? '?lang=en' : ''}`;
  const book = `${SITE_URL}/calendar${lang === 'en' ? '?lang=en' : ''}`;
  const now = stamp(new Date().toISOString());

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Meimaridis Tutoring//Lessons//EL',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(t.cal)}`,
    'X-WR-TIMEZONE:Europe/Athens',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ];

  for (const l of data || []) {
    const pending = l.status === 'pending';
    const title = `${t.lesson}${l.subject ? `: ${l.subject}` : ''}${pending ? ` (${t.pending})` : ''}`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${l.id}@meimaridistutor.com`,
      `DTSTAMP:${now}`,
      `LAST-MODIFIED:${stamp(l.updated_at)}`,
      `SEQUENCE:${Math.floor(new Date(l.updated_at).getTime() / 1000) % 2147483647}`,
      `DTSTART:${stamp(l.starts_at)}`,
      `DTEND:${stamp(l.ends_at)}`,
      `SUMMARY:${esc(title)}`,
      `DESCRIPTION:${esc(`${t.desc} ${manage}\n${t.book} ${book}`)}`,
      `URL:${manage}`,
      `STATUS:${pending ? 'TENTATIVE' : 'CONFIRMED'}`,
      'TRANSP:OPAQUE',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');

  return new Response(lines.map(fold).join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="lessons.ics"',
      'Cache-Control': 'private, max-age=900',
    },
  });
});
