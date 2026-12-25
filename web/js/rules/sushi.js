import { best, fail, range, shuffle, stamp, sum } from './util.js';

// kind, how many in the deck, short rule
export const DISH = {
  tempura: { name: 'Tempura', many: 14, text: 'A pair scores 5' },
  sashimi: { name: 'Sashimi', many: 14, text: 'Three score 10' },
  dumpling: { name: 'Dumpling', many: 14, text: '1, 3, 6, 10, 15 for one to five' },
  roll2: { name: 'Two rolls', many: 12, rolls: 2, text: 'Most rolls 6, second 3' },
  roll3: { name: 'Three rolls', many: 8, rolls: 3, text: 'Most rolls 6, second 3' },
  roll1: { name: 'One roll', many: 6, rolls: 1, text: 'Most rolls 6, second 3' },
  salmon: { name: 'Salmon nigiri', many: 10, pts: 2, text: 'Scores 2, tripled on wasabi' },
  squid: { name: 'Squid nigiri', many: 5, pts: 3, text: 'Scores 3, tripled on wasabi' },
  egg: { name: 'Egg nigiri', many: 5, pts: 1, text: 'Scores 1, tripled on wasabi' },
  mochi: { name: 'Mochi', many: 10, text: 'At the end: most +6, fewest -6' },
  wasabi: { name: 'Wasabi', many: 6, text: 'Triples your next nigiri' },
  sticks: { name: 'Chopsticks', many: 4, text: 'Later, take two dishes at once' },
};
const DECK = [].concat(...Object.keys(DISH).map((k) => Array(DISH[k].many).fill(k)));
const HAND = [0, 0, 10, 9, 8, 7];

const live = (s) => range(s.n).filter((p) => !s.out[p]);

// Points for one plate, leaving out rolls and mochi, which compare players.
export function plateScore(plate) {
  const c = (k) => plate.filter((x) => x.k === k).length;
  const nigiri = sum(plate.map((x) => (DISH[x.k].pts || 0) * (x.hot ? 3 : 1)));
  return Math.floor(c('tempura') / 2) * 5 + Math.floor(c('sashimi') / 3) * 10 + [0, 1, 3, 6, 10, 15][Math.min(5, c('dumpling'))] + nigiri;
}
export const rolls = (plate) => sum(plate.map((x) => DISH[x.k].rolls || 0));

function deal(s) {
  const size = HAND[s.n];
  s.hand = range(s.n).map((p) => (s.out[p] ? [] : s.deck.splice(0, size)));
  s.plate = range(s.n).map(() => []);
  s.pick = Array(s.n).fill(null);
}

function endRound(s) {
  const who = live(s);
  const gain = range(s.n).map((p) => (s.out[p] ? 0 : plateScore(s.plate[p])));
  const r = range(s.n).map((p) => (s.out[p] ? 0 : rolls(s.plate[p])));
  const rank = [...new Set(who.map((p) => r[p]).filter(Boolean))].sort((a, b) => b - a);
  const first = who.filter((p) => r[p] === rank[0]);
  if (rank.length) first.forEach((p) => { gain[p] += Math.floor(6 / first.length); });
  if (rank.length > 1 && first.length === 1) {
    const second = who.filter((p) => r[p] === rank[1]);
    second.forEach((p) => { gain[p] += Math.floor(3 / second.length); });
  }
  who.forEach((p) => { s.pts[p] += gain[p]; s.mochi[p] += s.plate[p].filter((x) => x.k === 'mochi').length; });
  s.sum = { round: s.round, gain, plates: s.plate, sweet: null };
  if (s.round < 3) { s.round++; deal(s); return; }
  const m = who.map((p) => s.mochi[p]);
  const [hi, lo] = [Math.max(...m), Math.min(...m)];
  const sweet = Array(s.n).fill(0);
  if (hi !== lo) {
    const top = who.filter((p) => s.mochi[p] === hi);
    const low = who.filter((p) => s.mochi[p] === lo);
    top.forEach((p) => { sweet[p] += Math.floor(6 / top.length); });
    if (who.length > 2) low.forEach((p) => { sweet[p] -= Math.floor(6 / low.length); });
    who.forEach((p) => { s.pts[p] += sweet[p]; });
  }
  s.sum.sweet = sweet;
  const w = best(s, s.pts, s.mochi);
  s.res = { winners: w, why: `${s.pts[w[0]]} points` };
}

// Once everyone has chosen, all plates change at the same moment and the hands move on.
function reveal(s) {
  const who = live(s);
  if (s.res || !who.every((p) => s.pick[p])) return;
  s.last = range(s.n).map(() => []);
  who.forEach((p) => {
    const taken = s.pick[p].map((i) => s.hand[p][i]);
    s.hand[p] = s.hand[p].filter((_, i) => !s.pick[p].includes(i));
    if (taken.length === 2) {
      s.plate[p].splice(s.plate[p].findIndex((x) => x.k === 'sticks'), 1);
      s.hand[p].push('sticks');
    }
    taken.forEach((k) => {
      const item = { k };
      if (DISH[k].pts) {
        const w = s.plate[p].find((x) => x.k === 'wasabi' && !x.used);
        if (w) { w.used = true; item.hot = true; }
      }
      s.plate[p].push(item);
    });
    s.last[p] = taken;
  });
  s.pick.fill(null);
  s.turn++;
  const hands = who.map((p) => s.hand[p]);
  who.forEach((p, i) => { s.hand[p] = hands[(i + who.length - 1) % who.length]; });
  if (who.every((p) => !s.hand[p].length)) endRound(s);
}

export default {
  id: 'sushi',
  name: 'Sushi Parade',
  min: 2,
  max: 5,
  cafe: true,
  adv: true,
  hidden: true,
  simul: true,
  about: 'Everyone picks a dish at the same moment, then the hands move along the belt. Collect pairs, trios and the most rolls over three rounds.',
  init(n, seed) {
    const s = { n, seed, deck: shuffle(DECK, seed), round: 1, turn: 0, seq: Array(n).fill(0), out: Array(n).fill(false), pts: Array(n).fill(0), mochi: Array(n).fill(0), last: null, sum: null, res: null };
    deal(s);
    return s;
  },
  turn: (s) => { const w = live(s).filter((p) => !s.pick[p]); return w.length ? w[0] : live(s)[0]; },
  can: (s, p) => !s.res && !s.out[p],
  wait: (s, p) => !s.pick[p],
  tag: (s, p) => (s.pick[p] && !s.res ? 'Picked' : ''),
  moves(s, p) {
    const one = s.hand[p].map((_, i) => ({ k: 'pick', n: s.turn, c: [i] }));
    if (s.hand[p].length < 2 || !s.plate[p].some((x) => x.k === 'sticks')) return one;
    return [...one, ...range(s.hand[p].length - 1).map((i) => ({ k: 'pick', n: s.turn, c: [i, i + 1] }))];
  },
  apply(s, m) {
    stamp(s, m);
    if (m.k !== 'pick' || m.n !== s.turn) fail('that turn is over');
    const h = s.hand[m.p];
    if (!Array.isArray(m.c) || m.c.length < 1 || m.c.length > 2 || new Set(m.c).size !== m.c.length || m.c.some((i) => !Number.isInteger(i) || i < 0 || i >= h.length)) fail('pick a dish');
    if (m.c.length === 2 && !s.plate[m.p].some((x) => x.k === 'sticks')) fail('you need chopsticks for two');
    s.pick[m.p] = m.c.slice();
    reveal(s);
  },
  drop(s, p) { s.out[p] = true; s.hand[p] = []; s.pick[p] = null; reveal(s); },
  result: (s) => s.res,
  note: (s) => `Round ${s.round} of 3`,
  score: (s) => s.pts.slice(),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b', '#9150c8'].slice(0, s.n),
};
