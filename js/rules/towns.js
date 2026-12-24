import { best, fail, pass, range, shuffle } from './util.js';

// Edges are listed north, east, south, west: t town, r road, f field.
// [edges, how many, joined (all town edges are one town), shields, abbey]
const SET = [
  ['trfr', 4, 1, 0, 0], ['tttt', 1, 1, 1, 0], ['ttft', 3, 1, 0, 0], ['ttft', 1, 1, 1, 0], ['ttrt', 2, 1, 1, 0], ['tfft', 3, 1, 0, 0],
  ['tfft', 1, 1, 1, 0], ['trrt', 2, 1, 0, 0], ['trrt', 2, 1, 1, 0], ['ftft', 1, 1, 0, 0], ['ftft', 2, 1, 1, 0], ['tfft', 2, 0, 0, 0],
  ['tftf', 3, 0, 0, 0], ['tfff', 4, 1, 0, 0], ['tfrr', 3, 1, 0, 0], ['trrf', 3, 1, 0, 0], ['trrr', 3, 1, 0, 0], ['rfrf', 7, 0, 0, 0],
  ['ffrr', 8, 0, 0, 0], ['frrr', 3, 0, 0, 0], ['rrrr', 1, 0, 0, 0], ['ffff', 4, 0, 0, 1], ['ffrf', 2, 0, 0, 1],
];
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// What can be claimed on each tile: { k: kind, e: edges it reaches }.
export const TILES = SET.map(([edges, , joined, shield, abbey]) => {
  const on = (k) => range(4).filter((i) => edges[i] === k);
  const parts = [];
  if (joined && on('t').length) parts.push({ k: 't', e: on('t'), shield });
  else on('t').forEach((i) => parts.push({ k: 't', e: [i], shield: 0 }));
  if (on('r').length === 2) parts.push({ k: 'r', e: on('r') });
  else on('r').forEach((i) => parts.push({ k: 'r', e: [i] }));
  if (abbey) parts.push({ k: 'a', e: [] });
  return { edges, parts };
});

const key = (x, y) => `${x},${y}`;
export const edge = (tile, i) => TILES[tile.k].edges[(i - tile.r + 4) % 4];
const reach = (tile, part) => TILES[tile.k].parts[part].e.map((i) => (i + tile.r) % 4);
const partAt = (tile, i) => TILES[tile.k].parts.findIndex((p) => p.e.includes((i - tile.r + 4) % 4));

export function fits(s, x, y, r, k = s.tile) {
  if (s.map[key(x, y)]) return false;
  let near = false;
  for (let i = 0; i < 4; i++) {
    const o = s.map[key(x + STEP[i][0], y + STEP[i][1])];
    if (!o) continue;
    near = true;
    if (edge(o, (i + 2) % 4) !== edge({ k, r }, i)) return false;
  }
  return near;
}

function holes(s) {
  const out = new Map();
  for (const t of Object.values(s.map)) {
    for (const [dx, dy] of STEP) if (!s.map[key(t.x + dx, t.y + dy)]) out.set(key(t.x + dx, t.y + dy), [t.x + dx, t.y + dy]);
  }
  return [...out.values()];
}

// Every way to lay the current tile: [x, y, r].
export const places = (s, k = s.tile) => [].concat(...holes(s).map(([x, y]) => range(4).filter((r) => fits(s, x, y, r, k)).map((r) => [x, y, r])));

// Follow a town, road or abbey across tiles.
export function trace(s, x, y, part) {
  const kind = TILES[s.map[key(x, y)].k].parts[part].k;
  const f = { kind, tiles: new Set(), shields: 0, open: 0, men: [] };
  if (kind === 'a') {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (s.map[key(x + dx, y + dy)]) f.tiles.add(key(x + dx, y + dy));
    f.open = 9 - f.tiles.size;
    f.men = s.men.filter((m) => m.x === x && m.y === y && m.part === part);
    return f;
  }
  const seen = new Set();
  const todo = [[x, y, part]];
  while (todo.length) {
    const [cx, cy, p] = todo.pop();
    const id = `${cx},${cy},${p}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const t = s.map[key(cx, cy)];
    f.tiles.add(key(cx, cy));
    f.shields += TILES[t.k].parts[p].shield || 0;
    f.men.push(...s.men.filter((m) => m.x === cx && m.y === cy && m.part === p));
    for (const i of reach(t, p)) {
      const [nx, ny] = [cx + STEP[i][0], cy + STEP[i][1]];
      const o = s.map[key(nx, ny)];
      if (o) todo.push([nx, ny, partAt(o, (i + 2) % 4)]);
      else f.open++;
    }
  }
  return f;
}

function pay(s, f, done) {
  if (!f.men.length) return;
  const by = range(s.n).map((p) => f.men.filter((m) => m.p === p).length);
  const top = Math.max(...by);
  const pts = f.kind === 'a' ? f.tiles.size : f.kind === 'r' ? f.tiles.size : (f.tiles.size + f.shields) * (done ? 2 : 1);
  by.forEach((v, p) => {
    if (v !== top) return;
    s.pts[p] += pts;
    s.paid.push({ p, pts, k: f.kind });
  });
  s.men = s.men.filter((m) => !f.men.includes(m));
}

function draw(s) {
  while (s.deck.length) {
    s.tile = s.deck.pop();
    if (places(s).length) return true;
  }
  s.tile = -1;
  return false;
}

export const spare = (s, p) => 7 - s.men.filter((m) => m.p === p).length;

function next(s) {
  pass(s);
  if (draw(s)) return;
  while (s.men.length) pay(s, trace(s, s.men[0].x, s.men[0].y, s.men[0].part), false);
  const winners = best(s, s.pts);
  s.res = { winners, why: `${s.pts[winners[0]]} points` };
}

// Parts of the tile just placed at (x, y) that nobody has claimed yet.
export function claims(s, x, y, r) {
  if (!spare(s, s.t)) return [];
  s.map[key(x, y)] = { k: s.tile, r, x, y };
  const out = TILES[s.tile].parts.map((_, i) => i).filter((i) => !trace(s, x, y, i).men.length);
  delete s.map[key(x, y)];
  return out;
}

export default {
  id: 'towns',
  name: 'Walled Towns',
  min: 2,
  max: 5,
  cafe: true,
  about: 'Lay a tile so its edges match, then claim a town, road or abbey with a follower. Finished ones score and your follower comes home.',
  init(n, seed) {
    const bag = [].concat(...SET.map(([, c], k) => Array(k ? c : c - 1).fill(k)));
    const s = { n, map: { '0,0': { k: 0, r: 0, x: 0, y: 0 } }, deck: shuffle(bag, seed), men: [], pts: Array(n).fill(0), t: 0, out: Array(n).fill(false), paid: [], last: null, res: null };
    draw(s);
    return s;
  },
  turn: (s) => s.t,
  legal: (s) => [].concat(...places(s).map(([x, y, r]) => [-1, ...claims(s, x, y, r)].map((m) => [x, y, r, m]))),
  apply(s, m) {
    if (!Array.isArray(m) || m.length !== 4 || !m.every(Number.isInteger) || m[2] < 0 || m[2] > 3) fail('not a tile move');
    const [x, y, r, part] = m;
    if (!fits(s, x, y, r)) fail('edges do not match');
    if (part !== -1 && !claims(s, x, y, r).includes(part)) fail('already claimed');
    s.map[key(x, y)] = { k: s.tile, r, x, y };
    if (part >= 0) s.men.push({ x, y, part, p: s.t });
    s.paid = [];
    TILES[s.tile].parts.forEach((p, i) => {
      if (p.k === 'a') return;
      const f = trace(s, x, y, i);
      if (!f.open) pay(s, f, true);
    });
    for (const man of s.men.slice()) {
      if (Math.abs(man.x - x) > 1 || Math.abs(man.y - y) > 1 || TILES[s.map[key(man.x, man.y)].k].parts[man.part].k !== 'a') continue;
      const f = trace(s, man.x, man.y, man.part);
      if (!f.open) pay(s, f, true);
    }
    s.last = { t: s.t, x, y };
    next(s);
  },
  drop(s, seat) {
    s.out[seat] = true;
    s.men = s.men.filter((m) => m.p !== seat);
    if (s.t === seat) pass(s);
  },
  result: (s) => s.res,
  note: (s) => `${s.deck.length} tiles left`,
  score: (s) => s.pts.slice(),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22222e', '#c65bd8'].slice(0, s.n),
};
