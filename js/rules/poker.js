import { fail, range, shuffle, sum } from './util.js';

// Cards 0-51: rank = c % 13 (0 is a two, 12 an ace), suit = floor(c / 13).
export const rank = (c) => c % 13;
export const suit = (c) => Math.floor(c / 13);
export const NAMES = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
const START = 1000;
const BLINDS = [10, 20, 30, 50, 80, 120, 200, 300, 500, 1000];

function five(cs) {
  const r = cs.map(rank).sort((a, b) => b - a);
  const by = {};
  r.forEach((x) => { by[x] = (by[x] || 0) + 1; });
  const g = Object.keys(by).map(Number).sort((a, b) => by[b] - by[a] || b - a);
  const flush = cs.every((c) => suit(c) === suit(cs[0]));
  let high = -1;
  if (g.length === 5) { if (r[0] - r[4] === 4) high = r[0]; else if (r[0] === 12 && r[1] === 3) high = 3; }
  const kind = high >= 0 ? (flush ? 8 : 4) : flush ? 5 : by[g[0]] === 4 ? 7 : by[g[0]] === 3 ? (by[g[1]] === 2 ? 6 : 3) : by[g[0]] === 2 ? (by[g[1]] === 2 ? 2 : 1) : 0;
  const order = high >= 0 ? [high] : flush ? r : g;
  return range(5).reduce((v, i) => v * 14 + (order[i] === undefined ? 0 : order[i] + 1), kind);
}
// Best five of up to seven cards: a number that is higher for a better hand, and which cards.
export function rate(cs) {
  let top = { v: -1, cards: [] };
  const n = cs.length;
  const go = (from, got) => {
    if (got.length === 5) { const v = five(got); if (v > top.v) top = { v, cards: got }; return; }
    for (let i = from; i <= n - (5 - got.length); i++) go(i + 1, [...got, cs[i]]);
  };
  go(0, []);
  top.kind = Math.floor(top.v / 14 ** 5);
  return top;
}

const seated = (s) => range(s.n).filter((p) => !s.out[p] && s.chips[p] > 0);
const next = (s, p, ok) => { for (let i = 1; i <= s.n; i++) { const q = (p + i) % s.n; if (ok(q)) return q; } return -1; };
const inHand = (s, p) => s.cards[p].length > 0 && !s.fold[p];
const able = (s, p) => inHand(s, p) && s.chips[p] > 0;
export const potSize = (s) => sum(s.put);
export const blind = (s) => BLINDS[Math.min(BLINDS.length - 1, Math.floor((s.hands - 1) / 6))];

function bet(s, p, n) {
  const x = Math.min(n, s.chips[p]);
  s.chips[p] -= x;
  s.bet[p] += x;
  s.put[p] += x;
}

function deal(s) {
  const on = seated(s);
  if (on.length < 2) { s.phase = 'over'; s.res = { winners: on, why: 'Won all the chips' }; return; }
  s.hands++;
  s.phase = 'play';
  s.button = next(s, s.button, (p) => on.includes(p));
  const deck = shuffle(range(52), `${s.seed}/hand${s.hands}`);
  s.cards = range(s.n).map((p) => (on.includes(p) ? deck.splice(0, 2) : []));
  s.deck = deck;
  s.board = [];
  s.fold = Array(s.n).fill(false);
  s.bet = Array(s.n).fill(0);
  s.put = Array(s.n).fill(0);
  s.acted = Array(s.n).fill(false);
  s.show = null;
  s.act = Array(s.n).fill('');
  const b = blind(s);
  const small = on.length === 2 ? s.button : next(s, s.button, (p) => on.includes(p));
  const big = next(s, small, (p) => on.includes(p));
  bet(s, small, b);
  bet(s, big, b * 2);
  s.act[small] = `Blind ${s.bet[small]}`;
  s.act[big] = `Blind ${s.bet[big]}`;
  s.cur = b * 2;
  s.raise = b * 2;
  s.t = big;
  onward(s);
}

// Side pots: each layer goes to the best hand among those who paid into it.
function payout(s) {
  const alive = range(s.n).filter((p) => inHand(s, p));
  const open = alive.length > 1;
  const hands = range(s.n).map((p) => (open && alive.includes(p) ? rate([...s.cards[p], ...s.board]) : null));
  const won = Array(s.n).fill(0);
  let paid = 0;
  [...new Set(alive.map((p) => s.put[p]))].sort((a, b) => a - b).forEach((level) => {
    const pot = sum(s.put.map((v) => Math.max(0, Math.min(v, level) - paid)));
    const who = alive.filter((p) => s.put[p] >= level);
    const top = open ? Math.max(...who.map((p) => hands[p].v)) : 0;
    const win = open ? who.filter((p) => hands[p].v === top) : who;
    win.forEach((p) => { won[p] += Math.floor(pot / win.length); });
    let odd = pot % win.length;
    for (let p = next(s, s.button, (q) => win.includes(q)); odd > 0; p = next(s, p, (q) => win.includes(q))) { won[p]++; odd--; }
    paid = level;
  });
  // Folded players can have paid more than anyone still in; that belongs to the last pot.
  const rest = sum(s.put) - sum(won);
  if (rest > 0) won[won.indexOf(Math.max(...won))] += rest;
  won.forEach((v, p) => { s.chips[p] += v; });
  s.show = { won, hands: hands.map((h) => h && { kind: h.kind, cards: h.cards }), open };
  s.put = Array(s.n).fill(0);
  s.bet = Array(s.n).fill(0);
  s.phase = 'show';
  if (seated(s).length < 2) { s.phase = 'over'; s.res = { winners: seated(s), why: 'Won all the chips' }; }
}

function onward(s) {
  for (;;) {
    if (range(s.n).filter((p) => inHand(s, p)).length < 2) { payout(s); return; }
    const free = range(s.n).filter((p) => able(s, p));
    const needs = (p) => able(s, p) && (s.bet[p] < s.cur || (!s.acted[p] && free.length > 1));
    const q = next(s, s.t, needs);
    if (q >= 0) { s.t = q; return; }
    if (s.board.length === 5) { payout(s); return; }
    s.board.push(...s.deck.splice(0, s.board.length ? 1 : 3));
    s.bet.fill(0);
    s.acted.fill(false);
    s.cur = 0;
    s.raise = blind(s) * 2;
    s.act = s.act.map((a, p) => (s.fold[p] || !s.chips[p] ? a : ''));
    s.t = s.button;
  }
}

export default {
  id: 'poker',
  name: 'Poker Night',
  min: 2,
  max: 8,
  cafe: true,
  adv: true,
  hidden: true,
  autoDelay: 12000,
  about: 'Texas hold’em. The app deals, runs the blinds and splits the pots. Play chips only, no real money. Last one with chips wins.',
  init(n, seed) {
    const s = { n, seed, hands: 0, button: n - 1, t: 0, out: Array(n).fill(false), chips: Array(n).fill(START), res: null };
    deal(s);
    return s;
  },
  turn: (s) => (s.phase === 'play' ? s.t : seated(s)[0]),
  can: (s, p) => !s.res && !s.out[p] && (s.phase === 'play' ? p === s.t : s.chips[p] > 0),
  auto: (s) => (s.phase === 'show' ? { k: 'deal', n: s.hands } : null),
  wait: (s, p) => s.phase === 'play' && p === s.t,
  tag: (s, p) => [s.button === p ? 'Dealer' : '', s.act[p]].filter(Boolean).join(', '),
  gone: (s, p) => (!s.out[p] && !s.chips[p] && (s.phase !== 'play' || !inHand(s, p)) ? 'Out of chips' : ''),
  // What the player on turn can do: chips to call, and the lowest and highest total for a raise.
  options(s) {
    const p = s.t;
    const all = s.bet[p] + s.chips[p];
    return { call: Math.min(s.cur - s.bet[p], s.chips[p]), low: Math.min(all, s.cur + s.raise), high: all, canRaise: all > s.cur };
  },
  legal(s) {
    if (s.phase === 'show') return [{ k: 'deal', n: s.hands }];
    const o = this.options(s);
    const out = [{ k: 'call' }];
    if (o.call) out.push({ k: 'fold' });
    if (o.canRaise) { out.push({ k: 'raise', to: o.low }); if (o.high > o.low) out.push({ k: 'raise', to: o.high }); }
    return out;
  },
  apply(s, m) {
    if (!m || typeof m !== 'object') fail('not a poker move');
    if (m.k === 'deal') {
      if (s.phase !== 'show' || m.n !== s.hands) fail('already dealt');
      deal(s);
      return;
    }
    if (s.phase !== 'play') fail('wait for the deal');
    const p = s.t;
    const o = this.options(s);
    if (m.k === 'fold') { s.fold[p] = true; s.act[p] = 'Fold'; } else if (m.k === 'call') {
      bet(s, p, o.call);
      s.act[p] = !o.call ? 'Check' : s.chips[p] ? `Call ${o.call}` : 'All in';
    } else if (m.k === 'raise') {
      if (!o.canRaise || !Number.isInteger(m.to) || m.to > o.high || m.to < o.low || m.to <= s.cur) fail('that raise is not allowed');
      s.raise = Math.max(s.raise, m.to - s.cur);
      const first = !s.cur;
      bet(s, p, m.to - s.bet[p]);
      s.cur = m.to;
      s.acted.fill(false);
      s.act[p] = s.chips[p] ? `${first ? 'Bet' : 'Raise to'} ${m.to}` : 'All in';
    } else fail('unknown action');
    s.acted[p] = true;
    onward(s);
  },
  drop(s, p) {
    s.out[p] = true;
    if (s.phase === 'play' && inHand(s, p)) {
      s.fold[p] = true;
      s.act[p] = 'Fold';
      s.chips[p] = 0;
      if (s.t === p || range(s.n).filter((q) => inHand(s, q)).length < 2) onward(s);
    } else s.chips[p] = 0;
    if (!s.res && s.phase !== 'play' && seated(s).length < 2) { s.phase = 'over'; s.res = { winners: seated(s), why: 'Won all the chips' }; }
  },
  result: (s) => s.res,
  note: (s) => (s.phase === 'show' ? 'Ready for the next hand' : `Pot ${potSize(s)}`),
  score: (s) => s.chips.slice(),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b', '#9150c8', '#2b2f45', '#f0872a', '#6fcfc4'].slice(0, s.n),
};
