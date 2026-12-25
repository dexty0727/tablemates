import { fail, range, shuffle, sum } from './util.js';

// Two packs and two printed jokers. Card id: 0-51 and 52-103, jokers 104 and 105.
// Rank 0 is an ace, 10-12 are J Q K. Suits: spades, hearts, diamonds, clubs.
export const rank = (id) => (id >= 104 ? -1 : id % 13);
export const suit = (id) => (id >= 104 ? -1 : Math.floor((id % 52) / 13));
export const isWild = (id, wild) => id >= 104 || rank(id) === wild;
const face = (r) => (r === 0 || r > 9 ? 10 : r + 1);
export const points = (id, wild) => (isWild(id, wild) ? 0 : face(rank(id)));
const TARGET = 101;
const CAP = 80;

// Finds the split of a hand into runs and sets that leaves the fewest points over.
// A hand needs a pure run (no jokers) and a second run before anything else counts.
function split(natural, jokers, needPure, needRuns) {
  const c = Array(52).fill(0);
  natural.forEach((id) => { c[id % 52]++; });
  const memo = new Map();
  const go = (j, pure, runs) => {
    let x = 0;
    while (x < 52 && !c[x]) x++;
    if (x === 52) return pure || runs ? null : { d: 0, m: null };
    const key = `${c.join('')}${j}${pure}${runs}`;
    if (memo.has(key)) return memo.get(key);
    let top = null;
    const r = x % 13;
    const s = x - r;
    const keep = (cost, meld, jj, p, q) => {
      if (top && cost >= top.d) return;
      const rest = go(jj, p, q);
      if (rest && (!top || cost + rest.d < top.d)) top = { d: cost + rest.d, m: meld, next: rest };
    };
    // Runs that start with this card, going up, or down from a high ace.
    (r === 0 ? [1, -1] : [1]).forEach((dir) => {
      const used = [x];
      c[x]--;
      const grow = (len, jk) => {
        if (len >= 3) keep(0, { k: jk ? 'run' : 'pure', n: used.slice(), j: jk }, j - jk, jk ? pure : 0, Math.max(0, runs - 1));
        if (len === 5) return;
        const at = dir > 0 ? r + len : 13 - len;
        const y = s + at;
        if (at >= 0 && at < 13 && c[y]) { c[y]--; used.push(y); grow(len + 1, jk); used.pop(); c[y]++; }
        if (dir > 0 && r + len === 13 && c[s]) { c[s]--; used.push(s); grow(len + 1, jk); used.pop(); c[s]++; }
        if (jk < j) grow(len + 1, jk + 1);
      };
      grow(1, 0);
      c[x]++;
    });
    // Sets: the same rank in different suits.
    const mates = range(4).map((k) => k * 13 + r).filter((y) => y > x && c[y]);
    for (let bits = 0; bits < 1 << mates.length; bits++) {
      const used = [x, ...mates.filter((_, i) => bits & (1 << i))];
      for (let jk = Math.max(0, 3 - used.length); jk <= Math.min(j, 4 - used.length); jk++) {
        used.forEach((y) => { c[y]--; });
        keep(0, { k: 'set', n: used, j: jk }, j - jk, pure, runs);
        used.forEach((y) => { c[y]++; });
      }
    }
    c[x]--;
    keep(face(r), { k: 'left', n: [x], j: 0 }, j, pure, runs);
    c[x]++;
    memo.set(key, top);
    return top;
  };
  return go(jokers, needPure, needRuns);
}

const cache = new Map();
// { points, melds: [{k, cards}], left: [cards], ok } for a hand.
export function arrange(hand, wild) {
  const key = `${hand.slice().sort((a, b) => a - b)}/${wild}`;
  if (cache.has(key)) return cache.get(key);
  const jokers = hand.filter((id) => id >= 104);
  const wilds = hand.filter((id) => id < 104 && rank(id) === wild);
  const plain = hand.filter((id) => id < 104 && rank(id) !== wild);
  const total = sum(hand.map((id) => points(id, wild)));
  let top = null;
  const attempt = (needPure, needRuns, charge) => {
    // A card of the wild rank may also be used as itself, which matters for pure runs.
    const free = Math.min(3, wilds.length);
    for (let bits = 0; bits < 1 << free; bits++) {
      const asSelf = wilds.filter((_, i) => i < free && bits & (1 << i));
      const asJoker = [...jokers, ...wilds.filter((id) => !asSelf.includes(id))];
      const got = split([...plain, ...asSelf], asJoker.length, needPure, needRuns);
      if (!got) continue;
      const melds = [];
      const left = [];
      const pool = [...plain, ...asSelf];
      const jk = asJoker.slice();
      const take = (y) => pool.splice(pool.findIndex((id) => id % 52 === y), 1)[0];
      for (let n = got; n && n.m; n = n.next) {
        const cards = n.m.n.map(take);
        if (n.m.k === 'left') left.push(...cards);
        else melds.push({ k: n.m.k, j: n.m.j, cards: [...cards, ...jk.splice(0, n.m.j)] });
      }
      const spare = jk.length;
      left.push(...jk);
      const pts = charge(melds, left);
      // Spare jokers can always lengthen a run, so they never spoil a finished hand.
      const ok = needPure && needRuns === 2 && left.length === spare && melds.length > 0;
      if (!top || (ok && !top.ok) || (ok === top.ok && pts < top.points)) top = { points: pts, melds, left, ok: !!ok };
    }
  };
  const loose = (_, left) => sum(left.map((id) => points(id, wild)));
  attempt(1, 2, loose);
  if (!top) attempt(1, 1, (melds) => { const p = melds.filter((m) => m.k === 'pure').map((m) => sum(m.cards.map((id) => points(id, wild)))); return total - Math.max(...p); });
  if (!top) attempt(0, 0, () => total);
  top.points = Math.min(CAP, top.points);
  if (cache.size > 400) cache.clear();
  cache.set(key, top);
  return top;
}

const live = (s) => range(s.n).filter((p) => !s.out[p]);
const playing = (s) => live(s).filter((p) => !s.fold[p]);
const next = (s, p) => { let q = p; do q = (q + 1) % s.n; while (s.out[q] || s.fold[q]); return q; };

function deal(s) {
  s.round++;
  const deck = shuffle(range(106), `${s.seed}/deal${s.round}`);
  s.hand = range(s.n).map((p) => (s.out[p] ? [] : deck.splice(0, 13)));
  const w = deck.pop();
  s.wildCard = w;
  s.wild = w >= 104 ? 0 : rank(w);
  s.pile = [deck.pop()];
  s.stock = deck;
  s.fold = Array(s.n).fill(false);
  s.moved = Array(s.n).fill(false);
  s.pay = Array(s.n).fill(0);
  s.phase = 'draw';
  s.got = -1;
  s.sum = null;
  s.last = null;
  do s.dealer = (s.dealer + 1) % s.n; while (s.out[s.dealer]);
  s.t = next(s, s.dealer);
}
function endDeal(s, winner, shown) {
  live(s).forEach((p) => { if (p !== winner && !s.fold[p]) s.pay[p] = shown ? Math.max(2, arrange(s.hand[p], s.wild).points) : 0; });
  s.pay[winner] = 0;
  live(s).forEach((p) => { s.tot[p] += s.pay[p]; });
  s.sum = { winner, shown };
  s.phase = 'done';
  if (live(s).some((p) => s.tot[p] >= TARGET)) {
    const low = Math.min(...live(s).map((p) => s.tot[p]));
    s.res = { winners: live(s).filter((p) => s.tot[p] === low), why: `Lowest score, ${low}` };
  }
}

export default {
  id: 'rummy',
  name: 'Rummy',
  min: 2,
  max: 6,
  cafe: true,
  adv: true,
  hidden: true,
  autoDelay: 25000,
  about: '13-card Indian rummy. Make runs and sets, with at least one run that uses no joker. Lowest score wins when someone reaches 101.',
  init(n, seed) {
    const s = { n, seed, round: 0, dealer: n - 1, t: 0, out: Array(n).fill(false), tot: Array(n).fill(0), res: null };
    deal(s);
    return s;
  },
  turn: (s) => (s.phase === 'done' ? live(s)[0] : s.t),
  can: (s, p) => !s.res && !s.out[p] && (s.phase === 'done' || p === s.t),
  wait: (s, p) => s.phase !== 'done' && p === s.t,
  tag: (s, p) => (s.fold[p] ? 'Dropped' : ''),
  auto: (s) => (s.phase === 'done' ? { k: 'deal', n: s.round } : null),
  legal(s) {
    if (s.phase === 'done') return [{ k: 'deal', n: s.round }];
    if (s.phase === 'draw') return [{ k: 'draw' }, ...(this.canTake(s) ? [{ k: 'take' }] : []), { k: 'fold' }];
    return s.hand[s.t].filter((c) => c !== s.got).map((c) => ({ k: 'toss', c }));
  },
  canTake: (s) => s.pile.length > 0 && !isWild(s.pile[s.pile.length - 1], s.wild),
  // The card to put face down so the other thirteen finish the hand, or -1.
  finish(s, p) {
    if (s.phase !== 'toss' || p !== s.t) return -1;
    const h = s.hand[p];
    // One card over is worth at most ten points, so anything above that cannot be finished yet.
    if (arrange(h, s.wild).points > 10) return -1;
    const c = h.find((x, i) => arrange(h.filter((_, j) => j !== i), s.wild).ok);
    return c === undefined ? -1 : c;
  },
  apply(s, m) {
    if (!m || typeof m !== 'object') fail('not a rummy move');
    if (m.k === 'deal') {
      if (s.phase !== 'done' || m.n !== s.round) fail('already dealt');
      deal(s);
      return;
    }
    if (s.phase === 'done') fail('wait for the deal');
    const p = s.t;
    const h = s.hand[p];
    if (s.phase === 'draw') {
      if (m.k === 'fold') {
        s.fold[p] = true;
        s.pay[p] = s.moved[p] ? 40 : 20;
        s.last = { p, k: 'fold' };
        const left = playing(s);
        if (left.length === 1) endDeal(s, left[0], false);
        else s.t = next(s, p);
        return;
      }
      if (m.k === 'take') {
        if (!this.canTake(s)) fail('you cannot pick up a joker');
        s.got = s.pile.pop();
        s.last = { p, k: 'take', c: s.got };
      } else if (m.k === 'draw') {
        if (!s.stock.length) { const top = s.pile.pop(); s.stock = shuffle(s.pile, `${s.seed}/again${s.round}/${s.pile.length}`); s.pile = [top]; }
        s.got = s.stock.pop();
        s.last = { p, k: 'draw' };
      } else fail('draw a card first');
      h.push(s.got);
      s.phase = 'toss';
      return;
    }
    if (!h.includes(m.c) || (m.k !== 'toss' && m.k !== 'show')) fail('throw a card away');
    if (m.k === 'toss' && m.c === s.got && s.last.k === 'take') fail('you just picked that card up');
    h.splice(h.indexOf(m.c), 1);
    s.pile.push(m.c);
    s.moved[p] = true;
    s.last = { p, k: m.k, c: m.c };
    if (m.k === 'show') {
      if (!arrange(h, s.wild).ok) fail('that hand is not finished');
      endDeal(s, p, true);
      return;
    }
    s.phase = 'draw';
    s.got = -1;
    s.t = next(s, p);
  },
  drop(s, p) {
    const turn = s.t === p && s.phase !== 'done';
    const to = turn && playing(s).length > 1 ? next(s, p) : s.t;
    s.out[p] = true;
    s.stock.unshift(...s.hand[p]);
    s.hand[p] = [];
    if (s.phase === 'done') return;
    const left = playing(s);
    if (left.length === 1) { endDeal(s, left[0], false); return; }
    if (turn) { s.t = to; s.phase = 'draw'; s.got = -1; }
  },
  result: (s) => s.res,
  note: (s) => (s.phase === 'draw' ? 'Draw a card' : s.phase === 'toss' ? 'Throw one card away' : 'Ready for the next deal'),
  score: (s) => s.tot.slice(),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b', '#9150c8', '#f0872a'].slice(0, s.n),
};
