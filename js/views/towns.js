import { claims, places, spare, TILES } from '../rules/towns.js';
import { add, button, el, svg } from './kit.js';

const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const WALL = '#8a5a33';
const TOWN = '#e2a76a';
const KIND = { t: 'town', r: 'road', a: 'abbey' };
const turned = (deg, d) => `<path transform="rotate(${deg} .5 .5)" d="${d}" fill="${TOWN}" stroke="${WALL}" stroke-width=".05" stroke-linejoin="round"/>`;

function townArt(e) {
  if (e.length === 4) return `<rect width="1" height="1" fill="${TOWN}"/>`;
  if (e.length === 3) { const gap = [0, 1, 2, 3].find((i) => !e.includes(i)); return turned((gap - 2) * 90, 'M0 0H1V1Q.5 .62 0 1z'); }
  if (e.length === 2 && (e[1] - e[0]) === 2) return turned(e[0] === 0 ? 90 : 0, 'M0 0Q.5 .32 1 0V1Q.5 .68 0 1z');
  if (e.length === 2) { const first = e[0] === 0 && e[1] === 3 ? 3 : e[0]; return turned((first - 3) * 90, 'M0 1V0H1Q.38 .38 0 1z'); }
  return turned(e[0] * 90, 'M0 0H1Q.5 .5 0 0z');
}
const house = (x, y) => `<path d="M${x - 0.07} ${y + 0.07}v-.09l.07-.07.07 .07v.09z" fill="#c9402e" stroke="#7a2a1c" stroke-width=".015"/>`;

// Where a follower stands on each part, before the tile is turned.
export function stand(k, i) {
  const p = TILES[k].parts[i];
  if (p.k === 'a') return [0.5, 0.5];
  const m = [0, 1].map((a) => p.e.reduce((s, d) => s + DIR[d][a], 0) / p.e.length);
  if (p.k === 't') return p.e.length > 2 || (p.e.length === 2 && !m[0] && !m[1]) ? [0.5 + m[0] * 0.5, 0.5 + m[1] * 0.5] : [0.5 + m[0] * (p.e.length === 2 ? 0.56 : 0.36), 0.5 + m[1] * (p.e.length === 2 ? 0.56 : 0.36)];
  return p.e.length === 2 ? [0.5 + m[0] * 0.36, 0.5 + m[1] * 0.36] : [0.5 + m[0] * 0.32, 0.5 + m[1] * 0.32];
}
const spin = ([x, y], r) => { let [a, b] = [x - 0.5, y - 0.5]; for (let i = 0; i < r; i++) [a, b] = [-b, a]; return [a + 0.5, b + 0.5]; };

export function tileArt(k, r) {
  const t = TILES[k];
  let h = '<rect width="1" height="1" fill="#8cc56b"/>';
  t.parts.filter((p) => p.k === 't').forEach((p) => { h += townArt(p.e); });
  t.parts.forEach((p, i) => { if (p.k === 't') { const [x, y] = stand(k, i); h += p.e.length > 1 ? house(x - 0.13, y + 0.02) + house(x + 0.13, y - 0.04) : house(x, y - 0.04); if (p.shield) h += `<path d="M${x - 0.07} ${y + 0.08}h.14v.09q0 .06-.07 .09-.07-.03-.07-.09z" fill="#2f62d9" stroke="#fff" stroke-width=".02"/>`; } });
  const ends = [].concat(...t.parts.filter((p) => p.k === 'r').map((p) => p.e));
  const edge = (d) => [0.5 + DIR[d][0] * 0.5, 0.5 + DIR[d][1] * 0.5];
  let d = '';
  if (ends.length === 2) d = `M${edge(ends[0])}Q.5 .5 ${edge(ends[1])}`;
  else ends.forEach((e) => { d += `M${edge(e)}L.5 .5`; });
  if (d) h += `<path d="${d}" fill="none" stroke="#8c8f86" stroke-width=".15"/><path d="${d}" fill="none" stroke="#fbfaf2" stroke-width=".1"/>`;
  if (ends.length > 2) h += '<circle cx=".5" cy=".5" r=".12" fill="#5d9447"/>';
  if (t.parts.some((p) => p.k === 'a')) h += '<path d="M.3 .68V.46L.5 .3.7 .46V.68z" fill="#f4e4c8" stroke="#7a4a2a" stroke-width=".03"/><path d="M.24 .48L.5 .26.76 .48" fill="none" stroke="#c9402e" stroke-width=".06"/><path d="M.5 .26V.12M.44 .17h.12" stroke="#7a4a2a" stroke-width=".03"/><rect x=".45" y=".54" width=".1" height=".14" fill="#7a4a2a"/>';
  return `<g transform="rotate(${r * 90} .5 .5)">${h}</g>`;
}
const man = (x, y, c, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-.13a.05 .05 0 0 1 .05 .05q0 .03 .09 .06-.01 .05-.07 .04l.05 .11h-.08L0 .07-.04 .13h-.08l.05-.11q-.06 .01-.07-.04.09-.03 .09-.06A.05 .05 0 0 1 0-.13z" fill="${c}" stroke="#14213d" stroke-width=".022"/></g>`;

export function demo(root) {
  const lay = [[0, 0, 20, 1], [1, 0, 19, 2], [2, 0, 15, 1], [0, 1, 16, 2], [1, 1, 22, 1], [2, 1, 0, 1], [0, 2, 4, 1], [1, 2, 14, 3], [2, 2, 7, 2]];
  root.innerHTML = svg(3, 3, lay.map(([x, y, k, r]) => `<g transform="translate(${x} ${y})">${tileArt(k, r)}</g>`).join('') + man(1.5, 1.55, '#ff6b57', 1.5) + man(0.5, 0.8, '#2f6fed', 1.5), 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  const view = el('div', 'scroll');
  const board = el('div', 'land');
  view.append(board);
  const bar = el('div', 'panel');
  root.append(view, bar);
  let t = null;
  let put = null; // { x, y, r, part }
  let shown = '';
  function draw() {
    const { g } = t;
    const spotsNow = t.myTurn ? places(g) : [];
    const tiles = Object.values(g.map);
    const xs = tiles.map((m) => m.x);
    const ys = tiles.map((m) => m.y);
    const [x0, y0] = [Math.min(...xs) - 1, Math.min(...ys) - 1];
    const [w, h] = [Math.max(...xs) - x0 + 2, Math.max(...ys) - y0 + 2];
    const size = Math.max(52, Math.min(92, Math.floor((root.clientWidth || 340) / w)));
    board.style.width = `${w * size}px`;
    board.style.height = `${h * size}px`;
    let s = tiles.map((m) => `<g transform="translate(${m.x - x0} ${m.y - y0})">${tileArt(m.k, m.r)}</g>`).join('');
    if (g.last) s += `<rect x="${g.last.x - x0 + 0.03}" y="${g.last.y - y0 + 0.03}" width=".94" height=".94" fill="none" stroke="#fff" stroke-width=".05"/>`;
    g.men.forEach((m) => { const q = g.map[`${m.x},${m.y}`]; const [a, b] = spin(stand(q.k, m.part), q.r); s += man(m.x - x0 + a, m.y - y0 + b, t.colors[m.p], 1.35); });
    let free = [];
    if (put) {
      free = claims(g, put.x, put.y, put.r);
      if (put.part >= 0 && !free.includes(put.part)) put.part = -1;
      s += `<g transform="translate(${put.x - x0} ${put.y - y0})">${tileArt(g.tile, put.r)}<rect x=".03" y=".03" width=".94" height=".94" fill="none" stroke="#ffc62e" stroke-width=".06"/>${free.map((i) => { const [a, b] = spin(stand(g.tile, i), put.r); return put.part === i ? man(a, b, t.colors[g.t], 1.6) : `<circle cx="${a}" cy="${b}" r=".09" fill="#fff" stroke="#14213d" stroke-width=".03"/><text x="${a}" y="${b + 0.045}" font-size=".13" font-weight="800" text-anchor="middle" fill="#14213d">${free.indexOf(i) + 1}</text>`; }).join('')}</g>`;
    }
    board.innerHTML = svg(w, h, s);
    new Set(spotsNow.map(([x, y]) => `${x},${y}`)).forEach((k) => {
      const [x, y] = k.split(',').map(Number);
      const b = add(board, 'button', `hole${put && put.x === x && put.y === y ? ' on' : ''}`);
      Object.assign(b.style, { left: `${(x - x0) * size}px`, top: `${(y - y0) * size}px`, width: `${size}px`, height: `${size}px` });
      b.setAttribute('aria-label', put && put.x === x && put.y === y ? 'Turn the tile' : `Place at column ${x - x0}, row ${y - y0}`);
      b.onclick = () => {
        const rs = spotsNow.filter((q) => q[0] === x && q[1] === y).map((q) => q[2]);
        const again = put && put.x === x && put.y === y;
        put = { x, y, r: again ? rs[(rs.indexOf(put.r) + 1) % rs.length] : rs[0], part: again ? put.part : -1 };
        draw();
      };
    });
    const mark = g.last ? `${g.last.x},${g.last.y}` : 'start';
    if (shown !== mark) {
      shown = mark;
      const [cx, cy] = g.last ? [g.last.x, g.last.y] : [0, 0];
      view.scrollTo((cx - x0 + 0.5) * size - view.clientWidth / 2, (cy - y0 + 0.5) * size - view.clientHeight / 2);
    }
    bar.textContent = '';
    if (g.tile >= 0 && !g.res) {
      const row = add(bar, 'div', 'nowtile');
      row.append(el('div', 'thumb', svg(1, 1, tileArt(g.tile, put ? put.r : 0), '')));
      const who = t.seat >= 0 ? t.seat : 0;
      add(row, 'p', '', !t.myTurn ? `${t.names[g.t]} has this tile` : put ? 'Tap it again to turn it' : 'Tap a marked space for this tile');
      add(row, 'p', 'quiet', `${spare(g, who)} followers left`);
      if (put) {
        const seg = add(bar, 'div', 'acts');
        const opt = (label, v) => { const b = button(seg, label, '', () => { put.part = v; draw(); }); b.setAttribute('aria-pressed', put.part === v); };
        opt('No follower', -1);
        free.forEach((i, n) => {
          const kind = TILES[g.tile].parts[i].k;
          opt(`${n + 1}. ${KIND[kind][0].toUpperCase()}${KIND[kind].slice(1)}`, i);
        });
        button(bar, 'Place tile', 'main wide', () => { const m = [put.x, put.y, put.r, put.part]; put = null; ctx.send(m); });
      }
    }
    bar.style.display = g.tile >= 0 && !g.res || g.paid.length ? '' : 'none';
    if (g.paid.length) add(bar, 'p', 'tip', g.paid.map((p) => `${t.names[p.p]} scored ${p.pts} for ${p.k === 'a' ? 'an abbey' : `a ${KIND[p.k]}`}`).join('. '));
  }
  return { update(x) { t = x; put = null; draw(); } };
}
