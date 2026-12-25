import mafia from './mafia.js';
import poker from './poker.js';
import rummy from './rummy.js';
import tycoon from './tycoon.js';
import lastcard from './lastcard.js';
import sushi from './sushi.js';
import heroes from './heroes.js';
import chess from './chess.js';
import checkers from './checkers.js';
import four from './four.js';
import ludo from './ludo.js';
import sea from './sea.js';
import reversi from './reversi.js';
import dots from './dots.js';
import snakes from './snakes.js';
import harbour from './harbour.js';
import rail from './rail.js';
import words from './words.js';
import gems from './gems.js';
import mosaic from './mosaic.js';
import towns from './towns.js';
import blocks from './blocks.js';
import letters from './letters.js';

export const GAMES = [mafia, poker, rummy, tycoon, lastcard, sushi, heroes, harbour, rail, words, gems, mosaic, towns, blocks, letters, chess, ludo, four, checkers, sea, snakes, reversi, dots];
export const byId = (id) => GAMES.find((g) => g.id === id);

// A running game: the rules module, its state, and who has resigned.
export function start(id, n, seed) {
  const game = byId(id);
  if (!game || n < game.min || n > game.max) throw new Error('Bad table');
  return { game, n, g: game.init(n, seed), out: Array(n).fill(false), res: null, count: 0 };
}

export const turnOf = (e) => (e.res ? -1 : e.game.turn(e.g));

// Usually only the player on turn may act, but a trade offer or a team guess is open to several.
export const canAct = (e, seat) => !e.res && seat >= 0 && !e.out[seat] && (e.game.can ? e.game.can(e.g, seat) : e.game.turn(e.g) === seat);

// Who the table is waiting for. Differs from canAct when people may chat or change their mind.
export const waitsFor = (e, seat) => canAct(e, seat) && (!e.game.wait || e.game.wait(e.g, seat));

// A move is either the game's own value or { r: seat }, which is that seat leaving the game.
export function play(e, mv) {
  if (e.res) throw new Error('Game is over');
  if (mv && typeof mv === 'object' && 'r' in mv) {
    if (!Number.isInteger(mv.r) || mv.r < 0 || mv.r >= e.n || e.out[mv.r]) throw new Error('Bad resignation');
    e.out[mv.r] = true;
    const left = e.out.map((_, i) => i).filter((i) => !e.out[i]);
    if (left.length === 1) e.res = { winners: left, why: e.n > 2 ? 'Everyone else left' : 'The other player left' };
    else {
      e.game.drop(e.g, mv.r);
      e.res = e.game.result(e.g);
    }
  } else {
    e.game.apply(e.g, mv);
    e.res = e.game.result(e.g);
  }
  e.count++;
  return e;
}
