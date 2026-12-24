import { best, counts, fail, pass, range, shuffle, sum } from './util.js';

// Gems 0..4, wild 5. Costs below are written relative to the card's own colour and turned round
// the five colours, so every colour is equally useful.
const TIERS = [
  [[0, [0, 1, 1, 1, 1]], [0, [0, 2, 1, 1, 1]], [0, [0, 2, 2, 0, 1]], [0, [0, 0, 3, 0, 0]], [0, [0, 0, 2, 0, 2]], [0, [1, 0, 1, 3, 0]], [0, [0, 2, 0, 1, 2]], [1, [0, 0, 0, 4, 0]]],
  [[1, [0, 3, 2, 2, 0]], [1, [2, 0, 3, 0, 3]], [2, [0, 0, 5, 0, 0]], [2, [0, 1, 0, 4, 2]], [2, [0, 5, 0, 3, 0]], [3, [6, 0, 0, 0, 0]]],
  [[3, [0, 3, 3, 5, 3]], [4, [0, 0, 7, 0, 0]], [4, [3, 0, 6, 3, 0]], [5, [3, 0, 7, 0, 0]]],
];
export const CARDS = [].concat(...TIERS.map((tier, k) => [].concat(...range(5).map((c) => tier.map(([pts, cost]) => ({ tier: k, c, pts, cost: range(5).map((i) => cost[(i - c + 5) % 5]) }))))));
export const PATRONS = range(5).map((c) => range(5).map((i) => ((i - c + 5) % 5 < 2 ? 4 : 0))).concat(range(5).map((c) => range(5).map((i) => ((i - c + 5) % 5 < 3 ? 3 : 0))));

// Which tokens a player would hand over, or null if they cannot afford the card.
export function price(p, id) {
  const pay = Array(6).fill(0);
  CARDS[id].cost.forEach((v, i) => {
    const need = Math.max(0, v - p.won[i]);
    pay[i] = Math.min(need, p.gems[i]);
    pay[5] += need - pay[i];
  });
  return pay[5] <= p.gems[5] ? pay : null;
}

export function canTake(s, c) {
  if (!Array.isArray(c) || !c.length || c.length > 3 || c.some((x) => !Number.isInteger(x) || x < 0 || x > 4)) return false;
  if (c.length === 2 && c[0] === c[1]) return s.bank[c[0]] >= 4;
  if (new Set(c).size !== c.length || c.some((x) => !s.bank[x])) return false;
  return c.length === Math.min(3, s.bank.slice(0, 5).filter(Boolean).length);
}

function legal(s) {
  const p = s.p[s.t];
  if (s.over) {
    const c = Array(6).fill(0);
    let n = s.over;
    for (let i = 0; n; i = (i + 1) % 6) if (p.gems[i] > c[i]) { c[i]++; n--; }
    return [{ k: 'back', c }];
  }
  const out = [];
  const open = [].concat(...s.row).filter((x) => x >= 0);
  [...open, ...p.held].forEach((id) => { if (price(p, id)) out.push({ k: 'buy', id }); });
  if (p.held.length < 3) {
    open.forEach((id) => out.push({ k: 'hold', id }));
    s.deck.forEach((d, i) => { if (d.length) out.push({ k: 'hold', deck: i }); });
  }
  for (let a = 0; a < 5; a++) {
    if (canTake(s, [a, a])) out.push({ k: 'take', c: [a, a] });
    if (canTake(s, [a])) out.push({ k: 'take', c: [a] });
    for (let b = a + 1; b < 5; b++) {
      if (canTake(s, [a, b])) out.push({ k: 'take', c: [a, b] });
      for (let c = b + 1; c < 5; c++) if (canTake(s, [a, b, c])) out.push({ k: 'take', c: [a, b, c] });
    }
  }
  return out.length ? out : [{ k: 'skip' }];
}

const points = (p) => sum(p.cards.map((id) => CARDS[id].pts)) + p.patrons.length * 3;

function next(s) {
  const p = s.p[s.t];
  const visit = s.patrons.find((i) => PATRONS[i].every((v, c) => p.won[c] >= v));
  if (visit !== undefined) {
    s.patrons = s.patrons.filter((i) => i !== visit);
    p.patrons.push(visit);
  }
  if (points(p) >= 15) s.ending = true;
  if (pass(s) && s.ending) finish(s);
}
function finish(s) {
  const winners = best(s, s.p.map(points), s.p.map((p) => -p.cards.length));
  s.res = { winners, why: `${points(s.p[winners[0]])} points` };
}

function lift(s, id) {
  for (const [k, row] of s.row.entries()) {
    const i = row.indexOf(id);
    if (i >= 0) { row[i] = s.deck[k].length ? s.deck[k].pop() : -1; return true; }
  }
  return false;
}

export default {
  id: 'gems',
  name: 'Gem Traders',
  min: 2,
  max: 4,
  cafe: true,
  about: 'Collect gems to buy cards. Every card is a permanent gem that makes later cards cheaper. First to 15 points.',
  init(n, seed) {
    const s = { n, t: 0, out: Array(n).fill(false), bank: [...Array(5).fill([0, 0, 4, 5, 7][n]), 5], over: 0, ending: false, last: null, res: null };
    s.deck = range(3).map((k) => shuffle(range(CARDS.length).filter((i) => CARDS[i].tier === k), `${seed}/${k}`));
    s.row = s.deck.map((d) => range(4).map(() => d.pop()));
    s.patrons = shuffle(range(10), `${seed}/p`).slice(0, n + 1);
    s.p = range(n).map(() => ({ gems: Array(6).fill(0), won: Array(5).fill(0), cards: [], held: [], secret: [], patrons: [] }));
    return s;
  },
  turn: (s) => s.t,
  legal,
  apply(s, m) {
    if (!m || typeof m !== 'object') fail('not a gem move');
    const p = s.p[s.t];
    if (s.over) {
      if (m.k !== 'back' || !counts(m.c, 6) || sum(m.c) !== s.over || m.c.some((v, i) => v > p.gems[i])) fail('give back the extra gems');
      m.c.forEach((v, i) => { p.gems[i] -= v; s.bank[i] += v; });
      s.over = 0;
      next(s);
      return;
    }
    const last = { t: s.t, k: m.k };
    if (m.k === 'take') {
      if (!canTake(s, m.c)) fail('cannot take those gems');
      m.c.forEach((c) => { s.bank[c]--; p.gems[c]++; });
      last.c = m.c.slice();
    } else if (m.k === 'buy') {
      const mine = p.held.includes(m.id);
      if (!mine && !s.row.some((r) => r.includes(m.id))) fail('card is gone');
      if (m.id < 0) fail('no card there');
      const pay = price(p, m.id);
      if (!pay) fail('too expensive');
      pay.forEach((v, i) => { p.gems[i] -= v; s.bank[i] += v; });
      if (mine) { p.held = p.held.filter((x) => x !== m.id); p.secret = p.secret.filter((x) => x !== m.id); } else lift(s, m.id);
      p.cards.push(m.id);
      p.won[CARDS[m.id].c]++;
      last.id = m.id;
    } else if (m.k === 'hold') {
      if (p.held.length >= 3) fail('three cards held already');
      if (Number.isInteger(m.deck) && s.deck[m.deck] && s.deck[m.deck].length) {
        const id = s.deck[m.deck].pop();
        p.held.push(id);
        p.secret.push(id);
      } else if (Number.isInteger(m.id) && m.id >= 0 && lift(s, m.id)) {
        p.held.push(m.id);
        last.id = m.id;
      } else fail('card is gone');
      if (s.bank[5]) { s.bank[5]--; p.gems[5]++; }
    } else if (m.k !== 'skip' || legal(s)[0].k !== 'skip') fail('unknown action');
    s.last = last;
    s.over = Math.max(0, sum(p.gems) - 10);
    if (!s.over) next(s);
  },
  drop(s, seat) {
    s.out[seat] = true;
    s.p[seat].gems.forEach((v, i) => { s.bank[i] += v; });
    s.p[seat].gems.fill(0);
    if (s.t !== seat) return;
    s.over = 0;
    if (pass(s) && s.ending) finish(s);
  },
  result: (s) => s.res,
  note: (s) => (s.over ? `Give back ${s.over}, ten gems is the limit` : s.ending ? 'Last round' : 'Take gems or tap a card'),
  score: (s) => s.p.map(points),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b'].slice(0, s.n),
};
