import { COLS, ROWS } from '../rules/four.js';
import { board, buttons, el, Pieces, svg } from './kit.js';

const disc = (p, win) => svg(40, 40, `<circle cx="20" cy="20" r="17" fill="${['#ff6b57', '#ffc62e'][p]}"/><circle cx="20" cy="20" r="11.500" fill="none" stroke="${['#d94a37', '#dfa312'][p]}" stroke-width="2.500"/>${win ? '<circle cx="20" cy="20" r="6" fill="#fff"/>' : ''}`, '');

export function create(root, ctx) {
  const b = board(root, ROWS / COLS, 'four');
  const men = new Pieces(b, COLS, ROWS);
  let holes = `M0 0h${COLS}v${ROWS}h-${COLS}z`;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) holes += `M${c + 0.1} ${r + 0.5}a.4 .4 0 1 0 .8 0a.4 .4 0 1 0 -.8 0z`;
  b.insertAdjacentHTML('beforeend', svg(COLS, ROWS, `<path fill="#2f62d9" fill-rule="evenodd" d="${holes}"/>`));
  let t = null;
  const taps = ctx.demo ? null : buttons(b, 1, COLS, (c) => { if (t.myTurn && t.g.b[c] === -1) ctx.send(c); });
  return {
    update(x) {
      t = x;
      const items = [];
      t.g.b.forEach((p, i) => { if (p >= 0) { const c = i % COLS; items.push({ k: i, x: c, y: Math.floor(i / COLS), from: [c, -1], html: disc(p, t.g.win && t.g.win.includes(i)) }); } });
      men.sync(items);
      if (taps) taps.forEach((btn, c) => {
        btn.setAttribute('aria-label', `Drop in column ${c + 1}`);
        btn.disabled = !t.myTurn || t.g.b[c] !== -1;
      });
    },
  };
}
