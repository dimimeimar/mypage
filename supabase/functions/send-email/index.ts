// send-email: στέλνει τα email του site από το Gmail σου (SMTP, θύρα 465).
//
// Δύο είδη κλήσεων:
//  1. Από τη βάση (triggers του 015_emails_series.sql), με header x-sync-secret: { kind, ref }.
//     Το περιεχόμενο φτιάχνεται εδώ από τη βάση, οπότε κανείς δεν μπορεί να στείλει ό,τι θέλει.
//  2. Από τη φόρμα επικοινωνίας (δημόσια): { kind: 'contact', name, email, subject, message }.
//     Πάει μόνο σε σένα, με όριο ανά IP.
//
// Secrets: GMAIL_USER, GMAIL_APP_PASSWORD, SYNC_SECRET (το ίδιο με του gcal-sync),
//          προαιρετικά ADMIN_EMAIL (αλλιώς GMAIL_USER), SITE_URL, ALLOWED_ORIGINS.
// Deploy: supabase functions deploy send-email --no-verify-jwt

import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});
const GMAIL_USER = Deno.env.get('GMAIL_USER') || '';
const ADMIN = (Deno.env.get('ADMIN_EMAIL') || GMAIL_USER).toLowerCase();
const SYNC_SECRET = Deno.env.get('SYNC_SECRET') || '';
const SITE = Deno.env.get('SITE_URL') || 'https://meimaridistutor.com';
const ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') || 'https://meimaridistutor.com,https://www.meimaridistutor.com,http://localhost:5173,http://localhost:4173')
  .split(',').map((s) => s.trim());

const mailer = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465, // οι θύρες 25 και 587 είναι κλειστές στις Edge Functions
  secure: true,
  auth: { user: GMAIL_USER, pass: Deno.env.get('GMAIL_APP_PASSWORD') || '' },
});

const cors = (req: Request) => {
  const o = req.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info, x-sync-secret',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
};

/* ───────── Μορφοποίηση ───────── */
const TZ = 'Europe/Athens';
const when = (iso: string, locale = 'el-GR') =>
  new Date(iso).toLocaleString(locale, { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const until = (iso: string) => new Date(iso).toLocaleTimeString('el-GR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const span = (l: { starts_at: string; ends_at: string }) => `${when(l.starts_at)} - ${until(l.ends_at)}`;
const spanEn = (l: { starts_at: string; ends_at: string }) =>
  `${when(l.starts_at, 'en-GB')} - ${new Date(l.ends_at).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

type Mail = { to: string; subject: string; html: string; replyTo?: string };

// Απλό, καθαρό πρότυπο. «el» πάντα· «en» όταν το email πάει σε μαθητή (μπορεί να είναι από το εξωτερικό).
const layout = (el: string, en?: string) => `<!doctype html><html><body style="margin:0;background:#f4f4f2;font-family:Arial,Helvetica,sans-serif;color:#1a1a1a">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
  <div style="font-weight:700;font-size:18px;margin-bottom:16px">meimaridis</div>
  <div style="background:#fff;border-radius:10px;padding:22px 22px 18px;line-height:1.55;font-size:15px">${el}
  ${en ? `<hr style="border:0;border-top:1px solid #e5e5e5;margin:22px 0 16px"><div style="color:#555;font-size:14px">${en}</div>` : ''}
  </div>
  <div style="color:#888;font-size:12px;margin-top:14px">${esc(SITE.replace(/^https?:\/\//, ''))}</div>
</div></body></html>`;

const button = (href: string, label: string) =>
  `<p style="margin:18px 0 4px"><a href="${href}" style="display:inline-block;background:#2d7a7a;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;font-weight:700">${esc(label)}</a></p>`;
const list = (items: string[]) => `<ul style="padding-left:18px;margin:10px 0">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const ADMIN_LINK = button(`${SITE}/admin`, 'Άνοιγμα διαχείρισης');
const MY_LINK_EL = button(`${SITE}/my-lessons`, 'Τα μαθήματά μου');

/* ───────── Δημιουργία email ανά περίσταση ───────── */
async function build(kind: string, ref: string): Promise<Mail[]> {
  const lesson = async () => (await db.from('lessons').select('*').eq('id', ref).single()).data;
  const series = async () => (await db.from('lessons').select('*').eq('series_id', ref).order('starts_at')).data || [];
  const out: Mail[] = [];

  switch (kind) {
    case 'lesson_created': {
      const l = await lesson(); if (!l) break;
      const direct = l.status === 'approved';
      out.push({
        to: ADMIN,
        subject: `${direct ? 'Νέα άμεση κράτηση' : 'Νέο αίτημα κράτησης'}: ${l.student_name}`,
        html: layout(`<p><strong>${esc(l.student_name)}</strong>${l.student_email ? ` (${esc(l.student_email)})` : ''}</p>
          <p>${esc(span(l))}</p>${l.notes ? `<p style="color:#555">«${esc(l.notes)}»</p>` : ''}
          <p>${direct ? 'Επιβεβαιώθηκε αυτόματα (μαθητής με άμεση κράτηση).' : 'Περιμένει την έγκρισή σου.'}</p>${ADMIN_LINK}`),
      });
      if (l.student_email) out.push({
        to: l.student_email,
        subject: direct ? 'Το μάθημά σας κλείστηκε / Your lesson is booked' : 'Λάβαμε το αίτημά σας / Booking request received',
        html: layout(
          `<p>Γεια σας ${esc(l.student_name)},</p><p>${direct ? 'Το μάθημα κλείστηκε:' : 'Λάβαμε το αίτημά σας για μάθημα:'}</p>
           <p><strong>${esc(span(l))}</strong></p>
           <p>${direct ? 'Θα λάβετε και πρόσκληση στο Google Calendar.' : 'Θα σας ειδοποιήσω μόλις το εγκρίνω.'}</p>${MY_LINK_EL}`,
          `<p>${direct ? 'Your lesson is booked for' : 'We received your lesson request for'} <strong>${esc(spanEn(l))}</strong> (Greece time).
           ${direct ? '' : 'You will get an email once it is approved.'}</p>`),
      });
      break;
    }
    case 'series_created': {
      const rows = await series(); if (!rows.length) break;
      const f = rows[0];
      const allApproved = rows.every((r) => r.status === 'approved');
      out.push({
        to: ADMIN,
        subject: `Νέα εβδομαδιαία σειρά (${rows.length} μαθήματα): ${f.student_name}`,
        html: layout(`<p><strong>${esc(f.student_name)}</strong>${f.student_email ? ` (${esc(f.student_email)})` : ''} ζήτησε μάθημα κάθε εβδομάδα:</p>
          ${list(rows.map((r) => esc(span(r))))}${f.notes ? `<p style="color:#555">«${esc(f.notes)}»</p>` : ''}
          <p>${allApproved ? 'Επιβεβαιώθηκαν αυτόματα.' : 'Περιμένουν την έγκρισή σου (μπορείς να τα εγκρίνεις όλα μαζί).'}</p>${ADMIN_LINK}`),
      });
      if (f.student_email) out.push({
        to: f.student_email,
        subject: allApproved ? 'Τα εβδομαδιαία μαθήματά σας κλείστηκαν / Weekly lessons booked' : 'Λάβαμε το αίτημά σας / Weekly lessons requested',
        html: layout(
          `<p>Γεια σας ${esc(f.student_name)},</p><p>${allApproved ? 'Κλείστηκαν τα μαθήματα:' : 'Λάβαμε το αίτημα για τα μαθήματα:'}</p>
           ${list(rows.map((r) => esc(span(r))))}<p>${allApproved ? '' : 'Θα σας ειδοποιήσω μόλις τα εγκρίνω.'}</p>${MY_LINK_EL}`,
          `<p>${allApproved ? 'Your weekly lessons are booked' : 'We received your request for weekly lessons'}: ${rows.length} lessons, starting ${esc(spanEn(f))} (Greece time).</p>`),
      });
      break;
    }
    case 'lesson_approved': case 'lesson_rejected': {
      const l = await lesson(); if (!l?.student_email) break;
      const ok = kind === 'lesson_approved';
      out.push({
        to: l.student_email,
        subject: ok ? 'Το μάθημα επιβεβαιώθηκε / Lesson confirmed' : 'Το αίτημα δεν εγκρίθηκε / Request not approved',
        html: layout(
          ok ? `<p>Γεια σας ${esc(l.student_name)},</p><p>Το μάθημα επιβεβαιώθηκε:</p><p><strong>${esc(span(l))}</strong></p><p>Θα λάβετε και πρόσκληση στο Google Calendar.</p>${MY_LINK_EL}`
             : `<p>Γεια σας ${esc(l.student_name)},</p><p>Δυστυχώς η ώρα <strong>${esc(span(l))}</strong> δεν είναι διαθέσιμη. Διαλέξτε άλλη ώρα στο ημερολόγιο.</p>${button(`${SITE}/calendar`, 'Ημερολόγιο')}`,
          ok ? `<p>Your lesson on <strong>${esc(spanEn(l))}</strong> (Greece time) is confirmed.</p>`
             : `<p>Unfortunately <strong>${esc(spanEn(l))}</strong> is not available. Please choose another time in the calendar.</p>`),
      });
      break;
    }
    case 'series_approved': case 'series_rejected': {
      const rows = await series();
      const ok = kind === 'series_approved';
      const picked = rows.filter((r) => r.status === (ok ? 'approved' : 'rejected') && new Date(r.ends_at) > new Date());
      const f = rows[0]; if (!f?.student_email || !picked.length) break;
      out.push({
        to: f.student_email,
        subject: ok ? 'Τα μαθήματα επιβεβαιώθηκαν / Lessons confirmed' : 'Τα αιτήματα δεν εγκρίθηκαν / Requests not approved',
        html: layout(
          `<p>Γεια σας ${esc(f.student_name)},</p><p>${ok ? 'Επιβεβαιώθηκαν τα μαθήματα:' : 'Δεν είναι διαθέσιμες οι ώρες:'}</p>${list(picked.map((r) => esc(span(r))))}${MY_LINK_EL}`,
          `<p>${ok ? 'Confirmed' : 'Not available'}: ${picked.length} weekly lessons from ${esc(spanEn(picked[0]))} (Greece time).</p>`),
      });
      break;
    }
    case 'lesson_cancelled_by_admin': {
      const l = await lesson(); if (!l?.student_email) break;
      out.push({
        to: l.student_email,
        subject: 'Ακύρωση μαθήματος / Lesson cancelled',
        html: layout(`<p>Γεια σας ${esc(l.student_name)},</p><p>Το μάθημα <strong>${esc(span(l))}</strong> ακυρώθηκε. Για νέα ώρα δείτε το ημερολόγιο ή απαντήστε σε αυτό το email.</p>${button(`${SITE}/calendar`, 'Ημερολόγιο')}`,
          `<p>Your lesson on <strong>${esc(spanEn(l))}</strong> (Greece time) was cancelled. Reply to this email or pick a new time in the calendar.</p>`),
      });
      break;
    }
    case 'lesson_cancelled_by_student': {
      const l = await lesson(); if (!l) break;
      out.push({
        to: ADMIN,
        subject: `Ακύρωση από μαθητή: ${l.student_name}`,
        html: layout(`<p><strong>${esc(l.student_name)}</strong>${l.student_email ? ` (${esc(l.student_email)})` : ''} ακύρωσε το μάθημα:</p><p>${esc(span(l))}</p><p>Η ώρα είναι πάλι ελεύθερη.</p>${ADMIN_LINK}`),
      });
      break;
    }
    case 'lesson_moved_by_student': {
      // ref: <lesson_id>:<παλιά ώρα>:<νέα ώρα> σε δευτερόλεπτα (020, lessons_moved_mail)
      const [id, a, b] = ref.split(':');
      const { data: l } = await db.from('lessons').select('*').eq('id', id).single(); if (!l) break;
      const oldStart = new Date(Number(a) * 1000).toISOString();
      const newStart = new Date(Number(b) * 1000).toISOString();
      const len = new Date(l.ends_at).getTime() - new Date(l.starts_at).getTime();
      const to = { starts_at: newStart, ends_at: new Date(Number(b) * 1000 + len).toISOString() };
      out.push({
        to: ADMIN,
        subject: `Άλλαξε ώρα στην κράτησή του: ${l.student_name}`,
        html: layout(`<p><strong>${esc(l.student_name)}</strong>${l.student_email ? ` (${esc(l.student_email)})` : ''} μετακίνησε την κράτησή του.</p>
          <p>Από: <s>${esc(when(oldStart))}</s><br>Σε: <strong>${esc(span(to))}</strong></p>
          <p>${l.status === 'pending' ? 'Περιμένει την έγκρισή σου.' : 'Είναι ήδη επιβεβαιωμένη (άμεση κράτηση).'}</p>${ADMIN_LINK}`),
      });
      if (l.student_email) out.push({
        to: l.student_email,
        subject: 'Η ώρα άλλαξε / Your time was changed',
        html: layout(`<p>Γεια σας ${esc(l.student_name)},</p><p>Η νέα ώρα είναι <strong>${esc(span(to))}</strong>.${l.status === 'pending' ? ' Θα σας ειδοποιήσω μόλις την εγκρίνω.' : ''}</p>${MY_LINK_EL}`,
          `<p>Your new time is <strong>${esc(spanEn(to))}</strong> (Greece time).${l.status === 'pending' ? ' You will get an email once it is approved.' : ''}</p>`),
      });
      break;
    }
    case 'lesson_moved_by_admin': {
      // ref: <lesson_id>:<παλιά αρχή>:<παλιό τέλος>:<νέα αρχή>:<νέο τέλος> (021, flush_notices)
      const [id, ...sec] = ref.split(':');
      const [os, oe, ns, ne] = sec.map((x) => new Date(Number(x) * 1000).toISOString());
      const { data: l } = await db.from('lessons').select('*').eq('id', id).single(); if (!l?.student_email) break;
      const from = { starts_at: os, ends_at: oe };
      const to = { starts_at: ns, ends_at: ne };
      out.push({
        to: l.student_email,
        subject: 'Αλλαγή ώρας μαθήματος / Lesson time changed',
        html: layout(`<p>Γεια σας ${esc(l.student_name)},</p><p>Το μάθημά σας μεταφέρθηκε:</p>
          <p>Από: <s>${esc(span(from))}</s><br>Σε: <strong>${esc(span(to))}</strong></p>
          <p>Αν δεν σας βολεύει, απαντήστε σε αυτό το email ή ζητήστε άλλη ώρα από το site.</p>${MY_LINK_EL}`,
          `<p>Your lesson was moved from <s>${esc(spanEn(from))}</s> to <strong>${esc(spanEn(to))}</strong> (Greece time). If this does not suit you, reply to this email or ask for another time on the site.</p>`),
      });
      break;
    }
    case 'slot_free': {
      // ref: <waitlist_id>:<στιγμή> (021, flush_notices)
      const { data: w } = await db.from('waitlist').select('*').eq('id', ref.split(':')[0]).single(); if (!w) break;
      const day = new Date(w.starts_at).toLocaleDateString('en-CA', { timeZone: TZ });
      out.push({
        to: w.email,
        subject: 'Ελευθερώθηκε η ώρα που περιμένατε / A time you wanted is free',
        html: layout(`<p>Γεια σας,</p><p>Ελευθερώθηκε η ώρα <strong>${esc(span(w))}</strong>.</p>
          <p>Την παίρνει όποιος την κλείσει πρώτος.</p>${button(`${SITE}/calendar?date=${day}`, 'Κλείστε την ώρα')}
          <p style="color:#888;font-size:13px">Λάβατε αυτό το email επειδή ζητήσατε ειδοποίηση για αυτή την ώρα. Δεν θα σταλεί άλλο.</p>`,
          `<p><strong>${esc(spanEn(w))}</strong> (Greece time) is now free. First come, first served: <a href="${SITE}/calendar?lang=en&amp;date=${day}">book it here</a>. You asked for this one-time alert.</p>`),
      });
      break;
    }
    case 'change_requested': case 'change_decided': {
      const { data: c } = await db.from('lesson_changes').select('*, lesson:lessons(*)').eq('id', ref).single();
      if (!c?.lesson) break;
      const l = c.lesson;
      const from = { starts_at: c.old_starts_at, ends_at: c.old_ends_at };
      const to = { starts_at: c.new_starts_at, ends_at: c.new_ends_at };
      if (kind === 'change_requested') {
        out.push({
          to: ADMIN,
          subject: `Αίτημα αλλαγής ώρας: ${l.student_name}`,
          html: layout(`<p><strong>${esc(l.student_name)}</strong> ζητά αλλαγή ώρας.</p>
            <p>Από: <s>${esc(span(from))}</s><br>Σε: <strong>${esc(span(to))}</strong></p>
            ${c.message ? `<p style="color:#555">«${esc(c.message)}»</p>` : ''}${ADMIN_LINK}`),
        });
      } else {
        let email = l.student_email;
        if (!email && c.requested_by) email = (await db.from('profiles').select('email').eq('id', c.requested_by).single()).data?.email;
        if (!email) break;
        const ok = c.status === 'accepted';
        out.push({
          to: email,
          subject: ok ? 'Η αλλαγή ώρας εγκρίθηκε / Time change approved' : 'Η αλλαγή ώρας δεν εγκρίθηκε / Time change declined',
          html: layout(
            `<p>Γεια σας ${esc(l.student_name)},</p>${ok
              ? `<p>Το μάθημα μεταφέρθηκε στις <strong>${esc(span(to))}</strong>.</p>`
              : `<p>Η αλλαγή δεν εγκρίθηκε. Το μάθημα μένει στις <strong>${esc(span(from))}</strong>.</p>`}
             ${c.admin_note ? `<p style="color:#555">Σημείωση: «${esc(c.admin_note)}»</p>` : ''}${MY_LINK_EL}`,
            ok ? `<p>Your lesson was moved to <strong>${esc(spanEn(to))}</strong> (Greece time).</p>`
               : `<p>Your time change was not approved. The lesson stays on <strong>${esc(spanEn(from))}</strong>.</p>`),
        });
      }
      break;
    }
    case 'files_to_student': case 'files_from_student': {
      // ref: <batch_id>:<student_id> (019_student_files.sql, files_done)
      const [batch, student] = ref.split(':');
      const { data: files } = await db.from('student_files').select('file_name, size_bytes, note')
        .eq('batch_id', batch).eq('student_id', student).eq('uploaded', true).order('created_at');
      const { data: p } = await db.from('profiles').select('email, full_name').eq('id', student).single();
      if (!files?.length || !p) break;
      const mb = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
      const items = files.map((f) => `${esc(f.file_name)} <span style="color:#888">(${mb(f.size_bytes)})</span>${f.note ? `<br><span style="color:#555">«${esc(f.note)}»</span>` : ''}`);
      const name = p.full_name || p.email;
      if (kind === 'files_to_student') {
        if (!p.email) break;
        out.push({
          to: p.email,
          subject: files.length > 1 ? `Νέα αρχεία από τον Δημήτρη (${files.length}) / New files` : 'Νέο αρχείο από τον Δημήτρη / New file',
          html: layout(`<p>Γεια σας ${esc(name)},</p><p>Σας έστειλα ${files.length > 1 ? 'αρχεία' : 'ένα αρχείο'} στο site:</p>${list(items)}${button(`${SITE}/my-lessons#files`, 'Τα αρχεία μου')}`,
            `<p>I sent you ${files.length > 1 ? 'new files' : 'a new file'} on the site. Sign in and open <a href="${SITE}/my-lessons?lang=en#files">My lessons</a> to download.</p>`),
        });
      } else {
        out.push({
          to: ADMIN,
          subject: `Αρχεία από μαθητή: ${name} (${files.length})`,
          html: layout(`<p><strong>${esc(name)}</strong>${p.email ? ` (${esc(p.email)})` : ''} ανέβασε:</p>${list(items)}${ADMIN_LINK}`),
        });
      }
      break;
    }
  }
  return out;
}

/* ───────── Αποστολή, μία φορά ανά (περίσταση, αναφορά, παραλήπτη) ───────── */
async function sendOnce(kind: string, ref: string, m: Mail) {
  const to = m.to.trim().toLowerCase();
  const { data: claimed, error } = await db.from('email_log')
    .insert({ kind, ref, recipient: to }).select('id').maybeSingle();
  if (error || !claimed) return { to, skipped: true }; // έχει ήδη σταλεί (ή στέλνεται)
  try {
    await mailer.sendMail({
      from: `"Meimaridis Tutoring" <${GMAIL_USER}>`,
      to,
      replyTo: m.replyTo || (to === ADMIN ? undefined : GMAIL_USER),
      subject: m.subject,
      html: m.html,
    });
    return { to, sent: true };
  } catch (e) {
    await db.from('email_log').update({ error: String(e).slice(0, 500) }).eq('id', claimed.id);
    return { to, error: String(e) };
  }
}

async function sha(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

Deno.serve(async (req) => {
  const headers = { ...cors(req), 'Content-Type': 'application/json' };
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);
  if (!GMAIL_USER || !Deno.env.get('GMAIL_APP_PASSWORD')) return reply({ error: 'GMAIL_USER / GMAIL_APP_PASSWORD not set' }, 500);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: 'bad json' }, 400); }
  const kind = String(body.kind || '');

  /* Φόρμα επικοινωνίας: δημόσια, μόνο προς εσένα, με όριο */
  if (kind === 'contact') {
    const name = String(body.name || '').trim().slice(0, 120);
    const email = String(body.email || '').trim().slice(0, 200);
    const subject = String(body.subject || '').trim().slice(0, 200);
    const message = String(body.message || '').trim().slice(0, 5000);
    if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ error: 'invalid' }, 400);

    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
    const who = await sha(`${ip}|${SYNC_SECRET}`);
    const since = new Date(Date.now() - 24 * 3600e3).toISOString();
    const [{ count: mine }, { count: all }] = await Promise.all([
      db.from('email_log').select('id', { count: 'exact', head: true }).eq('kind', 'contact').like('ref', `${who}:%`).gte('created_at', since),
      db.from('email_log').select('id', { count: 'exact', head: true }).eq('kind', 'contact').gte('created_at', since),
    ]);
    if ((mine ?? 0) >= 5 || (all ?? 0) >= 60) return reply({ error: 'rate_limited' }, 429);

    const r = await sendOnce('contact', `${who}:${Date.now()}`, {
      to: ADMIN,
      replyTo: email,
      subject: `Μήνυμα από το site: ${name}${subject ? ` - ${subject}` : ''}`,
      html: layout(`<p><strong>${esc(name)}</strong> (${esc(email)})</p>${subject ? `<p><strong>${esc(subject)}</strong></p>` : ''}
        <p style="white-space:pre-wrap">${esc(message)}</p><p style="color:#888;font-size:13px">Πάτα «Απάντηση» για να απαντήσεις απευθείας.</p>`),
    });
    return r.error ? reply({ error: 'send_failed' }, 502) : reply({ ok: true });
  }

  /* Ειδοποιήσεις από τη βάση */
  if (!SYNC_SECRET || req.headers.get('x-sync-secret') !== SYNC_SECRET) return reply({ error: 'unauthorized' }, 401);
  const ref = String(body.ref || '');
  if (!ref) return reply({ error: 'ref required' }, 400);
  try {
    const mails = await build(kind, ref);
    const results = [];
    for (const m of mails) if (m.to) results.push(await sendOnce(kind, ref, m));
    return reply({ ok: true, kind, results });
  } catch (e) {
    console.error('send-email', kind, ref, e);
    return reply({ error: String(e) }, 500);
  }
});
