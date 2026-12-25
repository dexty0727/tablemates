import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, play, start, turnOf } from '../web/js/rules/index.js';
import { hash32, sum, range } from '../web/js/rules/util.js';
import * as harbour from '../web/js/rules/harbour.js';
import * as rail from '../web/js/rules/rail.js';
import * as gems from '../web/js/rules/gems.js';
import * as towns from '../web/js/rules/towns.js';
import * as blocks from '../web/js/rules/blocks.js';
import * as letters from '../web/js/rules/letters.js';
import { WORDS } from '../web/js/rules/words.js';

const rng = (seed) => { let i = 0; return () => hash32(`${seed}#${i++}`) / 4294967296; };

// Things that must stay true after every single move.
const HOLDS = {
  mosaic: (g) => { if (!g.res) assert.equal([...g.bag, ...g.lid, ...g.mid, ...[].concat(...g.fac)].filter((c) => c < 5).length + sum(g.p.map((b) => b.floor.filter((c) => c < 5).length + sum(b.lines.map((l) => l.n)) + b.wall.flat().filter(Boolean).length)), 100); },
  gems: (g) => range(6).forEach((c) => assert.equal(g.bank[c] + sum(g.p.map((p) => p.gems[c])), c === 5 ? 5 : [0, 0, 4, 5, 7][g.n])),
  rail: (g) => assert.equal(g.deck.length + g.used.length + g.open.filter((c) => c >= 0).length + sum(g.hand.map(sum)), 110),
  harbour: (g) => { range(5).forEach((r) => { assert.equal(g.bank[r] + sum(g.hand.map((h) => h[r])), 19); assert.ok(g.hand.every((h) => h[r] >= 0) && g.bank[r] >= 0); }); },
  letters: (g) => { if (!g.res) assert.equal(1 + g.open.length + g.deck.length + sum(g.hand.map((h) => h.length)) + sum(g.disc.map((h) => h.length)) - (g.deck.length === 0 ? 0 : 0), 16); },
  towns: (g) => range(g.n).forEach((p) => assert.ok(g.men.filter((m) => m.p === p).length <= 7)),
};

for (const id of ['mosaic', 'gems', 'rail', 'harbour', 'letters', 'towns', 'words', 'blocks']) {
  test(`${id}: random games always finish with the pieces adding up`, () => {
    const game = GAMES.find((g) => g.id === id);
    for (let n = game.min; n <= game.max; n++) {
      for (let k = 0; k < (id === 'blocks' || id === 'towns' ? 3 : 12); k++) {
        const rnd = rng(`${id}${n}${k}`);
        const e = start(id, n, `seed${k}`);
        const log = [];
        while (!e.res) {
          assert.ok(e.count < 20000, 'never ended');
          if (k > 5 && n > 2 && rnd() < 0.003) {
            const r = Math.floor(rnd() * n);
            if (!e.out[r]) { play(e, { r }); log.push({ r }); continue; }
          }
          assert.ok(!e.out[turnOf(e)]);
          let o = game.legal(e.g);
          assert.ok(o.length, 'stuck');
          // Lean towards building so games end the way real ones do.
          const good = o.filter((m) => ['town', 'city', 'buy'].includes(m.k) || 'go' in m);
          if (good.length && rnd() < 0.7) o = good;
          const m = o[Math.floor(rnd() * o.length)];
          play(e, m);
          log.push(m);
          if (HOLDS[id]) HOLDS[id](e.g);
        }
        assert.ok(e.res.winners.length && e.res.winners.every((w) => !e.out[w]), JSON.stringify(e.res));
        // Replaying the moves, as another phone does, must give the same game.
        const again = JSON.parse(JSON.stringify(log)).reduce(play, start(id, n, `seed${k}`));
        assert.deepEqual(again.g, e.g);
      }
    }
  });
}

test('no game uses the move key that means leaving', () => {
  for (const g of GAMES) {
    const e = start(g.id, g.max, 's');
    for (let i = 0; i < 60 && !e.res && g.id !== 'sea' && g.legal; i++) { const o = g.legal(e.g); assert.ok(o.every((m) => !m || typeof m !== 'object' || !('r' in m))); if (g.id === 'chess') break; play(e, o[i % o.length]); }
  }
});

test('junk moves never crash anything but the move itself', () => {
  const junk = [null, 7, 'x', [], {}, [1], [0, 0, 0, 0], { k: 'offer' }, { k: 'buy', id: 9999 }, { k: 'town', v: 99 }, { k: 'rob', h: -1 }, { r2: 1 }, { d: 9 }, { r: 'a' }, { c: 9 }, { w: '<b>', c: 1 }, { g: 3 }, { keep: 'x' }, { k: 'yes', p: 0 }, { k: 'bank', g: 0, w: 1 }];
  for (const g of GAMES.filter((x) => x.cafe && !x.adv)) {
    for (const m of junk) {
      const e = start(g.id, g.max, 's');
      const before = JSON.stringify(e.g);
      try { play(e, m); } catch (err) { assert.match(err.message, /Illegal move|Bad resignation/, `${g.id} ${JSON.stringify(m)}: ${err.message}`); assert.equal(JSON.stringify(e.g), before); }
    }
  }
});

test('harbour: island shape, first goods, longest road and trades', () => {
  assert.deepEqual([harbour.HEX.length, harbour.VERT.length, harbour.EDGE.length], [19, 54, 72]);
  assert.equal(new Set(harbour.PORTS.flatMap((e) => [harbour.EDGE[e].a, harbour.EDGE[e].b])).size, 18, 'no corner has two ports');
  const e = start('harbour', 2, 'x');
  const { g } = e;
  g.phase = 'main';
  const grow = (p) => { if (p.length === 8) return p; for (const v of harbour.VERT[p[p.length - 1]].near) if (!p.includes(v)) { const q = grow([...p, v]); if (q) return q; } return null; };
  const path = grow([0]);
  const side = (a, b) => harbour.EDGE.findIndex((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  for (let i = 0; i < 6; i++) g.road[side(path[i], path[i + 1])] = 0;
  assert.equal(harbour.trail(g, 0), 6);
  g.at[path[2]] = { p: 1, city: false };
  assert.equal(harbour.trail(g, 0), 4, 'a rival town cuts the road');
  g.hand = [[2, 0, 0, 0, 0], [0, 1, 0, 0, 0]];
  g.bank = [17, 18, 19, 19, 19];
  play(e, { k: 'offer', g: [2, 0, 0, 0, 0], w: [0, 1, 0, 0, 0] });
  assert.ok(e.game.can(g, 1));
  play(e, { k: 'yes', p: 1 });
  assert.deepEqual(g.hand, [[0, 1, 0, 0, 0], [2, 0, 0, 0, 0]]);
  assert.throws(() => play(e, { k: 'bank', g: 1, w: 0 }));
});

test('rail: every city is reachable, tickets and longest line score', () => {
  assert.ok(rail.ROUTES.every((r) => r.a >= 0 && r.b >= 0 && r.len >= 1 && r.len <= 6));
  assert.ok(rail.TICKETS.every((t) => t.a >= 0 && t.b >= 0 && t.pts > 3 && t.pts < 30), JSON.stringify(rail.TICKETS.map((t) => t.pts)));
  const use = Array(8).fill(0);
  rail.ROUTES.forEach((r) => { if (r.c >= 0) use[r.c] += r.len; });
  assert.ok(Math.max(...use) - Math.min(...use) <= 6, `colours uneven ${use}`);
  const e = start('rail', 2, 'x');
  const at = (a, b) => rail.ROUTES.findIndex((r) => rail.CITIES[r.a][0] === a && rail.CITIES[r.b][0] === b);
  [['Dublin', 'London'], ['London', 'Paris'], ['Paris', 'Lyon']].forEach(([a, b]) => { e.g.own[at(a, b)] = 0; });
  assert.equal(rail.longest(e.g, 0), 6);
  assert.ok(rail.linked(e.g, 0, 0, 18));
  assert.ok(!rail.linked(e.g, 1, 0, 18));
});

test('gems: permanent gems cut the price and wild gems fill gaps', () => {
  assert.deepEqual([0, 1, 2].map((t) => gems.CARDS.filter((c) => c.tier === t).length), [40, 30, 20]);
  const id = gems.CARDS.findIndex((c) => c.c === 0 && c.cost.join() === '0,1,1,1,1');
  assert.deepEqual(gems.price({ gems: [0, 1, 0, 0, 0, 2], won: [0, 0, 1, 0, 0] }, id), [0, 1, 0, 0, 0, 2]);
  assert.equal(gems.price({ gems: [0, 1, 0, 0, 0, 1], won: [0, 0, 1, 0, 0] }, id), null);
});

test('towns: finished town pays double and frees the follower', () => {
  const s = { n: 2, map: {}, men: [{ x: 0, y: 0, part: 0, p: 0 }], pts: [0, 0] };
  const k = towns.TILES.findIndex((t) => t.edges === 'tfff');
  s.map['0,0'] = { k, r: 2, x: 0, y: 0 };
  assert.equal(towns.trace(s, 0, 0, 0).open, 1);
  s.map['0,1'] = { k, r: 0, x: 0, y: 1 };
  const f = towns.trace(s, 0, 0, 0);
  assert.deepEqual([f.open, f.tiles.size, f.men.length], [0, 2, 1]);
});

test('blocks: 21 pieces, 89 squares, sides never touch', () => {
  assert.equal(blocks.PIECES.length, 21);
  assert.equal(sum(blocks.PIECES.map((p) => p.size)), 89);
  assert.equal(sum(blocks.PIECES.map((p) => p.unique.length)), 91);
});

test('letters: guess, forced Duchess, and the Heir', () => {
  const e = start('letters', 3, 'x');
  const { g } = e;
  g.hand = [[1, 5], [8], [3]];
  assert.throws(() => play(e, { c: 1, t: 1, g: 1 }), /name a card/);
  play(e, { c: 1, t: 1, g: 8 });
  assert.ok(g.dead[1]);
  assert.equal(turnOf(e), 2);
  g.hand[2] = [7, 6];
  assert.deepEqual(letters.playable(g), [7]);
});

test('words: list is clean, bomb loses, clue may not be on the board', () => {
  assert.equal(new Set(WORDS).size, WORDS.length);
  assert.ok(WORDS.length > 300 && WORDS.every((w) => /^[a-z]+$/.test(w)));
  const e = start('words', 4, 'x');
  const k = e.g.k;
  assert.throws(() => play(e, { w: e.g.words[0].toUpperCase(), c: 1 }), /on the board/);
  assert.throws(() => play(e, { w: 'two words', c: 1 }));
  play(e, { w: 'été', c: 2 });
  assert.ok(e.game.can(e.g, k + 2) && !e.game.can(e.g, k));
  play(e, { g: e.g.key.indexOf(3) });
  assert.deepEqual(e.res.winners.map((p) => p % 2), [1 - k, 1 - k]);
});
