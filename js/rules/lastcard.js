import { fail, range, shuffle, stamp } from './util.js';

// Cards: { c: colour 0-3 or 4 for wild, v: 0-9, 10 skip, 11 turn round, 12 draw two, 13 wild, 14 wild draw four }
export const CARDS = [
  ...[].concat(...range(4).map((c) => [0, ...range(12).map((v) => v + 1), ...range(12).map((v) => v + 1)].map((v) => ({ c, v })))),
  ...range(4).map(() => ({ c: 4, v: 13 })), ...range(4).map(() => ({ c: 4, v: 14 })),
];
export const COLOR = ['red', 'blue', 'green', 'yellow'];
export const label = (id) => { const { c, v } = CARDS[id]; return v === 13 ? 'wild' : v === 14 ? 'wild draw four' : `${COLOR[c]} ${v < 10 ? v : ['skip', 'turn round', 'draw two'][v - 10]}`; };

const live = (s) => range(s.n).filter((p) => !s.out[p]);
export const after = (s, p) => { let q = p; do q = (q + s.dir + s.n) % s.n; while (s.out[q]); return q; };

function give(s, p, n) {
  for (let i = 0; i < n; i++) {
    if (!s.deck.length) {
      if (s.pile.length < 2) return;
      const top = s.pile.pop();
      s.deck = shuffle(s.pile, `${s.seed}/again${++s.mix}`);
      s.pile = [top];
    }
    s.hand[p].push(s.deck.pop());
  }
}
export function fits(s, p, id) {
  const { c, v } = CARDS[id];
  const top = CARDS[s.pile[s.pile.length - 1]];
  if (v === 13) return true;
  if (v === 14) return !s.hand[p].some((x) => CARDS[x].c === s.color);
  return c === s.color || (top.c < 4 && v === top.v);
}
const say = (s, t) => { s.log.push(t); if (s.log.length > 30) s.log.shift(); };

export default {
  id: 'lastcard',
  name: 'Last Card',
  min: 2,
  max: 8,
  cafe: true,
  adv: true,
  hidden: true,
  simul: true,
  about: 'Match the colour or number and empty your hand first. Skip, turn round and make friends draw. Call “Last card” in time or get caught.',
  init(n, seed) {
    const s = { n, seed, t: 0, dir: 1, mix: 0, seq: Array(n).fill(0), out: Array(n).fill(false), deck: shuffle(range(CARDS.length), seed), pile: [], hand: range(n).map(() => []), drew: -1, risk: -1, log: [], last: null, res: null };
    range(n).forEach((p) => give(s, p, 7));
    // The first card up is always a plain number.
    const i = s.deck.findIndex((x) => CARDS[x].v < 10);
    s.pile = s.deck.splice(i, 1);
    s.color = CARDS[s.pile[0]].c;
    return s;
  },
  turn: (s) => s.t,
  can: (s, p) => !s.res && !s.out[p] && (p === s.t || s.risk >= 0),
  wait: (s, p) => p === s.t,
  moves(s, p) {
    const out = [];
    if (s.risk === p) out.push({ k: 'call' });
    else if (s.risk >= 0) out.push({ k: 'catch', who: s.risk });
    if (p !== s.t) return out;
    s.hand[p].filter((id) => fits(s, p, id) && (s.drew < 0 || id === s.drew)).forEach((id) => {
      (CARDS[id].c === 4 ? range(4) : [CARDS[id].c]).forEach((c) => out.push({ k: 'play', id, c }));
    });
    out.push({ k: s.drew < 0 ? 'draw' : 'keep' });
    return out;
  },
  apply(s, m) {
    stamp(s, m);
    const p = m.p;
    if (m.k === 'call') {
      if (s.risk !== p) fail('nothing to call');
      s.risk = -1;
      say(s, `{${p}} called last card, just in time`);
      return;
    }
    if (m.k === 'catch') {
      if (s.risk < 0 || s.risk === p || m.who !== s.risk) fail('nobody to catch');
      give(s, s.risk, 2);
      say(s, `{${p}} caught {${s.risk}}, who draws 2`);
      s.risk = -1;
      return;
    }
    if (p !== s.t) fail('not your turn');
    if (m.k === 'draw') {
      if (s.drew >= 0) fail('you already drew');
      s.risk = -1;
      const n = s.hand[p].length;
      give(s, p, 1);
      s.last = { k: 'draw', p };
      if (s.hand[p].length > n && fits(s, p, s.hand[p][n])) { s.drew = s.hand[p][n]; return; }
      say(s, `{${p}} drew a card`);
      s.t = after(s, p);
      return;
    }
    if (m.k === 'keep') {
      if (s.drew < 0) fail('draw first');
      s.drew = -1;
      say(s, `{${p}} drew a card and kept it`);
      s.t = after(s, p);
      return;
    }
    if (m.k !== 'play' || !s.hand[p].includes(m.id) || !fits(s, p, m.id) || (s.drew >= 0 && m.id !== s.drew)) fail('that card does not fit');
    const { c, v } = CARDS[m.id];
    if (c === 4 ? !(Number.isInteger(m.c) && m.c >= 0 && m.c < 4) : m.c !== undefined && m.c !== c) fail('choose a colour');
    s.risk = -1;
    s.drew = -1;
    s.hand[p].splice(s.hand[p].indexOf(m.id), 1);
    s.pile.push(m.id);
    s.color = c === 4 ? m.c : c;
    s.last = { k: 'play', p, id: m.id };
    let line = `{${p}} played ${label(m.id)}${c === 4 ? `, now ${COLOR[m.c]}` : ''}`;
    if (v === 11) s.dir = -s.dir;
    let next = after(s, p);
    if (v === 10 || (v === 11 && live(s).length === 2)) { line += `. {${next}} misses a turn`; next = after(s, next); }
    if (v === 12 || v === 14) { const k = v === 12 ? 2 : 4; give(s, next, k); line += `. {${next}} draws ${k} and misses a turn`; next = after(s, next); }
    if (s.hand[p].length === 1) { if (m.call) line += '. Last card!'; else s.risk = p; }
    say(s, line);
    if (!s.hand[p].length) { s.res = { winners: [p], why: 'Played every card' }; return; }
    s.t = next;
  },
  drop(s, p) {
    const next = s.t === p ? after(s, p) : s.t;
    if (s.t === p) s.drew = -1;
    if (s.risk === p) s.risk = -1;
    s.out[p] = true;
    s.deck.unshift(...s.hand[p]);
    s.hand[p] = [];
    s.t = next;
  },
  result: (s) => s.res,
  note: (s) => (s.drew >= 0 ? 'Play the card you drew, or keep it' : `Match ${COLOR[s.color]} or the top card`),
  score: (s) => s.hand.map((h) => h.length),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b', '#9150c8', '#2b2f45', '#f0872a', '#6fcfc4'].slice(0, s.n),
};
