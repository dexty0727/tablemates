import { fail, range, shuffle } from './util.js';

// Everyday words, most with more than one meaning so that clues can surprise.
export const WORDS = `anchor apple arm bag ball bank bark barrel base bat battery beach bear bed bell belt berry bill block board boat bolt bomb bond book boot bottle bow bowl box branch brick bridge brush bucket bug button cabin cake calf camel camp candle cap card carrot castle cat cell chain chair chalk change chest chick chip church circle circus clock cloud clown club coach coat code cold comet cone cook copper cotton court cover cow crab crane cricket cross crown current curry cycle dance date deck desert diamond dice dinosaur doctor dog door dragon dream dress drill drop drum duck dust eagle ear egg engine eye fall fan farm fence field file film fire fish flag flute fly foot forest fork fountain fox frame frog game garden gate ghost giant glass glove goat gold grape grass guitar hammer hand hat hawk heart helmet hood hook horn horse hospital hotel ice iron island jam jet judge jungle kettle key king kitchen kite knife knight knot ladder lake lamp laser lawyer leaf lemon letter light line lion lock log magnet mail map march mark market mask match medal melon milk mine mint mirror model monkey moon mosquito mountain mouse mud mug museum nail needle nest net night note novel nurse nut oak ocean octopus office oil olive onion opera orange orbit organ oven owl paint palm pan paper park party paste pearl pen pepper piano pie pilot pin pipe pirate pitch plane plate play plot plug pocket point poison pole pool port post potato pound press pump pupil queen rabbit race radio rail rain ring river robot rock roof root rope rose row ruler sail salt sand scale school scorpion screen seal season shadow shark ship shoe shop shower silk singer sink skate skull sleep slip smoke snake snow soap sock soldier soul spider spike spoon spot spring square squash stable stage stamp star state stick stock storm straw stream string sugar suit sun swan swing switch sword table tail tap tea teacher temple tent thief thunder ticket tie tiger time toast tooth torch tower train trap tree triangle trip trunk tube tunnel turkey umbrella unicorn vacuum van vault village violin volcano wall watch water wave web well whale wheel whip whistle wind window wing witch wool worm yard zebra`.split(' ');

export const TEAM = ['Red team', 'Blue team'];
const team = (p) => p % 2;
const mates = (s, k) => range(s.n).filter((p) => team(p) === k && !s.out[p]);

function win(s, k, why) {
  s.res = { winners: mates(s, k), why, team: TEAM[k] };
}
function swap(s) {
  s.k = 1 - s.k;
  s.clue = null;
  s.left = 0;
}

export default {
  id: 'words',
  name: 'Word Spies',
  min: 4,
  max: 8,
  cafe: true,
  hidden: true,
  about: 'Two teams. Your spymaster gives a one-word clue and a number, and you find your team’s words. Avoid the bomb.',
  init(n, seed) {
    const first = shuffle([0, 1], `${seed}/first`)[0];
    const key = shuffle([...Array(9).fill(first), ...Array(8).fill(1 - first), ...Array(7).fill(2), 3], `${seed}/key`);
    return { n, words: shuffle(WORDS, seed).slice(0, 25), key, open: Array(25).fill(false), k: first, boss: [0, 1], clue: null, left: 0, log: [], out: Array(n).fill(false), last: -1, res: null };
  },
  team,
  // The seat to highlight: the spymaster, or a guesser while guessing.
  turn: (s) => (s.clue ? mates(s, s.k).find((p) => p !== s.boss[s.k]) : s.boss[s.k]),
  // Any guesser on the team may tap a word.
  can: (s, p) => team(p) === s.k && !s.out[p] && (p === s.boss[s.k]) === !s.clue,
  legal(s) {
    if (!s.clue) return [{ w: 'clue', c: 1 }, { w: 'hint', c: 2 }];
    return [...range(25).filter((i) => !s.open[i]).map((i) => ({ g: i })), ...(s.clue.used ? [{ stop: 1 }] : [])];
  },
  remaining: (s, k) => s.key.filter((v, i) => v === k && !s.open[i]).length,
  badClue(s, w) {
    if (typeof w !== 'string' || !/^[\p{L}][\p{L}'-]{0,19}$/u.test(w)) return 'Use one word, letters only';
    const c = w.toLowerCase();
    const near = s.words.find((x, i) => !s.open[i] && (c === x || c === `${x}s` || x === `${c}s`));
    return near ? `“${near}” is on the board` : '';
  },
  apply(s, m) {
    if (!m || typeof m !== 'object') fail('not a word move');
    if (!s.clue) {
      const bad = this.badClue(s, m.w);
      if (bad) fail(bad);
      if (!Number.isInteger(m.c) || m.c < 1 || m.c > 9) fail('pick a number');
      s.clue = { w: m.w, c: m.c, used: 0 };
      s.left = m.c + 1;
      s.log.push({ k: s.k, w: m.w, c: m.c });
      return;
    }
    if (m.stop) {
      if (!s.clue.used) fail('guess at least once');
      swap(s);
      return;
    }
    if (!Number.isInteger(m.g) || m.g < 0 || m.g > 24 || s.open[m.g]) fail('already turned over');
    s.open[m.g] = true;
    s.last = m.g;
    s.clue.used++;
    s.left--;
    const v = s.key[m.g];
    if (v === 3) { win(s, 1 - s.k, `${TEAM[s.k]} hit the bomb`); return; }
    for (const k of [s.k, 1 - s.k]) if (!this.remaining(s, k)) { win(s, k, 'Every word found'); return; }
    if (v !== s.k || !s.left) swap(s);
  },
  drop(s, seat) {
    s.out[seat] = true;
    const k = team(seat);
    const left = mates(s, k);
    if (left.length < 2) win(s, 1 - k, `Not enough players left on the ${TEAM[k].toLowerCase()}`);
    else if (s.boss[k] === seat) [s.boss[k]] = left;
  },
  result: (s) => s.res,
  note: () => '',
  colors: (s) => range(s.n).map((p) => ['#ff6b57', '#2f6fed'][team(p)]),
};
