import { canDown, canLift, canMort, canSwap, canUp, CELLS, GROUPS, group, hasGroup, isLand, lift, raise, rent, ROUNDS, worth } from '../rules/tycoon.js';
import { range } from '../rules/util.js';
import { add, button, el, face, history, Pieces, press, svg } from './kit.js';

const CODE = { Kathmandu: 'KTM', Colombo: 'CMB', Nairobi: 'NBO', Lagos: 'LOS', Hanoi: 'HAN', Manila: 'MNL', Cairo: 'CAI', Istanbul: 'IST', Mumbai: 'BOM', Bengaluru: 'BLR', 'Mexico City': 'MEX', 'São Paulo': 'GRU', Singapore: 'SIN', Dubai: 'DXB', Paris: 'CDG', Tokyo: 'HND', 'New York': 'NYC' };
const BIG = 1.45;
const W = 7 + BIG * 2;
// Where each square sits: x, y, width, height and which side of the board it is on.
export function place(i) {
  const side = Math.floor(i / 8);
  const k = i % 8;
  const a = k ? BIG + k - 1 : 0;
  if (side === 0) return k ? [W - a - 1, W - BIG, 1, BIG, 0] : [W - BIG, W - BIG, BIG, BIG, 4];
  if (side === 1) return k ? [0, W - a - 1, BIG, 1, 1] : [0, W - BIG, BIG, BIG, 4];
  if (side === 2) return k ? [a, 0, 1, BIG, 2] : [0, 0, BIG, BIG, 4];
  return k ? [W - BIG, a, BIG, 1, 3] : [W - BIG, 0, BIG, BIG, 4];
}
const ICON = {
  air: '<path d="M0-9Q2-9 2-5L9 0V3L2 1V5L4 7V9L0 8-4 9V7L-2 5V1L-9 3V0L-2-5Q-2-9 0-9z" fill="#14213d"/>',
  luck: '<rect x="-9" y="-6" width="18" height="12" rx="1.500" fill="#fff" stroke="#14213d" stroke-width="1.800"/><path d="M-9-6L0 2 9-6" fill="none" stroke="#14213d" stroke-width="1.800"/>',
  tax: '<path d="M-7-9H7V9L3.500 6 0 9-3.500 6-7 9z" fill="#fff" stroke="#14213d" stroke-width="1.800"/><path d="M-3.500-4h7M-3.500 0h7" stroke="#d62f2f" stroke-width="2"/>',
  power: '<path d="M2-10L-7 2h6l-2 9L7-3H1z" fill="#f2b50f" stroke="#14213d" stroke-width="1.500" stroke-linejoin="round"/>',
  water: '<path d="M0-10Q8 0 8 4A8 7 0 0 1-8 4Q-8 0 0-10z" fill="#4aa8e0" stroke="#14213d" stroke-width="1.500"/>',
};
const corner = {
  start: ['<path d="M9 0H-9M-3-6L-9 0-3 6" fill="none" stroke="#1f9a5f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', 'START'],
  jail: ['<rect x="-10" y="-8" width="20" height="16" rx="2" fill="#c7d0dd" stroke="#14213d" stroke-width="1.800"/><path d="M-5-8V8M0-8V8M5-8V8" stroke="#14213d" stroke-width="2"/>', 'CUSTOMS'],
  fest: ['<path d="M-9 9L-2-6 7 3z" fill="#ff6b57" stroke="#14213d" stroke-width="1.600" stroke-linejoin="round"/><circle cx="3" cy="-8" r="2" fill="#2f6fed"/><circle cx="9" cy="-4" r="2" fill="#f2b50f"/><circle cx="-6" cy="-8" r="2" fill="#22a06b"/>', 'FESTIVAL'],
  go: ['<path d="M-10-2Q0-14 10-2z" fill="#2458c9" stroke="#14213d" stroke-width="1.600"/><rect x="-10" y="-2" width="20" height="4" fill="#14213d"/><circle cy="-6" r="2" fill="#f2b50f"/>', 'STOPPED'],
};
const U = 30;
function boardArt(g, colors) {
  let s = `<rect width="${W * U}" height="${W * U}" fill="#cfe3d4"/>`;
  CELLS.forEach((c, i) => {
    const [x, y, w, h, side] = place(i);
    const own = g.own[i];
    s += `<g transform="translate(${x * U} ${y * U})"><rect width="${w * U}" height="${h * U}" fill="${g.mort[i] ? '#c3c9d3' : '#fbfdf7'}" stroke="#14213d" stroke-width="1"/>`;
    if (side === 4) {
      const [d, name] = corner[c.k];
      s += `<g transform="translate(${(w * U) / 2} ${(h * U) / 2 - 4})">${d}</g><text x="${(w * U) / 2}" y="${h * U - 4}" font-size="7.500" font-weight="800" text-anchor="middle" fill="#14213d">${name}</text>`;
    } else {
      const cx = (w * U) / 2;
      const cy = (h * U) / 2;
      const mx = side === 1 ? cx - 4 : side === 3 ? cx + 4 : cx;
      const my = side === 0 ? cy + 4 : side === 2 ? cy - 4 : cy;
      if (c.k === 'city') {
        const b = 9;
        const [bx, by, bw, bh] = side === 0 ? [0, 0, w * U, b] : side === 2 ? [0, h * U - b, w * U, b] : side === 1 ? [w * U - b, 0, b, h * U] : [0, 0, b, h * U];
        s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${GROUPS[c.g]}" stroke="#14213d" stroke-width="1"/>`;
        range(g.lvl[i] === 5 ? 1 : g.lvl[i]).forEach((n) => { const r = g.lvl[i] === 5 ? 4 : 2.4; const o = g.lvl[i] === 5 ? 15 : 5 + n * 6.6; s += side % 2 ? `<rect x="${bx + b / 2 - r}" y="${o - r}" width="${r * 2}" height="${r * 2}" fill="#fff" stroke="#14213d" stroke-width=".8"/>` : `<rect x="${o - r}" y="${by + b / 2 - r}" width="${r * 2}" height="${r * 2}" fill="#fff" stroke="#14213d" stroke-width=".8"/>`; });
        s += `<text x="${mx}" y="${my + 1}" font-size="11" font-weight="800" text-anchor="middle" fill="#14213d">${CODE[c.name]}</text><text x="${mx}" y="${my + 11}" font-size="9" font-weight="600" text-anchor="middle" fill="#3c4a63">${c.price}</text>`;
      } else s += `<g transform="translate(${cx} ${cy})">${ICON[c.k === 'util' ? (i === 10 ? 'power' : 'water') : c.k]}</g>`;
      if (own >= 0) {
        const [ox, oy, ow, oh] = side === 0 ? [2, h * U - 6, w * U - 4, 5] : side === 2 ? [2, 1, w * U - 4, 5] : side === 1 ? [1, 2, 5, h * U - 4] : [w * U - 6, 2, 5, h * U - 4];
        s += `<rect x="${ox}" y="${oy}" width="${ow}" height="${oh}" rx="2" fill="${colors[own]}" stroke="#14213d" stroke-width=".8"/>`;
      }
    }
    s += `<rect class="spot" data-i="${i}" width="${w * U}" height="${h * U}" fill="#fff" fill-opacity="0"/></g>`;
  });
  return s;
}
const pawn = (c) => svg(20, 20, `<path d="M10 1.500a5 5 0 0 1 2.800 9.100L16 18.500H4l3.200-7.900A5 5 0 0 1 10 1.500z" fill="${c}" stroke="#14213d" stroke-width="1.500"/>`, '');
const blank = () => ({ own: Array(32).fill(-1), lvl: Array(32).fill(0), mort: Array(32).fill(false) });

export function demo(root) {
  const g = blank();
  [1, 3, 5, 9, 17, 18, 22, 25, 30, 31].forEach((i, k) => { g.own[i] = k % 4; });
  [1, 3, 17, 18].forEach((i, k) => { g.lvl[i] = k + 1; });
  root.innerHTML = svg(100, 100, `<g transform="translate(-6 -91) scale(.64)">${boardArt(g, ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b']).replace(/<rect class="spot"[^>]*>/g, '')}<g transform="translate(52 196) scale(1.250)"><g transform="rotate(-8)">${face(5).replace('class="pips"', 'width="34" height="34"')}</g><g transform="translate(-4 -44) rotate(9)">${face(4).replace('class="pips"', 'width="34" height="34"')}</g></g></g>`, 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  const map = add(root, 'div', 'board atlas');
  map.style.paddingTop = '100%';
  const art = add(map, 'div', 'layer');
  const hub = add(map, 'div', 'hub');
  const men = new Pieces(map, W, W);
  const rest = add(root, 'div', 'cafe');
  let t = null;
  let was = null;
  let deal = null;

  function deed(i) {
    const { g } = t;
    const c = CELLS[i];
    ctx.sheet((b, close) => {
      const act = (m) => { close(); ctx.send(m); };
      const top = add(b, 'div', 'deed');
      if (c.k === 'city') top.style.background = GROUPS[c.g];
      if (c.k === 'city' && [5, 1, 3].includes(c.g)) top.style.color = '#14213d';
      add(top, 'h2', '', c.name);
      if (!isLand(i)) {
        add(b, 'p', '', { start: 'Collect 200 every time you pass.', jail: 'Just visiting, unless you were sent here. Roll a double or pay 50 to leave.', fest: `Land here to win the festival pot, now ${g.pot}. Taxes and fines go into it.`, go: 'You are sent straight to customs.', luck: 'Read a telegram: good or bad news.', tax: `Pay ${c.price} into the festival pot.` }[c.k]);
        button(b, 'Close', 'wide', close);
        return;
      }
      const o = g.own[i];
      add(b, 'p', '', o < 0 ? `For sale at ${c.price}` : `Owned by ${t.names[o]}${g.mort[i] ? ', mortgaged: no rent' : ''}`);
      const ul = add(b, 'ul', 'rents');
      const line = (k, v, on) => { const li = add(ul, 'li', on ? 'on' : ''); add(li, 'span', '', k); add(li, 'b', '', v); };
      if (c.k === 'city') ['Rent', 'With 1 house', 'With 2 houses', 'With 3 houses', 'With 4 houses', 'With a hotel'].forEach((k, n) => line(k + (n ? '' : hasGroup(g, i) ? ', full colour' : ''), `${c.rent[n] * (!n && hasGroup(g, i) ? 2 : 1)}`, o >= 0 && g.lvl[i] === n));
      else if (c.k === 'air') [25, 50, 100, 200].forEach((v, n) => line(`${n + 1} airport${n ? 's' : ''}`, `${v}`, o >= 0 && group(i).filter((j) => g.own[j] === o).length === n + 1));
      else { line('One company', '4 × dice'); line('Both companies', '10 × dice'); }
      if (c.k === 'city') add(b, 'p', 'quiet', `Each house costs ${c.cost}. Own every city of this colour to build.`);
      if (t.myTurn && !t.over && o === g.t && !g.offer) {
        if (canUp(g, i)) button(b, `${g.lvl[i] === 4 ? 'Build a hotel' : 'Build a house'} for ${c.cost}`, 'main wide', () => act({ k: 'up', i }));
        if (canDown(g, i)) button(b, `Sell a house for ${c.cost / 2}`, 'wide', () => act({ k: 'down', i }));
        if (canMort(g, i)) button(b, `Mortgage for ${c.price / 2}`, 'wide', () => act({ k: 'mort', i }));
        if (canLift(g, i)) button(b, `Pay off the mortgage, ${lift(i)}`, 'wide', () => act({ k: 'lift', i }));
      }
      button(b, 'Close', 'wide', close);
    });
  }
  const chipName = (i) => { const s = add(document.createDocumentFragment(), 'span', 'cityname', CELLS[i].name); s.style.borderColor = CELLS[i].k === 'city' ? GROUPS[CELLS[i].g] : '#7a8194'; return s; };
  function trade(to) {
    const { g, names } = t;
    const p = g.t;
    if (!deal || deal.to !== to) deal = { to, give: { m: 0, c: [] }, want: { m: 0, c: [] } };
    ctx.sheet((b, close) => {
      const body = add(b, 'div', 'stack');
      const fill = () => {
        body.textContent = '';
        add(body, 'h2', '', `Trade with ${names[to]}`);
        [['give', 'You give', p], ['want', 'You get', to]].forEach(([k, title, who]) => {
          const box = add(body, 'section', 'panel in');
          add(box, 'h3', '', title);
          const own = range(32).filter((i) => g.own[i] === who && canSwap(g, i));
          const row = add(box, 'div', 'chips');
          own.forEach((i) => { const c = button(row, CELLS[i].name, 'small', () => { const l = deal[k].c; if (l.includes(i)) l.splice(l.indexOf(i), 1); else l.push(i); fill(); }); c.style.borderLeft = `10px solid ${CELLS[i].k === 'city' ? GROUPS[CELLS[i].g] : '#7a8194'}`; c.setAttribute('aria-pressed', deal[k].c.includes(i)); });
          if (!own.length) add(box, 'p', 'quiet', 'No cities to trade');
          const s = add(box, 'div', 'step');
          add(s, 'span', '', 'Cash');
          const step = (d) => { deal[k].m = Math.max(0, Math.min(g.cash[who], deal[k].m + d)); fill(); };
          button(s, '−50', 'small', () => step(-50), !deal[k].m);
          add(s, 'b', 'wide4', `${deal[k].m}`);
          button(s, '+50', 'small', () => step(50), deal[k].m >= g.cash[who]);
        });
        const some = deal.give.m + deal.want.m + deal.give.c.length + deal.want.c.length;
        button(body, 'Send the offer', 'main wide', () => { const d = deal; deal = null; close(); ctx.send({ k: 'offer', ...d }); }, !some);
        button(body, 'Cancel', 'wide', () => { deal = null; close(); });
      };
      fill();
    });
  }
  function draw() {
    const { g, names, colors, seat } = t;
    art.innerHTML = svg(W * U, W * U, boardArt(g, colors));
    art.querySelectorAll('.spot').forEach((n) => { const i = Number(n.dataset.i); press(n, CELLS[i].name + (g.own[i] >= 0 ? `, owned by ${names[g.own[i]]}` : ''), () => deed(i)); });
    // Tokens on one square stand side by side.
    const spotOf = (p, i) => { const [x, y, w, h] = place(i); const all = range(g.n).filter((q) => !g.out[q] && g.pos[q] === i); const k = Math.max(0, all.indexOf(p)); return [x + w / 2 - 0.5 + (all.length > 1 ? ((k % 3) - 1) * 0.3 : 0), y + h / 2 - 0.5 + (all.length > 1 ? (Math.floor(k / 3) - 0.3) * 0.36 : 0)]; };
    men.sync(range(g.n).filter((p) => !g.out[p]).map((p) => {
      const [x, y] = spotOf(p, g.pos[p]);
      let path;
      const from = was ? was[p] : g.pos[p];
      const far = (g.pos[p] - from + 32) % 32;
      if (far && far <= 12) path = [...range(far).map((k) => { const [a, b, w, h] = place((from + k) % 32); return [a + w / 2 - 0.5, b + h / 2 - 0.5]; }), [x, y]];
      return { k: p, x, y, cls: `pawn${p === g.t ? ' live' : ''}`, html: pawn(colors[p]), path };
    }));
    was = g.pos.slice();

    hub.textContent = '';
    if (g.dice) { const d = add(hub, 'div', 'dies'); g.dice.forEach((v) => d.append(el('div', '', face(v)))); }
    const at = g.pos[g.t];
    add(hub, 'b', '', t.over ? 'Game over' : g.dice ? CELLS[at].name : 'World Tycoon');
    add(hub, 'span', '', t.over ? '' : `Round ${g.round} of ${ROUNDS}`);
    add(hub, 'span', '', g.pot ? `Festival pot ${g.pot}` : '');

    rest.textContent = '';
    if (t.over) {
      const s = add(rest, 'section', 'panel');
      add(s, 'h3', '', 'Final worth');
      range(g.n).filter((p) => !g.out[p]).sort((a, b) => worth(g, b) - worth(g, a)).forEach((p) => add(s, 'p', 'line', `${names[p]}: ${worth(g, p)}`));
    } else if (g.offer) {
      const o = g.offer;
      const s = add(rest, 'section', 'panel');
      add(s, 'h3', '', o.to === seat ? `${names[g.t]} offers you a trade` : `Waiting for ${names[o.to]} to answer`);
      const side = (title, x) => { const r = add(s, 'p', 'offer'); add(r, 'b', '', title); x.c.forEach((i) => r.append(chipName(i))); if (x.m) add(r, 'span', 'cityname', `${x.m} cash`); if (!x.m && !x.c.length) add(r, 'span', '', 'nothing'); };
      const youAnswer = o.to === seat;
      side(youAnswer ? 'You get' : `${names[o.to]} gets`, o.give);
      side(youAnswer ? 'You give' : `${names[o.to]} gives`, o.want);
      const bar = add(s, 'div', 'tools');
      if (youAnswer) { button(bar, 'No', '', () => ctx.send({ k: 'no' })); button(bar, 'Accept', 'main', () => ctx.send({ k: 'yes' }), !t.rules.fair(g, o)); } else if (seat === g.t) button(bar, 'Take the offer back', '', () => ctx.send({ k: 'close' }));
    } else if (t.myTurn) {
      const p = g.t;
      const bar = add(rest, 'div', 'stackbtn');
      if (g.phase === 'buy') {
        button(bar, `Buy ${CELLS[at].name} for ${CELLS[at].price}`, 'main wide', () => ctx.send({ k: 'buy' }));
        button(bar, `No thanks, you have ${g.cash[p]}`, 'wide', () => ctx.send({ k: 'skip' }));
      } else if (g.phase === 'debt') {
        const d = g.debt;
        const s = add(rest, 'section', 'panel');
        add(s, 'p', '', `You owe ${d.amt}${d.to >= 0 ? ` to ${names[d.to]}` : ''} and have ${g.cash[p]}. Sell houses or mortgage cities to raise the rest. Tap a city below.`);
        if (g.cash[p] >= d.amt) button(s, `Pay ${d.amt}`, 'main wide', () => ctx.send({ k: 'pay' }));
        else if (g.cash[p] + raise(g, p) < d.amt) button(s, 'You cannot pay. Go bankrupt', 'main wide', () => ctx.send({ k: 'broke' }));
      } else {
        if (g.phase === 'roll' || g.again) button(bar, g.jail[p] ? 'Roll for a double' : g.again ? 'Roll again' : 'Roll the dice', 'main wide', () => ctx.send({ k: 'roll' }));
        else button(bar, 'End turn', 'main wide', () => ctx.send({ k: 'end' }));
        if (g.phase === 'roll' && g.jail[p]) button(bar, g.free[p] ? 'Use your diplomatic pass' : 'Pay 50 and leave customs', 'wide', () => ctx.send({ k: 'bail' }), !g.free[p] && g.cash[p] < 50);
        const others = range(g.n).filter((q) => q !== p && !g.out[q]);
        if (g.own.some((x) => x >= 0)) button(bar, 'Trade', 'wide', () => { if (others.length === 1) trade(others[0]); else ctx.sheet((b, close) => { add(b, 'h2', '', 'Trade with whom?'); others.forEach((q) => button(b, names[q], 'wide', () => { close(); trade(q); })); }); });
      }
    }
    const show = (p, title) => {
      const own = range(32).filter((i) => g.own[i] === p);
      if (!own.length) return;
      const s = add(rest, 'section', 'panel');
      add(s, 'h3', '', title);
      const row = add(s, 'div', 'chips');
      own.sort((a, b) => (CELLS[a].k === 'city' ? CELLS[a].g : 9) - (CELLS[b].k === 'city' ? CELLS[b].g : 9)).forEach((i) => {
        const b = button(row, `${CELLS[i].name}${g.lvl[i] === 5 ? ', hotel' : g.lvl[i] ? `, ${g.lvl[i]} ${g.lvl[i] === 1 ? 'house' : 'houses'}` : ''}${g.mort[i] ? ', mortgaged' : ''}`, `small${p === g.t && t.myTurn && canUp(g, i) ? ' grow' : ''}`, () => deed(i));
        b.style.borderLeft = `10px solid ${CELLS[i].k === 'city' ? GROUPS[CELLS[i].g] : '#7a8194'}`;
      });
      if (p === g.t && t.myTurn && own.some((i) => canUp(g, i))) add(s, 'p', 'quiet', 'You own a full colour. Tap a green city to build.');
    };
    const me = seat >= 0 ? seat : g.t;
    show(me, t.local || seat < 0 ? `${names[me]}’s cities` : 'Your cities');
    range(g.n).filter((p) => p !== me && !g.out[p]).forEach((p) => show(p, `${names[p]}’s cities, rent up to ${Math.max(0, ...range(32).filter((i) => g.own[i] === p && CELLS[i].k !== 'util').map((i) => rent(g, i, 7)))}`));
    if (g.log.length) history(rest, g.log, names, 6);
  }
  return { update(x) { t = x; draw(); } };
}
