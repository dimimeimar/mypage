// Στατικές σελίδες για μηχανές αναζήτησης και AI (ChatGPT, Claude, Perplexity κ.λπ.).
//
// Το site είναι React (SPA): χωρίς JavaScript το index.html είναι άδειο. Η Google εκτελεί JavaScript,
// τα περισσότερα AI bots όμως ΟΧΙ, οπότε έβλεπαν μια κενή σελίδα. Αυτό το script τρέχει μετά το
// `vite build` (μέσα στο `npm run build`) και γράφει, για κάθε σελίδα του seo_data.js:
//   dist/<σελίδα>.html  με σωστό title/description και το κείμενο της σελίδας (αγγλικά και ελληνικά)
//   dist/llms.txt        σύντομος οδηγός του site για AI εργαλεία
//   dist/llms-full.txt   όλο το κείμενο του site σε απλή μορφή
//   dist/app-shell.html  το αρχικό κέλυφος, για όλες τις άλλες διαδρομές (/admin, /my-lessons κ.λπ.)
//
// Όταν φορτώσει το React, το στατικό κείμενο αντικαθίσταται από την κανονική σελίδα.
// Για τον επισκέπτη δεν φαίνεται (κρυμμένο για 2 δευτερόλεπτα, όσο φορτώνει η εφαρμογή).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { SOURCES, SKIP_KEYS, units } from './site-text.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const SITE = 'https://meimaridistutor.com';
const LANGS = ['en', 'el'];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const shellPath = path.join(dist, 'index.html');
if (!fs.existsSync(shellPath)) { console.error('Δεν υπάρχει dist/index.html. Τρέξε πρώτα vite build.'); process.exit(1); }
// Αν το script ξανατρέξει πάνω σε ήδη επεξεργασμένο dist, ξεκινά από το καθαρό κέλυφος
const shellFile = path.join(dist, 'app-shell.html');
const shell = fs.existsSync(shellFile) && fs.readFileSync(shellPath, 'utf8').includes('data-prerender')
  ? fs.readFileSync(shellFile, 'utf8')
  : fs.readFileSync(shellPath, 'utf8');
fs.writeFileSync(shellFile, shell);

const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } });
const load = async (file, exp) => (await vite.ssrLoadModule(`/src/data/${file}.js`))[exp];

let seo, facts, gameDev, routesMod;
const pageData = new Map(); // url -> [{ title, data }]
try {
  seo = await load('seo_data', 'seoData');
  facts = await load('assistant_facts', 'assistantFacts');
  gameDev = await load('game_dev_data', 'gameDevData');
  routesMod = await vite.ssrLoadModule('/src/constants/routes.js');
  for (const s of SOURCES) {
    if (!s.url) continue;
    const data = await load(s.file, s.exp).catch(() => null);
    if (!data) { console.warn(`παράλειψη ${s.file}`); continue; }
    if (!pageData.has(s.url)) pageData.set(s.url, []);
    pageData.get(s.url).push({ title: s.title, data });
  }
} finally { await vite.close(); }

const { CONTACT_INFO } = routesMod;
const pages = Object.entries(seo).filter(([, v]) => v.path).map(([key, v]) => ({ key, ...v }));

// Κείμενο μιας σελίδας σε μία γλώσσα: ενότητες με τίτλο και παραγράφους
function sectionsFor(url, lang) {
  const out = [];
  for (const { title, data } of pageData.get(url) || []) {
    const d = data[lang];
    if (!d) continue;
    const paras = [];
    for (const [k, v] of Object.entries(d)) {
      if (SKIP_KEYS.has(k)) continue;
      paras.push(...units(v, k).map((p) => p.replace(/^[a-z][A-Za-z]*: /, '')));
    }
    // Διπλότυπα (π.χ. ίδιος τίτλος σε hero και SEO) έξω
    const seen = new Set();
    out.push({ title: title[lang], paras: paras.filter((p) => p.length > 2 && !seen.has(p) && seen.add(p)) });
  }
  return out;
}

// Χωρίς τις οδηγίες που αφορούν μόνο την ίδια τη Γραμματεία
const factLines = (lang) => Object.values(facts[lang] || {}).flat().filter((f) => !/Digital Assistant|Ψηφιακή Γραμματεία/.test(f));

const navHtml = (lang) => `<nav aria-label="${lang === 'el' ? 'Σελίδες' : 'Pages'}"><ul>${pages
  .map((p) => `<li><a href="${p.path}${lang === 'el' ? `${p.path.includes('?') ? '&' : '?'}lang=el` : ''}">${esc(p[lang].title.split('|')[0].trim())}</a></li>`)
  .join('')}</ul></nav>`;

const contactHtml = (lang) => `<p>${lang === 'el' ? 'Επικοινωνία' : 'Contact'}: <a href="mailto:${CONTACT_INFO.EMAIL}">${CONTACT_INFO.EMAIL}</a>, ${lang === 'el' ? 'τηλέφωνο / WhatsApp / Viber' : 'phone / WhatsApp / Viber'} <a href="tel:${CONTACT_INFO.PHONE.replace(/\s/g, '')}">${esc(CONTACT_INFO.PHONE)}</a>. ${lang === 'el' ? 'Θεσσαλονίκη και online.' : 'Thessaloniki and online, worldwide.'}</p>`;

function bodyFor(page) {
  return LANGS.map((lang) => {
    const meta = page[lang];
    const secs = sectionsFor(page.path, lang);
    const withFacts = page.path === '/' || page.path === '/about';
    return `<article lang="${lang}">
<h1>${esc(meta.title)}</h1>
<p>${esc(meta.description)}</p>
${secs.map((s) => `<section><h2>${esc(s.title)}</h2>\n${s.paras.map((p) => `<p>${esc(p)}</p>`).join('\n')}</section>`).join('\n')}
${withFacts ? `<section><h2>${lang === 'el' ? 'Βασικές πληροφορίες' : 'Key facts'}</h2>\n${factLines(lang).map((f) => `<p>${esc(f)}</p>`).join('\n')}</section>` : ''}
${contactHtml(lang)}
${navHtml(lang)}
</article>`;
  }).join('\n');
}

// Επιπλέον structured data ανά σελίδα (το γενικό EducationalOrganization είναι ήδη στο index.html)
function jsonLdFor(page) {
  if (page.key !== 'gamedev') return '';
  const blocks = LANGS.map((lang) => ({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: lang,
    mainEntity: gameDev[lang].faq.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  }));
  blocks.push({
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: gameDev.en.hero.title,
    description: gameDev.en.hero.subtitle,
    url: `${SITE}${page.path}`,
    inLanguage: ['en', 'el'],
    educationalLevel: 'Beginner',
    audience: { '@type': 'EducationalAudience', educationalRole: 'student', audienceType: 'Children and teenagers' },
    teaches: ['Roblox Studio', 'Luau', 'Unity', 'C#', 'Godot', 'GDScript', 'Blender', '3D modelling', 'AI-assisted game development'],
    provider: { '@type': 'Person', name: 'Dimitris Meimaridis', url: SITE },
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: ['online', 'onsite'], location: 'Thessaloniki, Greece' },
  });
  // Τα FAQ τα ξαναγράφει η GameDevPage στη σωστή γλώσσα, οπότε τα στατικά φεύγουν όταν φορτώσει η εφαρμογή (data-static-seo)
  return blocks.map((b) => `<script type="application/ld+json" ${b['@type'] === 'FAQPage' ? 'data-static-seo' : 'data-prerender'}>${JSON.stringify(b).replace(/</g, '\\u003c')}</script>`).join('\n');
}

// Κρυμμένο για 2s: αν φορτώσει το React το αντικαθιστά, αλλιώς (χωρίς JavaScript) εμφανίζεται
const STYLE = `<style data-prerender>
#root>.pre{max-width:46rem;margin:0 auto;padding:2rem 1.25rem;font:16px/1.65 system-ui,sans-serif;animation:pre-in 0s linear 2s both}
#root>.pre article+article{margin-top:3rem;padding-top:2rem;border-top:1px solid #ccc}
@keyframes pre-in{from{visibility:hidden}to{visibility:visible}}
</style>`;

function renderPage(page) {
  const en = page.en;
  let html = shell;
  // Τα tags έχουν data-static-seo: το src/main.jsx τα αφαιρεί όταν φορτώσει η εφαρμογή (το SEO.jsx γράφει τα δικά του)
  html = html.replace(/<title[^>]*>[\s\S]*?<\/title>/, `<title data-static-seo>${esc(en.title)}</title>`);
  const metas = [
    ['name', 'description', en.description],
    ['property', 'og:title', en.title],
    ['property', 'og:description', en.description],
    ['property', 'og:url', `${SITE}${page.path}`],
    ['name', 'twitter:title', en.title],
    ['name', 'twitter:description', en.description],
  ];
  for (const [attr, name, content] of metas) {
    const re = new RegExp(`<meta\\s+(?:data-static-seo\\s+)?${attr}="${name}"[\\s\\S]*?>`);
    const tag = `<meta data-static-seo ${attr}="${name}" content="${esc(content)}">`;
    html = re.test(html) ? html.replace(re, tag) : html.replace('</head>', `  ${tag}\n</head>`);
  }
  html = html.replace('</head>', `${STYLE}\n${jsonLdFor(page)}\n</head>`);
  html = html.replace(/<div id="root"><\/div>/, `<div id="root"><div class="pre" data-prerender>\n${bodyFor(page)}\n</div></div>`);
  if (!html.includes('data-prerender>')) throw new Error('Δεν βρέθηκε <div id="root"></div> στο index.html');
  return html;
}

for (const page of pages) {
  const file = page.path === '/' ? 'index.html' : `${page.path.slice(1)}.html`;
  const out = path.join(dist, file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, renderPage(page));
}

// ── llms.txt (https://llmstxt.org): περίληψη και σύνδεσμοι για AI εργαλεία ──
const llms = [
  '# Dimitris Meimaridis - Private Tutoring (meimaridistutor.com)',
  '',
  '> Private tutor in Thessaloniki, Greece, teaching online worldwide and in person: Computer Science and programming (Java, Python, C++, C#, JavaScript, SQL, web, Android), Mathematics and Physics, university and international exam preparation, career change into tech, and Game Development & AI for kids and teens (Roblox Studio, Unity, Godot, Blender). Lessons in English or Greek.',
  '',
  ...factLines('en').map((f) => `- ${f}`),
  '',
  '## Pages',
  '',
  ...pages.filter((p) => p.key !== 'privacy').map((p) => `- [${p.en.title.split('|')[0].trim()}](${SITE}${p.path}): ${p.en.description}`),
  '',
  '## Greek versions (Ελληνικά)',
  '',
  ...pages.filter((p) => p.key !== 'privacy').map((p) => `- [${p.el.title.split('|')[0].trim()}](${SITE}${p.path}?lang=el): ${p.el.description}`),
  '',
  '## Optional',
  '',
  `- [Full text of the site](${SITE}/llms-full.txt)`,
  `- [Privacy policy](${SITE}/privacy)`,
  '',
].join('\n');
fs.writeFileSync(path.join(dist, 'llms.txt'), llms);

const full = [`# meimaridistutor.com: full text`, ''];
for (const lang of LANGS) {
  full.push(`# ${lang === 'en' ? 'English' : 'Ελληνικά'}`, '');
  full.push(`## ${lang === 'en' ? 'Key facts' : 'Βασικές πληροφορίες'}`, '', ...factLines(lang).map((f) => `- ${f}`), '');
  for (const p of pages) {
    const url = `${SITE}${p.path}${lang === 'el' ? '?lang=el' : ''}`;
    full.push(`## ${p[lang].title} (${url})`, '', p[lang].description, '');
    for (const s of sectionsFor(p.path, lang)) full.push(`### ${s.title}`, '', ...s.paras.map((x) => `- ${x}`), '');
  }
}
fs.writeFileSync(path.join(dist, 'llms-full.txt'), full.join('\n'));

console.log(`Prerender: ${pages.length} σελίδες, llms.txt, llms-full.txt, app-shell.html`);
