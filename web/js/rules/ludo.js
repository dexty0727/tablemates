import { die, fail } from './util.js';

// Token progress: -1 yard, 0..50 shared track, 51..55 home column, 56 home.
export const HOME = 56;
export const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
const SEATS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
export const HEX = ['#ff6b57', '#22a06b', '#ffc62e', '#2f6fed'];

export const TRACK = (() => {
  const p = [];
  const run = (r, c, dr, dc, n) => { for (let i = 0; i < n; i++) p.push([r + dr * i, c + dc * i]); };
  run(6, 1, 0, 1, 5); run(5, 6, -1, 0, 6); run(0, 7, 0, 1, 1);
  run(0, 8, 1, 0, 6); run(6, 9, 0, 1, 6); run(7, 14, 1, 0, 1);
  run(8, 14, 0, -1, 6); run(9, 8, 1, 0, 6); run(14, 7, 0, -1, 1);
  run(14, 6, -1, 0, 6); run(8, 5, 0, -1, 6); run(7, 0, -1, 0, 2);
  return p;
})();
const LANE = [(i) => [7, 1 + i], (i) => [1 + i, 7], (i) => [7, 13 - i], (i) => [13 - i, 7]];
const YARD = [[0, 0], [0, 9], [9, 9], [9, 0]];

// Grid cell (row, col, may be fractional) for a token of colour q at progress p.
export function cell(q, p, k) {
  if (p === -1) return [YARD[q][0] + 1.5 + 2 * (k >> 1), YARD[q][1] + 1.5 + 2 * (k & 1)];
  if (p <= 50) return TRACK[(q * 13 + p) % 52];
  return LANE[q](p - 51);
}

export function movable(s) {
  if (!s.die) return [];
  return [0, 1, 2, 3].filter((k) => {
    const p = s.tok[s.t][k];
    return p === -1 ? s.die === 6 : p + s.die <= HOME;
  });
}

function next(s) {
  s.sixes = 0;
  s.die = 0;
  do s.t = (s.t + 1) % s.n; while (s.out[s.t]);
}

export default {
  id: 'ludo',
  name: 'Ludo',
  min: 2,
  max: 4,
  about: 'Roll a six to get out, then race all four home.',
  init: (n, seed) => ({ n, seed, q: SEATS[n], tok: Array.from({ length: n }, () => [-1, -1, -1, -1]), t: 0, die: 0, rolls: 0, sixes: 0, out: Array(n).fill(false), roll: null, last: null, res: null }),
  turn: (s) => s.t,
  legal: (s) => (s.die ? movable(s) : ['r']),
  apply(s, mv) {
    if (mv === 'r') {
      if (s.die) fail('already rolled');
      s.die = die(s.seed, s.rolls++);
      s.last = null;
      s.roll = { t: s.t, d: s.die, why: '' };
      if (s.die === 6 && ++s.sixes === 3) {
        s.roll.why = 'Three sixes, turn lost';
        next(s);
      } else if (!movable(s).length) {
        s.roll.why = 'No move';
        // A six always earns another roll, even when it cannot be used.
        if (s.die === 6) s.die = 0;
        else next(s);
      }
      return;
    }
    if (!movable(s).includes(mv)) fail('that token cannot move');
    const mine = s.tok[s.t];
    const from = mine[mv];
    const to = from === -1 ? 0 : from + s.die;
    mine[mv] = to;
    s.last = { t: s.t, k: mv, from, to, hit: [] };
    if (to <= 50) {
      const spot = (s.q[s.t] * 13 + to) % 52;
      if (!SAFE.includes(spot)) {
        s.tok.forEach((toks, p) => toks.forEach((v, k) => {
          if (p !== s.t && v >= 0 && v <= 50 && (s.q[p] * 13 + v) % 52 === spot) {
            toks[k] = -1;
            s.last.hit.push([p, k]);
          }
        }));
      }
    }
    if (mine.every((v) => v === HOME)) {
      s.res = { winners: [s.t], why: 'All four home' };
      return;
    }
    const again = s.die === 6 || s.last.hit.length > 0 || to === HOME;
    s.die = 0;
    if (!again) next(s);
  },
  drop(s, seat) {
    s.out[seat] = true;
    s.tok[seat] = [-1, -1, -1, -1];
    s.last = null;
    if (s.t === seat) next(s);
  },
  // With a single choice the app plays it for you.
  auto: (s) => (s.die && movable(s).length === 1 ? movable(s)[0] : null),
  autoDelay: 650,
  result: (s) => s.res,
  note: (s) => (s.die ? 'Pick a token' : 'Roll the die'),
  score: (s) => s.tok.map((t) => t.filter((v) => v === HOME).length),
  colors: (s) => s.q.map((q) => HEX[q]),
};
