// Κοινά βοηθητικά της διαχείρισης
export const fmt = (iso) =>
  new Date(iso).toLocaleString('el-GR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const fmtTime = (iso) => new Date(iso).toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const OVERLAP_MSG = 'Η ώρα συγκρούεται με άλλο κλεισμένο μάθημα.';
export const errText = (error) => (error?.code === '23P01' ? OVERLAP_MSG : error?.message || 'Άγνωστο σφάλμα');
export const STATUS_EL = { approved: 'Εγκεκριμένο', booked: 'Άμεση κράτηση', pending: 'Αίτημα', rejected: 'Απορρίφθηκε', cancelled: 'Ακυρώθηκε' };

// Τοπική ημερομηνία/ώρα για τα πεδία <input type="date"> και <input type="time">
const pad = (n) => String(n).padStart(2, '0');
export const toDateInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toTimeInput = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const fromInputs = (date, time) => new Date(`${date}T${time || '00:00'}:00`);

export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const minutesBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 60000);

// Τίτλος όπως γράφεται και στο Google Calendar
export const lessonTitle = (l) => (l.subject ? `${l.student_name} ${l.subject}` : l.student_name);
