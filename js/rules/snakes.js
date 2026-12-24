import { die, fail } from './util.js';

export const LADDERS = { 2: 23, 8: 33, 20: 41, 32: 51, 43: 77, 62: 81, 71: 92 };
export const SNAKES = { 27: 5, 38: 15, 49: 29, 66: 46, 76: 58, 89: 53, 95: 73, 99: 79 };

// Row and column of a square (row 0 is the top). Square 0 waits off the board.
export function cell(n) {
  const r = Math.floor((n - 1) / 10);
  const c = (n - 1) % 10;
  return [9 - r, r % 2 ? 9 - c : c];
}

function next(s) {
  do s.t = (s.t + 1) % s.n; while (s.out[s.t]);
}

export default {
  id: 'snakes',
  name: 'Snakes and Ladders',
  min: 2,
  max: 4,
  about: 'Pure luck. Land exactly on 100 to win. Sixes roll again.',
  init: (n, seed) => ({ n, seed, pos: Array(n).fill(0), t: 0, rolls: 0, out: Array(n).fill(false), roll: null, last: null, res: null }),
  turn: (s) => s.t,
  legal: () => ['r'],
  apply(s, mv) {
    if (mv !== 'r') fail('roll the die');
    const d = die(s.seed, s.rolls++);
    const from = s.pos[s.t];
    const land = from + d > 100 ? from : from + d;
    const to = LADDERS[land] || SNAKES[land] || land;
    s.pos[s.t] = to;
    s.last = { t: s.t, from, land, to };
    s.roll = { t: s.t, d, why: land === from ? 'Needs an exact roll' : to > land ? `Up a ladder to ${to}` : to < land ? `Down a snake to ${to}` : '' };
    if (to === 100) s.res = { winners: [s.t], why: 'Reached 100' };
    else if (d !== 6) next(s);
  },
  drop(s, seat) {
    s.out[seat] = true;
    s.last = null;
    if (s.t === seat) next(s);
  },
  result: (s) => s.res,
  note: () => 'Roll the die',
  score: (s) => s.pos.slice(),
  colors: (s) => ['#ff6b57', '#2f6fed', '#22a06b', '#8a4fd3'].slice(0, s.n),
};
