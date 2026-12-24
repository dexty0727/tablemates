import { legal } from '../rules/checkers.js';
import { board, buttons, checks, el, Pieces, svg } from './kit.js';

const man = (p) => {
  const c = p.toLowerCase() === 'a' ? ['#ff6b57', '#c9402e'] : ['#33436b', '#1a2542'];
  return svg(40, 40, `<circle cx="20" cy="21.500" r="16" fill="${c[1]}"/><circle cx="20" cy="19" r="16" fill="${c[0]}"/><circle cx="20" cy="19" r="10.500" fill="none" stroke="${c[1]}" stroke-width="1.800"/>${p < 'a' ? '<path d="M12.500 14.500l3.800 3.500L20 11.500l3.700 6.500 3.800-3.500L26 25H14z" fill="#ffc62e"/>' : ''}`, '');
};

export function create(root, ctx) {
  const b = board(root, 1, 'checkers');
  checks(b, 8, '#eef3dc', '#3f8f74');
  const marks = el('div', 'layer');
  b.append(marks);
  const men = new Pieces(b, 8, 8);
  let sel = -1;
  let t = null;
  const flip = (i) => (t.seat === 1 && !t.local ? 63 - i : i);
  const taps = ctx.demo ? null : buttons(b, 8, 8, (raw) => {
    if (!t.myTurn) return;
    const i = flip(raw);
    const ms = legal(t.g);
    if (ms.some((m) => m[0] === sel && m[1] === i)) {
      const mv = [sel, i];
      sel = -1;
      ctx.send(mv);
      return;
    }
    sel = ms.some((m) => m[0] === i) ? i : -1;
    draw();
  });

  function draw() {
    const { g } = t;
    if (g.chain >= 0 && t.myTurn) sel = g.chain;
    const at = (i) => { const v = flip(i); return `left:${(v % 8) * 12.5}%;top:${Math.floor(v / 8) * 12.5}%`; };
    const ms = t.myTurn ? legal(g) : [];
    const goals = ms.filter((m) => m[0] === sel).map((m) => m[1]);
    let h = g.last ? g.last.map((i) => `<i class="mk last" style="${at(i)}"></i>`).join('') : '';
    if (sel < 0) h += [...new Set(ms.map((m) => m[0]))].map((i) => `<i class="mk can" style="${at(i)}"></i>`).join('');
    else h += `<i class="mk sel" style="${at(sel)}"></i>`;
    marks.innerHTML = h + goals.map((i) => `<i class="mk dot" style="${at(i)}"></i>`).join('');
    const items = [];
    g.b.forEach((p, i) => { if (p) { const v = flip(i); items.push({ k: g.ids[i], x: v % 8, y: Math.floor(v / 8), html: man(p) }); } });
    men.sync(items);
    if (taps) taps.forEach((btn, raw) => {
      const i = flip(raw);
      const p = g.b[i];
      const dark = ((i >> 3) + i) % 2;
      btn.tabIndex = dark ? 0 : -1;
      btn.setAttribute('aria-label', `Row ${(raw >> 3) + 1}, column ${(raw & 7) + 1}${p ? `, ${p.toLowerCase() === 'a' ? 'red' : 'navy'} ${p < 'a' ? 'king' : 'piece'}` : ''}${goals.includes(i) ? ', can move here' : ''}`);
    });
  }
  return { update(x) { t = x; if (!t.myTurn) sel = -1; draw(); } };
}
