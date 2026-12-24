import { fail } from './util.js';

export const ROWS = 6;
export const COLS = 7;

function line(b, i) {
  const r = Math.floor(i / COLS);
  const c = i % COLS;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cells = [i];
    for (const d of [-1, 1]) {
      let rr = r + dr * d;
      let cc = c + dc * d;
      while (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && b[rr * COLS + cc] === b[i]) {
        cells.push(rr * COLS + cc);
        rr += dr * d;
        cc += dc * d;
      }
    }
    if (cells.length >= 4) return cells;
  }
  return null;
}

export default {
  id: 'four',
  name: 'Four in a Row',
  min: 2,
  max: 2,
  about: 'Drop discs. First to line up four wins.',
  init: () => ({ b: Array(ROWS * COLS).fill(-1), t: 0, last: -1, win: null, res: null }),
  turn: (s) => s.t,
  legal: (s) => [...Array(COLS).keys()].filter((c) => s.b[c] === -1),
  apply(s, c) {
    if (!Number.isInteger(c) || c < 0 || c >= COLS) fail('no such column');
    let r = ROWS - 1;
    while (r >= 0 && s.b[r * COLS + c] !== -1) r--;
    if (r < 0) fail('column full');
    const i = r * COLS + c;
    s.b[i] = s.t;
    s.last = i;
    s.win = line(s.b, i);
    if (s.win) s.res = { winners: [s.t], why: 'Four in a row' };
    else if (!s.b.includes(-1)) s.res = { winners: [], why: 'Board full' };
    s.t = 1 - s.t;
  },
  result: (s) => s.res,
  note: () => '',
  colors: () => ['#ff6b57', '#ffc62e'],
};
