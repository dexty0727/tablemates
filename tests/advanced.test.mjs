import test from 'node:test';
import assert from 'node:assert/strict';
import { byId, canAct, play, start, turnOf, waitsFor } from '../web/js/rules/index.js';
import { hash32, range, sum } from '../web/js/rules/util.js';
import { rate } from '../web/js/rules/poker.js';
import { arrange, points } from '../web/js/rules/rummy.js';
import { plateScore } from '../web/js/rules/sushi.js';
import { CARDS } from '../web/js/rules/lastcard.js';
import { HEROES } from '../web/js/rules/heroes.js';
import { CELLS, rent, worth } from '../web/js/rules/tycoon.js';
import { channel, choices, isBad, living } from '../web/js/rules/mafia.js';

const rng = (seed) => { let i = 0; return (n) => hash32(`${seed}:${i++}`) % n; };
// Plays one random game. check(g) runs after every move. Players may leave part-way.
function sim(id, n, seed, { check = () => {}, leave = false, choose, cap = 6000 } = {}) {
  const e = start(id, n, seed);
  const r = rng(seed);
  let i = 0;
  for (; !e.res; i++) {
    assert.ok(i < cap, `${id} never ends (${n} players, ${seed})`);
    if (leave && i > 5 && r(60) === 0) {
      const l = range(n).filter((p) => !e.out[p]);
      play(e, { r: l[r(l.length)] });
    } else {
      // Between hands nobody in particular has to act: anyone may deal.
      let who = range(n).filter((p) => waitsFor(e, p));
      if (!who.length) who = range(n).filter((p) => canAct(e, p));
      assert.ok(who.length, `${id} waits for nobody`);
      const p = who[r(who.length)];
      const o = e.game.moves ? e.game.moves(e.g, p) : e.game.legal(e.g);
      assert.ok(o.length, `${id}: nothing to do`);
      const m = choose ? choose(e.g, o, r, p) : o[r(o.length)];
      play(e, e.game.simul ? { ...m, p, i: e.g.seq[p] } : m);
    }
    check(e.g, e);
  }
  assert.ok(e.res.winners.every((p) => p >= 0 && p < n && !e.out[p]), `${id}: a player who left cannot win`);
  assert.ok(e.res.winners.length, `${id} has no winner`);
  return { e, moves: i };
}
const many = (id, sizes, games, opts) => sizes.forEach((n) => range(games).forEach((k) => { sim(id, n, `${id}${n}/${k}`, opts); sim(id, n, `${id}${n}/${k}L`, { ...opts, leave: true }); }));

test('sushi: cards are never lost, and known plates score right', () => {
  many('sushi', [2, 3, 4, 5], 60);
  const plate = (t) => t.split(' ').map((k) => (k.endsWith('*') ? { k: k.slice(0, -1), hot: true } : { k }));
  assert.equal(plateScore(plate('tempura tempura tempura sashimi sashimi sashimi')), 15);
  assert.equal(plateScore(plate('wasabi squid* egg salmon')), 9 + 1 + 2);
  assert.equal(plateScore(plate('dumpling dumpling dumpling dumpling dumpling dumpling sashimi')), 15);
  const e = start('sushi', 4, 'x');
  assert.equal(e.g.hand.flat().length + e.g.deck.length, 108);
});

test('last card: 108 cards always, right effects, catching', () => {
  assert.equal(CARDS.length, 108);
  const eager = (g, o, r) => { const c = o.filter((m) => m.k === 'play'); return c.length && r(4) ? c[r(c.length)] : o[r(o.length)]; };
  many('lastcard', [2, 3, 5, 8], 60, { choose: eager, check: (g) => assert.equal(g.deck.length + g.pile.length + sum(g.hand.map((h) => h.length)), 108) });
  const e = start('lastcard', 3, 'c');
  const { g } = e;
  const top = CARDS[g.pile[0]];
  const two = CARDS.findIndex((c, i) => c.c === top.c && c.v === 12 && !g.pile.includes(i));
  const other = CARDS.findIndex((c) => c.c === (top.c + 1) % 4 && c.v === 5);
  g.hand[0] = [two, other];
  const had = g.hand[1].length;
  play(e, { k: 'play', id: two, c: top.c, p: 0, i: 0 });
  assert.equal(g.hand[1].length, had + 2);
  assert.equal(turnOf(e), 2);
  assert.ok(canAct(e, 1), 'anyone may catch a player who forgot to call');
  play(e, { k: 'catch', who: 0, p: 1, i: 0 });
  assert.equal(g.hand[0].length, 3);
  assert.throws(() => play(e, { k: 'catch', who: 0, p: 2, i: 0 }));
});

test('heroes: every card is accounted for, and names are unique', () => {
  assert.equal(new Set(HEROES.map((x) => x.name)).size, 36);
  HEROES.forEach((x) => { assert.equal(x.v.length, 5); assert.ok(x.v.every(Number.isFinite) && x.col.length === 2, x.name); });
  many('heroes', [2, 3, 4, 5, 6], 60, { check: (g) => assert.equal(g.pot.length + sum(g.hand.map((h) => h.length)), Math.floor(36 / g.n) * g.n) });
});

const C = (t) => t.split(' ').map((x) => '23456789TJQKA'.indexOf(x[0]) + 13 * 'shdc'.indexOf(x[1]));
test('poker: hands rank in the right order', () => {
  const order = ['As Kh 9d 5c 3s 2h 7c', 'As Ah 9d 5c 3s 2h 7c', 'As Ah 9d 9c 3s 2h 7c', 'As Ah Ad 9c 3s 2h 7c', 'As 2h 3d 4c 5s Kh Qc', '2s 3h 4d 5c 6s Kh Qc', 'As Js 9s 5s 3s Kh Qc', '9s 9h 9d 5c 5s Kh Qc', '9s 9h 9d 9c 5s Kh Qc', 'As 2s 3s 4s 5s Kh Qc', 'As Ks Qs Js Ts 2h 3c'];
  const v = order.map((x) => rate(C(x)).v);
  v.forEach((x, i) => { if (i) assert.ok(x > v[i - 1], order[i]); });
  assert.deepEqual(order.map((x) => rate(C(x)).kind), [0, 1, 2, 3, 4, 4, 5, 6, 7, 8, 8]);
  assert.ok(rate(C('As Ah Kd Qc 2s 3h 4c')).v > rate(C('As Ah Kd Jc 2s 3h 4c')).v, 'kickers count');
  assert.ok(rate(C('Ks Kh Kd 2c 2s Qh Qc')).v === rate(C('Ks Kh Kd Qh Qc 3s 4d')).v, 'best full house is found');
});

test('poker: chips are never made or lost', () => {
  many('poker', [2, 3, 5, 8], 25, { check: (g, e) => { if (!e.out.some(Boolean)) assert.equal(sum(g.chips) + sum(g.put), 1000 * g.n); assert.ok(g.chips.every((c) => c >= 0)); } });
});

test('poker: side pots go to the right people', () => {
  const e = start('poker', 3, 'pots');
  const { g } = e;
  // Player 0 is short with the best hand, 1 has the middle hand, 2 the worst.
  g.phase = 'play';
  g.chips = [0, 0, 100];
  g.put = [100, 300, 300];
  g.bet = [0, 200, 200];
  g.cur = 200;
  g.fold = [false, false, false];
  g.cards = [C('As Ah'), C('Ks Kh'), C('2s 7h')];
  g.board = C('Ad 9c 4s Jh 3d');
  g.acted = [true, true, false];
  g.t = 2;
  play(e, { k: 'call' });
  assert.deepEqual(g.show.won, [300, 400, 0]);
  assert.deepEqual(g.chips, [300, 400, 100]);
});

test('poker: a full round of betting, blinds and turn order', () => {
  const e = start('poker', 3, 'order');
  const { g } = e;
  assert.deepEqual([g.button, g.bet], [0, [0, 10, 20]]);
  assert.equal(turnOf(e), 0);
  play(e, { k: 'call' }); play(e, { k: 'call' });
  assert.equal(turnOf(e), 2, 'the big blind may still raise');
  play(e, { k: 'raise', to: 60 });
  assert.throws(() => play(e, { k: 'raise', to: 80 }), 'a raise must be at least the last one');
  play(e, { k: 'call' }); play(e, { k: 'fold' });
  assert.equal(g.board.length, 3);
  assert.equal(turnOf(e), 2, 'first after the dealer starts the next street');
  const h = start('poker', 2, 'hu');
  assert.equal(turnOf(h), h.g.button, 'heads-up the dealer acts first');
});

// Slow but obvious: try every way to cut the hand into melds.
function brute(hand, wild) {
  const W = (id) => id >= 104 || id % 13 === wild;
  const kind = (cs) => {
    if (cs.length < 3) return '';
    const consec = (list, extra) => { const suits = new Set(list.map((c) => Math.floor((c % 52) / 13))); if (suits.size > 1) return false; return [0, 13].some((hi) => { const r = list.map((c) => (c % 13 === 0 ? hi : c % 13)).sort((a, b) => a - b); return new Set(r).size === r.length && r[r.length - 1] - r[0] < cs.length + 0 && r[r.length - 1] - r[0] + 1 - r.length <= extra; }); };
    if (cs.every((c) => c < 104) && consec(cs, 0)) return 'pure';
    // Any wild card may act as a joker or as itself.
    const ws = cs.filter(W);
    for (let b = 0; b < 1 << ws.length; b++) {
      const jk = ws.filter((c, i) => c >= 104 || b & (1 << i));
      const nat = cs.filter((c) => !jk.includes(c));
      if (nat.length && consec(nat, jk.length)) return 'run';
      if (nat.length && cs.length <= 4 && new Set(nat.map((c) => c % 13)).size === 1 && new Set(nat.map((c) => Math.floor((c % 52) / 13))).size === nat.length) return 'set';
    }
    return ws.length === cs.length ? 'run' : '';
  };
  const go = (rest, pure, runs) => {
    if (!rest.length) return pure >= 1 && runs >= 2;
    const [a, ...o] = rest;
    for (let b = 0; b < 1 << o.length; b++) {
      const m = [a, ...o.filter((_, i) => b & (1 << i))];
      if (m.length < 3 || m.length > 5) continue;
      const k = kind(m);
      if (k && go(o.filter((_, i) => !(b & (1 << i))), pure + (k === 'pure'), runs + (k !== 'set'))) return true;
    }
    return false;
  };
  return go(hand, 0, 0);
}
test('rummy: the solver agrees with brute force', () => {
  const r = rng('solve');
  let yes = 0;
  for (let k = 0; k < 220; k++) {
    // Nearly finished hands of nine or ten cards, so both answers come up often.
    const s = r(4) * 13;
    const a = r(9);
    const q = r(13);
    const hand = [s + a, s + a + 1, s + a + 2, 52 + ((s + 13) % 52) + a, 52 + ((s + 13) % 52) + a + 1, r(3) ? 104 : r(104), q, 13 + q, r(2) ? 26 + q : r(104)];
    if (r(2)) hand.push(r(106));
    const h = [...new Set(hand)];
    const w = r(13);
    const want = brute(h, w);
    yes += want;
    assert.equal(arrange(h, w).ok, want, `${h} wild ${w}`);
  }
  assert.ok(yes > 30 && yes < 200, `both answers tested (${yes})`);
});
test('rummy: penalty points', () => {
  // No pure run: everything counts.
  const none = [0, 14, 28, 42, 4, 18, 32, 46, 8, 22, 36, 50, 11];
  assert.equal(arrange(none, 6).points, Math.min(80, sum(none.map((c) => points(c, 6)))));
  // A pure run 2-3-4 of spades and a second run 5-6-7 of hearts leave the other cards to count.
  const some = [1, 2, 3, 17, 18, 19, 25, 37, 51, 8, 34, 46, 27];
  const got = arrange(some, 5);
  assert.equal(got.melds.length >= 1, true);
  assert.ok(got.points <= sum(some.map((c) => points(c, 5))));
});
test('rummy: 106 cards always, sensible players finish, and it is quick', () => {
  const greedy = (g, o, r, p) => {
    if (g.phase === 'draw') return o[o.length > 2 && r(3) === 0 ? 1 : 0];
    if (g.phase !== 'toss') return o[0];
    const c = byId('rummy').finish(g, p);
    if (c >= 0) return { k: 'show', c };
    const h = g.hand[p];
    const left = arrange(h, g.wild).left.filter((x) => x !== g.got || g.last.k !== 'take');
    const pool = (left.length ? left : o.map((m) => m.c)).slice().sort((a, b) => points(b, g.wild) - points(a, g.wild));
    return { k: 'toss', c: pool[0] };
  };
  const t0 = Date.now();
  let moves = 0;
  const check = (g) => assert.equal(g.stock.length + g.pile.length + sum(g.hand.map((h) => h.length)) + 1, 106);
  [2, 3, 6].forEach((n) => range(2).forEach((k) => { moves += sim('rummy', n, `r${n}${k}`, { check, choose: greedy }).moves; moves += sim('rummy', n, `r${n}${k}L`, { check, choose: greedy, leave: true }).moves; }));
  const ms = (Date.now() - t0) / moves;
  assert.ok(ms < 40, `${ms.toFixed(1)} ms a move`);
});

test('tycoon: money adds up and the board is sound', () => {
  assert.equal(CELLS.length, 32);
  many('tycoon', [2, 3, 4, 6], 40, { check: (g) => {
    assert.ok(g.cash.every((c) => c >= 0 && Number.isInteger(c)), `cash ${g.cash}`);
    range(32).forEach((i) => { assert.ok(g.own[i] < 0 || !g.out[g.own[i]]); assert.ok(g.lvl[i] >= 0 && g.lvl[i] <= 5 && (!g.lvl[i] || !g.mort[i])); });
  } });
  const e = start('tycoon', 2, 't');
  const { g } = e;
  g.own[1] = 1;
  assert.equal(rent(g, 1, 7), 5);
  g.own[3] = 1;
  assert.equal(rent(g, 1, 7), 10, 'a full colour doubles the rent');
  g.lvl[1] = 1;
  assert.equal(rent(g, 1, 7), 25);
  g.lvl[1] = 0;
  g.own[17] = 0;
  const w = worth(g, 0) + worth(g, 1);
  play(e, { k: 'offer', to: 1, give: { m: 50, c: [17] }, want: { m: 0, c: [1] } });
  assert.equal(turnOf(e), 1);
  assert.throws(() => play(e, { k: 'roll' }));
  play(e, { k: 'yes' });
  assert.deepEqual([g.own[17], g.own[1], g.cash[0], g.cash[1]], [1, 0, 1450, 1550]);
  assert.equal(worth(g, 0) + worth(g, 1), w);
});

test('mafia: always ends, keeps secrets apart, and both sides can win', () => {
  const wins = {};
  const clever = (g, o, r, p) => {
    // Honest players lean on the clues and the detective; traitors avoid their own.
    if (g.phase === 'vote') {
      const bad = isBad(g, p);
      const pool = living(g).filter((q) => q !== p && !(bad && isBad(g, q)));
      const cleared = g.clues.filter((c) => c.clear).map((c) => c.who[0]);
      const hint = [].concat(...g.clues.filter((c) => !c.clear).map((c) => c.who)).filter((q) => pool.includes(q) && !cleared.includes(q));
      const known = g.notes[p].map((x) => x.text.match(/\{(\d+)\} is a TRAITOR/)).filter(Boolean).map((x) => Number(x[1])).filter((q) => g.alive[q]);
      const t = known.length ? known[0] : hint.length ? hint[r(hint.length)] : pool[r(pool.length)];
      return { k: 'vote', n: g.ph, t };
    }
    return o[r(o.length)];
  };
  for (const n of [4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    wins[n] = 0;
    for (let k = 0; k < 150; k++) {
      const { e } = sim('mafia', n, `m${n}/${k}`, { choose: clever, check: (g) => {
        range(n).forEach((p) => { if (!g.alive[p]) assert.equal(channel(g, p) === 2 || g.phase === 'deal' || g.phase === 'end', true); });
        g.clues.forEach((c) => { if (!c.fake) assert.equal(c.who.some((q) => isBad(g, q)), !c.clear, 'a true clue is true'); });
      } });
      if (!e.g.dark) wins[n]++;
      if (k < 40) sim('mafia', n, `m${n}/${k}L`, { choose: clever, leave: true });
    }
    wins[n] = Math.round((wins[n] / 150) * 100);
  }
  console.log('guests win %', JSON.stringify(wins));
  Object.values(wins).forEach((w) => assert.ok(w >= 25 && w <= 75, `one side wins too often: ${JSON.stringify(wins)}`));
});

test('mafia: chat rooms, forged clue and doctor rule', () => {
  const e = start('mafia', 8, 'talk');
  const { g } = e;
  const say = (p, c, t = 'hello') => play(e, { k: 'say', c, t, p, i: g.seq[p] });
  say(3, 0);
  range(8).forEach((p) => play(e, { k: 'ready', n: g.ph, p, i: g.seq[p] }));
  const bad = range(8).filter((p) => isBad(g, p));
  const good = range(8).filter((p) => !isBad(g, p));
  assert.throws(() => say(good[0], 0), 'nobody talks in the hall at night');
  assert.throws(() => say(good[0], 1), 'guests cannot use the traitors’ room');
  say(bad[0], 1);
  const doc = g.role.indexOf('doctor');
  range(8).forEach((p) => play(e, { k: 'act', n: g.ph, t: p === doc ? doc : choices(g, p)[0], ...(p === bad[0] ? { f: good[4] } : {}), p, i: g.seq[p] }));
  if (g.phase === 'revenge') { const a = g.avenger; play(e, { k: 'avenge', n: g.ph, t: living(g).find((q) => !isBad(g, q)), p: a, i: g.seq[a] }); }
  assert.ok(g.forged);
  if (g.alive[good[4]]) { assert.ok(g.clues[0].fake && g.clues[0].who.includes(good[4]) && !g.clues[0].who.some((q) => isBad(g, q))); }
  assert.ok(!choices(g, doc).includes(doc) || !g.alive[doc] || g.lastSave !== doc);
});

test('junk moves are refused or harmless, and never hang', () => {
  const junk = [null, 7, 'x', [], {}, { k: 'pick' }, { k: 'pick', n: 0, c: [99] }, { k: 'pick', n: 0, c: [0, 0] }, { k: 'raise', to: 1e9 }, { k: 'raise', to: NaN }, { k: 'raise', to: '50' }, { k: 'deal', n: 1 }, { k: 'toss', c: 999 }, { k: 'show', c: 1 }, { k: 'up', i: -1 }, { k: 'up', i: 99 }, { k: 'mort', i: 'a' }, { k: 'offer', to: 1 }, { k: 'offer', to: 1, give: { m: -5, c: [] }, want: { m: 0, c: [] } }, { k: 'offer', to: 1, give: { m: 1e9, c: [] }, want: { m: 0, c: [] } }, { k: 'yes' }, { k: 'broke' }, { k: 'play', id: 500 }, { k: 'play', id: 0, c: 9 }, { x: 9 }, { x: '1' }, { k: 'act', n: 0, t: 99 }, { k: 'say', c: 0, t: 'x'.repeat(500) }, { k: 'say', c: 0, t: { a: 1 } }, { k: 'say', c: 2, t: 'boo' }, { k: 'vote', n: 1, t: 0 }];
  for (const id of ['mafia', 'poker', 'rummy', 'tycoon', 'lastcard', 'sushi', 'heroes']) {
    for (const m of junk) {
      for (const wrap of [(x) => x, (x) => (x && typeof x === 'object' && !Array.isArray(x) ? { ...x, p: 0, i: 0 } : x), (x) => ({ ...x, p: 99, i: 0 })]) {
        const e = start(id, 4, 'junk');
        assert.throws(() => play(e, wrap(m)), undefined, `${id} took ${JSON.stringify(m)}`);
      }
    }
  }
});
