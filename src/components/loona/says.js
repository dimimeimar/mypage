/* «Loona Says»: λέξεις, γρίφοι, σήματα με το χέρι και η επιλογή της επόμενης εντολής. Χωρίς γραφικά. */

const W = (list) => list.map(([en, emoji, riddle]) => ({ en, emoji, riddle }));
export const TOPICS = {
  robots: W([
    ['robot', '🤖', 'It is a machine. It follows your program.'], ['battery', '🔋', 'It gives energy to the robot.'], ['camera', '📷', 'The robot uses it to see.'],
    ['light bulb', '💡', 'You turn it on when it is dark.'], ['magnet', '🧲', 'It pulls metal things.'], ['rocket', '🚀', 'It flies to the moon.'],
    ['joystick', '🕹️', 'You move it to play a game.'], ['computer', '💻', 'You write code on it.'], ['microphone', '🎤', 'The robot uses it to hear.'], ['plug', '🔌', 'You put it in the wall for electricity.'],
  ]),
  animals: W([
    ['dog', '🐶', 'It says woof and loves bones.'], ['cat', '🐱', 'It says meow and hates water.'], ['elephant', '🐘', 'It is very big and has a long nose.'], ['frog', '🐸', 'It is green and it jumps.'],
    ['penguin', '🐧', 'It is a bird, but it cannot fly.'], ['lion', '🦁', 'It is the king of the animals.'], ['cow', '🐮', 'It gives us milk.'], ['owl', '🦉', 'It is a bird that wakes up at night.'],
    ['octopus', '🐙', 'It lives in the sea and has eight arms.'], ['bee', '🐝', 'It is small and makes honey.'], ['rabbit', '🐰', 'It has long ears and eats carrots.'], ['monkey', '🐵', 'It climbs trees and loves bananas.'],
  ]),
  food: W([
    ['apple', '🍎', 'It is a round fruit. It can be red or green.'], ['banana', '🍌', 'It is long and yellow. Monkeys love it.'], ['pizza', '🍕', 'It is round, with cheese and tomato on top.'], ['ice cream', '🍦', 'It is cold and sweet. We eat it in summer.'],
    ['cheese', '🧀', 'We make it from milk. Mice love it.'], ['bread', '🍞', 'We use it to make a sandwich.'], ['egg', '🥚', 'It comes from a chicken.'], ['carrot', '🥕', 'It is an orange vegetable.'],
    ['strawberry', '🍓', 'It is a small red fruit with tiny seeds.'], ['cake', '🎂', 'You eat it on your birthday.'], ['watermelon', '🍉', 'It is green outside and red inside.'], ['popcorn', '🍿', 'You eat it at the cinema.'],
  ]),
  school: W([
    ['book', '📖', 'You read it. It has many pages.'], ['pencil', '✏️', 'You write with it and you can erase it.'], ['scissors', '✂️', 'You cut paper with them.'], ['ruler', '📏', 'You use it to draw a straight line.'],
    ['backpack', '🎒', 'You carry your books in it.'], ['bus', '🚌', 'It takes many children to school.'], ['clock', '⏰', 'It tells you the time.'], ['paintbrush', '🖌️', 'You use it to paint.'], ['ball', '⚽', 'You kick it at break time.'], ['bell', '🔔', 'It rings when the lesson ends.'],
  ]),
  colours: [
    ['red', '#e5383b', 'The colour of a tomato.'], ['blue', '#2f7bff', 'The colour of the sea.'], ['green', '#2fb457', 'The colour of grass.'], ['yellow', '#ffd60a', 'The colour of the sun.'], ['orange', '#ff8c1a', 'A colour that is also a fruit.'],
    ['purple', '#8e44d6', 'Red and blue together.'], ['pink', '#ff7ab8', 'Red and white together.'], ['black', '#20232b', 'The colour of the night.'], ['white', '#ffffff', 'The colour of snow.'], ['brown', '#8a5a34', 'The colour of chocolate.'],
  ].map(([en, colour, riddle]) => ({ en, colour, riddle })),
};
export const TOPIC_IDS = Object.keys(TOPICS);
export const LEVELS = ['words', 'riddles', 'signs', 'says'];

/* ───── Τι κάνει το χέρι: από τα 21 σημεία ───── */
const d = (a, b, r) => Math.hypot((a.x - b.x) * r, a.y - b.y);
/* p: σημεία σε οθόνη-καθρέφτη (το αριστερό του παιδιού είναι αριστερά). r: πλάτος προς ύψος της εικόνας. */
export function readHand(p, r = 4 / 3) {
  const palm = d(p[0], p[9], r) || 1e-6;
  const up = [[8, 6, 5], [12, 10, 9], [16, 14, 13], [20, 18, 17]].map(([tip, pip, mcp]) => d(p[0], p[tip], r) > d(p[0], p[pip], r) * 1.12 && d(p[mcp], p[tip], r) > palm * 0.45);
  const thumb = d(p[4], p[17], r) > d(p[3], p[17], r) * 1.05 && d(p[4], p[5], r) > palm * 0.42;
  const fingers = up.filter(Boolean).length;
  const vx = (p[8].x - p[5].x) * r; const vy = p[8].y - p[5].y;
  const only = up[0] && !up[1] && !up[2] && !up[3];
  let point = null;
  if (only) point = Math.abs(vx) > Math.abs(vy) * 1.3 ? (vx < 0 ? 'left' : 'right') : Math.abs(vy) > Math.abs(vx) * 1.3 ? (vy < 0 ? 'up' : 'down') : null;
// σε κλειστή γροθιά ο αντίχειρας ακουμπά δίπλα στον δείκτη: μετράει μόνο αν ξεπερνά καθαρά όλες τις αρθρώσεις
  const thumbUp = fingers === 0 && p[4].y < Math.min(p[5].y, p[6].y, p[9].y, p[10].y, p[13].y) - palm * 0.28;
  return { count: fingers + (thumb ? 1 : 0), fingers, thumb, fist: fingers === 0 && !thumbUp, point, thumbUp };
}
const NUM = ['', 'one', 'two', 'three', 'four', 'five'];
export const SIGNS = [
  // χωρίς αντίχειρα ή με: τα παιδιά δείχνουν το «τρία» με πολλούς τρόπους
  ...[1, 2, 3, 4].map((n) => ({ id: `n${n}`, say: `Show me ${NUM[n]} finger${n > 1 ? 's' : ''}!`, word: NUM[n], icon: String(n), ok: (h) => h.fingers === n || h.count === n })),
  { id: 'n5', say: 'Show me five fingers!', word: 'five', icon: '5', ok: (h) => h.count === 5 },
  { id: 'fist', say: 'Make a fist!', word: 'fist', icon: '✊', ok: (h) => h.fist },
  { id: 'thumb', say: 'Thumbs up!', word: 'thumbs up', icon: '👍', ok: (h) => h.thumbUp },
  { id: 'left', say: 'Point left!', word: 'left', icon: '👈', ok: (h) => h.point === 'left' },
  { id: 'right', say: 'Point right!', word: 'right', icon: '👉', ok: (h) => h.point === 'right' },
  { id: 'up', say: 'Point up!', word: 'up', icon: '👆', ok: (h) => h.point === 'up' },
];

const ASK = [(w) => `Pop the ${w}!`, (w) => `Find the ${w}!`, (w) => `Where is the ${w}?`, (w) => `Can you pop the ${w}?`];
const ASK_COLOUR = [(w) => `Pop the ${w} bubble!`, (w) => `Find something ${w}!`, (w) => `Where is the ${w} bubble?`];
const shuffle = (a, rnd) => { const q = [...a]; for (let i = q.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } return q; };
const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];

/* Επόμενη εντολή. used: λέξεις που ζητήθηκαν ήδη. hands: τι δείχνουν τώρα τα χέρια, ώστε να μη ζητηθεί κάτι που ήδη κάνουν. */
export function makeTask({ level, topic, used = [], hands = [], camera = true, traps = 0, last = '', rnd = Math.random }) {
  const sign = level === 'signs' || (level === 'says' && camera && rnd() < 0.5);
  // μία στις τρεις είναι παγίδα, ποτέ όμως πάνω από δύο στη σειρά
  const trap = level === 'says' && traps < 2 && rnd() < 0.36;
  const lead = level === 'says' && !trap ? 'Loona says: ' : '';
  if (sign) {
    const free = SIGNS.filter((s) => s.id !== last && !hands.some((h) => s.ok(h)));
    const fresh = free.filter((s) => !used.includes(s.word));
    const s = pick(fresh.length ? fresh : free.length ? free : SIGNS, rnd);
    return { kind: 'sign', id: s.id, sign: s, word: s.word, icon: s.icon, trap, say: lead + (lead ? s.say[0].toLowerCase() + s.say.slice(1) : s.say) };
  }
  const words = TOPICS[topic];
  const fresh = words.filter((w) => !used.includes(w.en));
  const target = pick(fresh.length ? fresh : words, rnd);
  const others = shuffle(words.filter((w) => w !== target), rnd);
  const text = level === 'riddles' ? target.riddle
    : level === 'says' ? `pop the ${target.en}${target.colour ? ' bubble' : ''}!`
      : pick(target.colour ? ASK_COLOUR : ASK, rnd)(target.en);
  return { kind: 'pop', id: target.en, target, others, word: target.en, icon: target.emoji, colour: target.colour, trap, say: lead || level !== 'says' ? lead + text : text[0].toUpperCase() + text.slice(1) };
}
/* Τα αντικείμενα που θα πετάξουν στην οθόνη: ο στόχος και n-1 άλλα, ανακατεμένα */
export const choices = (task, n, rnd = Math.random) => shuffle([task.target, ...task.others.slice(0, n - 1)], rnd);
