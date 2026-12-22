/* Εντοπισμός χεριού με το MediaPipe Hands της Google. Κατεβαίνει (περίπου 12 MB) μόνο όταν το παιδί ανοίξει
   την κάμερα, από CDN, ώστε να μη μετράει στο όριο του Firebase Hosting. Η εικόνα αναλύεται μέσα στον browser
   και δεν φεύγει ποτέ από τη συσκευή. */
const VERSION = '0.4.1675469240';
const BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${VERSION}/`;
const SRI = 'sha384-oHwoZ9HyKv5ark5VOH+XWdbNfmhYtptAOBuV8plz6mAfXvTA6d8fULuYllWouEK2';

export const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

let loading = null;
const loadLib = () => {
  if (window.Hands) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = `${BASE}hands.js`; s.integrity = SRI; s.crossOrigin = 'anonymous';
      s.onload = resolve;
      s.onerror = () => { loading = null; s.remove(); reject(new Error('load')); };
      document.head.appendChild(s);
    });
  }
  return loading;
};

// Μόνο ολόκληρο χέρι (21 σημεία). Όταν το χέρι βγαίνει από το κάδρο, το MediaPipe δίνει κάποτε λίστα χωρίς σημεία.
const whole = (p) => (p?.length === 21 && p.every((q) => Number.isFinite(q?.x) && Number.isFinite(q?.y)) ? p : null);

/* video: στοιχείο <video>. onHand(points | null) σε κάθε καρέ, ή με max > 1 λίστα από χέρια. Επιστρέφει stop(). Σφάλματα: 'camera' ή 'load'. */
export async function startTracking(video, onHand, max = 1) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('camera');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
  } catch { throw new Error('camera'); }
  let stopped = false;
  let hands = null;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    stream.getTracks().forEach((q) => q.stop());
    video.srcObject = null;
    try { hands?.close(); } catch { /* έχει ήδη κλείσει */ }
  };
  /* Προσοχή: αν το onResults πετάξει έστω και ένα σφάλμα, το MediaPipe το κρατά και αποτυγχάνει σε ΚΑΘΕ επόμενο καρέ
     (η οθόνη «παγώνει»). Γι' αυτό εδώ δεν βγαίνει ποτέ σφάλμα προς τα έξω. */
  const create = async () => {
    const h = new window.Hands({ locateFile: (f) => BASE + f });
    h.setOptions({ maxNumHands: max, modelComplexity: 0, minDetectionConfidence: max > 1 ? 0.45 : 0.6, minTrackingConfidence: 0.55 });
    h.onResults((r) => {
      if (stopped) return;
      try { onHand(max === 1 ? whole(r.multiHandLandmarks?.[0]) : (r.multiHandLandmarks || []).map(whole).filter(Boolean)); } catch (e) { console.warn('hands:', e?.message); }
    });
    await h.initialize();
    return h;
  };
  try {
    video.srcObject = stream;
    await video.play();
    await loadLib();
    hands = await create();
  } catch (e) { stop(); throw new Error(e?.message === 'camera' ? 'camera' : 'load', { cause: e }); }
  let fails = 0; let seen = -1;
  const loop = async () => {
    if (stopped) return;
    // κάθε καρέ της κάμερας μία φορά: η οθόνη τρέχει πιο γρήγορα από την κάμερα και θα δούλευε διπλά χωρίς λόγο
    if (!document.hidden && video.readyState >= 2 && video.currentTime !== seen) {
      seen = video.currentTime;
      try { await hands.send({ image: video }); fails = 0; } catch (e) {
        fails += 1;
        if (fails === 1 && !stopped) console.warn('hands:', e?.message);
        // κόλλησε η αναγνώριση: την ξαναστήνουμε μόνοι μας, χωρίς να κλείσει η κάμερα ή να χαθούν όσα έμαθε
        if (fails % 10 === 0 && !stopped) {
          onHand(max === 1 ? null : []);
          try { const old = hands; hands = await create(); old.close(); } catch { /* θα ξαναδοκιμάσει */ }
          if (stopped) hands.close();
        }
      }
    }
    if (!stopped) requestAnimationFrame(loop);
  };
  loop();
  return stop;
}
