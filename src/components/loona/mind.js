/* «Mind Reader»: το AI μαντεύει ζώο με ερωτήσεις ναι/όχι. Αληθινή μέθοδος (Bayes): κρατά μια πιθανότητα για κάθε ζώο,
   διαλέγει κάθε φορά την ερώτηση που αναμένεται να ξεδιαλύνει τα περισσότερα, και αντέχει μια λάθος απάντηση.
   Γνώση: 1 ναι, 0 όχι, .5 μερικές φορές ή «εξαρτάται». */

export const QUESTIONS = [
  ['legs4', 'Does it have four legs?', 'Έχει τέσσερα πόδια;'],
  ['many', 'Does it have more than four legs?', 'Έχει πάνω από τέσσερα πόδια;'],
  ['wings', 'Does it have wings?', 'Έχει φτερά;'],
  ['fly', 'Can it fly?', 'Μπορεί να πετάξει;'],
  ['farm', 'Does it live on a farm?', 'Ζει σε φάρμα;'],
  ['sea', 'Does it live in the sea?', 'Ζει στη θάλασσα;'],
  ['pet', 'Is it a common pet?', 'Το έχουν πολλοί στο σπίτι τους;'],
  ['big', 'Is it bigger than you?', 'Είναι πιο μεγάλο από εσένα;'],
  ['car', 'Is it heavier than a car?', 'Είναι πιο βαρύ από ένα αυτοκίνητο;'],
  ['hunt', 'Does it eat other animals?', 'Τρώει άλλα ζώα;'],
  ['tail', 'Does it have a long tail?', 'Έχει μακριά ουρά;'],
  ['bw', 'Is it black and white?', 'Είναι ασπρόμαυρο;'],
  ['stripes', 'Does it have stripes?', 'Έχει ρίγες;'],
  ['neck', 'Does it have a very long neck?', 'Έχει πολύ μακρύ λαιμό;'],
  ['fur', 'Does it have fur?', 'Έχει τρίχωμα;'],
  ['eggs', 'Does it lay eggs?', 'Γεννάει αυγά;'],
  ['night', 'Is it awake at night?', 'Είναι ξύπνιο τη νύχτα;'],
  ['jump', 'Can it jump very well?', 'Πηδάει πολύ καλά;'],
  ['climb', 'Can it climb trees?', 'Σκαρφαλώνει σε δέντρα;'],
  ['milk', 'Do we drink its milk?', 'Πίνουμε το γάλα του;'],
  ['danger', 'Is it dangerous to people?', 'Είναι επικίνδυνο για τον άνθρωπο;'],
  ['shell', 'Does it have a shell?', 'Έχει καβούκι;'],
].map(([id, en, el]) => ({ id, en, el }));

// όνομα, emoji, ελληνικά, «ναι», «μερικές φορές»· όλα τα άλλα είναι «όχι»
const RAW = [
  ['dog', '🐶', 'σκύλος', 'legs4 pet fur hunt', 'farm tail bw jump big danger night'],
  ['cat', '🐱', 'γάτα', 'legs4 pet fur tail climb jump hunt', 'farm bw stripes night'],
  ['cow', '🐮', 'αγελάδα', 'legs4 farm big tail fur milk', 'bw danger car'],
  ['horse', '🐴', 'άλογο', 'legs4 farm big tail fur', 'jump pet bw milk'],
  ['pig', '🐷', 'γουρούνι', 'legs4 farm', 'big fur hunt pet bw'],
  ['sheep', '🐑', 'πρόβατο', 'legs4 farm fur milk', 'bw jump tail'],
  ['rabbit', '🐰', 'κουνέλι', 'legs4 pet fur jump', 'farm night bw'],
  ['mouse', '🐭', 'ποντίκι', 'legs4 fur tail night', 'pet farm climb hunt jump'],
  ['lion', '🦁', 'λιοντάρι', 'legs4 big hunt tail fur danger', 'night climb jump'],
  ['tiger', '🐯', 'τίγρης', 'legs4 big hunt tail stripes fur danger', 'night climb jump'],
  ['elephant', '🐘', 'ελέφαντας', 'legs4 big car', 'danger tail night'],
  ['giraffe', '🦒', 'καμηλοπάρδαλη', 'legs4 big neck fur tail', 'car'],
  ['zebra', '🦓', 'ζέβρα', 'legs4 big bw stripes fur', 'tail danger'],
  ['monkey', '🐵', 'μαϊμού', 'fur tail climb jump', 'legs4 hunt danger'],
  ['bear', '🐻', 'αρκούδα', 'legs4 big fur climb danger', 'hunt night'],
  ['panda', '🐼', 'πάντα', 'legs4 fur bw climb', 'big danger night'],
  ['crocodile', '🐊', 'κροκόδειλος', 'legs4 big hunt tail eggs danger', 'night sea'],
  ['snake', '🐍', 'φίδι', 'hunt', 'eggs danger night climb stripes big sea pet tail'],
  ['turtle', '🐢', 'χελώνα', 'legs4 eggs shell', 'sea pet hunt'],
  ['frog', '🐸', 'βάτραχος', 'legs4 eggs jump hunt', 'night climb pet'],
  ['shark', '🦈', 'καρχαρίας', 'sea big hunt danger', 'eggs car tail night'],
  ['whale', '🐳', 'φάλαινα', 'sea big car hunt', 'bw jump tail'],
  ['dolphin', '🐬', 'δελφίνι', 'sea big hunt jump', 'tail'],
  ['octopus', '🐙', 'χταπόδι', 'sea eggs hunt many', 'night'],
  ['penguin', '🐧', 'πιγκουίνος', 'wings bw eggs hunt', 'sea'],
  ['owl', '🦉', 'κουκουβάγια', 'wings fly eggs hunt night', ''],
  ['duck', '🦆', 'πάπια', 'wings fly eggs', 'farm hunt sea'],
  ['chicken', '🐔', 'κότα', 'wings farm eggs', 'fly pet hunt'],
  ['bee', '🐝', 'μέλισσα', 'many wings fly stripes eggs', 'farm fur danger'],
  ['butterfly', '🦋', 'πεταλούδα', 'many wings fly eggs', 'stripes'],
  ['spider', '🕷️', 'αράχνη', 'many eggs hunt climb', 'night danger stripes fur jump'],
  ['bat', '🦇', 'νυχτερίδα', 'wings fly fur night', 'hunt'],
];
export const ANIMALS = RAW.map(([id, emoji, el, yes, some]) => {
  const k = {}; QUESTIONS.forEach((q) => { k[q.id] = 0; });
  yes.split(' ').forEach((q) => { if (q) k[q] = 1; });
  some.split(' ').forEach((q) => { if (q) k[q] = 0.5; });
  return { id, emoji, en: id, el, k };
});
export const withArticle = (w) => `${/^[aeiou]/.test(w) ? 'an' : 'a'} ${w}`;

/* Σωστή σύντομη απάντηση στα αγγλικά: «Does it...» -> «Yes, it does.» */
export const shortAnswer = (q, yes) => {
  const verb = q.split(' ')[0]; const who = verb === 'Do' ? 'we' : 'it';
  const no = { Does: "doesn't", Do: "don't", Can: "can't", Is: "isn't" }[verb];
  return yes ? `Yes, ${who} ${verb.toLowerCase()}.` : `No, ${who} ${no}.`;
};

const NOISE = 0.06; // πόσο πιθανό είναι να πατήθηκε λάθος κουμπί
const pYes = (v) => (v >= 0.75 ? 1 - NOISE : v <= 0.25 ? NOISE : 0.5);
const norm = (p) => { const s = p.reduce((a, b) => a + b, 0) || 1; return p.map((q) => q / s); };
const entropy = (p) => -p.reduce((a, q) => a + (q > 0 ? q * Math.log2(q) : 0), 0);

export const freshMind = () => ANIMALS.map(() => 1 / ANIMALS.length);
/* answer: 1 ναι, 0 όχι, .5 μερικές φορές */
export const learnAnswer = (p, know, qid, answer) => norm(p.map((q, i) => {
  const v = know[i][qid]; const y = pYes(v);
  return q * (answer === 1 ? y : answer === 0 ? 1 - y : v > 0.25 && v < 0.75 ? 0.8 : 0.3);
}));
export const gain = (p, know, qid) => {
  let y = 0; p.forEach((q, i) => { y += q * pYes(know[i][qid]); });
  return entropy(p) - y * entropy(learnAnswer(p, know, qid, 1)) - (1 - y) * entropy(learnAnswer(p, know, qid, 0));
};
/* Η καλύτερη επόμενη ερώτηση. Λίγη τύχη ανάμεσα στις σχεδόν ισάξιες, για να μην είναι κάθε παρτίδα ίδια. */
export const nextQuestion = (p, know, asked, rnd = Math.random) => {
  const list = QUESTIONS.filter((q) => !asked.includes(q.id)).map((q) => ({ q, g: gain(p, know, q.id) })).sort((a, b) => b.g - a.g);
  if (!list.length || list[0].g < 0.02) return null;
  const near = list.filter((x) => x.g > list[0].g * 0.93).slice(0, 3);
  return near[Math.floor(rnd() * near.length)].q;
};
export const topOf = (p) => { let b = 0; p.forEach((q, i) => { if (q > p[b]) b = i; }); return b; };

/* Ο ντετέκτιβ (το παιδί ρωτά): ποια ζώα ταιριάζουν ακόμη με την απάντηση */
export const fits = (v, answer) => (answer === 1 ? v >= 0.5 : answer === 0 ? v <= 0.5 : v === 0.5);
export const answerOf = (animal, qid) => animal.k[qid];
/* Πόσα ζώα περιμένουμε να φύγουν με αυτή την ερώτηση, κατά μέσο όρο */
export const expectedOut = (left, qid) => {
  let sum = 0; left.forEach((a) => { sum += left.filter((b) => !fits(b.k[qid], a.k[qid])).length; });
  return sum / (left.length || 1);
};
