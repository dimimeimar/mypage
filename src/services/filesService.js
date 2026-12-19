import { supabase } from '../supabase';

/* Αρχεία μαθητών (019_student_files.sql). Τα όρια ελέγχονται στη βάση· εδώ τα ίδια, για άμεσο μήνυμα. */

export const BUCKET = 'student-files';
export const STUDENT_MAX = 20 * 1024 * 1024;
export const ADMIN_MAX = 25 * 1024 * 1024;
export const STUDENT_QUOTA = 150 * 1024 * 1024;
export const DAILY_LIMIT = 15;
export const EXTENSIONS = [
  'pdf', 'doc', 'docx', 'odt', 'rtf', 'txt', 'md', 'csv', 'xls', 'xlsx', 'ods', 'ppt', 'pptx', 'odp',
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'heic',
  'zip', 'rar', '7z',
  'py', 'java', 'c', 'h', 'cpp', 'hpp', 'cs', 'js', 'jsx', 'ts', 'json', 'sql', 'ipynb', 'vhd', 'vhdl', 'lua', 'gd', 'xml', 'yaml', 'yml',
];
export const ACCEPT = EXTENSIONS.map((e) => `.${e}`).join(',');

export const extOk = (name) => EXTENSIONS.includes((name.match(/\.([A-Za-z0-9]{1,8})$/)?.[1] || '').toLowerCase());
export const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.0', '')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

// Κωδικός σφάλματος της βάσης (file_type, file_too_large, daily_limit, quota) ή 'error'
const code = (error) => (error?.message?.match(/file_type|file_too_large|daily_limit|quota/) || ['error'])[0];

export async function listFiles(studentId) {
  let q = supabase.from('student_files')
    .select('id, student_id, path, file_name, size_bytes, note, from_admin, seen_at, created_at')
    .eq('uploaded', true)
    .order('created_at', { ascending: false })
    .limit(300);
  if (studentId) q = q.eq('student_id', studentId);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

/* Ανεβάζει αρχεία. studentIds: μόνο ο admin (σε έναν ή πολλούς μαθητές). onStep(i, name): πρόοδος.
   Επιστρέφει { ok: [όνομα], failed: [{ name, reason }] }. */
export async function uploadFiles({ files, studentIds = [null], note = '', admin = false, onStep }) {
  const batch = crypto.randomUUID();
  const ok = [];
  const failed = [];
  const max = admin ? ADMIN_MAX : STUDENT_MAX;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    onStep?.(i, file.name);
    if (!extOk(file.name)) { failed.push({ name: file.name, reason: 'file_type' }); continue; }
    if (file.size > max) { failed.push({ name: file.name, reason: 'file_too_large' }); continue; }
    if (!file.size) { failed.push({ name: file.name, reason: 'empty' }); continue; }

    let firstPath = null;
    let fileOk = true;
    for (const sid of studentIds) {
      const { data, error } = await supabase.rpc('begin_file_upload', {
        p_student: sid, p_name: file.name, p_size: file.size, p_mime: file.type || null, p_note: note || null, p_batch: batch,
      });
      if (error || !data?.[0]) { failed.push({ name: file.name, reason: code(error) }); fileOk = false; break; }
      const { id, path } = data[0];
      // Το ίδιο αρχείο σε πολλούς μαθητές: ανεβαίνει μία φορά και αντιγράφεται
      const up = firstPath
        ? await supabase.storage.from(BUCKET).copy(firstPath, path)
        : await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
      if (up.error) {
        await supabase.rpc('delete_student_file', { p_id: id }); // το μισό ανέβασμα δεν μένει στη λίστα
        failed.push({ name: file.name, reason: /size|large|413/i.test(up.error.message || '') ? 'file_too_large' : 'error' });
        fileOk = false;
        break;
      }
      firstPath = firstPath || path;
      const fin = await supabase.rpc('finish_file_upload', { p_id: id });
      if (fin.error) { failed.push({ name: file.name, reason: 'error' }); fileOk = false; break; }
    }
    if (fileOk) ok.push(file.name);
  }
  if (ok.length) await supabase.rpc('files_done', { p_batch: batch });
  return { ok, failed };
}

export async function downloadFile(file, { markSeen = false } = {}) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(file.path, 120, { download: file.file_name });
  if (error) throw error;
  if (markSeen && file.from_admin && !file.seen_at) supabase.rpc('mark_file_seen', { p_id: file.id }).then(() => {});
  window.location.assign(data.signedUrl);
}

export async function deleteFile(file) {
  const { error } = await supabase.storage.from(BUCKET).remove([file.path]);
  if (error) throw error;
  const r = await supabase.rpc('delete_student_file', { p_id: file.id });
  if (r.error) throw r.error;
}
