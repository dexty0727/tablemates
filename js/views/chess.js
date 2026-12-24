import { legal, side, sq, inCheck } from '../rules/chess.js';
import { board, buttons, checks, el, Pieces, svg } from './kit.js';

const BASE = '<rect x="10" y="30.5" width="20" height="4.5" rx="2"/>';
const SHAPE = {
  p: `<path d="M14.5 31c0-5 3-7 3.2-12h4.6c.2 5 3.2 7 3.2 12z"/><circle cx="20" cy="13.5" r="5.4"/>${BASE}`,
  r: `<path d="M11 8h4.2v3h2.9V8h3.8v3h2.9V8H29v8.2l-3 2.3v9l2 3.5H12l2-3.5v-9l-3-2.3z"/>${BASE}`,
  n: `<path d="M12.5 31c-.6-6.500 5.800-8.300 6.200-12.200-2.600.500-4.400 3.200-7 2.900-2.600-.300-3-2.600-1.500-4.700 2.300-3.300 2.900-7.200 7.200-8.700L18.200 4.500l3.700 3.100C28.500 9.300 30.500 19 27.500 31z"/><circle class="slit" cx="17.300" cy="13.200" r="1.200"/>${BASE}`,
  b: `<path d="M15.500 31c.2-3 1-4.500 1.300-6h6.400c.3 1.500 1.100 3 1.300 6z"/><path d="M20 8c6.500 4.500 7.600 11 4 16h-8c-3.600-5-2.500-11.500 4-16z"/><circle cx="20" cy="7" r="2.300"/><path class="cut" d="M20 13v7M16.700 16.500h6.600"/>${BASE}`,
  q: `<path d="M8.500 13.500 14 29h12l5.500-15.500-6.300 6L20 10l-5.200 9.500z"/><circle cx="8.500" cy="12.500" r="2.200"/><circle cx="20" cy="8.500" r="2.400"/><circle cx="31.500" cy="12.500" r="2.200"/>${BASE}`,
  k: `<path class="cross" d="M20 3.500v9M16.300 7h7.400"/><path d="M20 15c-3.600-6-13-2.700-10.200 5 1.200 3.300 4 5 4.200 11h12c.2-6 3-7.700 4.200-11C33 12.300 23.600 9 20 15z"/>${BASE}`,
};
export const chessPiece = (p) => svg(40, 40, `<g class="man s${side(p)}">${SHAPE[p.toLowerCase()]}</g>`, '');
const NAMES = { p: 'pawn', r: 'rook', n: 'knight', b: 'bishop', q: 'queen', k: 'king' };

export function create(root, ctx) {
  const b = board(root, 1, 'chess');
  checks(b, 8, '#eaf0f7', '#7694b8');
  const marks = el('div', 'layer');
  b.append(marks);
  const men = new Pieces(b, 8, 8);
  let sel = -1;
  let t = null;
  const flip = (i) => (t.seat === 1 && !t.local ? 63 - i : i);
  const taps = ctx.demo ? null : buttons(b, 8, 8, (raw) => tap(flip(raw)));

  function tap(i) {
    if (!t.myTurn) return;
    const ms = legal(t.g).filter((m) => m.f === sel && m.t === i);
    if (ms.length) {
      const mv = sq(sel) + sq(i);
      sel = -1;
      if (ms[0].p) ctx.pick('Promote to', ['q', 'r', 'b', 'n'].map((p) => ({ label: NAMES[p], html: chessPiece(t.g.t === 0 ? p.toUpperCase() : p), value: mv + p })), (v) => ctx.send(v));
      else ctx.send(mv);
      return;
    }
    sel = side(t.g.b[i]) === t.g.t && sel !== i ? i : -1;
    draw();
  }

  function draw() {
    const { g } = t;
    const at = (i) => { const v = flip(i); return `left:${(v % 8) * 12.5}%;top:${Math.floor(v / 8) * 12.5}%`; };
    const targets = sel >= 0 ? [...new Set(legal(g).filter((m) => m.f === sel).map((m) => m.t))] : [];
    let h = '';
    if (g.last) h += g.last.map((i) => `<i class="mk last" style="${at(i)}"></i>`).join('');
    if (inCheck(g)) h += `<i class="mk check" style="${at(g.b.indexOf(g.t === 0 ? 'K' : 'k'))}"></i>`;
    if (sel >= 0) h += `<i class="mk sel" style="${at(sel)}"></i>`;
    h += targets.map((i) => `<i class="mk ${g.b[i] ? 'ring' : 'dot'}" style="${at(i)}"></i>`).join('');
    marks.innerHTML = h;
    const items = [];
    g.b.forEach((p, i) => { if (p) { const v = flip(i); items.push({ k: g.ids[i], x: v % 8, y: Math.floor(v / 8), html: chessPiece(p) }); } });
    men.sync(items);
    if (taps) taps.forEach((btn, raw) => {
      const i = flip(raw);
      const p = g.b[i];
      btn.setAttribute('aria-label', `${sq(i)}${p ? `, ${side(p) ? 'black' : 'white'} ${NAMES[p.toLowerCase()]}` : ''}${targets.includes(i) ? ', can move here' : ''}`);
    });
  }
  return { update(x) { t = x; if (!t.myTurn || sel >= 0 && side(t.g.b[sel]) !== t.g.t) sel = -1; draw(); } };
}
