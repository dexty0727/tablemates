import { fail } from './util.js';

const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

export function flips(b, i, t) {
  if (b[i] !== -1) return [];
  const out = [];
  for (const [dr, dc] of DIRS) {
    const run = [];
    let r = (i >> 3) + dr;
    let c = (i & 7) + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && b[r * 8 + c] === 1 - t) {
      run.push(r * 8 + c);
      r += dr;
      c += dc;
    }
    if (run.length && r >= 0 && r < 8 && c >= 0 && c < 8 && b[r * 8 + c] === t) out.push(...run);
  }
  return out;
}

const options = (b, t) => b.map((_, i) => i).filter((i) => flips(b, i, t).length);
export const count = (s, t) => s.b.filter((x) => x === t).length;

export default {
  id: 'reversi',
  name: 'Reversi',
  min: 2,
  max: 2,
  about: 'Trap discs to flip them. Most discs at the end wins.',
  init() {
    const b = Array(64).fill(-1);
    b[27] = b[36] = 1;
    b[28] = b[35] = 0;
    return { b, t: 0, last: -1, skipped: -1, res: null };
  },
  turn: (s) => s.t,
  legal: (s) => options(s.b, s.t),
  apply(s, i) {
    if (!Number.isInteger(i) || i < 0 || i > 63) fail('no such square');
    const run = flips(s.b, i, s.t);
    if (!run.length) fail('nothing to flip');
    for (const x of [i, ...run]) s.b[x] = s.t;
    s.last = i;
    s.skipped = -1;
    const other = 1 - s.t;
    if (options(s.b, other).length) s.t = other;
    else if (options(s.b, s.t).length) s.skipped = other;
    else {
      const [a, z] = [count(s, 0), count(s, 1)];
      s.res = { winners: a === z ? [] : [a > z ? 0 : 1], why: `${Math.max(a, z)} discs to ${Math.min(a, z)}` };
    }
  },
  result: (s) => s.res,
  note: (s) => (s.skipped >= 0 ? 'Other side has no move, go again' : ''),
  score: (s) => [count(s, 0), count(s, 1)],
  colors: () => ['#1f2a44', '#ffffff'],
};
