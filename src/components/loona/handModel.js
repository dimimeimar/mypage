/* Το AI που εκπαιδεύουν τα παιδιά: k πλησιέστεροι γείτονες (k-NN) πάνω στα 21 σημεία του χεριού.
   Αληθινή μηχανική μάθηση, αρκετά απλή ώστε να εξηγείται: «σε ποια παραδείγματα μοιάζει περισσότερο;». */

const K = 5;
export const MAX_SAMPLES = 90;     // ανά εντολή
export const GOOD_SAMPLES = 25;    // από εδώ και πάνω «ξέρει αρκετά»
const FAR = 0.2;                   // πιο μακριά από αυτό δεν μοιάζει με τίποτα γνωστό: «δεν ξέρω»

/* 21 σημεία -> 63 αριθμοί που δεν εξαρτώνται από το πού είναι το χέρι ή πόσο κοντά στην κάμερα */
export function features(points, aspect = 4 / 3) {
  const w = points[0];
  const out = new Float32Array(63);
  let max = 1e-6;
  for (let i = 0; i < 21; i += 1) {
    const x = (points[i].x - w.x) * aspect; const y = points[i].y - w.y;
    out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = (points[i].z || 0) * aspect * 0.4;
    max = Math.max(max, Math.hypot(x, y));
  }
  for (let i = 0; i < 63; i += 1) out[i] /= max;
  return out;
}

const dist = (a, b) => { let s = 0; for (let i = 0; i < 63; i += 1) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s / 21); };

/* samples: [{ label, f }]. skip: δείγματα που δεν μετράνε (για τον αυτοέλεγχο). */
export function classify(samples, f, skip) {
  const best = [];
  for (let i = 0; i < samples.length; i += 1) {
    if (skip && skip(i)) continue;
    const d = dist(samples[i].f, f);
    if (best.length < K || d < best[best.length - 1].d) {
      best.push({ d, label: samples[i].label });
      best.sort((a, b) => a.d - b.d);
      if (best.length > K) best.pop();
    }
  }
  if (!best.length) return { label: null, scores: {}, distance: Infinity };
  const scores = {}; let sum = 0;
  best.forEach(({ d, label }) => { const w = 1 / (d + 0.02); scores[label] = (scores[label] || 0) + w; sum += w; });
  Object.keys(scores).forEach((k) => { scores[k] /= sum; });
  const label = Object.keys(scores).sort((a, b) => scores[b] - scores[a])[0];
  const distance = best[0].d;
  return { label: distance > FAR || scores[label] < 0.6 ? null : label, scores, distance };
}

/* Αυτοέλεγχος: κρύβει κάθε φορά ένα παράδειγμα (και τα διπλανά του, που είναι σχεδόν ίδια) και ρωτά το AI τι είναι.
   Επιστρέφει ποσοστό επιτυχίας και το ζευγάρι που μπερδεύει περισσότερο. */
export function selfTest(samples) {
  const miss = {}; let ok = 0; let n = 0;
  const step = Math.max(1, Math.floor(samples.length / 90));
  for (let i = 0; i < samples.length; i += step) {
    const s = samples[i];
    const r = classify(samples, s.f, (j) => samples[j].take === s.take && Math.abs(j - i) < 6);
    const top = Object.keys(r.scores).sort((a, b) => r.scores[b] - r.scores[a])[0];
    n += 1;
    if (top === s.label) ok += 1; else if (top) { const k = [s.label, top].sort().join('|'); miss[k] = (miss[k] || 0) + 1; }
  }
  const worst = Object.keys(miss).sort((a, b) => miss[b] - miss[a])[0];
  return { accuracy: n ? ok / n : 0, confused: worst && miss[worst] / n > 0.05 ? worst.split('|') : null };
}

/* Χάρτης του «μυαλού»: τα 63 νούμερα γίνονται 2 με PCA (δύο κύριες κατευθύνσεις), για να ζωγραφιστούν ως τελείες. */
export function fitMap(samples) {
  if (samples.length < 6) return null;
  const mean = new Float32Array(63);
  samples.forEach(({ f }) => { for (let i = 0; i < 63; i += 1) mean[i] += f[i] / samples.length; });
  const X = samples.map(({ f }) => f.map((v, i) => v - mean[i]));
  const axes = [];
  for (let a = 0; a < 2; a += 1) {
    let v = Float32Array.from({ length: 63 }, (_, i) => Math.sin(i * 1.7 + a * 2.3) + 0.1);
    for (let it = 0; it < 30; it += 1) {
      const nv = new Float32Array(63);
      X.forEach((x) => { let d = 0; for (let i = 0; i < 63; i += 1) d += x[i] * v[i]; for (let i = 0; i < 63; i += 1) nv[i] += d * x[i]; });
      axes.forEach((u) => { let d = 0; for (let i = 0; i < 63; i += 1) d += nv[i] * u[i]; for (let i = 0; i < 63; i += 1) nv[i] -= d * u[i]; });
      const len = Math.hypot(...nv) || 1; v = nv.map((q) => q / len);
    }
    axes.push(v);
  }
  const raw = (f) => axes.map((u) => { let d = 0; for (let i = 0; i < 63; i += 1) d += (f[i] - mean[i]) * u[i]; return d; });
  const pts = samples.map(({ f }) => raw(f));
  const lim = [0, 1].map((k) => { const c = pts.map((p) => p[k]); const lo = Math.min(...c); const hi = Math.max(...c); const pad = Math.max(0.12, (hi - lo) * 0.18); return [lo - pad, hi + pad]; });
  return (f) => raw(f).map((v, k) => Math.min(1, Math.max(0, (v - lim[k][0]) / (lim[k][1] - lim[k][0]))));
}
