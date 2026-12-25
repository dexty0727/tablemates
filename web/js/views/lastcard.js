import { after, CARDS, COLOR, fits, label } from '../rules/lastcard.js';
import { add, button, el, history, picture, svg } from './kit.js';

const HUE = ['#d9362b', '#2458c9', '#1c8a55', '#f2b50f'];
const INK = ['#fff', '#fff', '#fff', '#14213d'];
// Every colour also has its own shape, so nobody needs to tell red from green.
const MARK = ['M0-1a1 1 0 1 0 .01 0z', 'M-.85-.85h1.700v1.700h-1.700z', 'M0-1L1 .8H-1z', 'M0-1.100L1.100 0 0 1.100-1.100 0z'];
const mark = (c, x, y, r, fill) => `<path d="${MARK[c]}" transform="translate(${x} ${y}) scale(${r})" fill="${fill}"/>`;
const big = (v, ink) => {
  if (v < 10) return `<text x="30" y="58" font-size="46" font-weight="800" text-anchor="middle" fill="${ink}">${v}</text>`;
  if (v === 10) return `<g fill="none" stroke="${ink}" stroke-width="6"><circle cx="30" cy="42" r="15"/><path d="M20 53L41 31"/></g>`;
  if (v === 11) return `<path d="M17 38a13 13 0 0 1 22-8l5-5v15H29l5-5a7 7 0 0 0-10 3zM43 46a13 13 0 0 1-22 8l-5 5V44h15l-5 5a7 7 0 0 0 10-3z" fill="${ink}"/>`;
  return `<text x="30" y="56" font-size="37" font-weight="800" text-anchor="middle" fill="${ink}">+2</text>`;
};
export function card(id, chosen) {
  const { c, v } = CARDS[id];
  if (c < 4) return svg(60, 84, `<rect x="1.500" y="1.500" width="57" height="81" rx="9" fill="${HUE[c]}" stroke="#14213d" stroke-width="2"/>${mark(c, 13, 14, 6, INK[c])}${mark(c, 47, 70, 6, INK[c])}${big(v, INK[c])}`, '');
  const q = [[4, 4], [31, 4], [4, 43], [31, 43]].map(([x, y], i) => `<rect x="${x}" y="${y}" width="25" height="37" rx="5" fill="${HUE[i]}" opacity="${chosen === undefined || chosen === i ? 1 : 0.18}"/>${mark(i, x + 12.5, y + 18.5, 5.5, INK[i])}`).join('');
  return svg(60, 84, `<rect x="1.500" y="1.500" width="57" height="81" rx="9" fill="#1b2140" stroke="#14213d" stroke-width="2"/>${q}${v === 14 ? '<circle cx="30" cy="42" r="15" fill="#fff" stroke="#14213d" stroke-width="2"/><text x="30" y="49" font-size="20" font-weight="800" text-anchor="middle" fill="#14213d">+4</text>' : '<circle cx="30" cy="42" r="8" fill="#fff" stroke="#14213d" stroke-width="2"/>'}`, '');
}
const back = (n) => svg(60, 84, `<rect x="1.500" y="1.500" width="57" height="81" rx="9" fill="#1b2140" stroke="#fff" stroke-width="2"/><path d="M16 26l28 32M44 26L16 58" stroke="#ff6b57" stroke-width="9" stroke-linecap="round"/><circle cx="30" cy="42" r="14" fill="#fff"/><text x="30" y="48" font-size="16" font-weight="800" text-anchor="middle" fill="#14213d">${n}</text>`, '');

export function demo(root) {
  const at = [[7, -20, 8, 36], [31, -6, 26, 27], [100, 8, 46, 27], [85, 21, 64, 33]];
  root.innerHTML = svg(100, 100, `<rect width="100" height="100" fill="#ffb02e"/>${at.map(([id, r, x, y]) => `<g transform="translate(${x} ${y}) rotate(${r})">${card(id).replace('class=""', 'width="36" height="50"')}</g>`).join('')}`, 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let call = false;
  function play(id) {
    const send = (c) => { const m = { k: 'play', id, c }; if (call) m.call = 1; call = false; ctx.send(m); };
    if (CARDS[id].c < 4) { send(CARDS[id].c); return; }
    ctx.pick('Which colour next?', COLOR.map((n, c) => ({ value: c, label: n, html: svg(40, 40, `<rect width="40" height="40" rx="9" fill="${HUE[c]}"/>${mark(c, 20, 20, 10, INK[c])}`, '') })), send);
  }
  function draw() {
    const { g, seat, names } = t;
    root.textContent = '';
    const top = g.pile[g.pile.length - 1];
    const mid = add(root, 'div', 'piles');
    const canDraw = t.myTurn && !t.over && g.drew < 0;
    picture(mid, back(g.deck.length), `Draw a card, ${g.deck.length} left`, canDraw ? () => ctx.send({ k: 'draw' }) : null, canDraw && !g.hand[seat].some((id) => fits(g, seat, id)) ? 'can' : '');
    const pile = el('div', 'now', card(top, CARDS[top].c === 4 ? g.color : undefined));
    pile.setAttribute('role', 'img');
    pile.setAttribute('aria-label', `Top card ${label(top)}, colour ${COLOR[g.color]}`);
    mid.append(pile);
    const side = add(mid, 'div', 'flow');
    side.append(el('div', 'chip', svg(20, 20, `<rect width="20" height="20" rx="5" fill="${HUE[g.color]}"/>${mark(g.color, 10, 10, 5, INK[g.color])}`, '')));
    add(side, 'span', '', `Colour: ${COLOR[g.color]}`);
    if (!t.over) add(side, 'span', 'quiet', `Next: ${names[after(g, g.t)]}`);

    if (!t.over && seat >= 0 && !g.out[seat] && g.risk >= 0) {
      if (g.risk === seat) button(root, 'Call “Last card!” before someone notices', 'main wide', () => ctx.send({ k: 'call' }));
      else button(root, `${names[g.risk]} forgot to call. Catch them!`, 'main wide', () => ctx.send({ k: 'catch', who: g.risk }));
    }
    if (seat >= 0 && !g.out[seat]) {
      const h = g.hand[seat].slice().sort((a, b) => CARDS[a].c - CARDS[b].c || CARDS[a].v - CARDS[b].v);
      const ok = (id) => t.myTurn && !t.over && fits(g, seat, id) && (g.drew < 0 || g.drew === id);
      const box = add(root, 'div', `fan${h.length > 14 ? ' tiny' : ''}`);
      h.forEach((id) => { picture(box, card(id), label(id), ok(id) ? () => play(id) : null, ok(id) ? 'can' : t.myTurn && !t.over ? 'dim' : ''); });
      if (t.myTurn && !t.over) {
        if (g.drew >= 0) button(root, 'Keep the card and pass', 'wide', () => ctx.send({ k: 'keep' }));
        if (h.length === 2 && h.some(ok)) {
          const b = button(root, call ? 'You will call “Last card!”' : 'Tap to call “Last card!” as you play', 'wide', () => { call = !call; draw(); });
          b.setAttribute('aria-pressed', call);
        }
        if (!h.some(ok)) add(root, 'p', 'tip', 'Nothing fits. Tap the deck to draw.');
      }
    }
    if (g.log.length) history(root, g.log, names, 4);
  }
  return { update(x) { t = x; if (!x.myTurn) call = false; draw(); } };
}
