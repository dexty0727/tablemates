import { fail, range, shuffle } from './util.js';

export const STATS = ['Power', 'Speed', 'Brains', 'Armour', 'Fights won'];
// name, tagline, five stats, colours (suit, cape), mask 0-4, emblem 0-7
export const HEROES = `Monsoon Major|Commands the rain|88|64|71|59|212|1f5fbf,8fd3ff|0|0
Granite Gran|Knits with steel wool|94|18|80|96|305|7a8194,d9534f|1|1
Professor Pulsar|Thinks at light speed|46|72|99|40|131|6a3fb5,ffc62e|2|2
Volt Vixen|Never needs charging|73|93|62|45|188|f5b800,2b2f45|3|3
Rocket Rani|Late for nothing|69|99|66|38|176|e0432f,ffb347|0|4
Turbo Tortoise|Slow, then very fast|61|90|77|98|143|1f9a5f,c9e265|4|1
Tidal Tara|On first-name terms with the sea|82|67|74|58|199|0f7f8c,b9f0ea|0|0
Magnet Maharaja|Feared by cutlery|85|49|83|72|247|8f2438,ffc62e|1|5
Frost Falcon|Cold landings only|66|92|58|51|164|9fd8f2,2f6fed|3|6
Ember Empress|Warms every room|91|70|69|47|233|d8431f,ffd166|2|7
Quake Queen|One stamp is plenty|97|34|60|84|268|8a5a33,f2a65a|1|1
Sky Kite|Goes where the wind goes|58|88|85|42|221|c2447a,9be0ff|2|6
Sonic Sitar|One note, no windows|77|86|70|35|152|b0407f,ffd6ec|0|3
The Locksmith|No door says no|39|57|96|63|118|4c566b,ffc62e|4|5
Captain Cardamom|Smells trouble early|63|61|72|66|139|3d7f3a,f2e2b0|2|7
Cobalt Comet|Seen every 76 years|79|97|51|54|207|1b3fae,ff9d5c|3|4
Bubble Baron|Impossible to pop|44|55|68|91|97|5bb8e8,f7a8d8|1|0
Iron Orchid|Beautiful, bulletproof|74|52|78|94|226|7b3f98,b7e4a0|2|7
Mirror Mina|You against you|65|65|88|65|185|b8c4d6,ff6b57|4|2
Gravity Greta|Keeps feet on the ground|96|41|87|70|279|2d2a55,8be0c0|0|2
Dust Devil Dev|Hoover not included|72|89|54|48|161|c99a4a,6b3f1d|3|6
Clockwork Kai|Always two steps ahead|53|76|94|79|174|a86b2d,e8d8b0|4|5
Thunder Thimma|Laughs in storms|98|58|47|77|290|34407a,ffe066|1|3
Paper Tiger|Folds, never breaks|36|82|79|22|88|f28c28,fff3d9|3|6
Lady Lattice|Builds walls mid-air|68|46|92|89|203|0b8a74,ffffff|2|1
Echo Echo|Says it twice|42|74|65|33|109|5f7fd9,cfd9ff|0|2
Meteor Meera|Makes an entrance|93|84|56|61|241|a11d33,ff8c42|0|4
Zen Zeppelin|Calm at any height|57|29|90|74|126|6fa8a0,f5ead0|1|0
Neon Ninja|Terrible at hiding|75|95|63|37|215|11152b,3cf2b1|3|3
Captain Compost|Turns losers into roses|60|37|76|81|113|5a7a2a,d8b06a|4|7
Pixel Pasha|Eight bits of fury|55|78|86|44|157|e84a8a,41d3ff|4|5
Yeti Yamini|Hugs hard|95|47|49|92|254|a9cbe8,3a5f9c|1|1
Saffron Shade|Gone before you blink|64|94|82|39|192|f28f1c,5a2a6b|3|6
Doctor Domino|One push is enough|41|50|98|57|146|1a1a22,f4f4f4|2|2
Harbour Hulda|Lifts ships for fun|99|32|55|88|283|24527a,f2c14e|1|0
Star Sentry|First in, last out|87|80|81|83|320|2742a8,ffc62e|0|4`.split('\n').map((l) => {
  const [name, tag, a, b, c, d, e, col, mask, mark] = l.split('|');
  return { name, tag, v: [a, b, c, d, e].map(Number), col: col.split(',').map((x) => `#${x}`), mask: Number(mask), mark: Number(mark) };
});
const LIMIT = 40;

const live = (s) => range(s.n).filter((p) => !s.out[p] && s.hand[p].length);
const nextLive = (s, p) => { let q = p; do q = (q + 1) % s.n; while (s.out[q] || !s.hand[q].length); return q; };

function check(s) {
  const l = live(s);
  if (l.length === 1) { s.res = { winners: l, why: s.pot.length ? 'The last hero standing' : 'Won every card' }; return; }
  if (s.clash >= LIMIT || !l.length) {
    const size = (p) => (s.out[p] ? -1 : s.hand[p].length);
    const top = Math.max(...range(s.n).map(size));
    s.res = { winners: range(s.n).filter((p) => size(p) === top), why: `${top} cards after ${s.clash} clashes` };
  }
}

export default {
  id: 'heroes',
  name: 'Hero Clash',
  min: 2,
  max: 6,
  cafe: true,
  adv: true,
  hidden: true,
  about: 'Everyone holds a deck of heroes. Call your top hero’s best number: the highest takes all the cards. Once per game, power up to double it.',
  init(n, seed) {
    const deck = shuffle(range(HEROES.length), seed);
    const each = Math.floor(HEROES.length / n);
    return { n, seed, t: 0, clash: 0, out: Array(n).fill(false), hand: range(n).map((p) => deck.slice(p * each, (p + 1) * each)), pot: [], boost: Array(n).fill(true), last: null, res: null };
  },
  turn: (s) => s.t,
  legal: (s) => [].concat(...range(5).map((x) => (s.boost[s.t] ? [{ x }, { x, up: 1 }] : [{ x }]))),
  apply(s, m) {
    if (!m || !Number.isInteger(m.x) || m.x < 0 || m.x > 4) fail('pick a number on your card');
    if (m.up && !s.boost[s.t]) fail('power-up already used');
    if (m.up) s.boost[s.t] = false;
    const who = live(s);
    const cards = who.map((p) => ({ p, id: s.hand[p].shift(), v: 0 }));
    cards.forEach((c) => { c.v = HEROES[c.id].v[m.x] * (m.up && c.p === s.t ? 2 : 1); });
    const top = Math.max(...cards.map((c) => c.v));
    const win = cards.filter((c) => c.v === top);
    s.clash++;
    // Winner takes the played cards, own card first, then anything left from a draw.
    const taken = [...cards.filter((c) => c.v === top), ...cards.filter((c) => c.v !== top)].map((c) => c.id);
    s.last = { by: s.t, x: m.x, up: !!m.up, cards, win: win.length === 1 ? win[0].p : -1, pot: s.pot.length };
    if (win.length === 1) {
      s.hand[win[0].p].push(...taken, ...s.pot);
      s.pot = [];
      s.t = win[0].p;
    } else {
      s.pot.push(...taken);
      if (live(s).length && !s.hand[s.t].length) s.t = nextLive(s, s.t);
    }
    check(s);
  },
  drop(s, p) {
    s.out[p] = true;
    s.pot.push(...s.hand[p]);
    s.hand[p] = [];
    if (live(s).length && s.t === p) s.t = nextLive(s, p);
    check(s);
  },
  result: (s) => s.res,
  note: () => 'Tap the number you want to fight with',
  score: (s) => s.hand.map((h) => h.length),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b', '#9150c8', '#f0872a'].slice(0, s.n),
};
