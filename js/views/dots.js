import { HN, N } from '../rules/dots.js';
import { board, el, svg } from './kit.js';

export function create(root, ctx) {
  const b = board(root, 1, 'dots');
  const S = N + 0.8; // board width in box units, with a margin for the outer dots
  const pc = (v) => `${(v / S) * 100}%`;
  const boxes = Array.from({ length: N * N }, (_, i) => {
    const e = el('div', 'box');
    Object.assign(e.style, { left: pc(0.4 + (i % N)), top: pc(0.4 + Math.floor(i / N)), width: pc(1), height: pc(1) });
    b.append(e);
    return e;
  });
  let t = null;
  const lines = Array.from({ length: HN * 2 }, (_, i) => {
    const across = i < HN;
    const [r, c] = across ? [Math.floor(i / N), i % N] : [Math.floor((i - HN) / (N + 1)), (i - HN) % (N + 1)];
    const e = el(ctx.demo ? 'div' : 'button', `edge ${across ? 'h' : 'v'}`, '<i></i>');
    const wide = 0.44;
    Object.assign(e.style, across
      ? { left: pc(0.4 + c + 0.12), top: pc(0.4 + r - wide / 2), width: pc(0.76), height: pc(wide) }
      : { left: pc(0.4 + c - wide / 2), top: pc(0.4 + r + 0.12), width: pc(wide), height: pc(0.76) });
    e.onclick = () => { if (t.myTurn && t.g.e[i] === -1) ctx.send(i); };
    if (!ctx.demo) e.setAttribute('aria-label', `${across ? 'Line across' : 'Line down'}, row ${r + 1}, column ${c + 1}`);
    b.append(e);
    return e;
  });
  let d = '';
  for (let r = 0; r <= N; r++) for (let c = 0; c <= N; c++) d += `<circle cx="${c + 0.4}" cy="${r + 0.4}" r=".09"/>`;
  b.insertAdjacentHTML('beforeend', svg(S, S, `<g fill="#14213d">${d}</g>`));
  return {
    update(x) {
      t = x;
      b.style.setProperty('--me', t.colors[t.g.t]);
      t.g.box.forEach((o, i) => { boxes[i].style.background = o >= 0 ? t.colors[o] : ''; boxes[i].classList.toggle('won', o >= 0); });
      lines.forEach((e, i) => {
        const o = t.g.e[i];
        e.firstChild.style.background = o >= 0 ? t.colors[o] : '';
        e.classList.toggle('on', o >= 0);
        e.classList.toggle('new', i === t.g.last);
        if (!ctx.demo) e.disabled = o >= 0 || !t.myTurn;
      });
    },
  };
}
