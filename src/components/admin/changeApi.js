import { supabase } from '../../supabase';
import { errText } from './adminUtils';

/* Αιτήματα αλλαγής ώρας από μαθητές (πίνακας lesson_changes, 014_lesson_changes.sql). */

// Τα αιτήματα που περιμένουν, μαζί με το μάθημα. Αν το SQL δεν έχει τρέξει ακόμα, επιστρέφει [] χωρίς σφάλμα.
export const fetchPendingChanges = async () => {
  const { data, error } = await supabase
    .from('lesson_changes')
    .select('*, lesson:lessons(id, student_name, student_email, subject, starts_at, ends_at, status)')
    .eq('status', 'pending')
    .order('new_starts_at');
  if (error) return [];
  return (data || []).filter((c) => c.lesson);
};

export const decideChange = async (change, accept, note) => {
  const { error } = await supabase.rpc('decide_lesson_change', { p_change: change.id, p_accept: accept, p_note: note || null });
  if (!error) return { ok: true };
  if (/lesson_gone/.test(error.message || '')) return { ok: false, msg: 'Το μάθημα δεν υπάρχει πια (ακυρώθηκε).' };
  if (/not_found/.test(error.message || '')) return { ok: false, msg: 'Το αίτημα δεν περιμένει πια (το απέσυρε ο μαθητής;).' };
  return { ok: false, msg: errText(error) };
};

