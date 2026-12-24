import { best, fail, pass, range, shuffle, sum } from './util.js';

export const CITIES = [['Dublin', 9, 43], ['Edinburgh', 17, 26], ['London', 25, 49], ['Oslo', 45, 13], ['Stockholm', 62, 16], ['Copenhagen', 50, 33], ['Helsinki', 82, 10], ['Riga', 78, 28],
  ['Amsterdam', 37, 46], ['Berlin', 55, 47], ['Warsaw', 74, 48], ['Kyiv', 94, 55], ['Paris', 28, 63], ['Prague', 60, 58], ['Munich', 48, 65], ['Vienna', 66, 68], ['Budapest', 78, 73], ['Zurich', 39, 73],
  ['Lyon', 28, 79], ['Madrid', 11, 99], ['Lisbon', 5, 114], ['Barcelona', 25, 103], ['Marseille', 34, 91], ['Milan', 47, 82], ['Rome', 54, 100], ['Zagreb', 63, 81], ['Palermo', 52, 119], ['Athens', 80, 117], ['Sofia', 77, 98], ['Bucharest', 86, 86], ['Istanbul', 95, 104]];
const id = (name) => CITIES.findIndex((c) => c[0] === name);

// from, to, length, and * where any one colour will do (mostly sea crossings).
export const ROUTES = `Edinburgh Dublin 2*,Edinburgh London 3,Dublin London 2,Edinburgh Oslo 4*,London Amsterdam 2*,London Paris 2,Oslo Stockholm 2,Oslo Copenhagen 3,Stockholm Helsinki 2*,Stockholm Copenhagen 3,Stockholm Riga 3*,Helsinki Riga 2,Copenhagen Berlin 2,Copenhagen Amsterdam 3,Copenhagen Riga 4*,Riga Warsaw 3,Riga Kyiv 4,Berlin Amsterdam 3,Berlin Warsaw 3,Berlin Prague 2,Warsaw Kyiv 3,Warsaw Prague 2,Warsaw Budapest 3,Amsterdam Paris 2,Amsterdam Munich 3,Berlin Munich 3,Paris Zurich 2,Paris Lyon 2,Paris Madrid 5,Prague Munich 2,Prague Vienna 1,Munich Zurich 1,Munich Vienna 3,Vienna Budapest 1,Vienna Zagreb 2,Budapest Kyiv 4,Budapest Bucharest 2,Budapest Zagreb 2,Zurich Milan 1,Zurich Lyon 1,Lyon Marseille 1,Lyon Milan 3,Marseille Barcelona 2,Marseille Milan 2,Barcelona Madrid 2,Lyon Madrid 4,Madrid Lisbon 2,Barcelona Lisbon 4*,Barcelona Palermo 5*,Milan Rome 2,Milan Zagreb 2,Rome Palermo 2,Rome Athens 5*,Rome Zagreb 3*,Palermo Athens 4*,Zagreb Sofia 3,Budapest Sofia 3,Sofia Bucharest 2,Sofia Athens 3,Sofia Istanbul 2,Bucharest Istanbul 3,Bucharest Kyiv 3,Athens Istanbul 3*,Kyiv Istanbul 5`
  .split(',').map((t) => { const [a, b, n] = t.split(' '); return { a: id(a), b: id(b), len: parseInt(n, 10), c: n.endsWith('*') ? -1 : -2 }; });
// Share the eight colours out evenly, avoiding two routes of one colour at the same city.
(() => {
  const used = Array(8).fill(0);
  for (const r of ROUTES) {
    if (r.c !== -2) continue;
    const near = ROUTES.filter((x) => x.c >= 0 && [r.a, r.b].some((v) => v === x.a || v === x.b)).map((x) => x.c);
    const cost = (c) => used[c] + near.filter((v) => v === c).length * 6;
    r.c = range(8).sort((a, b) => cost(a) - cost(b) || a - b)[0];
    used[r.c] += r.len;
  }
})();

// Tickets are worth the length of the shortest way between their two cities.
const DIST = (() => {
  const d = CITIES.map((_, i) => CITIES.map((__, j) => (i === j ? 0 : 999)));
  ROUTES.forEach((r) => { d[r.a][r.b] = d[r.b][r.a] = r.len; });
  range(CITIES.length).forEach((k) => d.forEach((row, i) => row.forEach((v, j) => { if (d[i][k] + d[k][j] < v) row[j] = d[i][k] + d[k][j]; })));
  return d;
})();
export const TICKETS = `Dublin Rome,Edinburgh Athens,London Vienna,Oslo Milan,Stockholm Paris,Helsinki Budapest,Riga Bucharest,Amsterdam Warsaw,Berlin Rome,Kyiv Zurich,Paris Istanbul,Prague Lisbon,Munich Barcelona,Madrid Berlin,Lisbon Copenhagen,Marseille Kyiv,Barcelona Sofia,Milan Riga,Palermo London,Athens Warsaw,Copenhagen Zagreb,Dublin Madrid,Edinburgh Berlin,London Marseille,Oslo Prague,Budapest Palermo,Paris Budapest,Zurich Istanbul,Helsinki Amsterdam,Warsaw Milan`
  .split(',').map((t) => { const [a, b] = t.split(' ').map(id); return { a, b, pts: DIST[a][b] }; });

export const PAY = [0, 1, 2, 4, 7, 10, 15];
export const WILD = 8;
const TRAINS = 35;

function take(s) {
  if (!s.deck.length && s.used.length) { s.deck = shuffle(s.used, `${s.seed}/d${++s.shuffles}`); s.used = []; }
  return s.deck.length ? s.deck.pop() : -1;
}
function refill(s) {
  for (let i = 0; i < 5; i++) if (s.open[i] === -1) s.open[i] = take(s);
  // Three wild cards showing are swept away, unless hardly anything else is left.
  for (let k = 0; k < 4 && s.open.filter((c) => c === WILD).length >= 3; k++) {
    if ([...s.deck, ...s.used].filter((c) => c !== WILD).length < 5) return;
    s.used.push(...s.open.filter((c) => c >= 0));
    s.open = range(5).map(() => take(s));
  }
}

export function linked(s, p, a, b) {
  const seen = new Set([a]);
  const todo = [a];
  while (todo.length) {
    const c = todo.pop();
    if (c === b) return true;
    ROUTES.forEach((r, i) => {
      if (s.own[i] !== p) return;
      const o = r.a === c ? r.b : r.b === c ? r.a : -1;
      if (o >= 0 && !seen.has(o)) { seen.add(o); todo.push(o); }
    });
  }
  return false;
}
export function longest(s, p) {
  const mine = ROUTES.map((r, i) => i).filter((i) => s.own[i] === p);
  const used = new Set();
  const walk = (c) => {
    let top = 0;
    for (const i of mine) {
      const r = ROUTES[i];
      if (used.has(i) || (r.a !== c && r.b !== c)) continue;
      used.add(i);
      top = Math.max(top, r.len + walk(r.a === c ? r.b : r.a));
      used.delete(i);
    }
    return top;
  };
  return Math.max(0, ...[...new Set([].concat(...mine.map((i) => [ROUTES[i].a, ROUTES[i].b])))].map(walk));
}

// Ways to pay for a route: [colour, wild cards used].
export function ways(s, p, i) {
  const r = ROUTES[i];
  const h = s.hand[p];
  if (s.own[i] !== -1 || s.trains[p] < r.len) return [];
  const out = [];
  for (let c = 0; c < 8; c++) {
    if (r.c >= 0 && r.c !== c) continue;
    if (!h[c]) continue;
    const w = Math.max(0, r.len - h[c]);
    if (w <= h[WILD]) out.push([c, w]);
  }
  if (!out.length && h[WILD] >= r.len) out.push([WILD, r.len]);
  return out;
}

function finish(s) {
  const long = range(s.n).map((p) => (s.out[p] ? 0 : longest(s, p)));
  const top = Math.max(...long);
  s.sum = range(s.n).map((p) => {
    const t = s.tix[p].map((k) => ({ k, ok: linked(s, p, TICKETS[k].a, TICKETS[k].b) }));
    const tickets = sum(t.map((x) => (x.ok ? 1 : -1) * TICKETS[x.k].pts));
    const extra = top && long[p] === top ? 8 : 0;
    return { routes: s.pts[p], tickets, extra, long: long[p], total: s.pts[p] + tickets + extra };
  });
  const winners = best(s, s.sum.map((x) => x.total), s.sum.map((x) => x.long));
  s.res = { winners, why: `${s.sum[winners[0]].total} points` };
}

function next(s) {
  s.step = 0;
  if (s.final < 0 && s.trains[s.t] <= 2) s.final = range(s.n).filter((p) => !s.out[p]).length;
  else if (s.final > 0) s.final--;
  if (s.final === 0) { finish(s); return; }
  pass(s);
  if (!s.kept[s.t]) offer(s, 3);
}
function offer(s, n) {
  s.pick = s.tickets.splice(0, n);
}

export default {
  id: 'rail',
  name: 'Rail Lines',
  min: 2,
  max: 4,
  cafe: true,
  hidden: true,
  about: 'Collect coloured cards, claim routes between cities and complete your secret tickets. Unfinished tickets cost points.',
  init(n, seed) {
    const s = { n, seed, t: 0, step: 0, out: Array(n).fill(false), used: [], shuffles: 0, final: -1, own: Array(ROUTES.length).fill(-1), trains: Array(n).fill(TRAINS), pts: Array(n).fill(0), tix: range(n).map(() => []), kept: Array(n).fill(false), pick: [], last: null, sum: null, res: null };
    s.deck = shuffle([...range(96).map((i) => i % 8), ...Array(14).fill(WILD)], seed);
    s.tickets = shuffle(range(TICKETS.length), `${seed}/t`);
    s.hand = range(n).map(() => { const h = Array(9).fill(0); range(4).forEach(() => h[s.deck.pop()]++); return h; });
    s.open = Array(5).fill(-1);
    refill(s);
    offer(s, 3);
    return s;
  },
  turn: (s) => s.t,
  legal(s) {
    if (s.pick.length) return [{ keep: s.pick.slice(0, s.kept[s.t] ? 1 : 2) }, { keep: s.pick.slice() }];
    const out = [];
    if (s.deck.length || s.used.length) out.push({ d: -1 });
    s.open.forEach((c, i) => { if (c >= 0 && !(s.step && c === WILD)) out.push({ d: i }); });
    if (!s.step) {
      ROUTES.forEach((_, i) => ways(s, s.t, i).forEach(([c, w]) => out.push({ go: i, c, w })));
      if (s.tickets.length) out.push({ tix: 1 });
    }
    return out.length ? out : [{ skip: 1 }];
  },
  apply(s, m) {
    if (!m || typeof m !== 'object') fail('not a rail move');
    const h = s.hand[s.t];
    const last = { t: s.t };
    if (s.pick.length) {
      const k = m.keep;
      if (!Array.isArray(k) || new Set(k).size !== k.length || k.some((x) => !s.pick.includes(x)) || k.length < Math.min(s.pick.length, s.kept[s.t] ? 1 : 2)) fail('keep more tickets');
      s.tix[s.t].push(...k);
      s.tickets.push(...s.pick.filter((x) => !k.includes(x)));
      s.pick = [];
      s.kept[s.t] = true;
      s.last = { ...last, k: 'tix', n: k.length };
      next(s);
      return;
    }
    if ('d' in m) {
      let c;
      if (m.d === -1) {
        c = take(s);
        if (c < 0) fail('no cards left');
      } else {
        c = s.open[m.d];
        if (!(c >= 0) || (s.step && c === WILD)) fail('cannot take that card');
        s.open[m.d] = -1;
        refill(s);
      }
      h[c]++;
      s.last = { ...last, k: 'draw', c: m.d === -1 ? -1 : c };
      if (s.step || (m.d !== -1 && c === WILD)) next(s);
      else {
        s.step = 1;
        if (this.legal(s)[0].skip) next(s);
      }
    } else if (s.step) fail('draw your second card');
    else if ('go' in m) {
      if (!Number.isInteger(m.go) || !ROUTES[m.go] || !ways(s, s.t, m.go).some(([c, w]) => c === m.c && w === m.w)) fail('cannot pay for that route');
      const r = ROUTES[m.go];
      h[WILD] -= m.w;
      if (m.c !== WILD) h[m.c] -= r.len - m.w;
      s.used.push(...Array(m.w).fill(WILD), ...Array(r.len - m.w).fill(m.c));
      s.own[m.go] = s.t;
      s.trains[s.t] -= r.len;
      s.pts[s.t] += PAY[r.len];
      s.last = { ...last, k: 'route', r: m.go };
      refill(s);
      next(s);
    } else if (m.tix) {
      if (!s.tickets.length) fail('no tickets left');
      s.last = { ...last, k: 'look' };
      offer(s, 3);
    } else if (m.skip && this.legal(s)[0].skip) next(s);
    else fail('unknown action');
  },
  drop(s, seat) {
    s.out[seat] = true;
    s.hand[seat].forEach((v, c) => { s.used.push(...Array(v).fill(c)); });
    s.hand[seat].fill(0);
    refill(s);
    if (s.t !== seat) return;
    s.tickets.push(...s.pick);
    s.pick = [];
    s.step = 0;
    if (s.final > 0 && --s.final === 0) { finish(s); return; }
    pass(s);
    if (!s.kept[s.t]) offer(s, 3);
  },
  result: (s) => s.res,
  note: (s) => (s.pick.length ? `Keep at least ${Math.min(s.pick.length, s.kept[s.t] ? 1 : 2)}` : s.step ? 'Draw one more card' : s.final > 0 ? 'Last turns' : 'Draw cards or tap a route'),
  score: (s) => (s.sum ? s.sum.map((x) => x.total) : s.pts.slice()),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b'].slice(0, s.n),
};
