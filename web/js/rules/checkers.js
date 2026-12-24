import { fail } from './util.js';

// Seat 0 uses 'a'/'A' (king) at the bottom and moves up. Seat 1 uses 'b'/'B'.
const own = (p) => (p ? (p.toLowerCase() === 'a' ? 0 : 1) : -1);

function hops(s, i) {
  const p = s.b[i];
  const t = own(p);
  const rows = p === 'A' || p === 'B' ? [-1, 1] : t === 0 ? [-1] : [1];
  const steps = [];
  const jumps = [];
  const r = i >> 3;
  const f = i & 7;
  for (const dr of rows) {
    for (const df of [-1, 1]) {
      const r1 = r + dr;
      const f1 = f + df;
      if (r1 < 0 || r1 > 7 || f1 < 0 || f1 > 7) continue;
      const m = r1 * 8 + f1;
      if (!s.b[m]) steps.push([i, m, -1]);
      else if (own(s.b[m]) === 1 - t) {
        const r2 = r1 + dr;
        const f2 = f1 + df;
        if (r2 >= 0 && r2 < 8 && f2 >= 0 && f2 < 8 && !s.b[r2 * 8 + f2]) jumps.push([i, r2 * 8 + f2, m]);
      }
    }
  }
  return { steps, jumps };
}

export function legal(s) {
  const steps = [];
  const jumps = [];
  for (let i = 0; i < 64; i++) {
    if (own(s.b[i]) !== s.t || (s.chain >= 0 && s.chain !== i)) continue;
    const h = hops(s, i);
    steps.push(...h.steps);
    jumps.push(...h.jumps);
  }
  return jumps.length ? jumps : s.chain >= 0 ? [] : steps;
}

export default {
  id: 'checkers',
  name: 'Checkers',
  min: 2,
  max: 2,
  about: 'Jump every enemy piece. If you can jump, you must.',
  init() {
    const b = Array(64).fill('');
    for (let i = 0; i < 64; i++) {
      if (((i >> 3) + i) % 2 === 0) continue;
      if (i < 24) b[i] = 'b';
      if (i >= 40) b[i] = 'a';
    }
    return { b, ids: b.map((p, i) => (p ? i + 1 : 0)), t: 0, chain: -1, quiet: 0, last: null, res: null };
  },
  turn: (s) => s.t,
  legal,
  apply(s, mv) {
    if (!Array.isArray(mv)) fail('not a checkers move');
    const m = legal(s).find((x) => x[0] === mv[0] && x[1] === mv[1]);
    if (!m) fail(String(mv));
    const [f, t, x] = m;
    const p = s.b[f];
    s.b[t] = p;
    s.ids[t] = s.ids[f];
    s.b[f] = '';
    s.ids[f] = 0;
    if (x >= 0) {
      s.b[x] = '';
      s.ids[x] = 0;
    }
    s.last = [f, t];
    s.quiet = x >= 0 || p === 'a' || p === 'b' ? 0 : s.quiet + 1;
    const crowned = (p === 'a' && t < 8) || (p === 'b' && t >= 56);
    if (crowned) s.b[t] = p.toUpperCase();
    // Reaching the far row ends the turn even if another jump is there.
    if (x >= 0 && !crowned && hops(s, t).jumps.length) {
      s.chain = t;
      return;
    }
    s.chain = -1;
    s.t = 1 - s.t;
    if (!legal(s).length) s.res = { winners: [1 - s.t], why: s.b.some((q) => own(q) === s.t) ? 'No moves left' : 'Every piece captured' };
    else if (s.quiet >= 80) s.res = { winners: [], why: 'Forty moves each without progress' };
  },
  result: (s) => s.res,
  note: (s) => (s.chain >= 0 ? 'Keep jumping' : legal(s).some((m) => m[2] >= 0) ? 'Must jump' : ''),
  colors: () => ['#ff6b57', '#1f2a44'],
};
