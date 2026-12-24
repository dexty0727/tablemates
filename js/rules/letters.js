import { fail, range, shuffle, sum } from './util.js';

export const CARDS = {
  1: { name: 'Watchman', many: 5, text: 'Name a player and a card. If they hold it, they are out.' },
  2: { name: 'Gossip', many: 2, text: 'Look at another player’s card.' },
  3: { name: 'Duellist', many: 2, text: 'Compare cards with a player. The lower one is out.' },
  4: { name: 'Bodyguard', many: 2, text: 'Nobody can pick you until your next turn.' },
  5: { name: 'Thief', many: 2, text: 'Pick anyone, even yourself, to throw away their card and draw again.' },
  6: { name: 'Envoy', many: 1, text: 'Swap cards with another player.' },
  7: { name: 'Duchess', many: 1, text: 'Must be played if you also hold the Thief or the Envoy.' },
  8: { name: 'Heir', many: 1, text: 'If this ever leaves your hand, you are out.' },
};
const GOAL = { 2: 4, 3: 3, 4: 3 };
const say = (s, text) => { s.log.push(text); if (s.log.length > 12) s.log.shift(); };
const alive = (s) => range(s.n).filter((p) => !s.dead[p]);

function begin(s) {
  s.deal++;
  s.deck = shuffle([].concat(...Object.keys(CARDS).map((c) => Array(CARDS[c].many).fill(Number(c)))), `${s.seed}/${s.deal}`);
  s.spare = s.deck.pop();
  s.open = s.n === 2 ? [s.deck.pop(), s.deck.pop(), s.deck.pop()] : [];
  s.dead = s.out.slice();
  s.safe = Array(s.n).fill(false);
  s.disc = range(s.n).map(() => []);
  s.hand = range(s.n).map((p) => (s.dead[p] ? [] : [s.deck.pop()]));
  s.hand[s.t].push(s.deck.pop());
}

export function targets(s, c) {
  if (![1, 2, 3, 5, 6].includes(c)) return [];
  return alive(s).filter((p) => (p === s.t ? c === 5 : !s.safe[p]));
}
export function playable(s) {
  const h = s.hand[s.t];
  return h.includes(7) && (h.includes(5) || h.includes(6)) ? [7] : [...new Set(h)];
}

function kill(s, p) {
  s.dead[p] = true;
  s.disc[p].push(...s.hand[p]);
  s.hand[p] = [];
}

function endRound(s) {
  const left = alive(s);
  const rank = (p) => (s.hand[p][0] || 0) * 1000 + sum(s.disc[p]);
  const top = Math.max(...left.map(rank));
  const won = left.filter((p) => rank(p) === top);
  won.forEach((p) => { s.pts[p]++; });
  s.shown = left.map((p) => [p, s.hand[p][0]]);
  s.wonBy = won;
  say(s, `${won.map((p) => `{${p}}`).join(' and ')} won the round${left.length > 1 ? ` with the ${CARDS[s.hand[won[0]][0]].name}` : ', last one standing'}`);
  const champs = range(s.n).filter((p) => s.pts[p] >= GOAL[s.n] && !s.out[p]);
  if (champs.length) {
    s.res = { winners: champs, why: `${GOAL[s.n]} letters delivered` };
    return;
  }
  s.t = won[0];
  begin(s);
}

function next(s) {
  if (alive(s).length === 1 || !s.deck.length) { endRound(s); return; }
  do s.t = (s.t + 1) % s.n; while (s.dead[s.t]);
  s.safe[s.t] = false;
  s.hand[s.t].push(s.deck.pop());
}

export default {
  id: 'letters',
  name: 'Palace Letters',
  min: 2,
  max: 4,
  cafe: true,
  hidden: true,
  about: 'Hold one card, draw one, play one. Knock rivals out or finish with the highest card. Quick rounds of bluff and luck.',
  init(n, seed) {
    const s = { n, seed, deal: 0, t: 0, pts: Array(n).fill(0), out: Array(n).fill(false), log: [], peek: null, shown: [], wonBy: [], res: null };
    begin(s);
    return s;
  },
  goal: (s) => GOAL[s.n],
  turn: (s) => s.t,
  legal(s) {
    return [].concat(...playable(s).map((c) => {
      const ts = targets(s, c);
      if (!ts.length) return [{ c }];
      return [].concat(...ts.map((t) => (c === 1 ? range(7).map((g) => ({ c, t, g: g + 2 })) : [{ c, t }])));
    }));
  },
  apply(s, m) {
    if (!m || typeof m !== 'object' || !playable(s).includes(m.c)) fail('cannot play that card');
    const { c, t } = m;
    const ts = targets(s, c);
    if (ts.length && !ts.includes(t)) fail('pick a player');
    if (c === 1 && ts.length && !(Number.isInteger(m.g) && m.g >= 2 && m.g <= 8)) fail('name a card');
    const me = s.t;
    const h = s.hand[me];
    h.splice(h.indexOf(c), 1);
    s.disc[me].push(c);
    s.peek = null;
    const did = `{${me}} played the ${CARDS[c].name}`;
    if (c === 8) { kill(s, me); say(s, `${did} and is out`); }
    else if (c === 4) { s.safe[me] = true; say(s, `${did} and is protected`); }
    else if (c === 7 || !ts.length) say(s, did + (c === 7 ? '' : ', with nobody to pick'));
    else if (c === 1) {
      const hit = s.hand[t][0] === m.g;
      say(s, `${did} and guessed that {${t}} holds the ${CARDS[m.g].name}. ${hit ? `Right, {${t}} is out` : 'Wrong'}`);
      if (hit) kill(s, t);
    } else if (c === 2) {
      s.peek = { by: me, of: t, c: s.hand[t][0] };
      say(s, `${did} and looked at {${t}}’s card`);
    } else if (c === 3) {
      const d = h[0] - s.hand[t][0];
      s.peek = { by: me, of: t, c: s.hand[t][0], both: h[0] };
      const lost = d > 0 ? t : d < 0 ? me : -1;
      say(s, `${did} against {${t}}. ${lost < 0 ? 'A tie, both stay in' : `{${lost}} is out`}`);
      if (lost >= 0) kill(s, lost);
    } else if (c === 5) {
      const x = s.hand[t][0];
      say(s, `${did} on ${t === me ? 'themselves' : `{${t}}`}. The ${CARDS[x].name} was thrown away${x === 8 ? `, so {${t}} is out` : ''}`);
      if (x === 8) kill(s, t);
      else { s.disc[t].push(x); s.hand[t] = [s.deck.length ? s.deck.pop() : s.spare]; }
    } else {
      [s.hand[me], s.hand[t]] = [s.hand[t], s.hand[me]];
      say(s, `${did} and swapped cards with {${t}}`);
    }
    next(s);
  },
  drop(s, seat) {
    s.out[seat] = true;
    s.peek = null;
    if (s.dead[seat]) return;
    kill(s, seat);
    if (s.t === seat || alive(s).length === 1) next(s);
  },
  result: (s) => s.res,
  note: () => 'Play one of your two cards',
  score: (s) => s.pts.slice(),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b'].slice(0, s.n),
};
