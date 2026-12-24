import { CARDS, playable, targets } from '../rules/letters.js';
import { add, button, el, esc, history, picture, svg } from './kit.js';

const BACK = ['', '#6b7ea3', '#2f8f6b', '#d2452f', '#2f62d9', '#4a3b78', '#c77b0a', '#b0407f', '#b8860b'];
const ICON = ['',
  '<path d="M-9 0Q0-9 9 0 0 9-9 0z"/><circle r="3.200" class="f"/>',
  '<path d="M-9-6H9V4H0l-5 5V4h-4z"/><path d="M-4-1h.1M0-1h.1M4-1h.1"/>',
  '<path d="M-8 8L7-8M8 8L-7-8M-8 3l5 5M8 3L3 8"/>',
  '<path d="M0-9l8 3v6q0 6-8 10-8-4-8-10v-6z"/>',
  '<path d="M-9-3Q0-7 9-3 8 4 4 4L0 1-4 4Q-8 4-9-3z"/><path d="M-4-1h.1M4-1h.1"/>',
  '<path d="M-8-4H7L3-8M8 4H-7l4 4"/>',
  '<path d="M0 8L-9-4Q0-12 9-4zM0 8L-3.500-7M0 8L3.500-7"/>',
  '<path d="M-9 6V-5l5 5 4-8 4 8 5-5V6z"/>'];
export const card = (c) => svg(60, 84, `<rect x="1" y="1" width="58" height="82" rx="7" fill="#fffdf6" stroke="#14213d" stroke-width="2"/><rect x="5" y="5" width="50" height="58" rx="4" fill="${BACK[c]}"/><text x="10" y="25" font-size="21" font-weight="850" fill="#fff">${c}</text><g transform="translate(33 40) scale(1.350)" fill="none" stroke="#fff" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round">${ICON[c]}</g><text x="30" y="76" font-size="9.500" font-weight="750" text-anchor="middle" fill="#14213d">${CARDS[c].name}</text>`, '');
const hidden = svg(60, 84, '<rect x="1" y="1" width="58" height="82" rx="7" fill="#7c2f4f" stroke="#14213d" stroke-width="2"/><path d="M12 26h36v30H12zM12 26l18 17 18-17" fill="none" stroke="#f3d9e4" stroke-width="2.500" stroke-linejoin="round"/><circle cx="30" cy="45" r="5" fill="#ffc62e"/>', '');

export function demo(root) {
  root.innerHTML = svg(100, 100, `<rect width="100" height="100" fill="#7c2f4f"/>${[3, 8, 5].map((c, i) => `<g transform="translate(${50 + (i - 1) * 25} ${53 - (i === 1 ? 5 : 0)}) rotate(${(i - 1) * 13}) translate(-26 -36)">${card(c).replace('class=""', 'width="52" height="73"')}</g>`).join('')}`, 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let c = 0;
  let who = -1;
  let guess = 0;
  function draw() {
    const { g } = t;
    root.textContent = '';
    const me = t.seat;
    const court = add(root, 'div', 'court');
    range(g.n).forEach((p) => {
      if (p === me) return;
      const d = add(court, 'div', `rival${g.dead[p] ? ' gone' : ''}${g.t === p && !g.res ? ' turn' : ''}`);
      d.append(el('div', 'face', g.dead[p] ? '' : hidden));
      const info = add(d, 'div');
      info.innerHTML = `<b>${esc(t.names[p])}</b><small>${g.out[p] ? 'Left' : g.dead[p] ? 'Out this round' : g.safe[p] ? 'Protected' : 'In play'}</small><div class="used">${g.disc[p].map((x) => `<span style="background:${BACK[x]}" title="${CARDS[x].name}">${x}</span>`).join('')}</div>`;
    });
    if (g.peek && (g.peek.by === me || (g.peek.both && g.peek.of === me))) {
      const other = g.peek.by === me ? g.peek.of : g.peek.by;
      const shown = g.peek.by === me ? g.peek.c : g.peek.both;
      const d = add(root, 'div', 'peek');
      d.append(el('div', 'face', card(shown)));
      add(d, 'p', '', `Only you can see this: ${t.names[other]} ${g.peek.both ? 'held' : 'holds'} the ${CARDS[shown].name}`);
    }
    if (me >= 0 && !g.res) {
      const can = t.myTurn ? playable(g) : [];
      const h = add(root, 'div', 'handcards');
      g.hand[me].forEach((x) => picture(h, `${card(x)}<span>${CARDS[x].text}</span>`, `${CARDS[x].name}, ${x}. ${CARDS[x].text}`, can.includes(x) ? () => { c = c === x ? 0 : x; who = -1; guess = 0; draw(); } : null, `${c === x ? 'on' : ''}${t.myTurn && !can.includes(x) ? ' no' : ''}`));
      if (g.dead[me]) add(h, 'p', '', 'You are out until the next round.');
      if (t.myTurn && c) {
        const box = add(root, 'div', 'panel');
        const ts = targets(g, c);
        if (ts.length) {
          add(box, 'h3', '', 'Pick a player');
          const row = add(box, 'div', 'acts');
          ts.forEach((p) => button(row, p === me ? 'Yourself' : t.names[p], '', () => { who = p; draw(); }).setAttribute('aria-pressed', who === p));
          if (c === 1 && who >= 0) {
            add(box, 'h3', '', `What does ${t.names[who]} hold?`);
            const r2 = add(box, 'div', 'acts tight');
            for (let k = 2; k <= 8; k++) button(r2, `${k} ${CARDS[k].name}`, '', () => { guess = k; draw(); }).setAttribute('aria-pressed', guess === k);
          }
        } else if ([1, 2, 3, 6].includes(c)) add(box, 'p', '', 'Nobody can be picked right now, so this card does nothing.');
        const ready = !ts.length || (who >= 0 && (c !== 1 || guess));
        button(box, `Play the ${CARDS[c].name}`, 'main wide', () => { const m = { c }; if (ts.length) m.t = who; if (c === 1 && ts.length) m.g = guess; ctx.send(m); }, !ready);
      }
    }
    add(root, 'p', 'quiet mid', `${g.deck.length} cards left in the deck${g.open.length ? `. Set aside: ${g.open.map((x) => CARDS[x].name).join(', ')}` : ''}`);
    history(root, g.log, t.names, 5);
    const all = add(root, 'details', 'help');
    add(all, 'summary', '', 'All the cards');
    Object.keys(CARDS).forEach((k) => { all.append(el('p', '', `<b>${k} ${CARDS[k].name}</b> (${CARDS[k].many} in the deck). ${CARDS[k].text}`)); });
  }
  return { update(x) { t = x; c = 0; who = -1; guess = 0; draw(); }, status: (x) => (x.g.res ? null : [x.myTurn ? 'Your turn' : `${x.names[x.g.t]}’s turn`, `First to ${x.g.n === 2 ? 4 : 3} rounds`]) };
}
const range = (n) => Array.from({ length: n }, (_, i) => i);
