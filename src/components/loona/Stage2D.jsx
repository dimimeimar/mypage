import { COLS, ROWS } from './worlds';

/* Απλή εικόνα από πάνω, μόνο για συσκευές χωρίς WebGL. Ίδια λογική, ίδιο πρόγραμμα. */
const C = 44;
const Stage2D = ({ world, state: s, onTouch, label }) => (
  <svg className="loona-stage2d" viewBox={`0 0 ${COLS * C} ${ROWS * C}`} role="img" aria-label={label}>
    {Array.from({ length: COLS * ROWS }, (_, i) => (
      <rect key={i} x={(i % COLS) * C} y={Math.floor(i / COLS) * C} width={C} height={C} fill={(i + Math.floor(i / COLS)) % 2 ? '#eef3f7' : '#dfe8ee'} />
    ))}
    {world.walls.map(([x, y]) => <rect key={`${x}-${y}`} x={x * C + 6} y={y * C + 6} width={C - 12} height={C - 12} rx="5" fill="#d9a66b" stroke="#b07f45" strokeWidth="2" />)}
    {world.items.map(([x, y], i) => !s.collected.includes(i) && <text key={`b${x}-${y}`} x={x * C + C / 2} y={y * C + 31} textAnchor="middle" fontSize="24">🔋</text>)}
    {world.goal && <text x={world.goal[0] * C + C / 2} y={world.goal[1] * C + 32} textAnchor="middle" fontSize="26">⭐</text>}
    <g className="loona-bot" style={{ transform: `translate(${s.x * C + C / 2}px, ${s.y * C + C / 2}px)` }} onClick={onTouch}>
      <g className="loona-bot__turn" style={{ transform: `rotate(${s.dir}deg)` }}>
        <rect x="-15" y="-14" width="30" height="30" rx="12" fill="#fff" stroke="#1fa7a0" strokeWidth="3" />
        <path d="M-6 -18 l6 -7 l6 7" fill="#1fa7a0" />
        <circle cx="-5" cy="-5" r="3" fill="#1d2733" /><circle cx="5" cy="-5" r="3" fill="#1d2733" />
      </g>
    </g>
  </svg>
);
export default Stage2D;
