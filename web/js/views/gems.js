import { canTake, CARDS, PATRONS, price } from '../rules/gems.js';
import { sum } from '../rules/util.js';
import { add, button, el, esc, picture, svg } from './kit.js';

export const HUE = ['#f4f7fc', '#2f6fed', '#22a06b', '#ff6b57', '#2b2f45', '#ffc62e'];
const EDGE = ['#8fa3bf', '#1b479f', '#0f6b45', '#b23a29', '#0b0e1a', '#b98200'];
const INK = ['#14213d', '#fff', '#fff', '#14213d', '#fff', '#14213d'];
const NAME = ['white', 'blue', 'green', 'red', 'black', 'gold'];
// A different cut for every gem.
const CUT = ['M0-1L.95-.31.59 .81-.59 .81-.95-.31z', 'M-.6-.95H.6L1-.3 0 1-1-.3z', 'M-.75-.95h1.5V.95h-1.500z', 'M0-1L1 0 0 1-1 0z', 'M-.5-.87h1L1 0 .5 .87h-1L-1 0z', 'M0-1a1 1 0 1 0 .01 0z'];
const gem = (c, x, y, r) => `<g transform="translate(${x} ${y}) scale(${r})"><path d="${CUT[c]}" fill="${HUE[c]}" stroke="${EDGE[c]}" stroke-width=".16" stroke-linejoin="round"/><path transform="scale(.5)" d="${CUT[c]}" fill="#fff" opacity=".28"/></g>`;
const coin = (c, n) => svg(40, 40, `<circle cx="20" cy="20" r="18" fill="${HUE[c]}" stroke="${EDGE[c]}" stroke-width="3"/><g opacity=".35">${gem(c, 20, 20, 13)}</g><text x="20" y="27" font-size="20" font-weight="800" text-anchor="middle" fill="${INK[c]}">${n}</text>`, '');

export function card(id) {
  const k = CARDS[id];
  const costs = k.cost.map((v, c) => [v, c]).filter(([v]) => v);
  return svg(60, 80, `<rect x="1" y="1" width="58" height="78" rx="7" fill="#fff" stroke="${EDGE[k.c]}" stroke-width="2"/><path d="M2 8a6 6 0 0 1 6-6h44a6 6 0 0 1 6 6v18H2z" fill="${HUE[k.c]}"/><path d="M2 26h56" stroke="${EDGE[k.c]}" stroke-width="1"/>${k.pts ? `<text x="9" y="21" font-size="19" font-weight="800" fill="${INK[k.c]}">${k.pts}</text>` : ''}${gem(k.c, 45, 14, 8.5)}${costs.map(([v, c], i) => { const x = i % 2 ? 43 : 17; const y = 41 + Math.floor(i / 2) * 24; return `<circle cx="${x}" cy="${y}" r="10.500" fill="${HUE[c]}" stroke="${EDGE[c]}" stroke-width="1.500"/><text x="${x}" y="${y + 5}" font-size="15" font-weight="800" text-anchor="middle" fill="${INK[c]}">${v}</text>`; }).join('')}`, '');
}
const back = (tier, n) => svg(60, 80, `<rect x="1" y="1" width="58" height="78" rx="7" fill="#33436b" stroke="#14213d" stroke-width="2"/>${[...Array(tier + 1)].map((_, i) => `<circle cx="${30 + (i - tier / 2) * 13}" cy="30" r="4" fill="#ffc62e"/>`).join('')}<text x="30" y="60" font-size="17" font-weight="700" text-anchor="middle" fill="#fff">${n}</text>`, '');
const patron = (i) => svg(60, 60, `<rect x="1" y="1" width="58" height="58" rx="7" fill="#f6e3c5" stroke="#8a5a33" stroke-width="2"/><text x="10" y="24" font-size="19" font-weight="800" fill="#14213d">3</text><path d="M30 12l4 6 7-4-2 11H27z" transform="translate(5 -2)" fill="#ffc62e" stroke="#8a5a33" stroke-width="1.300"/>${PATRONS[i].map((v, c) => [v, c]).filter(([v]) => v).map(([v, c], k, a) => `<rect x="${30 - a.length * 8.5 + k * 17 + 1}" y="35" width="15" height="18" rx="3" fill="${HUE[c]}" stroke="${EDGE[c]}"/><text x="${30 - a.length * 8.5 + k * 17 + 8.5}" y="49" font-size="13" font-weight="800" text-anchor="middle" fill="${INK[c]}">${v}</text>`).join('')}`, '');
const words = (id) => { const k = CARDS[id]; return `${NAME[k.c]} card, ${k.pts} points, costs ${k.cost.map((v, c) => (v ? `${v} ${NAME[c]}` : '')).filter(Boolean).join(', ')}`; };

export function demo(root) {
  const pick = [72, 45, 83];
  root.innerHTML = svg(100, 100, `<rect width="100" height="100" fill="#3a2f6b"/>${pick.map((id, i) => `<g transform="translate(${50 + (i - 1) * 25} ${54 - (i === 1 ? 6 : 0)}) rotate(${(i - 1) * 13}) translate(-24 -32)">${card(id).replace('class=""', 'width="48" height="64"')}</g>`).join('')}${[0, 1, 2, 3, 5].map((c, i) => gem(c, 14 + i * 18, 91, 5.5)).join('')}`, 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let sel = [];
  function open(id, held) {
    const p = t.g.p[t.g.t];
    ctx.sheet((b, close) => {
      b.append(el('div', 'bigcard', card(id)));
      const pay = price(p, id);
      if (!t.myTurn || t.g.over) { add(b, 'p', '', 'You can use this on your turn.'); return; }
      if (pay) add(b, 'p', '', sum(pay) ? `You pay ${pay.map((v, c) => (v ? `${v} ${NAME[c]}` : '')).filter(Boolean).join(', ')}.` : 'Free for you, your cards cover it.');
      else add(b, 'p', '', `Too expensive for now. You are missing ${sum(CARDS[id].cost.map((v, c) => Math.max(0, v - p.won[c] - p.gems[c]))) - p.gems[5]}.`);
      button(b, 'Buy', 'main wide', () => { close(); ctx.send({ k: 'buy', id }); }, !pay);
      if (!held) button(b, p.held.length < 3 ? 'Hold it for later and take a gold' : 'You already hold three', 'wide', () => { close(); ctx.send({ k: 'hold', id }); }, p.held.length >= 3);
    });
  }
  function draw() {
    const { g } = t;
    root.textContent = '';
    const me = t.seat >= 0 ? t.seat : 0;
    const pats = add(root, 'div', 'patrons');
    g.patrons.forEach((i) => pats.append(el('div', '', patron(i))));
    add(pats, 'p', 'quiet', 'Visit whoever owns these cards');
    const table = add(root, 'div', 'market');
    [2, 1, 0].forEach((k) => {
      const left = g.deck[k].length;
      picture(table, back(k, left), `Deck ${k + 1}, ${left} left`, t.myTurn && !g.over && left && g.p[g.t].held.length < 3 ? () => ctx.sheet((b, close) => { add(b, 'h2', '', 'Hold a hidden card?'); add(b, 'p', '', 'Take the top card of this deck without showing it, plus a gold.'); button(b, 'Hold it', 'main wide', () => { close(); ctx.send({ k: 'hold', deck: k }); }); button(b, 'Cancel', 'wide', close); }) : null);
      g.row[k].forEach((id) => { if (id < 0) add(table, 'span'); else picture(table, card(id), words(id), () => open(id), t.myTurn && !g.over && price(g.p[g.t], id) ? 'can' : ''); });
    });
    const bank = add(root, 'div', 'coins');
    g.bank.forEach((n, c) => {
      const k = sel.filter((x) => x === c).length;
      const b = picture(bank, coin(c, n) + (k ? `<i>${k}</i>` : ''), `${n} ${NAME[c]} in the bank`, t.myTurn && !g.over && c < 5 && n ? () => {
        if (k === 1 && sel.length === 1 && n >= 4) sel = [c, c];
        else if (k) sel = sel.filter((x) => x !== c);
        else sel = sel[0] === sel[1] && sel.length ? [c] : [...sel, c].slice(-3);
        draw();
      } : null, k ? 'on' : '');
      b.dataset.c = c;
    });
    if (t.myTurn && !g.over) {
      const ok = canTake(g, sel);
      button(root, ok ? `Take ${sel.map((c) => NAME[c]).join(', ')}` : 'Pick 3 different gems, or tap one twice', ok ? 'main wide' : 'wide', () => { const c = sel; sel = []; ctx.send({ k: 'take', c }); }, !ok);
    }
    const mine = add(root, 'section', 'stash');
    const p = g.p[me];
    add(mine, 'h3', '', t.seat >= 0 ? (t.local ? `${t.names[me]}’s gems` : 'Your gems') : `${t.names[me]}’s gems`);
    const row = add(mine, 'div', 'coins own');
    p.gems.forEach((n, c) => {
      const k = g.over && t.myTurn ? sel.filter((x) => x === c).length : 0;
      const d = picture(row, coin(c, n - k) + (c < 5 ? `<b style="background:${HUE[c]};color:${INK[c]};border-color:${EDGE[c]}">+${p.won[c]}</b>` : '') + (k ? `<i>-${k}</i>` : ''), `${n} ${NAME[c]}${c < 5 ? `, plus ${p.won[c]} from cards` : ''}`, g.over && t.myTurn && n > k && sel.length < g.over ? () => { sel.push(c); draw(); } : null, k ? 'on' : '');
      d.classList.toggle('none', !n && !(c < 5 && p.won[c]));
    });
    if (g.over && t.myTurn) {
      const bar = add(mine, 'div', 'tools');
      button(bar, 'Start over', '', () => { sel = []; draw(); }, !sel.length);
      button(bar, `Give back ${sel.length} of ${g.over}`, 'main', () => { const c = Array(6).fill(0); sel.forEach((x) => { c[x]++; }); sel = []; ctx.send({ k: 'back', c }); }, sel.length !== g.over);
    }
    if (p.held.length) {
      const h = add(mine, 'div', 'market held');
      p.held.forEach((id) => { const hide = t.seat < 0 && p.secret.includes(id); picture(h, hide ? back(CARDS[id].tier, '') : card(id), hide ? 'Hidden card' : `Held: ${words(id)}`, hide ? null : () => open(id, true), t.myTurn && !g.over && price(p, id) ? 'can' : ''); });
    }
    const rest = add(root, 'div', 'folk');
    g.p.forEach((q, i) => {
      if (i === me) return;
      rest.append(el('p', '', `<b>${esc(t.names[i])}</b> ${q.gems.map((n, c) => (n || q.won[c] ? `<span class="pip" style="background:${HUE[c]};color:${INK[c]};border-color:${EDGE[c]}">${n}${q.won[c] ? `+${q.won[c]}` : ''}</span>` : '')).join('')}${q.held.length ? ` <small>holds ${q.held.length}</small>` : ''}`));
    });
    if (g.last && g.last.k === 'buy') add(root, 'p', 'tip', `${t.names[g.last.t]} bought a ${NAME[CARDS[g.last.id].c]} card`);
    else if (g.last && g.last.k === 'take') add(root, 'p', 'tip', `${t.names[g.last.t]} took ${g.last.c.map((c) => NAME[c]).join(', ')}`);
    else if (g.last && g.last.k === 'hold') add(root, 'p', 'tip', `${t.names[g.last.t]} is holding a card`);
  }
  return { update(x) { t = x; sel = []; draw(); } };
}
