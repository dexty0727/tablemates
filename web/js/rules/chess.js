import { fail } from './util.js';

// Board: 64 cells, index = row * 8 + file, row 0 is rank 8. Uppercase is white (seat 0).
const START = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const HOPS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const ALL = DIAG.concat(ORTH);

export const side = (p) => (p ? (p < 'a' ? 0 : 1) : -1);
export const sq = (i) => 'abcdefgh'[i & 7] + (8 - (i >> 3));
const at = (s) => (8 - Number(s[1])) * 8 + 'abcdefgh'.indexOf(s[0]);

function attacked(b, i, by) {
  const r = i >> 3;
  const f = i & 7;
  const is = (rr, ff, ch) => rr >= 0 && rr < 8 && ff >= 0 && ff < 8 && b[rr * 8 + ff] === ch;
  const c = (ch) => (by === 0 ? ch.toUpperCase() : ch);
  const pr = by === 0 ? r + 1 : r - 1;
  if (is(pr, f - 1, c('p')) || is(pr, f + 1, c('p'))) return true;
  for (const [dr, df] of HOPS) if (is(r + dr, f + df, c('n'))) return true;
  for (const [dr, df] of ALL) if (is(r + dr, f + df, c('k'))) return true;
  for (const [dirs, kind] of [[DIAG, 'b'], [ORTH, 'r']]) {
    for (const [dr, df] of dirs) {
      let rr = r + dr;
      let ff = f + df;
      while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
        const p = b[rr * 8 + ff];
        if (p) {
          if (p === c(kind) || p === c('q')) return true;
          break;
        }
        rr += dr;
        ff += df;
      }
    }
  }
  return false;
}

function pseudo(s) {
  const { b, t } = s;
  const out = [];
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (side(p) !== t) continue;
    const r = i >> 3;
    const f = i & 7;
    const k = p.toLowerCase();
    if (k === 'p') {
      const d = t === 0 ? -1 : 1;
      const put = (to, extra) => {
        if (to >> 3 === 0 || to >> 3 === 7) for (const q of 'qrbn') out.push({ f: i, t: to, p: q });
        else out.push({ f: i, t: to, ...extra });
      };
      const one = i + d * 8;
      if (!b[one]) {
        put(one);
        if (r === (t === 0 ? 6 : 1) && !b[one + d * 8]) out.push({ f: i, t: one + d * 8 });
      }
      for (const df of [-1, 1]) {
        if (f + df < 0 || f + df > 7) continue;
        const to = one + df;
        if (side(b[to]) === 1 - t) put(to);
        else if (to === s.ep) out.push({ f: i, t: to, x: to - d * 8 });
      }
      continue;
    }
    const dirs = k === 'n' ? HOPS : k === 'b' ? DIAG : k === 'r' ? ORTH : ALL;
    const slide = k === 'b' || k === 'r' || k === 'q';
    for (const [dr, df] of dirs) {
      let rr = r + dr;
      let ff = f + df;
      while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
        const to = rr * 8 + ff;
        if (side(b[to]) === t) break;
        out.push({ f: i, t: to });
        if (b[to] || !slide) break;
        rr += dr;
        ff += df;
      }
    }
    if (k === 'k' && i === (t === 0 ? 60 : 4) && !attacked(b, i, 1 - t)) {
      const [ks, qs] = t === 0 ? 'KQ' : 'kq';
      if (s.cas.includes(ks) && !b[i + 1] && !b[i + 2] && !attacked(b, i + 1, 1 - t)) out.push({ f: i, t: i + 2, rook: [i + 3, i + 1] });
      if (s.cas.includes(qs) && !b[i - 1] && !b[i - 2] && !b[i - 3] && !attacked(b, i - 1, 1 - t)) out.push({ f: i, t: i - 2, rook: [i - 4, i - 1] });
    }
  }
  return out;
}

function place(b, m) {
  const n = b.slice();
  const p = n[m.f];
  n[m.t] = m.p ? (side(p) === 0 ? m.p.toUpperCase() : m.p) : p;
  n[m.f] = '';
  if (m.x !== undefined) n[m.x] = '';
  if (m.rook) {
    n[m.rook[1]] = n[m.rook[0]];
    n[m.rook[0]] = '';
  }
  return n;
}

export const inCheck = (s, t = s.t, b = s.b) => attacked(b, b.indexOf(t === 0 ? 'K' : 'k'), 1 - t);

export const legal = (s) => pseudo(s).filter((m) => !inCheck(s, s.t, place(s.b, m)));

const CAS = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' };

// Advances the position only (no draw or mate bookkeeping), which is what perft needs.
export function advance(s, m) {
  const p = s.b[m.f];
  const taken = m.x !== undefined ? m.x : s.b[m.t] ? m.t : -1;
  const ids = s.ids.slice();
  if (taken >= 0) ids[taken] = 0;
  ids[m.t] = ids[m.f];
  ids[m.f] = 0;
  if (m.rook) {
    ids[m.rook[1]] = ids[m.rook[0]];
    ids[m.rook[0]] = 0;
  }
  let cas = s.cas;
  for (const i of [m.f, m.t]) for (const ch of CAS[i] || '') cas = cas.replace(ch, '');
  const pawn = p.toLowerCase() === 'p';
  return {
    b: place(s.b, m),
    ids,
    t: 1 - s.t,
    cas,
    ep: pawn && Math.abs(m.t - m.f) === 16 ? (m.t + m.f) / 2 : -1,
    half: pawn || taken >= 0 ? 0 : s.half + 1,
    taken: taken >= 0 ? s.b[taken] : '',
  };
}

function key(s) {
  // En passant only makes a position different when the capture can really be played.
  const ep = s.ep >= 0 && legal(s).some((m) => m.x !== undefined) ? s.ep : '-';
  return s.b.map((c) => c || '.').join('') + s.t + s.cas + ep;
}

function deadPosition(b) {
  const minor = [];
  for (let i = 0; i < 64; i++) {
    const k = b[i].toLowerCase();
    if (!k || k === 'k') continue;
    if (k !== 'b' && k !== 'n') return false;
    minor.push(k + (((i >> 3) + i) & 1));
  }
  return minor.length < 2 || (minor[0][0] === 'b' && minor.every((m) => m === minor[0]));
}

export function fromFen(fen) {
  const [rows, t, cas, ep] = fen.split(' ');
  const b = [];
  for (const ch of rows) {
    if (ch === '/') continue;
    if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) b.push('');
    else b.push(ch);
  }
  return { b, ids: b.map((p, i) => (p ? i + 1 : 0)), t: t === 'w' ? 0 : 1, cas: cas === '-' ? '' : cas, ep: ep === '-' ? -1 : at(ep), half: 0, reps: {}, last: null, lost: [], res: null };
}

export default {
  id: 'chess',
  name: 'Chess',
  min: 2,
  max: 2,
  about: 'Trap the other king. Castling, en passant and promotion all work.',
  init() {
    const b = [...START].map((c) => (c === '.' ? '' : c));
    const s = { b, ids: b.map((p, i) => (p ? i + 1 : 0)), t: 0, cas: 'KQkq', ep: -1, half: 0, reps: {}, last: null, lost: [], res: null };
    s.reps[key(s)] = 1;
    return s;
  },
  turn: (s) => s.t,
  legal,
  apply(s, mv) {
    if (typeof mv !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(mv)) fail('not a chess move');
    const f = at(mv.slice(0, 2));
    const t = at(mv.slice(2, 4));
    const m = legal(s).find((x) => x.f === f && x.t === t && (x.p || '') === (mv[4] || ''));
    if (!m) fail(mv);
    const mover = s.t;
    const n = advance(s, m);
    if (n.taken) s.lost.push(n.taken);
    delete n.taken;
    Object.assign(s, n);
    s.last = [m.f, m.t];
    if (s.half === 0) s.reps = {};
    const k = key(s);
    s.reps[k] = (s.reps[k] || 0) + 1;
    if (!legal(s).length) s.res = inCheck(s) ? { winners: [mover], why: 'Checkmate' } : { winners: [], why: 'Stalemate' };
    else if (deadPosition(s.b)) s.res = { winners: [], why: 'Not enough pieces to win' };
    else if (s.reps[k] >= 3) s.res = { winners: [], why: 'Same position three times' };
    else if (s.half >= 100) s.res = { winners: [], why: 'Fifty moves without progress' };
  },
  result: (s) => s.res,
  note: (s) => (inCheck(s) ? 'Check' : ''),
  colors: () => ['#ffffff', '#1f2a44'],
};
