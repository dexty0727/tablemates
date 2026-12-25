import test from 'node:test';
import assert from 'node:assert/strict';
import { Table, rank } from '../web/js/table.js';
import { turnOf } from '../web/js/rules/index.js';
import { cleanCode, newCode, showCode, Net } from '../web/js/net.js';
import { randomFleet } from '../web/js/rules/sea.js';

// A pretend relay: keeps the last state, can lose messages, and phones can go offline.
function relay(loss = 0) {
  const phones = [];
  let kept = null;
  let seed = 7;
  const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const inbox = [];
  const bus = {
    phone(id, name, snap) {
      const p = { on: true };
      p.t = new Table({ me: id.padEnd(10, 'X'), name, snap, net: {
        send(m, keep) {
          if (!p.on) return;
          const wire = JSON.stringify(m);
          if (keep) kept = wire;
          for (const q of phones) if (q !== p && rnd() >= loss) inbox.push([q, wire]);
        } } });
      phones.push(p);
      bus.connect(p);
      return p;
    },
    connect(p) { p.on = true; if (kept) inbox.push([p, kept]); p.t.hello(); },
    flush() { let n = 0; while (inbox.length) { assert.ok(n++ < 20000, 'message storm'); const [q, w] = inbox.shift(); if (q.on) q.t.receive(JSON.parse(w)); } },
    settle(rounds = 12) { for (let i = 0; i < rounds; i++) { bus.flush(); phones.forEach((p) => { p.t.sent = 0; if (p.on) p.t.hello(); }); } bus.flush(); },
    phones,
  };
  return bus;
}
const lobby = (game, id, name = 'Ann') => Table.fresh({ game, seed: 'seed', players: [{ id: id.padEnd(10, 'X'), name, at: 1 }] });
const same = (bus) => { const [a, ...r] = bus.phones; r.forEach((p) => assert.equal(rank(a.t.snap, p.t.snap), 0)); };

test('codes survive typing, links and spacing', () => {
  const c = newCode();
  for (const s of [c, showCode(c), c.toLowerCase(), `https://x.io/a/#/r/${c}`, `tablemates://r/${c}`, `Play Chess: https://x.io/#/r/${c}`]) assert.equal(cleanCode(s), c, s);
  assert.equal(cleanCode('hello'), null);
});

test('friend can join and start while the creator is offline', () => {
  const bus = relay();
  const a = bus.phone('A', 'Ann', lobby('chess', 'A'));
  a.t.share();
  bus.flush();
  a.on = false;
  const b = bus.phone('B', 'Bo');
  bus.flush();
  assert.ok(b.t.join());
  assert.ok(b.t.snap.on);
  bus.connect(a);
  bus.flush();
  assert.ok(a.t.myTurn);
  a.t.move('e2e4');
  bus.flush();
  assert.ok(b.t.myTurn);
  assert.equal(b.t.move('e2e4'), false, 'illegal move refused');
  same(bus);
});

test('two friends racing for one seat agree on who got it', () => {
  const bus = relay();
  const a = bus.phone('A', 'Ann', lobby('four', 'A'));
  a.t.share();
  const b = bus.phone('B', 'Bo');
  const c = bus.phone('C', 'Cy');
  bus.flush();
  b.t.join();
  c.t.join();
  bus.settle();
  same(bus);
  assert.equal([b, c].filter((p) => p.t.seat >= 0).length, 1);
});

test('a whole Ludo game over a relay that loses 40% of messages', () => {
  const bus = relay(0.4);
  const ps = [bus.phone('A', 'Ann', lobby('ludo', 'A')), bus.phone('B', 'Bo'), bus.phone('C', 'Cy'), bus.phone('D', 'Di')];
  ps[0].t.share();
  bus.settle();
  ps.slice(1).forEach((p) => p.t.join());
  bus.settle();
  assert.equal(ps[0].t.snap.players.length, 4);
  ps[2].t.quit(); // changes their mind in the lobby
  bus.settle();
  assert.ok(ps.every((p) => p.t.snap.players.length === 3));
  ps[0].t.begin();
  bus.settle();
  for (let i = 0; i < 4000 && !ps[0].t.eng.res; i++) {
    const p = ps.find((x) => x.t.myTurn);
    if (p) { const o = p.t.eng.game.legal(p.t.eng.g); p.t.move(o[i % o.length]); }
    bus.settle(p ? 1 : 6);
  }
  bus.settle();
  assert.ok(ps[0].t.eng.res);
  same(bus);
});

test('leaving at the same moment as a move still counts', () => {
  const bus = relay();
  const ps = [bus.phone('A', 'Ann', lobby('dots', 'A')), bus.phone('B', 'Bo'), bus.phone('C', 'Cy')];
  ps[0].t.share();
  bus.flush();
  ps[1].t.join(); bus.flush(); ps[2].t.join(); bus.flush();
  ps[0].t.begin(); bus.flush();
  const quitter = ps.find((p) => p.t.seat === 2);
  quitter.on = false;
  quitter.t.quit();
  ps.find((p) => p.t.seat === 0).t.move(0);
  ps.find((p) => p.t.seat === 1).t.move(1) || bus.flush();
  bus.flush();
  ps.find((p) => p.t.seat === 1).t.move(1);
  bus.connect(quitter);
  bus.settle();
  same(bus);
  assert.ok(ps.every((p) => p.t.eng.out[2]));
  assert.equal(turnOf(ps[0].t.eng), 0);
});

test('forged and broken copies are ignored; rematch keeps the table', () => {
  const bus = relay();
  const a = bus.phone('A', 'Ann', lobby('four', 'A'));
  a.t.share();
  const b = bus.phone('B', 'Bo');
  bus.flush();
  b.t.join();
  bus.flush();
  const good = a.t.snap;
  for (const bad of [{ ...good, moves: [0, 0, 0, 0, 0, 0, 0] }, { ...good, game: 'nope' }, { ...good, players: 'x' }, null, { ...good, players: [good.players[0]] }]) a.t.receive({ k: 'state', s: bad });
  assert.equal(a.t.snap, good);
  assert.ok(a.t.eng && a.t.eng.count === 0);
  for (const c of [0, 1, 0, 1, 0, 1, 0]) { (a.t.myTurn ? a : b).t.move(c); bus.flush(); }
  assert.deepEqual(b.t.eng.res.winners, [0]);
  a.t.again();
  b.t.again('chess');
  bus.settle();
  same(bus);
  assert.equal(a.t.snap.round, 1);
  assert.equal(b.t.seat, 0, 'the other player starts');
});

test('coming back shows at once who is around', () => {
  const bus = relay();
  const a = bus.phone('A', 'Ann', lobby('four', 'A'));
  a.t.share();
  const b = bus.phone('B', 'Bo');
  bus.flush(); b.t.join(); bus.flush();
  a.t.seen = {}; // Ann reloads; Bo never noticed
  a.t.hello();
  bus.flush();
  assert.ok(a.t.online(b.t.me));
});

test('leaving one round does not leave the next one', () => {
  const bus = relay();
  const a = bus.phone('A', 'Ann', lobby('four', 'A'));
  a.t.share();
  const b = bus.phone('B', 'Bo');
  bus.flush(); b.t.join(); bus.flush();
  b.t.quit();
  bus.settle();
  assert.deepEqual(a.t.eng.res.winners, [0]);
  a.t.again('sea');
  bus.settle();
  assert.equal(b.t.snap.round, 1);
  assert.equal(b.t.eng.res, null);
});

test('a rejected batch of moves leaves the running game untouched', () => {
  const bus = relay();
  const a = bus.phone('A', 'Ann', lobby('four', 'A'));
  a.t.share();
  const b = bus.phone('B', 'Bo');
  bus.flush(); b.t.join(); bus.flush();
  a.t.receive({ k: 'state', s: { ...a.t.snap, moves: [1, 2, 99] } });
  assert.equal(a.t.eng.count, 0);
  assert.ok(a.t.move(3));
});

test('live relays carry an encrypted game', { skip: !process.env.LIVE && 'set LIVE=1' }, async () => {
  const code = newCode();
  const make = (id, snap) => {
    let t;
    const net = new Net(code, { onMessage: (m) => t.receive(m), onStatus: (_, up) => { if (up) { t.hello(); if (t.snap) t.share(); } } });
    t = new Table({ me: id.padEnd(10, 'X'), name: id, snap, net });
    return { t, net };
  };
  const until = async (f, what) => { for (let i = 0; i < 200; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 50)); } assert.fail(`timed out: ${what}`); };
  const a = make('A', lobby('four', 'A'));
  await until(() => a.net.links.length && a.net.links.every((l) => l.up), 'both relays up');
  await new Promise((r) => setTimeout(r, 500));
  a.net.close(); // creator closes the app before the friend opens the link
  const b = make('B');
  await until(() => b.t.snap, 'friend sees the table from the relay');
  b.t.join();
  const a2 = make('A', a.t.snap);
  await until(() => a2.t.eng && a2.t.online('BXXXXXXXXX'), 'creator is back');
  const lag = [];
  for (const c of [0, 1, 0, 1, 0, 1, 0]) {
    const [p, q] = a2.t.myTurn ? [a2, b] : [b, a2];
    const n = p.t.snap.moves.length;
    const t0 = Date.now();
    assert.ok(p.t.move(c));
    await until(() => q.t.snap.moves.length === n + 1, 'move arrives');
    lag.push(Date.now() - t0);
  }
  console.log('move latency ms', lag.join(' '));
  assert.deepEqual(b.t.eng.res.winners, [0]);
  a2.net.close(); b.net.close();
});

test('two people answering at once: every phone notices which answer counted', () => {
  const bus = relay();
  const a = bus.phone('A', 'Ann', lobby('words', 'A'));
  a.t.share();
  for (const id of ['B', 'C', 'D', 'E', 'F']) { bus.phone(id, id); bus.flush(); bus.phones[bus.phones.length - 1].t.join(); bus.flush(); }
  a.t.begin();
  bus.settle();
  const at = (seat) => bus.phones.find((p) => p.t.seat === seat);
  const { k } = a.t.eng.g;
  assert.ok(at(k).t.move({ w: 'zebrafish', c: 2 }));
  bus.flush();
  const [x, y] = [at(k + 2), at(k + 4)];
  const mine = a.t.eng.g.key.map((v, i) => (v === k ? i : -1)).filter((i) => i >= 0);
  // Both tap before either has heard from the other.
  assert.ok(x.t.move({ g: mine[0] }) && y.t.move({ g: mine[1] }));
  const seen = [x.t.ver, y.t.ver];
  assert.equal(x.t.eng.count, y.t.eng.count);
  bus.settle();
  same(bus);
  bus.phones.forEach((p) => assert.deepEqual(p.t.eng.g.open, a.t.eng.g.open));
  assert.equal([x, y].filter((p, i) => p.t.ver > seen[i]).length, 1, 'the phone whose answer lost must redraw');
});

test('ten people tapping at the same instant: nobody’s tap is lost', () => {
  const bus = relay();
  const a = bus.phone('A', 'Ann', lobby('mafia', 'A'));
  a.t.share();
  for (const id of 'BCDEFGHIJ') { bus.phone(id, id); bus.flush(); bus.phones[bus.phones.length - 1].t.join(); bus.flush(); }
  a.t.begin();
  bus.settle();
  assert.equal(a.t.snap.players.length, 10);
  // Everyone writes and then taps ready before hearing from anyone else.
  bus.phones.forEach((p) => { assert.ok(p.t.move({ k: 'say', c: 0, t: `hi from ${p.t.name}` })); assert.ok(p.t.move({ k: 'ready', n: p.t.eng.g.ph })); });
  bus.settle();
  same(bus);
  const { g } = a.t.eng;
  assert.equal(g.phase, 'night');
  assert.equal(new Set(g.chat.map((c) => c.t)).size, 10);
  assert.equal(g.chat.length, 10, 'and none counted twice');
});

test('a tap made just before losing the network comes back later', () => {
  const bus = relay();
  const a = bus.phone('A', 'Ann', lobby('sushi', 'A'));
  a.t.share();
  for (const id of 'BC') { bus.phone(id, id); bus.flush(); bus.phones[bus.phones.length - 1].t.join(); bus.flush(); }
  a.t.begin();
  bus.settle();
  const [, b, c] = bus.phones;
  b.on = false;
  b.t.move({ k: 'pick', n: 0, c: [2] });
  a.t.move({ k: 'pick', n: 0, c: [0] });
  c.t.move({ k: 'pick', n: 0, c: [1] });
  bus.flush();
  assert.equal(a.t.eng.g.turn, 0);
  // The phone restarts from what it saved, then reconnects.
  const again = bus.phone('B', 'B', JSON.parse(JSON.stringify(b.t.snap)));
  bus.phones.splice(bus.phones.indexOf(b), 1);
  bus.settle();
  same(bus);
  assert.equal(a.t.eng.g.turn, 1);
  assert.equal(again.t.eng.g.turn, 1);
});
