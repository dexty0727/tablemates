import { counts, die, fail, hash32, range, shuffle, sum } from './util.js';

// Resources: 0 timber, 1 brick, 2 wool, 3 grain, 4 ore. 5 is desert.
export const RES = ['timber', 'brick', 'wool', 'grain', 'ore'];
export const COST = { road: [1, 1, 0, 0, 0], town: [1, 1, 1, 1, 0], city: [0, 0, 0, 2, 3], card: [0, 0, 1, 1, 1] };

// The island's shape never changes: 19 hexes, 54 corners, 72 sides.
export const HEX = [];
for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) if (Math.abs(q + r) <= 2) HEX.push({ q, r, x: Math.sqrt(3) * (q + r / 2), y: 1.5 * r, v: [] });
export const VERT = [];
export const EDGE = [];
(() => {
  const at = new Map();
  const ed = new Map();
  HEX.forEach((h, i) => {
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k - Math.PI / 2;
      const [x, y] = [h.x + Math.cos(a), h.y + Math.sin(a)];
      const id = `${Math.round(x * 100)},${Math.round(y * 100)}`;
      if (!at.has(id)) { at.set(id, VERT.length); VERT.push({ x, y, hex: [], near: [], e: [] }); }
      h.v.push(at.get(id));
      VERT[at.get(id)].hex.push(i);
    }
    h.v.forEach((a, k) => {
      const b = h.v[(k + 1) % 6];
      const id = `${Math.min(a, b)},${Math.max(a, b)}`;
      if (!ed.has(id)) {
        ed.set(id, EDGE.length);
        VERT[a].near.push(b); VERT[b].near.push(a);
        VERT[a].e.push(EDGE.length); VERT[b].e.push(EDGE.length);
        EDGE.push({ a, b, hexes: 0 });
      }
      EDGE[ed.get(id)].hexes++;
    });
  });
})();
const COAST = EDGE.map((e, i) => i).filter((i) => EDGE[i].hexes === 1)
  .sort((i, j) => { const f = (k) => Math.atan2(VERT[EDGE[k].a].y + VERT[EDGE[k].b].y, VERT[EDGE[k].a].x + VERT[EDGE[k].b].x); return f(i) - f(j); });
export const PORTS = [0, 3, 7, 10, 13, 17, 20, 23, 27].map((i) => COAST[i]);
const touching = (a, b) => HEX[a].v.some((v) => HEX[b].v.includes(v));

const say = (s, text) => { s.log.push(text); if (s.log.length > 14) s.log.shift(); };
const list = (c) => c.map((v, i) => (v ? `${v} ${RES[i]}` : '')).filter(Boolean).join(', ');
const has = (h, c) => c.every((v, i) => h[i] >= v);
const live = (s) => range(s.n).filter((p) => !s.out[p]);

export function rate(s, p, r) {
  let best = 4;
  PORTS.forEach((e, i) => {
    if (![EDGE[e].a, EDGE[e].b].some((v) => s.at[v] && s.at[v].p === p)) return;
    if (s.ports[i] === 5) best = Math.min(best, 3);
    if (s.ports[i] === r) best = 2;
  });
  return best;
}

export const townOk = (s, v, p, setup) => !s.at[v] && VERT[v].near.every((x) => !s.at[x]) && (setup || VERT[v].e.some((e) => s.road[e] === p));
export function roadOk(s, e, p) {
  if (s.road[e] !== -1) return false;
  if (s.phase === 'setup') return [EDGE[e].a, EDGE[e].b].includes(s.spot);
  return [EDGE[e].a, EDGE[e].b].some((v) => (s.at[v] ? s.at[v].p === p : VERT[v].e.some((x) => s.road[x] === p)));
}
const made = (s, p, city) => Object.values(s.at).filter((b) => b.p === p && b.city === city).length;
const roads = (s, p) => s.road.filter((x) => x === p).length;
export const stock = (s, p) => ({ road: 15 - roads(s, p), town: 5 - made(s, p, false), city: 4 - made(s, p, true) });

export function trail(s, p) {
  const used = new Set();
  const walk = (v) => {
    let top = 0;
    if (used.size && s.at[v] && s.at[v].p !== p) return 0; // someone else's town cuts the road
    for (const e of VERT[v].e) {
      if (s.road[e] !== p || used.has(e)) continue;
      used.add(e);
      top = Math.max(top, 1 + walk(EDGE[e].a === v ? EDGE[e].b : EDGE[e].a));
      used.delete(e);
    }
    return top;
  };
  return Math.max(0, ...range(VERT.length).filter((v) => VERT[v].e.some((e) => s.road[e] === p)).map(walk));
}
function longest(s) {
  const len = range(s.n).map((p) => (s.out[p] ? 0 : trail(s, p)));
  s.len = len;
  const top = Math.max(...len);
  if (top < 5) { s.longBy = -1; return; }
  if (s.longBy >= 0 && len[s.longBy] === top) return;
  const who = range(s.n).filter((p) => len[p] === top);
  s.longBy = who.length === 1 ? who[0] : -1;
}

export const publicPoints = (s, p) => made(s, p, false) + 2 * made(s, p, true) + (s.longBy === p ? 2 : 0) + (s.armyBy === p ? 2 : 0);
const total = (s, p) => publicPoints(s, p) + s.dev[p].filter((c) => c.k === 'vp').length;
function check(s) {
  if (s.phase === 'setup' || s.res || total(s, s.t) < 10) return;
  s.res = { winners: [s.t], why: `${total(s, s.t)} points` };
}

function move(s, p, c, sign) {
  c.forEach((v, i) => { s.hand[p][i] += v * sign; s.bank[i] -= v * sign; });
}

function produce(s, n) {
  const due = range(s.n).map(() => Array(5).fill(0));
  HEX.forEach((h, i) => {
    if (s.num[i] !== n || s.robber === i) return;
    h.v.forEach((v) => { if (s.at[v] && !s.out[s.at[v].p]) due[s.at[v].p][s.land[i]] += s.at[v].city ? 2 : 1; });
  });
  for (let r = 0; r < 5; r++) {
    const want = sum(due.map((d) => d[r]));
    if (want <= s.bank[r]) continue;
    // A short bank pays nobody, unless only one player is owed.
    const who = due.filter((d) => d[r]);
    if (who.length === 1) who[0][r] = s.bank[r];
    else due.forEach((d) => { d[r] = 0; });
  }
  s.got = due;
  due.forEach((d, p) => { move(s, p, d, 1); if (sum(d)) say(s, `{${p}} got ${list(d)}`); });
}

export function victims(s, h) {
  return [...new Set(HEX[h].v.filter((v) => s.at[v]).map((v) => s.at[v].p))].filter((p) => p !== s.t && !s.out[p] && sum(s.hand[p]) > 0);
}
const actor = (s) => (s.phase === 'discard' ? s.owe[0][0] : s.t);
// Offers wait for anyone who has not said no.
export const asked = (s, p) => !!s.offer && p !== s.t && !s.out[p] && !s.offer.no.includes(p);

function advance(s) {
  s.offer = null;
  s.played = false;
  s.free = 0;
  s.rolled = 0;
  s.dev[s.t].forEach((c) => { c.fresh = false; });
  do s.t = (s.t + 1) % s.n; while (s.out[s.t]);
  s.phase = 'roll';
  check(s);
}
function setupNext(s) {
  do s.order.shift(); while (s.order.length && s.out[s.order[0]]);
  s.spot = -1;
  if (s.order.length) { [s.t] = s.order; return; }
  s.phase = 'roll';
  [s.t] = live(s);
}

const canPlay = (s, k) => !s.played && (s.phase === 'main' || s.phase === 'roll') && s.dev[s.t].some((c) => c.k === k && !c.fresh);

function legal(s) {
  const p = actor(s);
  const h = s.hand[p];
  if (s.phase === 'setup') {
    if (s.spot < 0) return range(54).filter((v) => townOk(s, v, p, true)).map((v) => ({ k: 'town', v }));
    return VERT[s.spot].e.filter((e) => s.road[e] === -1).map((e) => ({ k: 'road', e }));
  }
  if (s.phase === 'discard') {
    const c = Array(5).fill(0);
    let n = s.owe[0][1];
    for (let i = 0; n; i = (i + 1) % 5) if (h[i] > c[i]) { c[i]++; n--; }
    return [{ k: 'lose', c }];
  }
  if (s.phase === 'rob') return [].concat(...range(19).filter((i) => i !== s.robber).map((i) => { const v = victims(s, i); return v.length ? v.map((x) => ({ k: 'rob', h: i, from: x })) : [{ k: 'rob', h: i, from: -1 }]; }));
  const out = [];
  if (canPlay(s, 'knight')) out.push({ k: 'knight' });
  if (canPlay(s, 'roads')) out.push({ k: 'roads' });
  if (canPlay(s, 'plenty')) out.push({ k: 'plenty', c: [1, 0, 0, 0, 1] }, { k: 'plenty', c: [0, 0, 1, 1, 0] });
  if (canPlay(s, 'mono')) range(5).forEach((r) => out.push({ k: 'mono', x: r }));
  if (s.phase === 'roll') return [{ k: 'roll' }, ...out];
  const left = stock(s, p);
  if (left.road && (s.free || has(h, COST.road))) range(72).filter((e) => roadOk(s, e, p)).forEach((e) => out.push({ k: 'road', e }));
  if (left.town && has(h, COST.town)) range(54).filter((v) => townOk(s, v, p)).forEach((v) => out.push({ k: 'town', v }));
  if (left.city && has(h, COST.city)) Object.keys(s.at).filter((v) => s.at[v].p === p && !s.at[v].city).forEach((v) => out.push({ k: 'city', v: Number(v) }));
  if (s.deck.length && has(h, COST.card)) out.push({ k: 'card' });
  for (let g = 0; g < 5; g++) if (h[g] >= rate(s, p, g)) for (let w = 0; w < 5; w++) if (w !== g && s.bank[w]) out.push({ k: 'bank', g, w });
  out.push({ k: 'end' });
  return out;
}

export default {
  id: 'harbour',
  name: 'Hex Harbour',
  min: 2,
  max: 4,
  cafe: true,
  hidden: true,
  about: 'Settle an island. Dice bring in goods, you trade them with friends and build roads, towns and cities. First to 10 points.',
  init(n, seed) {
    const s = { n, seed, t: 0, phase: 'setup', spot: -1, order: [...range(n), ...range(n).reverse()], rolls: 0, rolled: 0, dice: null, at: {}, road: Array(72).fill(-1), hand: range(n).map(() => Array(5).fill(0)), dev: range(n).map(() => []), knights: Array(n).fill(0), bank: Array(5).fill(19), longBy: -1, armyBy: -1, len: Array(n).fill(0), offer: null, owe: [], back: 'main', free: 0, played: false, got: null, out: Array(n).fill(false), log: [], last: null, res: null };
    s.land = shuffle([0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5], `${seed}/land`);
    // Keep the busiest numbers, 6 and 8, apart.
    for (let k = 0; ; k++) {
      const nums = shuffle([2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12], `${seed}/num${k}`);
      s.num = s.land.map((r) => (r === 5 ? 0 : nums.pop()));
      const hot = range(19).filter((i) => s.num[i] === 6 || s.num[i] === 8);
      if (hot.every((a) => hot.every((b) => a === b || !touching(a, b)))) break;
    }
    s.robber = s.land.indexOf(5);
    s.ports = shuffle([0, 1, 2, 3, 4, 5, 5, 5, 5], `${seed}/port`);
    s.deck = shuffle([...Array(14).fill('knight'), ...Array(5).fill('vp'), 'roads', 'roads', 'plenty', 'plenty', 'mono', 'mono'], `${seed}/dev`);
    return s;
  },
  turn: actor,
  can: (s, p) => p === actor(s) || asked(s, p),
  legal,
  apply(s, m) {
    if (!m || typeof m !== 'object') fail('not a harbour move');
    const p = actor(s);
    const h = s.hand[p];
    const main = s.phase === 'main';
    const need = (ok, why) => { if (!ok) fail(why); };
    if (m.k === 'yes' || m.k === 'no') {
      need(s.offer && Number.isInteger(m.p) && asked(s, m.p), 'no offer to answer');
      if (m.k === 'no') {
        s.offer.no.push(m.p);
        if (!live(s).some((x) => asked(s, x))) { s.offer = null; say(s, 'Nobody took the offer'); }
        return;
      }
      need(has(s.hand[m.p], s.offer.w) && has(s.hand[s.t], s.offer.g), 'not enough goods');
      move(s, s.t, s.offer.g, -1); move(s, m.p, s.offer.g, 1);
      move(s, m.p, s.offer.w, -1); move(s, s.t, s.offer.w, 1);
      say(s, `{${s.t}} gave {${m.p}} ${list(s.offer.g)} for ${list(s.offer.w)}`);
      s.offer = null;
      return;
    }
    s.last = null;
    switch (m.k) {
      case 'roll': {
        need(s.phase === 'roll', 'already rolled');
        s.dice = [die(`${s.seed}/a`, s.rolls), die(`${s.seed}/b`, s.rolls)];
        s.rolls++;
        s.rolled = s.dice[0] + s.dice[1];
        s.phase = 'main';
        s.got = null;
        say(s, `{${p}} rolled ${s.rolled}`);
        if (s.rolled !== 7) { produce(s, s.rolled); break; }
        s.back = 'main';
        s.owe = live(s).filter((x) => sum(s.hand[x]) > 7).map((x) => [x, Math.floor(sum(s.hand[x]) / 2)]);
        s.phase = s.owe.length ? 'discard' : 'rob';
        break;
      }
      case 'lose':
        need(s.phase === 'discard' && counts(m.c, 5) && sum(m.c) === s.owe[0][1] && has(h, m.c), 'wrong number of cards');
        move(s, p, m.c, -1);
        say(s, `{${p}} lost ${list(m.c)}`);
        s.owe.shift();
        if (!s.owe.length) s.phase = 'rob';
        break;
      case 'rob': {
        need(s.phase === 'rob' && Number.isInteger(m.h) && HEX[m.h] && m.h !== s.robber, 'move the robber');
        const v = victims(s, m.h);
        need(v.length ? v.includes(m.from) : m.from === -1, 'pick someone to rob');
        s.robber = m.h;
        s.phase = s.back;
        if (v.length) {
          const cards = [].concat(...s.hand[m.from].map((c, i) => Array(c).fill(i)));
          const c = cards[hash32(`${s.seed}/rob${s.rolls}/${s.knights.join()}`) % cards.length];
          s.hand[m.from][c]--;
          h[c]++;
          s.last = { stole: c, by: p, from: m.from };
          say(s, `{${p}} robbed {${m.from}}`);
        } else say(s, `{${p}} moved the robber`);
        break;
      }
      case 'town':
        need(Number.isInteger(m.v) && VERT[m.v], 'no such corner');
        if (s.phase === 'setup') {
          need(s.spot < 0 && townOk(s, m.v, p, true), 'too close to another town');
          s.at[m.v] = { p, city: false };
          s.spot = m.v;
          if (made(s, p, false) === 2) {
            const gain = Array(5).fill(0);
            VERT[m.v].hex.forEach((i) => { if (s.land[i] < 5) gain[s.land[i]]++; });
            move(s, p, gain, 1);
          }
          break;
        }
        need(main && has(h, COST.town) && stock(s, p).town && townOk(s, m.v, p), 'cannot build a town there');
        move(s, p, COST.town, -1);
        s.at[m.v] = { p, city: false };
        longest(s);
        say(s, `{${p}} built a town`);
        break;
      case 'city':
        need(main && has(h, COST.city) && stock(s, p).city && s.at[m.v] && s.at[m.v].p === p && !s.at[m.v].city, 'cannot build a city there');
        move(s, p, COST.city, -1);
        s.at[m.v].city = true;
        say(s, `{${p}} built a city`);
        break;
      case 'road':
        need(Number.isInteger(m.e) && EDGE[m.e] && roadOk(s, m.e, p), 'road must join yours');
        if (s.phase === 'setup') {
          need(s.spot >= 0, 'place a town first');
          s.road[m.e] = p;
          setupNext(s);
          longest(s);
          break;
        }
        need(main && stock(s, p).road && (s.free || has(h, COST.road)), 'cannot build a road');
        if (s.free) s.free--;
        else move(s, p, COST.road, -1);
        s.road[m.e] = p;
        longest(s);
        if (!stock(s, p).road || !EDGE.some((_, e) => roadOk(s, e, p))) s.free = 0;
        say(s, `{${p}} built a road`);
        break;
      case 'card':
        need(main && s.deck.length && has(h, COST.card), 'cannot buy a card');
        move(s, p, COST.card, -1);
        s.dev[p].push({ k: s.deck.pop(), fresh: true });
        say(s, `{${p}} bought a card`);
        break;
      case 'knight': case 'roads': case 'plenty': case 'mono': {
        need(canPlay(s, m.k), 'cannot play that card now');
        if (m.k === 'plenty') need(counts(m.c, 5) && sum(m.c) === 2 && m.c.every((v, i) => v <= s.bank[i]), 'pick two goods');
        if (m.k === 'mono') need(Number.isInteger(m.x) && m.x >= 0 && m.x < 5, 'pick one good');
        s.dev[p].splice(s.dev[p].findIndex((c) => c.k === m.k && !c.fresh), 1);
        s.played = true;
        if (m.k === 'knight') {
          s.knights[p]++;
          if (s.knights[p] >= 3 && (s.armyBy < 0 || s.knights[p] > s.knights[s.armyBy])) s.armyBy = p;
          s.back = s.phase;
          s.phase = 'rob';
          say(s, `{${p}} played a knight`);
        } else if (m.k === 'roads') {
          s.free = Math.min(2, stock(s, p).road);
          if (!EDGE.some((_, e) => roadOk(s, e, p))) s.free = 0;
          say(s, `{${p}} gets two free roads`);
        } else if (m.k === 'plenty') {
          move(s, p, m.c, 1);
          say(s, `{${p}} took ${list(m.c)} from the bank`);
        } else {
          let n = 0;
          range(s.n).forEach((x) => { if (x !== p) { n += s.hand[x][m.x]; s.hand[x][m.x] = 0; } });
          h[m.x] += n;
          say(s, `{${p}} took everyone’s ${RES[m.x]}, ${n} in all`);
        }
        break;
      }
      case 'bank': {
        need(main && [m.g, m.w].every((x) => Number.isInteger(x) && x >= 0 && x < 5) && m.g !== m.w, 'pick two different goods');
        const n = rate(s, p, m.g);
        need(h[m.g] >= n && s.bank[m.w] > 0, 'cannot trade that');
        h[m.g] -= n; s.bank[m.g] += n;
        h[m.w]++; s.bank[m.w]--;
        say(s, `{${p}} swapped ${n} ${RES[m.g]} for 1 ${RES[m.w]}`);
        break;
      }
      case 'offer':
        need(main && counts(m.g, 5) && counts(m.w, 5) && sum(m.g) && sum(m.w) && has(h, m.g) && !m.g.some((v, i) => v && m.w[i]), 'not a fair offer');
        s.offer = { g: m.g.slice(), w: m.w.slice(), no: [] };
        break;
      case 'close':
        need(s.offer, 'no offer open');
        s.offer = null;
        break;
      case 'end':
        need(main, 'roll first');
        advance(s);
        return;
      default: fail('unknown action');
    }
    if (s.offer && m.k !== 'offer' && !has(s.hand[s.t], s.offer.g)) s.offer = null;
    check(s);
  },
  drop(s, seat) {
    s.out[seat] = true;
    move(s, seat, s.hand[seat].slice(), -1);
    if (s.armyBy === seat) s.armyBy = -1;
    longest(s);
    s.owe = s.owe.filter(([p]) => p !== seat);
    if (s.phase === 'discard' && !s.owe.length) s.phase = 'rob';
    if (s.offer && !live(s).some((x) => asked(s, x))) s.offer = null;
    if (s.t !== seat) return;
    if (s.phase === 'setup') { setupNext(s); return; }
    s.owe = [];
    advance(s);
  },
  result: (s) => s.res,
  note: (s) => ({ setup: s.spot < 0 ? 'Place a town on a corner' : 'Add a road next to it', roll: 'Roll the dice', discard: 'Too many cards, give up half', rob: 'Move the robber to a new hex', main: s.free ? `Place ${s.free} free road${s.free > 1 ? 's' : ''}` : 'Trade, build or end your turn' }[s.phase]),
  score: (s) => range(s.n).map((p) => (s.res ? total(s, p) : publicPoints(s, p))),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffffff', '#ff9d1c'].slice(0, s.n),
};
