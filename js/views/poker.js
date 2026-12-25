import { blind, NAMES, potSize, rank, rate, suit } from '../rules/poker.js';
import { add, button, el, svg } from './kit.js';
import { back, empty, face, words } from './cards.js';

const R = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const pic = (c) => face(R[rank(c)], suit(c));
const say = (c) => words(R[rank(c)], suit(c));

export function demo(root) {
  const at = [[36, 12, 16, 42], [46, 25, 34, 40]].map(([c, r, x, y]) => `<g transform="translate(${x} ${y}) rotate(${r - 24})">${pic(c).replace('class=""', 'width="36" height="50"')}</g>`).join('');
  const chip = (x, y, c) => `<g transform="translate(${x} ${y})"><circle r="10" fill="${c}" stroke="#14213d" stroke-width="1.500"/><circle r="8" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="4.200 4.200"/></g>`;
  root.innerHTML = svg(100, 100, `<rect width="100" height="100" fill="#12694a"/><ellipse cx="50" cy="52" rx="66" ry="42" fill="none" stroke="#fff" stroke-width="1.500" opacity=".3"/>${at}${chip(80, 26, '#e0432f')}${chip(84, 44, '#2f6fed')}${chip(22, 22, '#2b2f45')}`, 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let to = 0;
  function actions(g) {
    const o = t.rules.options(g);
    const box = add(root, 'div', 'panel');
    const bar = add(box, 'div', 'tools');
    if (o.call) button(bar, 'Fold', '', () => ctx.send({ k: 'fold' }));
    button(bar, !o.call ? 'Check' : o.call === g.chips[g.t] ? `All in, ${o.call}` : `Call ${o.call}`, 'main', () => ctx.send({ k: 'call' }));
    if (!o.canRaise) return;
    to = Math.max(o.low, Math.min(o.high, to || o.low));
    const line = add(box, 'div', 'raise');
    const r = add(line, 'input');
    Object.assign(r, { type: 'range', min: o.low, max: o.high, step: 10 });
    r.value = to;
    r.setAttribute('aria-label', 'Raise to');
    const go = button(line, '', '', () => ctx.send({ k: 'raise', to }));
    const show = () => { go.textContent = to === o.high ? `All in, ${to}` : `${g.cur ? 'Raise to' : 'Bet'} ${to}`; };
    // The slider moves in tens, but its last stop is always every chip.
    r.oninput = () => { const v = Number(r.value); to = v > o.high - 10 ? o.high : v; show(); };
    show();
    const quick = add(box, 'div', 'tools');
    const pot = potSize(g) + o.call;
    [['Half pot', g.cur + Math.round(pot / 2)], ['Pot', g.cur + pot], ['All in', o.high]].forEach(([name, v]) => {
      const x = Math.max(o.low, Math.min(o.high, v));
      button(quick, name, 'small', () => { to = x; r.value = x; show(); });
    });
  }
  function draw() {
    const { g, seat } = t;
    root.textContent = '';
    const tbl = add(root, 'div', 'baize');
    add(tbl, 'p', 'pot', g.phase === 'play' ? `Pot ${potSize(g)}` : 'Showdown');
    const row = add(tbl, 'div', 'five');
    const mine = seat >= 0 ? g.cards[seat] : [];
    const best = g.show && g.show.open ? [].concat(...g.show.hands.filter((h, p) => h && g.show.won[p]).map((h) => h.cards)) : [];
    for (let i = 0; i < 5; i++) {
      const c = g.board[i];
      const d = el('div', c !== undefined && best.includes(c) ? 'best' : '', c === undefined ? empty() : pic(c));
      if (c !== undefined) { d.setAttribute('role', 'img'); d.setAttribute('aria-label', say(c)); }
      row.append(d);
    }
    add(tbl, 'p', 'small', `Hand ${g.hands}. Blinds ${blind(g)} and ${blind(g) * 2}`);
    if (g.phase !== 'play') {
      const list = add(root, 'div', 'panel');
      g.cards.forEach((cs, p) => {
        if (!cs.length || (g.fold[p] && !g.show.won[p])) return;
        const line = add(list, 'div', 'shown');
        const two = add(line, 'div', 'two');
        cs.forEach((c) => { const d = el('div', best.includes(c) && g.show.won[p] ? 'best' : '', g.show.open ? pic(c) : back()); if (g.show.open) { d.setAttribute('role', 'img'); d.setAttribute('aria-label', say(c)); } two.append(d); });
        const tx = add(line, 'div');
        add(tx, 'b', '', t.names[p]);
        add(tx, 'span', '', g.show.open ? NAMES[g.show.hands[p].kind] : 'Everyone else folded');
        if (g.show.won[p]) add(line, 'strong', '', `+${g.show.won[p]}`);
      });
      if (!t.over && seat >= 0 && g.chips[seat] && !g.out[seat]) button(root, 'Deal the next hand', 'main wide', () => ctx.send({ k: 'deal', n: g.hands }));
      return;
    }
    if (mine.length) {
      const h = add(root, 'div', `pocket${g.fold[seat] ? ' none' : ''}`);
      mine.forEach((c) => { const d = el('div', '', pic(c)); d.setAttribute('role', 'img'); d.setAttribute('aria-label', say(c)); h.append(d); });
      const tx = add(h, 'div', 'read');
      const made = g.board.length ? NAMES[rate([...mine, ...g.board]).kind] : rank(mine[0]) === rank(mine[1]) ? 'Pair' : 'Your cards';
      add(tx, 'b', '', g.fold[seat] ? 'You folded' : made);
      add(tx, 'span', '', `${g.chips[seat]} chips left`);
    } else if (seat >= 0) add(root, 'p', 'tip', 'You are out of chips. You can keep watching.');
    if (t.myTurn) actions(g);
    const help = add(root, 'details', 'help');
    add(help, 'summary', '', 'What beats what?');
    add(help, 'p', '', NAMES.slice().reverse().map((x, i) => `${i + 1}. ${x}`).join('   '));
    add(help, 'p', '', 'Chips are only for play. They are worth nothing outside this table.');
  }
  return {
    update(x) { t = x; if (!x.myTurn) to = 0; draw(); },
    status({ g, seat, names }) {
      if (g.phase === 'play') return null;
      const w = g.show.won.map((v, p) => [v, p]).filter(([v]) => v).sort((a, b) => b[0] - a[0]);
      const [v, p] = w[0];
      return [w.length > 1 && w[1][0] >= v - 1 ? 'The pot is split' : `${p === seat ? 'You win' : `${names[p]} wins`} ${v}`, g.show.open ? NAMES[g.show.hands[p].kind] : 'Everyone else folded'];
    },
  };
}
