import { best, fail, pass, range, shuffle, sum } from './util.js';

// Colours 0..4. The wall is fixed: colour c sits at column (c + row) % 5.
export const FIRST = 5; // the first-player marker, which also costs a floor space
export const FLOOR = [-1, -1, -2, -2, -2, -3, -3];
export const wallColor = (r, c) => (c - r + 5) % 5;

function deal(s) {
  s.round++;
  s.fac = range(2 * s.n + 1).map(() => []);
  for (const f of s.fac) {
    for (let k = 0; k < 4; k++) {
      if (!s.bag.length) {
        s.bag = shuffle(s.lid, `${s.seed}/bag${s.round}`);
        s.lid = [];
      }
      if (s.bag.length) f.push(s.bag.pop());
    }
    f.sort();
  }
  s.mid = [FIRST];
}

function fits(b, line, c) {
  if (line === -1) return true;
  const l = b.lines[line];
  return l.n <= line && (l.n === 0 || l.c === c) && !b.wall[line][(c + line) % 5];
}

export function legal(s) {
  const out = [];
  const b = s.p[s.t];
  [s.mid, ...s.fac].forEach((src, i) => {
    for (const c of new Set(src)) {
      if (c === FIRST) continue;
      for (let line = -1; line < 5; line++) if (fits(b, line, c)) out.push([i - 1, c, line]);
    }
  });
  return out;
}

function drop(s, b, c) {
  if (b.floor.length < 7) b.floor.push(c);
  else if (c !== FIRST) s.lid.push(c);
}

// Points for a tile just placed: the length of each run it belongs to.
function touch(w, r, c) {
  const run = (dr, dc) => {
    let n = 0;
    for (const d of [-1, 1]) for (let k = 1; w[r + dr * d * k] && w[r + dr * d * k][c + dc * d * k]; k++) n++;
    return n;
  };
  const [h, v] = [run(0, 1), run(1, 0)];
  return 1 + h + v + (h && v ? 1 : 0);
}

export function bonus(w) {
  const rows = w.filter((r) => r.every(Boolean)).length;
  const cols = range(5).filter((c) => w.every((r) => r[c])).length;
  const sets = range(5).filter((k) => w.every((r, i) => r[(k + i) % 5])).length;
  return { rows, total: rows * 2 + cols * 7 + sets * 10 };
}

function finish(s) {
  let first = s.first;
  s.p.forEach((b) => {
    b.gain = 0;
    b.lines.forEach((l, r) => {
      if (l.n <= r) return;
      const c = (l.c + r) % 5;
      b.wall[r][c] = true;
      b.gain += touch(b.wall, r, c);
      for (let k = 0; k < r; k++) s.lid.push(l.c);
      l.n = 0;
      l.c = -1;
    });
    b.gain += sum(b.floor.map((_, i) => FLOOR[i]));
    b.score = Math.max(0, b.score + b.gain);
    s.lid.push(...b.floor.filter((c) => c !== FIRST));
    b.floor = [];
  });
  if (s.p.some((b, i) => !s.out[i] && bonus(b.wall).rows)) {
    s.p.forEach((b) => { b.score += bonus(b.wall).total; });
    const winners = best(s, s.p.map((b) => b.score), s.p.map((b) => bonus(b.wall).rows));
    s.res = { winners, why: `${s.p[winners[0]].score} points` };
    s.fac = [];
    s.mid = [];
    return;
  }
  if (s.out[first]) { s.t = first; pass(s); first = s.t; }
  s.t = first;
  deal(s);
}

export default {
  id: 'mosaic',
  name: 'Tile Mosaic',
  min: 2,
  max: 4,
  cafe: true,
  about: 'Take all tiles of one colour from a plate and fill your rows. Full rows move to your wall and score when they touch other tiles. Leftovers cost points.',
  init(n, seed) {
    const s = { n, seed, round: 0, t: 0, first: 0, out: Array(n).fill(false), lid: [], bag: shuffle(range(100).map((i) => i % 5), seed), res: null, last: null };
    s.p = range(n).map(() => ({ lines: range(5).map(() => ({ c: -1, n: 0 })), wall: range(5).map(() => Array(5).fill(false)), floor: [], score: 0, gain: 0 }));
    deal(s);
    return s;
  },
  turn: (s) => s.t,
  legal,
  apply(s, m) {
    if (!Array.isArray(m) || !legal(s).some((x) => x[0] === m[0] && x[1] === m[1] && x[2] === m[2])) fail('cannot take those tiles');
    const [i, c, line] = m;
    const src = i < 0 ? s.mid : s.fac[i];
    const b = s.p[s.t];
    let n = src.filter((x) => x === c).length;
    if (i < 0) {
      if (src.includes(FIRST)) { drop(s, b, FIRST); s.first = s.t; }
      s.mid = src.filter((x) => x !== c && x !== FIRST);
    } else {
      s.mid.push(...src.filter((x) => x !== c));
      s.mid.sort();
      s.fac[i] = [];
    }
    s.last = { t: s.t, c, n, line };
    if (line >= 0) {
      const l = b.lines[line];
      l.c = c;
      while (n && l.n <= line) { l.n++; n--; }
    }
    while (n--) drop(s, b, c);
    if (!s.mid.some((x) => x !== FIRST) && s.fac.every((f) => !f.length)) finish(s);
    else pass(s);
  },
  drop(s, seat) {
    s.out[seat] = true;
    if (s.t === seat) pass(s);
  },
  result: (s) => s.res,
  note: () => 'Pick tiles, then a row',
  score: (s) => s.p.map((b) => b.score),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b'].slice(0, s.n),
};
