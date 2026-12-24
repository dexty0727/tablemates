import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { GAMES, start, play, turnOf } from '../web/js/rules/index.js';
import { sha256, die } from '../web/js/rules/util.js';
import * as chess from '../web/js/rules/chess.js';
import * as checkers from '../web/js/rules/checkers.js';
import * as sea from '../web/js/rules/sea.js';
import * as ludo from '../web/js/rules/ludo.js';

const run = (id, moves, n = 2, seed = 'x') => moves.reduce(play, start(id, n, seed));

test('sha256 matches node', () => {
  for (const s of ['', 'abc', 'é'.repeat(40), 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(200)]) {
    assert.equal(sha256(s), createHash('sha256').update(s).digest('hex'));
  }
});

test('die is fair enough and always 1..6', () => {
  const c = Array(7).fill(0);
  for (let i = 0; i < 60000; i++) c[die('seed', i)]++;
  assert.equal(c[0], 0);
  for (let f = 1; f <= 6; f++) assert.ok(Math.abs(c[f] - 10000) < 500, `${f}: ${c[f]}`);
});

test('chess move generation matches published perft counts', () => {
  const perft = (s, d) => {
    const ms = chess.legal(s);
    return d === 1 ? ms.length : ms.reduce((a, m) => a + perft(chess.advance(s, m), d - 1), 0);
  };
  for (const [fen, want] of [
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', [20, 400, 8902]],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', [48, 2039, 97862]],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', [14, 191, 2812, 43238]],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -', [6, 264, 9467]],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -', [44, 1486, 62379]],
  ]) want.forEach((n, i) => assert.equal(perft(chess.fromFen(fen), i + 1), n, `${fen} depth ${i + 1}`));
});

test('chess endings', () => {
  assert.deepEqual(run('chess', ['f2f3', 'e7e5', 'g2g4', 'd8h4']).res, { winners: [1], why: 'Checkmate' });
  const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  assert.equal(run('chess', [...shuffle, ...shuffle]).res.why, 'Same position three times');
  const stale = ['e2e3', 'a7a5', 'd1h5', 'a8a6', 'h5a5', 'h7h5', 'h2h4', 'a6h6', 'a5c7', 'f7f6', 'c7d7', 'e8f7', 'd7b7', 'd8d3', 'b7b8', 'd3h7', 'b8c8', 'f7g6', 'c8e6'];
  assert.deepEqual(run('chess', stale).res, { winners: [], why: 'Stalemate' });
  assert.throws(() => run('chess', ['e2e5']));
});

test('checkers forces jumps, chains them, and crowning ends the turn', () => {
  const e = start('checkers', 2, 'x');
  assert.equal(checkers.legal(e.g).length, 7);
  const set = (t, pieces) => {
    e.g.b.fill('');
    Object.entries(pieces).forEach(([i, p]) => { e.g.b[i] = p; });
    Object.assign(e.g, { t, chain: -1, res: null });
  };
  set(0, { 44: 'a', 35: 'b', 19: 'b', 60: 'a', 1: 'b' });
  assert.ok(checkers.legal(e.g).every((m) => m[2] >= 0));
  assert.throws(() => play(e, [60, 53]));
  play(e, [44, 26]);
  assert.equal(turnOf(e), 0, 'still jumping');
  play(e, [26, 12]);
  assert.equal(turnOf(e), 1);
  set(0, { 17: 'a', 10: 'b', 12: 'b', 40: 'a', 1: '', 30: 'b' });
  play(e, [17, 3]);
  assert.equal(e.g.b[3], 'A');
  assert.equal(turnOf(e), 1, 'crowning ends the turn even though 12 could be jumped');
});

test('four in a row in every direction', () => {
  for (const m of [[0, 1, 0, 1, 0, 1, 0], [0, 0, 1, 1, 2, 2, 3], [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3], [6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3]]) {
    assert.deepEqual(run('four', m).res.winners, [0], String(m));
  }
  assert.throws(() => run('four', [0, 0, 0, 0, 0, 0, 0]));
});

test('dots: closing a box scores and keeps the turn', () => {
  const e = run('dots', [0, 5, 30]);
  assert.equal(turnOf(e), 1);
  play(e, 31);
  assert.equal(turnOf(e), 1);
  assert.deepEqual(e.game.score(e.g), [0, 1]);
});

test('ludo: track is a closed loop, sixes, captures and safe squares', () => {
  assert.equal(ludo.TRACK.length, 52);
  assert.equal(new Set(ludo.TRACK.map(String)).size, 52);
  ludo.TRACK.forEach(([r, c], i) => {
    const [r2, c2] = ludo.TRACK[(i + 1) % 52];
    assert.ok(Math.max(Math.abs(r - r2), Math.abs(c - c2)) === 1, `step ${i}`);
  });
  const e = start('ludo', 2, 'x');
  e.g.tok[0] = [10, -1, -1, -1]; // absolute 10
  e.g.tok[1] = [40, -1, -1, -1]; // colour 2: absolute (26 + 40) % 52 = 14
  e.g.die = 4;
  play(e, 0);
  assert.deepEqual(e.g.tok[1], [-1, -1, -1, -1]);
  assert.equal(turnOf(e), 0, 'a capture rolls again');
  e.g.tok[0] = [4, -1, -1, -1];
  e.g.tok[1] = [34, -1, -1, -1]; // absolute 8, a star
  e.g.die = 4;
  play(e, 0);
  assert.equal(e.g.tok[1][0], 34, 'safe on a star');
  assert.equal(turnOf(e), 1);
  e.g.tok[1] = [54, -1, -1, -1];
  e.g.die = 3;
  assert.deepEqual(ludo.movable(e.g), [], 'home needs an exact roll');
});

// Sea battle needs each side's private fleet, so drive it the way the app does.
function seaGame(rnd, tamper) {
  const e = start('sea', 2, 'x');
  const secrets = [0, 1].map((i) => ({ ready: true, salt: `s${i}`, layout: sea.randomFleet(rnd) }));
  while (!e.res) {
    const t = turnOf(e);
    let mv = e.game.auto(e.g, t, secrets[t]);
    if (!mv) {
      const o = e.game.legal(e.g);
      mv = o[Math.floor(rnd() * o.length)];
    }
    play(e, tamper ? tamper(e, t, mv) : mv);
  }
  return e;
}
const rng = (seed) => { let i = 0; return () => { i++; return (parseInt(sha256(`${seed}/${i}`).slice(0, 8), 16)) / 4294967296; }; };

test('sea battle: honest games finish, lying is caught', () => {
  for (let k = 0; k < 25; k++) {
    const e = seaGame(rng(`sea${k}`));
    assert.deepEqual(e.res, { winners: [e.g.shooter], why: 'Whole fleet sunk' });
  }
  let lied = false;
  const e = seaGame(rng('liar'), (x, t, mv) => {
    if (t === 0 && mv.a === 1 && !lied) { lied = true; return { a: 0 }; }
    return mv;
  });
  assert.ok(lied);
  assert.ok(e.g.cheat[0]);
  assert.deepEqual(e.res.winners, [1]);
});

test('random games of everything always finish, and legal() never lies', () => {
  for (const game of GAMES.filter((g) => g.id !== 'sea' && !g.cafe)) {
    for (let n = game.min; n <= game.max; n++) {
      for (let k = 0; k < (game.id === 'chess' ? 4 : 25); k++) {
        const rnd = rng(`${game.id}${n}${k}`);
        const e = start(game.id, n, `seed${k}`);
        while (!e.res) {
          assert.ok(e.count < 6000, `${game.id} never ended`);
          if (n > 2 && rnd() < 0.004) {
            const s = Math.floor(rnd() * n);
            if (!e.out[s]) { play(e, { r: s }); continue; }
          }
          assert.ok(!e.out[turnOf(e)], 'a player who left is never on turn');
          const o = game.legal(e.g);
          assert.ok(o.length, `${game.id} stuck`);
          const m = o[Math.floor(rnd() * o.length)];
          play(e, game.id === 'chess' ? chess.sq(m.f) + chess.sq(m.t) + (m.p || '') : m);
        }
        assert.ok(e.res.winners.every((w) => w >= 0 && w < n && !e.out[w]));
      }
    }
  }
});
