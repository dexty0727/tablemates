import chess from './chess.js';
import checkers from './checkers.js';
import four from './four.js';
import ludo from './ludo.js';
import sea from './sea.js';
import reversi from './reversi.js';
import dots from './dots.js';
import snakes from './snakes.js';

export const GAMES = [chess, ludo, four, checkers, sea, snakes, reversi, dots];
export const byId = (id) => GAMES.find((g) => g.id === id);

// A running game: the rules module, its state, and who has resigned.
export function start(id, n, seed) {
  const game = byId(id);
  if (!game || n < game.min || n > game.max) throw new Error('Bad table');
  return { game, n, g: game.init(n, seed), out: Array(n).fill(false), res: null, count: 0 };
}

export const turnOf = (e) => (e.res ? -1 : e.game.turn(e.g));

// A move is either the game's own value or { r: seat }, which is that seat leaving the game.
export function play(e, mv) {
  if (e.res) throw new Error('Game is over');
  if (mv && typeof mv === 'object' && 'r' in mv) {
    if (!Number.isInteger(mv.r) || mv.r < 0 || mv.r >= e.n || e.out[mv.r]) throw new Error('Bad resignation');
    e.out[mv.r] = true;
    const left = e.out.map((_, i) => i).filter((i) => !e.out[i]);
    if (left.length === 1) e.res = { winners: left, why: e.n > 2 ? 'Everyone else left' : 'The other player left' };
    else e.game.drop(e.g, mv.r);
  } else {
    e.game.apply(e.g, mv);
    e.res = e.game.result(e.g);
  }
  e.count++;
  return e;
}
