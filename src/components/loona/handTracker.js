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

/* video: στοιχείο <video>. onHand(points | null): σε κάθε καρέ. Επιστρέφει stop(). Σφάλματα: 'camera' ή 'load'. */
export async function startTracking(video, onHand) {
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
  try {
    video.srcObject = stream;
    await video.play();
    await loadLib();
    hands = new window.Hands({ locateFile: (f) => BASE + f });
    hands.setOptions({ maxNumHands: 1, modelComplexity: 0, minDetectionConfidence: 0.6, minTrackingConfidence: 0.55 });
    hands.onResults((r) => { if (!stopped) onHand(r.multiHandLandmarks?.[0] || null); });
    await hands.initialize();
  } catch (e) { stop(); throw new Error(e?.message === 'camera' ? 'camera' : 'load', { cause: e }); }
  const loop = async () => {
    if (stopped) return;
    if (!document.hidden && video.readyState >= 2) {
      try { await hands.send({ image: video }); } catch (e) { if (!stopped) console.warn('hands:', e?.message); }
    }
    if (!stopped) requestAnimationFrame(loop);
  };
  loop();
  return stop;
}
