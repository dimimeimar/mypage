import { COLS, ROWS } from './worlds';

/* Ο «εγκέφαλος» της προσομοίωσης, χωρίς γραφικά: εκτελεί τα blocks (ή μεμονωμένες εντολές από το AI)
   και κρατά πού είναι το ρομπότ. Τα γραφικά (LoonaStage) απλώς ακολουθούν την κατάσταση.
     emit(patch): άλλαξε κάτι στην κατάσταση. fx(name, data): στιγμιαίο εφέ (bump, collect, win, sound, say). */

export const STEP_MS = 520;
const TRICK_MS = { DANCE: 3000, EARS: 1200, NOD: 1100, SHAKE: 1100, SIT: 1000, STAND: 700 };
const LISTENERS = ['loona_touch', 'loona_sees', 'loona_hears'];

export function createEngine({ getWorkspace = () => null, emit, fx = () => {}, texts, speed = 1 }) {
  let world = null;
  let run = null;
  let st = {};
  let busy = false;
  let seeingTimer = 0;

  const patch = (p) => { Object.assign(st, p); emit({ ...st }); };
  const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
  const blocked = (x, y) => !inside(x, y) || world.walls.some(([a, b]) => a === x && b === y);
  const ahead = (sign = 1) => {
    const rad = (st.dir * Math.PI) / 180;
    return { x: st.x + sign * Math.round(Math.sin(rad)), y: st.y - sign * Math.round(Math.cos(rad)) };
  };
  const sleep = (ms, r) => new Promise((resolve) => {
    const id = setTimeout(() => { r.timers.delete(id); resolve(); }, ms * speed);
    r.timers.add(id);
  });
  const fresh = () => ({
    x: world.start.x, y: world.start.y, dir: world.start.dir, face: 'NEUTRAL', bubble: '', trick: '',
    seeing: '', running: false, collected: [], won: false, steps: 0, moving: 0,
  });

  const stop = () => {
    if (run) {
      run.stopped = true;
      run.timers.forEach(clearTimeout);
      run.timers.clear();
    }
    run = null;
    busy = false;
    getWorkspace()?.highlightBlock(null);
    patch({ running: false, moving: 0, bubble: '', trick: st.trick === 'SIT' ? 'SIT' : '' });
  };

  const load = (w) => {
    if (run) stop();
    world = w;
    st = fresh();
    patch({});
  };
  const reset = () => load(world);

  // Μπαταρίες και αστέρι στο κελί όπου μόλις έφτασε
  const arrive = () => {
    const i = world.items.findIndex(([a, b]) => a === st.x && b === st.y);
    if (i >= 0 && !st.collected.includes(i)) {
      patch({ collected: [...st.collected, i] });
      fx('collect', world.items[i]);
    }
    const all = st.collected.length === world.items.length;
    const onGoal = world.goal ? world.goal[0] === st.x && world.goal[1] === st.y : world.items.length > 0;
    if (all && onGoal && !st.won) {
      stop();
      patch({ won: true, face: 'HAPPY' });
      fx('win');
    }
  };

  const act = {
    async move(sign, steps, r) {
      for (let i = 0; i < steps && !r.stopped; i += 1) {
        const n = ahead(sign);
        if (blocked(n.x, n.y)) {
          const face = st.face;
          fx('bump', { sign });
          patch({ bubble: texts().bump, face: 'SURPRISED', moving: 0 });
          await sleep(950, r);
          if (!r.stopped) patch({ bubble: '', face });
          break;
        }
        patch({ x: n.x, y: n.y, moving: sign, steps: st.steps + 1, trick: '' });
        await sleep(STEP_MS, r);
        if (r.stopped) return;
        arrive();
      }
      if (!r.stopped) patch({ moving: 0 });
    },
    async turn(deg, r) {
      patch({ dir: st.dir + deg, trick: '' });
      await sleep(Math.abs(deg) > 180 ? 1000 : 440, r);
    },
    async face(face, r) { patch({ face }); await sleep(450, r); },
    async trick(trick, r) {
      patch({ trick });
      fx('trick', trick);
      await sleep(TRICK_MS[trick] || 1000, r);
      if (!r.stopped) patch({ trick: trick === 'SIT' ? 'SIT' : '' });
    },
    async say(text, r) {
      patch({ bubble: text || '...' });
      fx('say', text);
      await sleep(Math.min(4500, 1300 + (text || '').length * 55), r);
      if (!r.stopped) patch({ bubble: '' });
    },
    async sound(sound, r) {
      patch({ bubble: `🔊 ${texts().sounds[sound] || ''}` });
      fx('sound', sound);
      await sleep(sound === 'MUSIC' ? 2400 : 1200, r);
      if (!r.stopped) patch({ bubble: '' });
    },
  };

  const evalBool = (b) => {
    if (!b) return false;
    switch (b.type) {
      case 'loona_sense_obstacle': { const n = ahead(); return blocked(n.x, n.y); }
      case 'loona_sense_touch': return !!st.touched;
      case 'loona_sense_sees': return st.seeing === b.getFieldValue('THING');
      case 'loona_not': return !evalBool(b.getInputTargetBlock('A'));
      default: return false;
    }
  };

  const exec = async (b, r) => {
    if (r.stopped) return;
    getWorkspace()?.highlightBlock(b.id);
    const f = (k) => b.getFieldValue(k);
    switch (b.type) {
      case 'loona_move': await act.move(f('DIR') === 'BACKWARD' ? -1 : 1, Number(f('STEPS')), r); break;
      case 'loona_turn': await act.turn(Number(f('DEG')) * (f('DIR') === 'LEFT' ? -1 : 1), r); break;
      case 'loona_spin': await act.turn(360, r); break;
      case 'loona_face': await act.face(f('FACE'), r); break;
      case 'loona_trick': await act.trick(f('TRICK'), r); break;
      case 'loona_say': await act.say(f('TEXT'), r); break;
      case 'loona_sound': await act.sound(f('SOUND'), r); break;
      case 'loona_wait': await sleep(Number(f('SECS')) * 1000, r); break;
      case 'loona_repeat':
        for (let i = 0; i < Number(f('TIMES')) && !r.stopped; i += 1) {
          await seq(b.getInputTargetBlock('DO'), r);
          await sleep(30, r);
        }
        break;
      case 'loona_forever':
        while (!r.stopped) {
          await seq(b.getInputTargetBlock('DO'), r);
          await sleep(60, r); // πάντα μια μικρή παύση, για να μην παγώσει η σελίδα με άδειο «για πάντα»
        }
        break;
      case 'loona_if':
        if (evalBool(b.getInputTargetBlock('COND'))) await seq(b.getInputTargetBlock('DO'), r);
        break;
      case 'loona_ifelse':
        await seq(b.getInputTargetBlock(evalBool(b.getInputTargetBlock('COND')) ? 'DO' : 'ELSE'), r);
        break;
      case 'loona_end': stop(); break;
      default: break;
    }
  };

  // Μια σειρά από blocks, το ένα κάτω από το άλλο
  const seq = async (first, r) => {
    for (let b = first; b && !r.stopped; b = b.getNextBlock()) {
      if (b.isEnabled()) await exec(b, r);
    }
  };

  const newRun = (ws) => {
    const r = { stopped: false, timers: new Set(), active: new Set() };
    // Αν υπάρχουν γεγονότα (άγγιγμα, «βλέπει» κ.λπ.), το πρόγραμμα μένει ενεργό και τα περιμένει μέχρι το Στοπ
    r.hasListeners = !!ws && ws.getTopBlocks(false).some((h) => LISTENERS.includes(h.type) && h.getNextBlock());
    run = r;
    patch({ running: true });
    return r;
  };

  // Τρέχει όλα τα σενάρια που ξεκινούν με ένα γεγονός (π.χ. όλα τα «όταν αγγίξω το κεφάλι»)
  const fire = (type, thing) => {
    const ws = getWorkspace();
    if (!ws || st.won) return false;
    const hats = ws.getTopBlocks(true)
      .filter((h) => h.type === type && h.getNextBlock() && (!thing || h.getFieldValue('THING') === thing) && !run?.active.has(h.id));
    if (!hats.length) return false;
    const r = run || newRun(ws);
    hats.forEach((h) => {
      r.active.add(h.id);
      seq(h.getNextBlock(), r).finally(() => {
        r.active.delete(h.id);
        if (run !== r || r.active.size) return;
        if (r.hasListeners) getWorkspace()?.highlightBlock(null);
        else stop();
      });
    });
    return true;
  };

  const start = (w) => {
    load(w || world);
    const ws = getWorkspace();
    if (!ws) return;
    const r = newRun(ws);
    if (!fire('loona_start') && !r.hasListeners) stop();
  };

  const touch = () => {
    st.touched = true;
    setTimeout(() => { st.touched = false; }, 1500);
    if (!fire('loona_touch') && !run) patch({ face: 'LOVE' });
  };
  const show = (thing) => {
    patch({ seeing: thing });
    clearTimeout(seeingTimer);
    seeingTimer = setTimeout(() => patch({ seeing: '' }), 3200);
    fire('loona_sees', thing);
  };

  // Μία εντολή τη φορά (λειτουργία AI). Επιστρέφει false αν το ρομπότ είναι ακόμη απασχολημένο.
  const command = async (name) => {
    if (busy || !world || st.won) return false;
    busy = true;
    const r = { stopped: false, timers: new Set(), active: new Set() };
    run = r;
    if (name === 'FORWARD') await act.move(1, 1, r);
    else if (name === 'LEFT') await act.turn(-90, r);
    else if (name === 'RIGHT') await act.turn(90, r);
    else if (name === 'DANCE') await act.trick('DANCE', r);
    if (run === r) run = null;
    busy = false;
    return true;
  };

  // Αντιδράσεις για τα παιχνίδια που δεν οδηγούν το ρομπότ: πρόσωπο, συννεφάκι, κόλπο
  let actTimer = 0;
  const express = ({ trick, ...rest }) => {
    clearTimeout(actTimer);
    patch({ ...rest, trick: trick || '' });
    if (!trick) return;
    fx('trick', trick);
    actTimer = setTimeout(() => patch({ trick: '' }), TRICK_MS[trick] || 1000);
  };

  return {
    express, load, reset, start, stop, touch, show, command,
    hear: () => fire('loona_hears'),
    get state() { return st; },
    get world() { return world; },
    dispose() { clearTimeout(seeingTimer); clearTimeout(actTimer); if (run) { run.stopped = true; run.timers.forEach(clearTimeout); run = null; } },
  };
}
