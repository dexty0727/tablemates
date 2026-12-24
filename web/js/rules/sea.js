import { fail, sha256 } from './util.js';

// Fleets stay on their owner's phone. Each player first posts a hash of their layout, answers
// shots honestly as they land, and reveals the layout at the end so the other phone can check it.
export const FLEET = [5, 4, 3, 3, 2];

export function shipCells([i, down], len) {
  if (!Number.isInteger(i) || i < 0 || i > 99) return null;
  if (down ? Math.floor(i / 10) + len > 10 : (i % 10) + len > 10) return null;
  return Array.from({ length: len }, (_, k) => i + k * (down ? 10 : 1));
}

export function fleetCells(layout) {
  if (!Array.isArray(layout) || layout.length !== FLEET.length) return null;
  const seen = new Set();
  const ships = [];
  for (let k = 0; k < FLEET.length; k++) {
    const cells = Array.isArray(layout[k]) ? shipCells(layout[k], FLEET[k]) : null;
    if (!cells || cells.some((c) => seen.has(c))) return null;
    cells.forEach((c) => seen.add(c));
    ships.push(cells);
  }
  return ships;
}

export function randomFleet(rnd = Math.random) {
  for (;;) {
    const layout = FLEET.map(() => [Math.floor(rnd() * 100), rnd() < 0.5 ? 1 : 0]);
    if (fleetCells(layout)) return layout;
  }
}

export const commit = (layout, salt) => sha256(JSON.stringify(layout) + salt);

// Was every answer this player gave true to the layout they committed to?
function honest(s, seat, layout, salt) {
  const ships = fleetCells(layout);
  if (!ships || typeof salt !== 'string' || commit(layout, salt) !== s.commits[seat]) return false;
  const shots = s.shots[1 - seat];
  const all = new Set([].concat(...ships));
  for (let i = 0; i < 100; i++) if (shots[i] && shots[i] > 1 !== all.has(i)) return false;
  return ships.every((c) => {
    const st = c.map((i) => shots[i]);
    return st.every((v) => v === 3) || (st.every((v) => v !== 3) && st.some((v) => v !== 2));
  });
}

export default {
  id: 'sea',
  name: 'Sea Battle',
  min: 2,
  max: 2,
  hidden: true,
  about: 'Hide your fleet, hunt theirs. A hit gives you another shot.',
  // shots[p] is what p has fired: 0 untried, 1 miss, 2 hit, 3 sunk.
  init: () => ({ phase: 'place', t: 0, shooter: 0, commits: [null, null], shots: [Array(100).fill(0), Array(100).fill(0)], sunk: [0, 0], pend: -1, fleets: [null, null], cheat: [false, false], last: null, res: null }),
  turn: (s) => s.t,
  legal: (s) => (s.phase === 'shoot' ? s.shots[s.t].map((v, i) => (v ? -1 : i)).filter((i) => i >= 0).map((i) => ({ s: i })) : []),
  apply(s, m) {
    if (!m || typeof m !== 'object') fail('not a sea battle move');
    if (s.phase === 'place') {
      if (typeof m.c !== 'string' || !/^[0-9a-f]{64}$/.test(m.c)) fail('fleet not locked in');
      s.commits[s.t] = m.c;
      if (s.t === 1) s.phase = 'shoot';
      s.t = 1 - s.t;
    } else if (s.phase === 'shoot') {
      if (!Number.isInteger(m.s) || m.s < 0 || m.s > 99 || s.shots[s.t][m.s]) fail('already fired there');
      s.pend = m.s;
      s.shooter = s.t;
      s.phase = 'answer';
      s.t = 1 - s.t;
    } else if (s.phase === 'answer') {
      const grid = s.shots[s.shooter];
      if (![0, 1, 2].includes(m.a)) fail('no answer');
      grid[s.pend] = m.a + 1;
      if (m.a === 2) {
        if (!Array.isArray(m.k) || !m.k.includes(s.pend) || new Set(m.k).size !== m.k.length || m.k.some((i) => grid[i] !== 2 && i !== s.pend)) fail('bad sinking');
        m.k.forEach((i) => { grid[i] = 3; });
        s.sunk[s.shooter]++;
      }
      s.last = { t: s.shooter, i: s.pend, a: m.a };
      s.pend = -1;
      if (s.sunk[s.shooter] === FLEET.length) s.phase = 'reveal';
      else {
        s.phase = 'shoot';
        if (m.a) s.t = s.shooter;
      }
    } else if (s.phase === 'reveal') {
      const ok = honest(s, s.t, m.b, m.salt);
      s.fleets[s.t] = ok ? m.b : null;
      s.cheat[s.t] = !ok;
      if (s.t !== s.shooter) s.t = s.shooter;
      else {
        s.phase = 'done';
        const loser = 1 - s.shooter;
        s.res = s.cheat[s.shooter]
          ? { winners: [loser], why: 'The other fleet did not match its answers' }
          : { winners: [s.shooter], why: 'Whole fleet sunk' };
      }
    } else fail('game over');
  },
  auto(s, seat, secret) {
    if (!secret || !secret.ready) return null;
    if (s.phase === 'place') return { c: commit(secret.layout, secret.salt) };
    if (s.phase === 'answer') {
      const ship = fleetCells(secret.layout).find((c) => c.includes(s.pend));
      if (!ship) return { a: 0 };
      const grid = s.shots[s.shooter];
      return ship.every((i) => i === s.pend || grid[i] >= 2) ? { a: 2, k: ship } : { a: 1 };
    }
    if (s.phase === 'reveal') return { b: secret.layout, salt: secret.salt };
    return null;
  },
  autoDelay: 60,
  result: (s) => s.res,
  note: (s) => ({ place: 'Place your fleet', shoot: 'Take a shot', answer: 'Waiting for splash', reveal: 'Checking the boards', done: '' }[s.phase]),
  score: (s) => s.sunk.slice(),
  colors: () => ['#ff6b57', '#ffc62e'],
};
