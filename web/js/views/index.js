import * as chess from './chess.js';
import * as checkers from './checkers.js';
import * as four from './four.js';
import * as reversi from './reversi.js';
import * as dots from './dots.js';
import * as ludo from './ludo.js';
import * as snakes from './snakes.js';
import * as sea from './sea.js';
import * as harbour from './harbour.js';
import * as rail from './rail.js';
import * as words from './words.js';
import * as gems from './gems.js';
import * as mosaic from './mosaic.js';
import * as towns from './towns.js';
import * as blocks from './blocks.js';
import * as letters from './letters.js';
import * as mafia from './mafia.js';
import * as poker from './poker.js';
import * as rummy from './rummy.js';
import * as tycoon from './tycoon.js';
import * as lastcard from './lastcard.js';
import * as sushi from './sushi.js';
import * as heroes from './heroes.js';
import { play, start } from '../rules/index.js';

export const VIEWS = { chess, checkers, four, reversi, dots, ludo, snakes, sea, harbour, rail, words, gems, mosaic, towns, blocks, letters, mafia, poker, rummy, tycoon, lastcard, sushi, heroes };

// The home screen shows real boards part-way through a game rather than icons.
const DEMO = {
  chess: { m: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d4', 'e5d4', 'c3d4'] },
  checkers: { m: [[40, 33], [17, 24], [44, 35], [19, 28]] },
  four: { m: [3, 3, 2, 4, 4, 2, 3, 5, 1, 2, 5, 3, 1] },
  reversi: { m: 9 },
  dots: { n: 3, m: 40 },
  ludo: { n: 4, set: (g) => { g.tok = [[3, 20, -1, -1], [9, -1, 53, -1], [15, 33, -1, -1], [6, 28, 44, -1]]; } },
  snakes: { n: 3, set: (g) => { g.pos = [24, 57, 72]; } },
  sea: { set: (g) => { [12, 37, 68, 81, 5].forEach((i) => { g.shots[0][i] = 1; }); [44, 45].forEach((i) => { g.shots[0][i] = 2; }); [61, 71, 81].forEach((i) => { g.shots[0][i] = 3; }); }, ships: { 0: [22, 0], 1: [44, 0], 3: [61, 1] } },
};

export function demo(root, id) {
  if (VIEWS[id].demo) {
    VIEWS[id].demo(root);
    return;
  }
  const d = DEMO[id];
  const e = start(id, d.n || 2, 'demo');
  if (Array.isArray(d.m)) d.m.forEach((m) => play(e, m));
  else for (let i = 0; i < (d.m || 0) && !e.res; i++) { const o = e.game.legal(e.g); play(e, o[(i * 7 + 3) % o.length]); }
  if (d.set) d.set(e.g);
  VIEWS[id].create(root, { demo: d.ships || true }).update({ g: e.g, seat: 0, local: true, myTurn: false, colors: e.game.colors(e.g), names: [] });
}
