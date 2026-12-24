import { CITIES, linked, PAY, ROUTES, TICKETS, ways, WILD } from '../rules/rail.js';
import { add, button, el, picture, press, svg } from './kit.js';

const HUE = ['#e0432f', '#2f6fed', '#1f9a5f', '#f5c518', '#f0872a', '#9150c8', '#ffffff', '#2b2f45', '#fff'];
const NAME = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'white', 'black', 'wild'];
// A sign per colour, repeated on cards, so colour is never the only clue.
const SIGN = ['M0-1L.95 .8H-.95z', 'M-.8-.8H.8V.8H-.8z', 'M0-1a1 1 0 1 0 .01 0z', 'M0-1L.3-.3 1-.3 .45 .15 .65 .9 0 .45-.65 .9-.45 .15-1-.3-.3-.3z', 'M0-1L1 0 0 1-1 0z', 'M-.3-1H.3V-.3H1V.3H.3V1H-.3V.3H-1V-.3H-.3z', 'M-1-.5H1V.5H-1z', 'M-.5-.87h1L1 0 .5 .87h-1L-1 0z', ''];
const ink = (c) => (c === 7 || c === 1 || c === 5 || c === 0 || c === 2 ? '#fff' : '#14213d');
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const train = (c, n) => svg(60, 42, `<rect x="1" y="1" width="58" height="40" rx="6" fill="${c === WILD ? '#fff' : HUE[c]}" stroke="#14213d" stroke-width="2"/>${c === WILD ? HUE.slice(0, 6).map((h, i) => `<rect x="${4 + i * 8.7}" y="4" width="8.700" height="34" fill="${h}"/>`).join('') + '<circle cx="30" cy="21" r="12" fill="#fff"/><path transform="translate(30 21) scale(8)" d="M0-1L.3-.3 1-.3 .45 .15 .65 .9 0 .45-.65 .9-.45 .15-1-.3-.3-.3z" fill="#14213d"/>' : `<path transform="translate(${n === undefined ? 30 : 18} 21) scale(9)" d="${SIGN[c]}" fill="${ink(c)}" opacity=".85"/>`}${n === undefined ? '' : `<text x="${c === WILD ? 50 : 43}" y="29" font-size="22" font-weight="850" text-anchor="middle" fill="${c === WILD ? '#fff' : ink(c)}"${c === WILD ? ' stroke="#14213d" stroke-width="4" paint-order="stroke"' : ''}>${n}</text>`}`, '');

function cars(r, fill, stroke, owned) {
  const [, x1, y1] = CITIES[r.a];
  const [, x2, y2] = CITIES[r.b];
  const len = Math.hypot(x2 - x1, y2 - y1);
  const gap = 2.3;
  const one = (len - gap * 2) / r.len;
  const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  let h = '';
  for (let i = 0; i < r.len; i++) h += `<rect x="${gap + i * one + 0.25}" y="${owned ? -1.5 : -1.15}" width="${one - 0.5}" height="${owned ? 3 : 2.3}" rx=".6" fill="${fill}" stroke="${stroke}" stroke-width="${owned ? 0.55 : 0.35}"/>`;
  return `<g transform="translate(${x1} ${y1}) rotate(${a})">${h}</g>`;
}
const LAND = ROUTES.filter((r) => r.c >= 0).map((r) => `M${CITIES[r.a][1]} ${CITIES[r.a][2]}L${CITIES[r.b][1]} ${CITIES[r.b][2]}`).join('');
function map(own, colors, can = []) {
  let h = `<rect width="100" height="125" fill="#a9d3ea"/><path d="${LAND}" stroke="#8fbfd8" stroke-width="15.500" stroke-linecap="round" fill="none"/><path d="${LAND}" stroke="#dfe9c4" stroke-width="13.500" stroke-linecap="round" fill="none"/>`;
  ROUTES.forEach((r, i) => {
    if (can.includes(i)) h += `<path d="M${CITIES[r.a][1]} ${CITIES[r.a][2]}L${CITIES[r.b][1]} ${CITIES[r.b][2]}" stroke="#ffc62e" stroke-width="4.200" opacity=".8"/>`;
    h += own[i] >= 0 ? cars(r, colors[own[i]], '#14213d', true) : cars(r, r.c < 0 ? '#b9c0c9' : HUE[r.c], r.c === 7 ? '#0b0e1a' : '#5b6780');
  });
  return h;
}
const towns = (marks = []) => CITIES.map(([name, x, y], i) => `<circle cx="${x}" cy="${y}" r="${marks.includes(i) ? 2.5 : 1.7}" fill="${marks.includes(i) ? '#ffc62e' : '#fff'}" stroke="#14213d" stroke-width=".7"/><text x="${x > 88 ? x + 4 : x < 8 ? x - 3 : x}" y="${y - 2.9}" font-size="3.500" font-weight="700" text-anchor="${x > 88 ? 'end' : x < 8 ? 'start' : 'middle'}" fill="#14213d" stroke="#fff" stroke-width=".9" paint-order="stroke">${name}</text>`).join('');

export function demo(root) {
  const own = ROUTES.map((_, i) => [0, -1, 1, -1, -1, 2, -1, -1, 0, -1, -1][(i * 7) % 11]);
  root.innerHTML = `<svg class="full" viewBox="4 32 72 72" aria-hidden="true">${map(own, ['#ff6b57', '#2f6fed', '#ffc62e'])}${towns()}</svg>`;
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let keep = [];
  const name = (i) => CITIES[i][0];
  const label = (k) => `${name(TICKETS[k].a)} to ${name(TICKETS[k].b)}`;

  function open(i) {
    const { g } = t;
    const r = ROUTES[i];
    ctx.sheet((b, close) => {
      add(b, 'h2', '', `${name(r.a)} to ${name(r.b)}`);
      if (g.own[i] >= 0) { add(b, 'p', '', `${t.names[g.own[i]]} owns this route.`); return; }
      add(b, 'p', '', `Needs ${r.len} ${r.c < 0 ? 'cards of any one colour' : `${NAME[r.c]} card${r.len > 1 ? 's' : ''}`}. Worth ${PAY[r.len]} point${PAY[r.len] > 1 ? 's' : ''}. Wild cards can fill in.`);
      if (!t.myTurn) return;
      if (g.step || g.pick.length) { add(b, 'p', 'quiet', 'Finish picking cards first.'); return; }
      const w = ways(g, g.t, i);
      if (!w.length) add(b, 'p', 'quiet', g.trains[g.t] < r.len ? 'You do not have enough trains left.' : 'You do not have the cards yet.');
      w.forEach(([c, x]) => button(b, `Pay ${r.len - x && c !== WILD ? `${r.len - x} ${NAME[c]}` : ''}${x ? `${c !== WILD ? ' and ' : ''}${x} wild` : ''}`, 'main wide', () => { close(); ctx.send({ go: i, c, w: x }); }));
    });
  }

  function draw() {
    const { g } = t;
    root.textContent = '';
    const me = t.seat;
    const free = t.myTurn && !g.step && !g.pick.length;
    const can = free ? ROUTES.map((_, i) => i).filter((i) => ways(g, g.t, i).length) : [];
    const mine = me >= 0 ? g.tix[me] : [];
    const marks = [].concat(...[...mine.filter((k) => !linked(g, me, TICKETS[k].a, TICKETS[k].b)), ...(t.myTurn ? g.pick : [])].map((k) => [TICKETS[k].a, TICKETS[k].b]));
    const box = add(root, 'div', 'railmap');
    box.innerHTML = `<svg viewBox="0 0 100 125">${map(g.own, t.colors, can)}${g.last && g.last.k === 'route' ? `<path d="M${CITIES[ROUTES[g.last.r].a][1]} ${CITIES[ROUTES[g.last.r].a][2]}L${CITIES[ROUTES[g.last.r].b][1]} ${CITIES[ROUTES[g.last.r].b][2]}" stroke="#fff" stroke-width=".7"/>` : ''}${towns(marks)}${ROUTES.map((r, i) => `<path class="hit" data-i="${i}" d="M${CITIES[r.a][1]} ${CITIES[r.a][2]}L${CITIES[r.b][1]} ${CITIES[r.b][2]}"/>`).join('')}</svg>`;
    box.querySelectorAll('.hit').forEach((p) => { const i = Number(p.dataset.i); const r = ROUTES[i]; press(p, `${name(r.a)} to ${name(r.b)}, ${r.len} ${r.c < 0 ? 'any colour' : NAME[r.c]}${g.own[i] >= 0 ? `, owned by ${t.names[g.own[i]]}` : can.includes(i) ? ', you can claim this' : ''}`, () => open(i)); });

    if (t.myTurn && g.pick.length) {
      const p = add(root, 'div', 'panel');
      const least = Math.min(g.pick.length, g.kept[me] ? 1 : 2);
      add(p, 'h3', '', `Choose your secret tickets, at least ${least}`);
      add(p, 'p', 'quiet', 'Join both cities to score. If you do not, you lose the points.');
      g.pick.forEach((k) => button(p, `${label(k)}, ${TICKETS[k].pts} points`, 'wide', () => { keep = keep.includes(k) ? keep.filter((x) => x !== k) : [...keep, k]; draw(); }).setAttribute('aria-pressed', keep.includes(k)));
      button(p, `Keep ${keep.length}`, 'main wide', () => { const k = keep; keep = []; ctx.send({ keep: k }); }, keep.length < least);
    } else if (!g.res) {
      const m = add(root, 'div', 'trains');
      g.open.forEach((c, i) => { if (c < 0) add(m, 'span'); else picture(m, train(c), `Take ${NAME[c]}`, t.myTurn && !(g.step && c === WILD) ? () => ctx.send({ d: i }) : null); });
      picture(m, svg(60, 42, `<rect x="1" y="1" width="58" height="40" rx="6" fill="#33436b" stroke="#14213d" stroke-width="2"/><text x="30" y="19" font-size="13" font-weight="700" text-anchor="middle" fill="#fff">Deck</text><text x="30" y="34" font-size="13" text-anchor="middle" fill="#cfdcf0">${g.deck.length}</text>`, ''), `Draw from the deck, ${g.deck.length} left`, t.myTurn && (g.deck.length || g.used.length) ? () => ctx.send({ d: -1 }) : null);
      if (free) button(root, g.tickets.length ? 'Take more tickets instead' : 'No tickets left', 'wide', () => ctx.send({ tix: 1 }), !g.tickets.length);
      if (t.myTurn && g.step && !g.open.some((c) => c >= 0 && c !== WILD) && !g.deck.length && !g.used.length) button(root, 'End turn', 'main wide', () => ctx.send({ skip: 1 }));
    }
    if (me >= 0) {
      add(root, 'h3', '', 'Your cards');
      const h = add(root, 'div', 'trains hand');
      g.hand[me].forEach((n, c) => { if (n) h.append(el('div', 'pic', train(c, n))); });
      if (!g.hand[me].some(Boolean)) add(h, 'p', 'quiet', 'None yet');
      add(root, 'h3', '', 'Your tickets');
      const ul = add(root, 'ul', 'tix');
      mine.forEach((k) => { const ok = linked(g, me, TICKETS[k].a, TICKETS[k].b); add(ul, 'li', ok ? 'ok' : '', `${ok ? '✓ ' : ''}${label(k)}, ${TICKETS[k].pts}${ok ? ', done' : ''}`); });
      if (!mine.length) add(ul, 'li', '', 'None yet');
    }
    const f = add(root, 'div', 'folk');
    t.names.forEach((x, p) => add(f, 'p', '', g.sum ? `${x}: routes ${g.sum[p].routes}, tickets ${g.sum[p].tickets}${g.sum[p].extra ? `, longest line +${g.sum[p].extra}` : ''}` : `${x}: ${many(g.trains[p], 'train')} left, ${many(g.hand[p].reduce((a, b) => a + b, 0), 'card')}, ${many(g.tix[p].length, 'ticket')}`));
    const l = g.last;
    if (l) add(root, 'p', 'tip', l.k === 'route' ? `${t.names[l.t]} claimed ${name(ROUTES[l.r].a)} to ${name(ROUTES[l.r].b)}` : l.k === 'draw' ? `${t.names[l.t]} drew ${l.c < 0 ? 'from the deck' : `a ${NAME[l.c]} card`}` : l.k === 'tix' ? `${t.names[l.t]} kept ${many(l.n, 'ticket')}` : `${t.names[l.t]} is looking at tickets`);
  }
  return { update(x) { t = x; keep = []; draw(); } };
}
