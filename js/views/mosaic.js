import { bonus, FIRST, FLOOR, legal, wallColor } from '../rules/mosaic.js';
import { add, esc, picture, svg } from './kit.js';

const HUE = ['#2f62d9', '#ffc62e', '#ff6b57', '#2b2f45', '#6fcfc4'];
const NAME = ['blue', 'yellow', 'red', 'black', 'mint'];
// Each colour also has its own pattern, so they can be told apart without colour.
const MARK = [
  '<path d="M.5 .2L.8 .5 .5 .8 .2 .5z" fill="#fff" opacity=".85"/>',
  '<circle cx=".5" cy=".5" r=".24" fill="none" stroke="#7a5a10" stroke-width=".1"/>',
  '<path d="M.5 .18v.64M.18 .5h.64" stroke="#fff" stroke-width=".13" opacity=".9"/>',
  '<circle cx=".32" cy=".32" r=".09" fill="#fff"/><circle cx=".68" cy=".32" r=".09" fill="#fff"/><circle cx=".32" cy=".68" r=".09" fill="#fff"/><circle cx=".68" cy=".68" r=".09" fill="#fff"/>',
  '<path d="M.2 .72L.72 .2M.42 .86L.86 .42" stroke="#0f5e55" stroke-width=".1"/>',
];
const tile = (c, x = 0, y = 0, dim) => `<g transform="translate(${x} ${y})"${dim ? ' opacity=".22"' : ''}>${c === FIRST ? '<rect x=".05" y=".05" width=".9" height=".9" rx=".45" fill="#fff" stroke="#14213d" stroke-width=".07"/><text x=".5" y=".72" font-size=".6" font-weight="800" text-anchor="middle" fill="#14213d">1</text>' : `<rect x=".05" y=".05" width=".9" height=".9" rx=".16" fill="${HUE[c]}"${c === 3 ? ' stroke="#8b97ab" stroke-width=".05"' : ''}/>${MARK[c]}`}</g>`;

function sheet(b, live = []) {
  let h = '<rect width="11.500" height="6.600" rx=".4" fill="#fff"/>';
  for (let r = 0; r < 5; r++) {
    for (let k = 0; k <= r; k++) {
      const x = 4.2 - k + 0.2;
      h += `<rect x="${x + 0.07}" y="${r + 0.27}" width=".86" height=".86" rx=".16" fill="${live.includes(r) ? '#ffe9a8' : '#e6edf6'}"/>`;
      if (k < b.lines[r].n) h += tile(b.lines[r].c, x, r + 0.2);
    }
    for (let c = 0; c < 5; c++) h += tile(wallColor(r, c), c + 6.2, r + 0.2, !b.wall[r][c]);
    h += `<path d="M5.550 ${r + 0.5}l.250 .2-.250 .2" fill="none" stroke="#8fa3bf" stroke-width=".1"/>`;
  }
  FLOOR.forEach((v, i) => {
    const x = i + 0.4;
    h += `<rect x="${x + 0.07}" y="5.500" width=".86" height=".86" rx=".16" fill="${live.includes(-1) ? '#ffe9a8' : '#f6dcd8'}"/><text x="${x + 0.5}" y="6.080" font-size=".42" text-anchor="middle" fill="#8f3527">${v}</text>`;
    if (b.floor[i] !== undefined) h += tile(b.floor[i], x, 5.43);
  });
  return svg(11.5, 6.6, h, 'sheet');
}

export function demo(root) {
  const w = [[1, 1, 1, 0, 1], [0, 1, 1, 0, 0], [1, 1, 0, 0, 1], [0, 1, 1, 1, 0], [0, 0, 1, 0, 1]];
  let h = '<rect width="5.400" height="5.400" fill="#fff"/>';
  w.forEach((row, r) => row.forEach((on, c) => { h += tile(wallColor(r, c), c + 0.2, r + 0.2, !on); }));
  root.innerHTML = svg(5.4, 5.4, h, 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let pick = null; // [source, colour]
  function draw() {
    const { g } = t;
    root.textContent = '';
    const moves = t.myTurn ? legal(g) : [];
    const plates = add(root, 'div', 'plates');
    [...g.fac, g.mid].forEach((src, k) => {
      const i = k === g.fac.length ? -1 : k;
      const p = add(plates, 'div', i < 0 ? 'plate mid' : 'plate');
      if (i < 0) add(p, 'span', 'cap', src.length ? 'Middle' : 'Middle is empty');
      src.forEach((c) => {
        const on = pick && pick[0] === i && pick[1] === c;
        const many = src.filter((x) => x === c).length;
        picture(p, svg(1, 1, tile(c), ''), c === FIRST ? 'First player marker' : `${many} ${NAME[c]} from ${i < 0 ? 'the middle' : `plate ${i + 1}`}`, t.myTurn && c !== FIRST ? () => { pick = on ? null : [i, c]; draw(); } : null, on ? 'on' : '');
      });
    });
    const me = t.seat >= 0 ? t.seat : 0;
    const live = pick ? moves.filter((m) => m[0] === pick[0] && m[1] === pick[1]).map((m) => m[2]) : [];
    const mine = add(root, 'div', 'mine');
    mine.innerHTML = sheet(g.p[me], live);
    live.forEach((line) => {
      const b = picture(mine, '', line < 0 ? 'Drop them on the floor' : `Row ${line + 1}, holds ${line + 1}`, () => { const m = [...pick, line]; pick = null; ctx.send(m); }, 'rowbtn');
      b.style.top = `${((line < 0 ? 5.4 : line + 0.2) / 6.6) * 100}%`;
      b.style.width = line < 0 ? '66%' : '49%';
    });
    if (g.last && !g.res) add(root, 'p', 'tip', pick ? 'Now tap a highlighted row, or the bottom strip' : `${t.names[g.last.t]} took ${g.last.n} ${NAME[g.last.c]}`);
    else if (pick) add(root, 'p', 'tip', 'Now tap a highlighted row, or the bottom strip');
    const rest = add(root, 'div', 'rivals');
    g.p.forEach((b, i) => {
      if (i === me) return;
      const d = add(rest, 'figure', '');
      d.innerHTML = `${sheet(b)}<figcaption>${esc(t.names[i])}${b.gain ? `, ${b.gain > 0 ? '+' : ''}${b.gain} last round` : ''}</figcaption>`;
    });
    if (g.res) add(root, 'p', 'tip', g.p.map((b, i) => `${t.names[i]}: +${bonus(b.wall).total} bonus`).join(', '));
  }
  return { update(x) { t = x; pick = null; draw(); } };
}
