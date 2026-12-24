import { canPlace, PIECES, spots } from '../rules/blocks.js';
import { add, button, el, picture, svg } from './kit.js';

const HUE = ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b'];
const sq = (r, c, fill, o = 1) => `<rect x="${c + 0.04}" y="${r + 0.04}" width=".92" height=".92" rx=".14" fill="${fill}" opacity="${o}"/>`;
const shape = (p, o, fill) => {
  const cells = PIECES[p].all[o];
  const n = Math.max(3, ...cells.map((c) => Math.max(c[0], c[1]) + 1));
  return svg(n, n, cells.map(([r, c]) => sq(r, c, fill)).join(''), '');
};
const grid = (N) => { let d = ''; for (let i = 1; i < N; i++) d += `M${i} 0v${N}M0 ${i}h${N}`; return `<rect width="${N}" height="${N}" fill="#eef3f9"/><path d="${d}" stroke="#c9d6e6" stroke-width=".05"/>`; };

export function demo(root) {
  const put = [[0, 11, 0, 0, 0], [0, 19, 0, 3, 2], [0, 16, 0, 1, 5], [1, 12, 1, 0, 6], [1, 17, 0, 3, 5], [2, 9, 1, 5, 9], [2, 18, 0, 6, 6], [3, 13, 3, 7, 0], [3, 20, 0, 6, 3], [1, 14, 0, 0, 7]];
  root.innerHTML = svg(10, 10, grid(10) + put.map(([c, p, o, r, k]) => PIECES[p].all[o].map(([a, b]) => sq(a + r, b + k, HUE[c])).join('')).join(''), 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let piece = -1;
  let turn = 0;
  let at = null; // row and column of the middle of the piece
  const box = el('div', 'board');
  box.style.paddingTop = '100%';
  const bar = el('div', 'tools');
  const tray = el('div', 'tray');
  root.append(box, tray, bar);

  const middle = () => { const c = PIECES[piece].all[turn]; return [Math.floor(Math.max(...c.map((x) => x[0])) / 2), Math.floor(Math.max(...c.map((x) => x[1])) / 2)]; };
  const origin = () => { const [r, c] = middle(); return [at[0] - r, at[1] - c]; };
  const ok = () => at && canPlace(t.g, t.g.t, piece, turn, ...origin());

  // Fingers are wider than squares, so slide to a legal spot when one is close.
  function aim(r, c) {
    at = [r, c];
    if (ok()) return;
    const near = [];
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) near.push([dr, dc]);
    near.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
    for (const [dr, dc] of near) { at = [r + dr, c + dc]; if (ok()) return; }
    at = [r, c];
  }
  const point = (e) => {
    if (piece < 0 || !t.myTurn) return;
    const q = box.getBoundingClientRect();
    const f = (v, a, s) => Math.max(0, Math.min(t.g.size - 1, Math.floor(((v - a) / s) * t.g.size)));
    aim(f(e.clientY, q.top, q.height), f(e.clientX, q.left, q.width));
    draw();
  };
  box.onpointerdown = (e) => { point(e); box.setPointerCapture(e.pointerId); };
  box.onpointermove = (e) => { if (e.buttons) point(e); };

  function draw() {
    const { g } = t;
    const N = g.size;
    const c = t.colors[g.t];
    let h = grid(N);
    g.b.forEach((p, i) => { if (p >= 0) h += sq(Math.floor(i / N), i % N, t.colors[p]); });
    g.last.forEach((i) => { h += `<circle cx="${(i % N) + 0.5}" cy="${Math.floor(i / N) + 0.5}" r=".14" fill="#fff"/>`; });
    if (t.myTurn) spots(g, g.t).forEach((i) => { h += `<circle cx="${(i % N) + 0.5}" cy="${Math.floor(i / N) + 0.5}" r=".2" fill="${c}" stroke="#14213d" stroke-width=".06"/>`; });
    if (piece >= 0 && at) {
      const good = ok();
      const [r0, c0] = origin();
      PIECES[piece].all[turn].forEach(([r, k]) => { h += sq(r + r0, k + c0, good ? c : '#8b97ab', good ? 0.95 : 0.6) + `<rect x="${k + c0 + 0.08}" y="${r + r0 + 0.08}" width=".84" height=".84" rx=".12" fill="none" stroke="#14213d" stroke-width=".12"/>`; });
    }
    box.innerHTML = svg(N, N, h);
    box.style.touchAction = piece >= 0 ? 'none' : '';
    bar.textContent = '';
    bar.style.display = t.myTurn ? '' : 'none';
    button(bar, 'Turn', '', () => { turn = (turn & 4) + ((turn + 1) % 4); if (at) aim(...at); draw(); }, piece < 0);
    button(bar, 'Flip', '', () => { turn ^= 4; if (at) aim(...at); draw(); }, piece < 0);
    button(bar, 'Place', 'main', () => { const m = [piece, turn, ...origin()]; piece = -1; at = null; ctx.send(m); }, piece < 0 || !ok());
    const slid = tray.scrollLeft;
    tray.textContent = '';
    const who = t.seat >= 0 ? t.seat : 0;
    g.left[who].slice().reverse().forEach((p) => picture(tray, shape(p, p === piece ? turn : 0, t.colors[who]), `Piece ${p + 1}, ${PIECES[p].size} squares`, t.myTurn ? () => { if (piece !== p) turn = 0; piece = p; at = null; draw(); } : null, p === piece ? 'on' : ''));
    tray.scrollLeft = slid;
  }
  return { update(x) { t = x; if (!t.myTurn) { piece = -1; at = null; } else if (at && !ok()) at = null; draw(); } };
}
