/* Ήχοι του ρομπότ, φτιαγμένοι επί τόπου με WebAudio (κανένα αρχείο ήχου). Το «πες» μιλάει με τη φωνή της συσκευής. */
let ctx = null;
let muted = false;
try { muted = localStorage.getItem('loona-muted') === '1'; } catch { /* χωρίς αποθήκευση */ }

const ac = () => {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
};
const tone = (f0, f1, at, dur, type = 'sine', vol = 0.16) => {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
};
const notes = (list, step, type, vol) => list.forEach((f, i) => f && tone(f, f, i * step, step * 0.92, type, vol));

const FX = {
  BARK() { [0, 0.27].forEach((t) => { tone(520, 170, t, 0.15, 'sawtooth', 0.12); tone(780, 250, t, 0.11, 'square', 0.05); }); },
  HAPPY() { notes([523, 659, 784, 1047], 0.1, 'triangle', 0.18); },
  MUSIC() { notes([392, 523, 659, 523, 698, 659, 587, 523, 659, 784, 1047, 784], 0.19, 'square', 0.055); notes([131, 0, 196, 0, 175, 0, 196, 0, 131, 0, 131, 0], 0.19, 'triangle', 0.2); },
  SNORE() { tone(85, 60, 0, 0.6, 'sawtooth', 0.09); tone(300, 520, 0.68, 0.4, 'sine', 0.05); },
  DANCE() { const m = [523, 0, 659, 659, 784, 0, 659, 523, 587, 0, 698, 698, 880, 784, 698, 587]; notes(m, 0.18, 'square', 0.05); for (let i = 0; i < 8; i += 1) tone(150, 45, i * 0.36, 0.15, 'sine', 0.3); },
  bump() { tone(170, 55, 0, 0.2, 'triangle', 0.3); },
  collect() { notes([880, 1319], 0.085, 'triangle', 0.17); },
  win() { notes([523, 659, 784, 1047, 784, 1047, 1319], 0.12, 'triangle', 0.2); notes([262, 330, 392, 523], 0.21, 'square', 0.04); },
  touch() { tone(620, 980, 0, 0.14, 'sine', 0.12); tone(820, 1240, 0.13, 0.17, 'sine', 0.1); },
  pop() { tone(420, 1500, 0, 0.09, 'sine', 0.22); tone(1500, 900, 0.07, 0.08, 'triangle', 0.1); },
  wrong() { tone(300, 190, 0, 0.22, 'square', 0.06); },
  flip() { tone(700, 350, 0, 0.05, 'triangle', 0.08); },
  click() { tone(900, 700, 0, 0.05, 'square', 0.05); },
};

/* Φωνή: ψιλή, σαν μικρού κοριτσιού. Κάθε συσκευή έχει άλλες φωνές και η πρώτη της λίστας είναι συχνά αντρική
   (David, Στέφανος), οπότε διαλέγουμε: παιδική, μετά γυναικεία της συσκευής, μετά γυναικεία online, τελευταία αντρική. */
const KID = /\b(ana|maisie|ivy|kid|child|girl)\b/i;
const HER = /female|zira|aria|jenny|michelle|emma|ava|hazel|susan|sonia|libby|samantha|karen|moira|tessa|fiona|victoria|allison|catherine|heera|melina|athina|google (us english|ελληνικά|greek)|αθηνά|μελίνα/i;
const HIM = /\bmale\b|david|mark|guy|george|james|ryan|christopher|eric|roger|steffan|andrew|brian|daniel|alex|fred|stefanos|nestoras|στέφανος|νέστορας/i;
const rate = (v) => (KID.test(v.name) ? 6 : HER.test(v.name) ? 4 : HIM.test(v.name) ? 0 : 2) + (v.localService ? 1 : 0);
export const pickVoice = (voices, lang) => voices
  .filter((v) => v.lang.toLowerCase().startsWith(lang))
  .sort((p, q) => rate(q) - rate(p))[0] || null;
// οι φωνές φορτώνουν με καθυστέρηση: τις ζητάμε από νωρίς, ώστε η πρώτη κουβέντα να βγει ήδη σωστά
try { window.speechSynthesis?.getVoices(); } catch { /* χωρίς φωνή */ }

// data: κείμενο ή { text, rate } (πιο αργά όταν το παιδί πρέπει να καταλάβει αγγλικά)
const say = (data) => {
  const text = typeof data === 'object' ? data?.text : data;
  const s = window.speechSynthesis; if (!s || !text) return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(String(text).slice(0, 120));
  u.lang = /[Ͱ-Ͽἀ-῿]/.test(text) ? 'el-GR' : 'en-US';
  const v = pickVoice(s.getVoices(), u.lang.slice(0, 2));
  if (v) { u.voice = v; u.lang = v.lang; }
  u.pitch = v && KID.test(v.name) ? 1.35 : 2; u.rate = data?.rate || 1.08;
  s.speak(u);
};

export const playFx = (name, data) => {
  if (muted) return;
  try {
    if (name === 'say') say(data);
    else if (name === 'sound') FX[data]?.();
    else if (name === 'trick') { if (data === 'DANCE') FX.DANCE(); } else FX[name]?.();
  } catch { /* ο ήχος δεν είναι ποτέ λόγος να σταματήσει το παιχνίδι */ }
};
export const isMuted = () => muted;
export const setMuted = (m) => {
  muted = m;
  if (m) window.speechSynthesis?.cancel();
  try { localStorage.setItem('loona-muted', m ? '1' : '0'); } catch { /* δεν κρατιέται */ }
};
