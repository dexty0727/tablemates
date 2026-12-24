import { flips } from '../rules/reversi.js';
import { board, buttons, el, Pieces, svg } from './kit.js';

export function create(root, ctx) {
  const b = board(root, 1, 'reversi');
  let d = '';
  for (let i = 1; i < 8; i++) d += `M${i} 0v8M0 ${i}h8`;
  b.insertAdjacentHTML('afterbegin', svg(8, 8, `<rect width="8" height="8" fill="#2f8f6b"/><path d="${d}" stroke="#1f6f52" stroke-width=".04"/>${[[2, 2], [6, 2], [2, 6], [6, 6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".08" fill="#1f6f52"/>`).join('')}`));
  const marks = el('div', 'layer');
  b.append(marks);
  const men = new Pieces(b, 8, 8);
  let t = null;
  const taps = ctx.demo ? null : buttons(b, 8, 8, (i) => { if (t.myTurn && flips(t.g.b, i, t.g.t).length) ctx.send(i); });
  return {
    update(x) {
      t = x;
      const { g } = t;
      const can = t.myTurn ? g.b.map((_, i) => i).filter((i) => flips(g.b, i, g.t).length) : [];
      const at = (i) => `left:${(i % 8) * 12.5}%;top:${Math.floor(i / 8) * 12.5}%`;
      marks.innerHTML = (g.last >= 0 ? `<i class="mk last" style="${at(g.last)}"></i>` : '') + can.map((i) => `<i class="mk dot" style="${at(i)}"></i>`).join('');
      const items = [];
      g.b.forEach((p, i) => { if (p >= 0) items.push({ k: i, x: i % 8, y: i >> 3, cls: `flip f${p}`, html: '<b></b><b></b>' }); });
      men.sync(items);
      if (taps) taps.forEach((btn, i) => btn.setAttribute('aria-label', `Row ${(i >> 3) + 1}, column ${(i & 7) + 1}${g.b[i] >= 0 ? `, ${g.b[i] ? 'white' : 'black'}` : ''}${can.includes(i) ? ', can play here' : ''}`));
    },
  };
}
