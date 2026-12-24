import { fail } from './util.js';

export const N = 5; // boxes per side
export const HN = (N + 1) * N; // horizontal edges come first, then vertical

// The four edges of box (r, c): top, bottom, left, right.
const edges = (r, c) => [r * N + c, (r + 1) * N + c, HN + r * (N + 1) + c, HN + r * (N + 1) + c + 1];

function next(s) {
  do s.t = (s.t + 1) % s.n; while (s.out[s.t]);
}

export default {
  id: 'dots',
  name: 'Dots and Boxes',
  min: 2,
  max: 4,
  about: 'Draw lines. Close a box to claim it and go again.',
  init: (n) => ({ n, e: Array(HN * 2).fill(-1), box: Array(N * N).fill(-1), t: 0, out: Array(n).fill(false), last: -1, res: null }),
  turn: (s) => s.t,
  legal: (s) => s.e.map((_, i) => i).filter((i) => s.e[i] === -1),
  apply(s, i) {
    if (!Number.isInteger(i) || i < 0 || i >= s.e.length || s.e[i] !== -1) fail('line already drawn');
    s.e[i] = s.t;
    s.last = i;
    let closed = 0;
    for (let b = 0; b < N * N; b++) {
      if (s.box[b] === -1 && edges(Math.floor(b / N), b % N).every((x) => s.e[x] !== -1)) {
        s.box[b] = s.t;
        closed++;
      }
    }
    if (!s.box.includes(-1)) {
      const sc = this.score(s).map((v, p) => (s.out[p] ? -1 : v));
      const top = Math.max(...sc);
      const winners = sc.map((_, p) => p).filter((p) => sc[p] === top);
      s.res = { winners: winners.length === s.n ? [] : winners, why: `${top} boxes` };
    } else if (!closed) next(s);
  },
  drop(s, seat) {
    s.out[seat] = true;
    if (s.t === seat) next(s);
  },
  result: (s) => s.res,
  note: () => '',
  score: (s) => Array.from({ length: s.n }, (_, p) => s.box.filter((b) => b === p).length),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b'].slice(0, s.n),
};
