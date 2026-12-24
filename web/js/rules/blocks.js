import { best, fail, range } from './util.js';

const SHAPES = ['X', 'XX', 'XXX', 'XX/X.', 'XXXX', 'XXX/X..', 'XXX/.X.', 'XX/XX', '.XX/XX.',
  'XXXXX', 'XXXX/X...', 'XXXX/.X..', 'XXX/XX.', 'XXX/X.X', 'XXX/X../X..', 'XXX/.X./.X.', '.XX/XX./.X.', '.X./XXX/.X.', 'XX./.X./.XX', 'XX./.XX/..X', 'XXX./..XX'];

const tidy = (cells) => {
  const r0 = Math.min(...cells.map((c) => c[0]));
  const c0 = Math.min(...cells.map((c) => c[1]));
  return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
// Orientation = turns (0..3) + 4 if flipped. TURNS keeps all eight, UNIQUE only the distinct ones.
export const PIECES = SHAPES.map((t) => {
  const base = [];
  t.split('/').forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'X') base.push([r, c]); }));
  const all = range(8).map((o) => {
    let cells = o > 3 ? base.map(([r, c]) => [r, -c]) : base;
    for (let k = 0; k < o % 4; k++) cells = cells.map(([r, c]) => [c, -r]);
    return tidy(cells);
  });
  const seen = new Set();
  const unique = range(8).filter((o) => { const k = String(all[o]); if (seen.has(k)) return false; seen.add(k); return true; });
  return { size: base.length, all, unique };
});

const starts = (s) => (s.n === 2 ? [[4, 4], [9, 9]] : [[0, 0], [0, 19], [19, 19], [19, 0]]);

export function canPlace(s, seat, piece, o, r0, c0) {
  if (!s.left[seat].includes(piece)) return false;
  const N = s.size;
  const at = (r, c) => (r >= 0 && r < N && c >= 0 && c < N ? s.b[r * N + c] : -1);
  let corner = false;
  const fresh = s.left[seat].length === 21;
  const [sr, sc] = starts(s)[seat];
  for (const [dr, dc] of PIECES[piece].all[o]) {
    const r = r0 + dr;
    const c = c0 + dc;
    if (r < 0 || r >= N || c < 0 || c >= N || s.b[r * N + c] !== -1) return false;
    if (at(r - 1, c) === seat || at(r + 1, c) === seat || at(r, c - 1) === seat || at(r, c + 1) === seat) return false;
    if (fresh ? r === sr && c === sc : at(r - 1, c - 1) === seat || at(r - 1, c + 1) === seat || at(r + 1, c - 1) === seat || at(r + 1, c + 1) === seat) corner = true;
  }
  return corner;
}

// Squares a new piece could grow from.
export function spots(s, seat) {
  const N = s.size;
  if (s.left[seat].length === 21) return [starts(s)[seat][0] * N + starts(s)[seat][1]];
  const at = (r, c) => (r >= 0 && r < N && c >= 0 && c < N ? s.b[r * N + c] : -1);
  return range(N * N).filter((i) => {
    const r = Math.floor(i / N);
    const c = i % N;
    return s.b[i] === -1 && at(r - 1, c) !== seat && at(r + 1, c) !== seat && at(r, c - 1) !== seat && at(r, c + 1) !== seat
      && [at(r - 1, c - 1), at(r - 1, c + 1), at(r + 1, c - 1), at(r + 1, c + 1)].includes(seat);
  });
}

export function legal(s, seat = s.t, firstOnly = false) {
  const out = [];
  const N = s.size;
  const seen = new Set();
  for (const i of spots(s, seat)) {
    for (const p of s.left[seat]) {
      for (const o of PIECES[p].unique) {
        for (const [dr, dc] of PIECES[p].all[o]) {
          const r = Math.floor(i / N) - dr;
          const c = (i % N) - dc;
          const k = `${p},${o},${r},${c}`;
          if (seen.has(k)) continue;
          seen.add(k);
          if (canPlace(s, seat, p, o, r, c)) {
            out.push([p, o, r, c]);
            if (firstOnly) return out;
          }
        }
      }
    }
  }
  return out;
}

function next(s) {
  for (let k = 1; k <= s.n; k++) {
    const p = (s.t + k) % s.n;
    if (s.out[p] || s.stuck[p]) continue;
    if (legal(s, p, true).length) { s.t = p; return; }
    s.stuck[p] = true; // the board only fills up, so stuck once is stuck for good
  }
  const sc = game.score(s);
  const winners = best(s, sc);
  s.res = { winners, why: `${sc[winners[0]]} squares covered` };
}

const game = {
  id: 'blocks',
  name: 'Corner Blocks',
  min: 2,
  max: 4,
  cafe: true,
  about: 'Your pieces must touch each other at the corners, never along a side. Cover the most squares.',
  init(n) {
    const size = n === 2 ? 14 : 20;
    return { n, size, b: Array(size * size).fill(-1), left: range(n).map(() => range(21)), stuck: Array(n).fill(false), out: Array(n).fill(false), t: 0, last: [], res: null };
  },
  turn: (s) => s.t,
  legal: (s) => legal(s),
  apply(s, m) {
    if (!Array.isArray(m) || m.length !== 4 || !m.every(Number.isInteger) || m[1] < 0 || m[1] > 7 || !canPlace(s, s.t, ...m)) fail('piece does not fit there');
    const [p, o, r, c] = m;
    s.last = PIECES[p].all[o].map(([dr, dc]) => (r + dr) * s.size + c + dc);
    s.last.forEach((i) => { s.b[i] = s.t; });
    s.left[s.t] = s.left[s.t].filter((x) => x !== p);
    next(s);
  },
  drop(s, seat) {
    s.out[seat] = true;
    if (s.t === seat) next(s);
  },
  result: (s) => s.res,
  note: (s) => (s.stuck.some((x, i) => x && !s.out[i]) ? 'Someone has no room left' : 'Pick a piece, then tap the board'),
  score: (s) => range(s.n).map((p) => s.b.filter((x) => x === p).length + (s.left[p].length ? 0 : 15)),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b'].slice(0, s.n),
};
export default game;
