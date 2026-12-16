// gcal-sync: keeps Google Calendar and the database in step.
//  1. PUSH  approved lessons -> create / update / delete the Google event
//  2. PULL  my Google events -> external_busy (start/end only), so they block slots on the site
// Called by pg_cron every 5 minutes (header x-sync-secret) and by the admin page right after an approval (admin JWT).
// Deploy with: supabase functions deploy gcal-sync --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const GAS_URL = Deno.env.get('APPS_SCRIPT_URL')!;
const GAS_TOKEN = Deno.env.get('APPS_SCRIPT_TOKEN')!;
const SYNC_SECRET = Deno.env.get('SYNC_SECRET')!;

const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, x-sync-secret, apikey, x-client-info',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function gasOnce(action: string, payload: Record<string, unknown>) {
  const r = await fetch(GAS_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ action, token: GAS_TOKEN, payload }),
    signal: AbortSignal.timeout(25000),
  });
  const text = await r.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Apps Script returned non-JSON: ${text.slice(0, 160)}`);
  }
}

// Ξαναδοκιμάζει μέχρι 3 φορές (Apps Script πότε πότε γυρνάει σελίδα σφάλματος ή timeout)
async function gas(action: string, payload: Record<string, unknown> = {}) {
  let last: unknown;
  for (let i = 0; i < 3; i++) {
    try {
      return await gasOnce(action, payload);
    } catch (e) {
      last = e;
      await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
    }
  }
  throw last;
}

const norm = (t: unknown) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

async function authorized(req: Request): Promise<boolean> {
  if (SYNC_SECRET && req.headers.get('x-sync-secret') === SYNC_SECRET) return true;
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt) return false;
  const { data } = await db.auth.getUser(jwt);
  if (!data?.user) return false;
  const { data: p } = await db.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
  return p?.role === 'admin';
}

const eventTitle = (l: any) => (l.subject ? `${l.student_name} ${l.subject}` : l.student_name);
const eventNotes = (l: any) =>
  [l.student_email && `Email: ${l.student_email}`, l.student_phone && `Tel: ${l.student_phone}`, l.notes]
    .filter(Boolean).join('\n');
const gmailOnly = (e: string | null) => (e && /@(gmail|googlemail)\.com$/i.test(e.trim()) ? e.trim().toLowerCase() : null);
const same = (a: string | null, b: string) => !!a && new Date(a).getTime() === new Date(b).getTime();

async function run(): Promise<Response> {
  const stats = { created: 0, adopted: 0, updated: 0, moved: 0, cancelledFromGoogle: 0, deleted: 0, pulled: 0, errors: [] as string[] };

  try {
    // Τα Google events της περιοχής, μία φορά. Χρησιμεύουν για: (α) αλλαγές που έκανες στο Google,
    // (β) υιοθέτηση events που πέρασες με το χέρι, (γ) το PULL στο τέλος.
    const from = new Date(Date.now() - 15 * 24 * 3600e3); // 15 μέρες πίσω, για να φαίνεται το πρόσφατο παρελθόν
    const to = new Date(Date.now() + 270 * 24 * 3600e3);
    const res = await gas('getEvents', { timeMin: from.toISOString(), timeMax: to.toISOString() });
    if (!res.success || !Array.isArray(res.events)) throw new Error(`getEvents: ${res.error}`);
    const existing: any[] = res.events;
    const byId = new Map<string, any>();
    for (const e of existing) if (!byId.has(e.googleEventId)) byId.set(e.googleEventId, e);

    // ── PULL αλλαγών από το Google για τα δικά μας μαθήματα ──
    // Αν μετακίνησες ή έσβησες στο Google ένα μάθημα του site, το site ακολουθεί.
    // Αν άλλαξε και στο site από τον τελευταίο συγχρονισμό, κερδίζει το site (το PUSH παρακάτω το ξαναστέλνει).
    const { data: mine } = await db.from('lessons').select('*')
      .eq('status', 'approved').eq('purge', false).not('gcal_event_id', 'is', null)
      .gte('starts_at', from.toISOString()).lte('starts_at', to.toISOString());
    const gone: any[] = [];
    for (const l of mine ?? []) {
      const g = byId.get(l.gcal_event_id);
      const siteUnchanged = same(l.gcal_synced_start, l.starts_at) && same(l.gcal_synced_end, l.ends_at);
      if (!g) { if (siteUnchanged) gone.push(l); continue; }
      if (g.isAllDay || !siteUnchanged) continue;
      if (same(g.start, l.gcal_synced_start) && same(g.end, l.gcal_synced_end)) continue;
      const { error } = await db.from('lessons').update({
        starts_at: g.start, ends_at: g.end,
        gcal_synced_start: g.start, gcal_synced_end: g.end, gcal_synced_at: new Date().toISOString(),
      }).eq('id', l.id);
      if (error) stats.errors.push(`google-move ${l.id}: ${error.code === '23P01' ? 'συγκρούεται με άλλο μάθημα' : error.message}`);
      else stats.moved++;
    }
    // Δικλείδα: αν «εξαφανίστηκαν» ξαφνικά πολλά, κάτι πήγε στραβά στην ανάγνωση και δεν ακυρώνουμε τίποτα.
    if (gone.length > 3) {
      stats.errors.push(`safety: ${gone.length} μαθήματα λείπουν από το Google, δεν ακυρώθηκαν αυτόματα`);
    } else {
      for (const l of gone) {
        const { error } = await db.from('lessons').update({
          status: 'cancelled', gcal_event_id: null,
          notes: [l.notes, 'Ακυρώθηκε από το Google Calendar'].filter(Boolean).join('\n'),
        }).eq('id', l.id);
        if (error) stats.errors.push(`google-delete ${l.id}: ${error.message}`);
        else stats.cancelledFromGoogle++;
      }
    }

    // ── Οριστική διαγραφή (purge) από το admin ──
    const { data: toPurge } = await db.from('lessons').select('id, gcal_event_id').eq('purge', true);
    for (const l of toPurge ?? []) {
      try {
        if (l.gcal_event_id) {
          const r = await gas('deleteEvent', { googleEventId: l.gcal_event_id });
          if (!r.success && r.error !== 'Event not found') { stats.errors.push(`purge ${l.id}: ${r.error}`); continue; }
        }
        await db.from('lessons').delete().eq('id', l.id);
        stats.deleted++;
      } catch (e) { stats.errors.push(`purge ${l.id}: ${e}`); }
    }

    // ── PUSH: create ──
    const { data: toCreate } = await db.from('lessons').select('*')
      .eq('status', 'approved').eq('purge', false).is('gcal_event_id', null).order('starts_at');
    const { data: ownNow } = await db.from('lessons').select('gcal_event_id').not('gcal_event_id', 'is', null);
    const taken = new Set((ownNow ?? []).map((r: any) => r.gcal_event_id));
    for (const l of toCreate ?? []) {
      try {
        // υπάρχει ήδη event με ίδια ώρα και το όνομα του μαθητή; τότε το υιοθετούμε, δεν φτιάχνουμε δεύτερο
        const first = norm(l.student_name).split(/\s+/)[0];
        const twin = existing.find((e: any) => !e.isAllDay && !taken.has(e.googleEventId)
          && same(e.start, l.starts_at) && same(e.end, l.ends_at)
          && first && norm(e.title).includes(first));
        if (twin) {
          taken.add(twin.googleEventId);
          await db.from('lessons').update({
            gcal_event_id: twin.googleEventId, gcal_synced_at: new Date().toISOString(),
            gcal_synced_start: l.starts_at, gcal_synced_end: l.ends_at,
          }).eq('id', l.id);
          await db.from('external_busy').delete().eq('google_event_id', twin.googleEventId);
          stats.adopted++;
          continue;
        }
        const r = await gas('createEvent', {
          title: eventTitle(l), startTime: l.starts_at, endTime: l.ends_at, notes: eventNotes(l),
          guestEmail: gmailOnly(l.student_email),
        });
        if (r.success) {
          await db.from('lessons').update({
            gcal_event_id: r.googleEventId, gcal_synced_at: new Date().toISOString(),
            gcal_synced_start: l.starts_at, gcal_synced_end: l.ends_at,
          }).eq('id', l.id);
          taken.add(r.googleEventId);
          stats.created++;
        } else stats.errors.push(`create ${l.id}: ${r.error}`);
      } catch (e) {
        // ένα προβληματικό μάθημα δεν μπλοκάρει τα υπόλοιπα
        stats.errors.push(`create ${l.id}: ${e}`);
      }
    }

    // ── PUSH: update (time or text changed) ──
    const { data: synced } = await db.from('lessons').select('*')
      .eq('status', 'approved').not('gcal_event_id', 'is', null);
    for (const l of synced ?? []) {
      if (same(l.gcal_synced_start, l.starts_at) && same(l.gcal_synced_end, l.ends_at)) continue;
      try {
        const r = await gas('updateEvent', {
          googleEventId: l.gcal_event_id, title: eventTitle(l), notes: eventNotes(l),
          startTime: l.starts_at, endTime: l.ends_at,
        });
        if (r.success) {
          await db.from('lessons').update({
            gcal_synced_at: new Date().toISOString(), gcal_synced_start: l.starts_at, gcal_synced_end: l.ends_at,
          }).eq('id', l.id);
          stats.updated++;
        } else stats.errors.push(`update ${l.id}: ${r.error}`);
      } catch (e) { stats.errors.push(`update ${l.id}: ${e}`); }
    }

    // ── PUSH: delete (cancelled / rejected after being in Google) ──
    const { data: toDelete } = await db.from('lessons').select('id, gcal_event_id')
      .in('status', ['cancelled', 'rejected']).not('gcal_event_id', 'is', null);
    for (const l of toDelete ?? []) {
      try {
        const r = await gas('deleteEvent', { googleEventId: l.gcal_event_id });
        if (r.success || r.error === 'Event not found') {
          await db.from('lessons').update({ gcal_event_id: null }).eq('id', l.id);
          stats.deleted++;
        } else stats.errors.push(`delete ${l.id}: ${r.error}`);
      } catch (e) { stats.errors.push(`delete ${l.id}: ${e}`); }
    }

    // ── PULL: my Google events -> external_busy ──
    const { data: own } = await db.from('lessons').select('gcal_event_id').not('gcal_event_id', 'is', null);
    const ownIds = new Set((own ?? []).map((r: any) => r.gcal_event_id));
    const runStamp = new Date().toISOString();

    // Αυτοθεραπεία: αν υπάρχει στο Google event με ίδιο τίτλο και ώρα με εγκεκριμένο μάθημα
    // αλλά με άλλο id, είναι αντίγραφο (π.χ. από ταυτόχρονο sync) και το σβήνουμε.
    const { data: appr } = await db.from('lessons').select('student_name, subject, starts_at, ends_at')
      .eq('status', 'approved').not('gcal_event_id', 'is', null);
    const lessonKeys = new Set((appr ?? []).map((l: any) =>
      `${eventTitle(l).trim()}|${new Date(l.starts_at).getTime()}|${new Date(l.ends_at).getTime()}`));
    const dupes: string[] = [];

    // recurring events repeat the same id, so de-duplicate on id + start
    const extMap = new Map<string, any>();
    for (const e of existing) {
      if (e.isAllDay || ownIds.has(e.googleEventId)) continue;
      const key = `${String(e.title ?? '').trim()}|${new Date(e.start).getTime()}|${new Date(e.end).getTime()}`;
      if (lessonKeys.has(key)) { dupes.push(e.googleEventId); continue; }
      extMap.set(`${e.googleEventId}|${e.start}`, {
        google_event_id: e.googleEventId, starts_at: e.start, ends_at: e.end, title: e.title ?? null, seen_at: runStamp,
      });
    }
    const ext = [...extMap.values()];

    for (let i = 0; i < ext.length; i += 500) {
      const { error } = await db.from('external_busy')
        .upsert(ext.slice(i, i + 500), { onConflict: 'google_event_id,starts_at' });
      if (error) throw new Error(`upsert external_busy: ${error.message}`);
    }
    // anything in the window that was not refreshed this run has disappeared from Google
    await db.from('external_busy').delete()
      .lt('seen_at', runStamp).gte('starts_at', from.toISOString()).lte('starts_at', to.toISOString());
    // old rows are no longer needed
    await db.from('external_busy').delete().lt('ends_at', from.toISOString());
    stats.pulled = ext.length;

    for (const id of [...new Set(dupes)]) {
      const r = await gas('deleteEvent', { googleEventId: id });
      if (r.success || r.error === 'Event not found') {
        await db.from('external_busy').delete().eq('google_event_id', id);
        stats.deleted++;
      } else stats.errors.push(`dedupe ${id}: ${r.error}`);
    }
  } catch (e) {
    stats.errors.push(String(e));
    return reply({ ok: false, ...stats }, 500);
  }
  return reply({ ok: stats.errors.length === 0, ...stats });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!(await authorized(req))) return reply({ error: 'unauthorized' }, 401);

  // ένα sync τη φορά: ο δεύτερος καλών παραλείπεται και το πιάνει το cron σε λίγα λεπτά
  const { data: got } = await db.rpc('try_sync_lock', { seconds: 120 });
  if (!got) return reply({ ok: true, skipped: 'another sync is running', retry: true });
  try {
    return await run();
  } finally {
    await db.rpc('release_sync_lock');
  }
});
