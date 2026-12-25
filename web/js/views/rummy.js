import { arrange, points, rank, suit } from '../rules/rummy.js';
import { sum } from '../rules/util.js';
import { add, button, el, picture, svg } from './kit.js';
import { back, empty, face, joker, words } from './cards.js';

const R = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const pic = (id, w) => (id >= 104 ? joker() : face(R[rank(id)], suit(id), rank(id) === w));
const say = (id, w) => (id >= 104 ? 'Joker' : `${words(R[rank(id)], suit(id))}${rank(id) === w ? ', wild' : ''}`);
const KIND = { pure: 'Pure run', run: 'Run', set: 'Set' };

// Cards of a run in reading order, with jokers standing in the gaps.
function inOrder(m) {
  if (m.k === 'set') return m.cards;
  const jk = m.k === 'pure' ? [] : m.cards.filter((id, i) => i >= m.cards.length - m.j);
  const nat = m.cards.filter((id) => !jk.includes(id));
  const high = nat.some((id) => rank(id) === 0) && nat.some((id) => rank(id) > 6);
  const at = (id) => (rank(id) === 0 && high ? 13 : rank(id));
  nat.sort((a, b) => at(a) - at(b));
  const out = [];
  nat.forEach((id, i) => { if (i) for (let k = at(nat[i - 1]) + 1; k < at(id) && jk.length; k++) out.push(jk.shift()); out.push(id); });
  // Nothing comes after an ace, so spare wild cards go in front of a high run.
  return nat.length && at(nat[nat.length - 1]) === 13 ? [...jk, ...out] : [...out, ...jk];
}

export function demo(root) {
  const at = [5, 6, 7, 104].map((id, i) => `<g transform="translate(${10 + i * 15} ${30 - (i === 1 || i === 2 ? 4 : 0)}) rotate(${-13 + i * 9})">${pic(id).replace('class=""', 'width="40" height="56"')}</g>`).join('');
  root.innerHTML = svg(100, 100, `<rect width="100" height="100" fill="#8f2f4f"/>${at}`, 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let sel = -1;
  function groups(parent, hand, tap) {
    const { g } = t;
    const a = arrange(hand, g.wild);
    const box = add(parent, 'div', 'melds');
    const put = (name, cards, cls) => {
      const m = add(box, 'div', `meld ${cls}`);
      add(m, 'span', '', name);
      const row = add(m, 'div', 'row');
      cards.forEach((id) => {
        const on = `${id === sel ? 'sel' : ''}${id === g.got && tap ? ' fresh' : ''}`;
        if (tap) picture(row, pic(id, g.wild), say(id, g.wild), () => tap(id), on);
        else { const d = el('div', 'pic', pic(id, g.wild)); d.setAttribute('role', 'img'); d.setAttribute('aria-label', say(id, g.wild)); row.append(d); }
      });
    };
    a.melds.forEach((m) => put(KIND[m.k], inOrder(m), 'ok'));
    const loose = a.left.slice().sort((x, y) => suit(x) - suit(y) || rank(x) - rank(y));
    // Loose cards are shown by suit, a few at a time, so they wrap on a phone.
    [0, 1, 2, 3, -1].forEach((s) => { const c = loose.filter((id) => suit(id) === s); if (c.length) put('Loose', c, ''); });
    return a;
  }
  function draw() {
    const { g, seat, names } = t;
    root.textContent = '';
    if (g.phase === 'done') {
      const { winner, shown } = g.sum;
      const box = add(root, 'section', 'panel');
      add(box, 'h3', '', shown ? `${names[winner]} went out` : `Everyone else dropped, ${names[winner]} wins the deal`);
      g.hand.forEach((h, p) => {
        if (g.out[p]) return;
        add(box, 'p', 'line', `${names[p]}: ${g.pay[p] ? `+${g.pay[p]}` : '0'}${g.fold[p] ? ', dropped' : ''}`);
        if (shown && !g.fold[p] && h.length) groups(box, h);
      });
      if (!t.over && seat >= 0 && !g.out[seat]) button(root, 'Deal again', 'main wide', () => ctx.send({ k: 'deal', n: g.round }));
      return;
    }
    const mine = seat >= 0 && t.myTurn;
    const mid = add(root, 'div', 'piles');
    const d = mine && g.phase === 'draw';
    const slot = (html, name, fn, text) => { const s = add(mid, 'div', 'slot'); picture(s, html, name, fn, fn ? 'can' : ''); add(s, 'span', '', text); };
    slot(back(g.stock.length), `Draw from the deck, ${g.stock.length} left`, d ? () => ctx.send({ k: 'draw' }) : null, 'Deck');
    const top = g.pile[g.pile.length - 1];
    slot(top === undefined ? empty() : pic(top, g.wild), top === undefined ? 'Nothing thrown yet' : `Take ${say(top, g.wild)}`, d && t.rules.canTake(g) ? () => ctx.send({ k: 'take' }) : null, 'Thrown');
    slot(pic(g.wildCard, g.wild), `Wild card: every ${R[g.wild]}`, null, `Every ${R[g.wild]} is wild`);
    if (g.last) add(root, 'p', 'tip', `${names[g.last.p]} ${{ draw: 'drew from the deck', take: `took ${g.last.c === undefined ? 'a card' : `the ${say(g.last.c)}`}`, toss: `threw the ${g.last.c === undefined ? 'card' : say(g.last.c)}`, fold: 'dropped out of this deal', show: 'went out' }[g.last.k]}`);
    if (seat < 0 || g.out[seat]) return;
    if (g.fold[seat]) { add(root, 'p', 'tip', `You dropped this deal for ${g.pay[seat]} points.`); return; }
    const toss = mine && g.phase === 'toss';
    const a = groups(root, g.hand[seat], (id) => { if (!toss) return; sel = sel === id ? -1 : id; draw(); });
    if (toss) {
      const c = t.rules.finish(g, seat);
      if (c >= 0) button(root, 'Go out now, your hand is complete', 'main wide', () => ctx.send({ k: 'show', c }));
      const no = sel >= 0 && sel === g.got && g.last.k === 'take';
      button(root, sel < 0 ? 'Tap a card to throw away' : no ? 'You just picked that one up' : `Throw the ${say(sel)}`, c >= 0 ? 'wide' : 'main wide', () => { const x = sel; sel = -1; ctx.send({ k: 'toss', c: x }); }, sel < 0 || no);
    }
    const pure = a.melds.some((m) => m.k === 'pure');
    add(root, 'p', 'tip', a.ok ? '' : !pure ? 'You need a pure run first: three in a row, same suit, no wild cards.' : `${sum(a.left.map((id) => points(id, g.wild)))} points in loose cards`);
    if (d) button(root, `Drop this deal, costs ${g.moved[seat] ? 40 : 20}`, 'wide', () => ctx.sheet((b, close) => { add(b, 'h2', '', 'Drop this deal?'); add(b, 'p', '', `You take ${g.moved[seat] ? 40 : 20} points and wait for the next deal. A full loss can cost up to 80.`); button(b, 'Drop', 'main wide', () => { close(); ctx.send({ k: 'fold' }); }); button(b, 'Keep playing', 'wide', close); }));
    const help = add(root, 'details', 'help');
    add(help, 'summary', '', 'How do I win?');
    add(help, 'p', '', 'Sort all 13 cards into runs (three or more in a row, same suit) and sets (the same number in different suits). You need two runs, and one of them must be pure, with no wild cards. The app sorts your hand for you.');
    add(help, 'p', '', `Jokers and every ${R[g.wild]} are wild. Loose cards count against you: aces and pictures 10, the rest their number. The game ends when someone reaches 101.`);
  }
  return {
    update(x) { t = x; sel = -1; draw(); },
    status({ g, seat, names }) {
      if (g.phase !== 'done') return null;
      const w = g.sum.winner;
      return [w === seat ? 'You win this deal' : `${names[w]} wins this deal`, 'The next deal starts by itself'];
    },
  };
}
