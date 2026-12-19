// Κοινά για το build-kb.mjs (Ψηφιακή Γραμματεία) και το prerender.mjs (στατικές σελίδες για μηχανές αναζήτησης και AI):
// ποια data files αντιστοιχούν σε ποια σελίδα και πώς γίνονται απλό κείμενο.

// ── Ρυθμίσεις ανά αρχείο δεδομένων: ποιο export, ποια σελίδα του site αφορά ──
export const SOURCES = [
  { file: 'home_data', exp: 'homeData', url: '/', title: { el: 'Αρχική', en: 'Home' } },
  { file: 'about_data', exp: 'aboutData', url: '/about', title: { el: 'Σχετικά με εμένα', en: 'About me' } },
  { file: 'services_data', exp: 'servicesData', url: '/services', title: { el: 'Υπηρεσίες', en: 'Services' } },
  { file: 'subjects', exp: 'subjectsData', url: '/services/subjects', title: { el: 'Μαθήματα', en: 'Lessons' } },
  { file: 'schools_data', exp: 'schoolsData', url: '/services/schools', title: { el: 'Σχολές και εξετάσεις', en: 'Schools and exams' } },
  { file: 'loona_data', exp: 'loonaPageData', url: '/services/game-dev/loona', title: { el: 'Loona Lab', en: 'Loona Lab' } },
  { file: 'game_dev_data', exp: 'gameDevData', url: '/services/game-dev', title: { el: 'Game Dev & AI για παιδιά', en: 'Game Dev & AI for kids' } },
  { file: 'consulting_data', exp: 'consultingData', url: '/services/consulting', title: { el: 'Συμβουλευτική', en: 'Consulting' } },
  { file: 'repairs_data', exp: 'repairsData', url: '/services/repairs', title: { el: 'Επισκευές', en: 'Repairs' } },
  { file: 'contact_data', exp: 'contactData', url: '/contact', title: { el: 'Επικοινωνία', en: 'Contact' } },
  { file: 'map_data', exp: 'mapData', url: '/contact', title: { el: 'Περιοχές μαθημάτων', en: 'Lesson areas' } },
  { file: 'work_data', exp: 'workData', url: '/work', title: { el: 'Έργα', en: 'Work' } },
  { file: 'privacy_data', exp: 'privacyData', url: '/privacy', title: { el: 'Πολιτική απορρήτου', en: 'Privacy policy' } },
  { file: 'assistant_facts', exp: 'assistantFacts', url: null, title: { el: 'Βασικές πληροφορίες', en: 'Key facts' } },
];
export const SKIP_KEYS = new Set(['icon', 'key', 'image', 'img', 'src', 'coords', 'color', 'cta', 'ctaBanner', 'form', 'validation',
  'alerts', 'buttons', 'nav', 'eyebrow', 'updated', 'contactLead', 'placeholder', 'youtubeId', 'ctaPrimary', 'ctaSecondary',
  'allButton', 'inquireLabel', 'outputLabel', 'action', 'textParam', 'number', 'n', 'tag', 'id', 'dragHint', 'scene', 'nodes']);
const PLAIN_LABEL = new Set(['title', 'name', 'heading', 'text', 'description', 'subtitle', 'label', 'details', 'items', 'body']);

// ── Μετατροπή αντικειμένου σε μονάδες κειμένου ──
export function units(v, key) {
  if (v == null || typeof v === 'function') return [];
  if (typeof v === 'string') {
    const s = v.replace(/\s+/g, ' ').trim();
    if (!s) return [];
    return [key && !PLAIN_LABEL.has(key) && !/^\d+$/.test(key) ? `${key}: ${s}` : s];
  }
  if (typeof v === 'number' || typeof v === 'boolean') return [];
  if (Array.isArray(v)) return v.flatMap((x) => {
    const u = units(x);
    if (typeof x === 'object' && x && u.length > 1) return [u.join('. ')];   // ένα στοιχείο λίστας = μία μονάδα
    return u;
  });
  if ('question' in v && 'answer' in v) return [`${v.question} ${v.answer}`.replace(/\s+/g, ' ').trim()];
  const out = [];
  for (const [k, val] of Object.entries(v)) {
    if (SKIP_KEYS.has(k)) continue;
    out.push(...units(val, k));
  }
  return out;
}

