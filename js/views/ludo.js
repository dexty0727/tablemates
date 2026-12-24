import { cell, HEX, movable, SAFE, TRACK } from '../rules/ludo.js';
import { board, Die, el, Pieces, svg } from './kit.js';

const LINE = '#b9c6d8';
const DARK = ['#c9402e', '#14754c', '#c98f06', '#1f4fb5'];
const pawn = (q) => svg(40, 40, `<ellipse cx="20" cy="33" rx="11" ry="4" fill="rgba(20,33,61,.25)"/><path d="M10.500 32c0-7 6-8 6-14h7c0 6 6 7 6 14z" fill="${HEX[q]}" stroke="#14213d" stroke-width="1.800" stroke-linejoin="round"/><circle cx="20" cy="12.500" r="7.500" fill="${HEX[q]}" stroke="#14213d" stroke-width="1.800"/><circle cx="17.500" cy="10" r="2" fill="#fff" opacity=".7"/>`, '');

function art() {
  let s = '<rect width="15" height="15" fill="#fff"/>';
  [[0, 0], [0, 9], [9, 9], [9, 0]].forEach(([r, c], q) => {
    s += `<rect x="${c}" y="${r}" width="6" height="6" fill="${HEX[q]}"/><rect x="${c + 0.9}" y="${r + 0.9}" width="4.200" height="4.200" rx=".7" fill="#fff"/>`;
    for (let k = 0; k < 4; k++) { const [y, x] = cell(q, -1, k); s += `<circle cx="${x + 0.5}" cy="${y + 0.5}" r=".62" fill="${HEX[q]}" opacity=".35"/>`; }
  });
  const sq = (r, c, fill) => { s += `<rect x="${c}" y="${r}" width="1" height="1" fill="${fill}" stroke="${LINE}" stroke-width=".04"/>`; };
  TRACK.forEach(([r, c], i) => sq(r, c, i % 13 === 0 ? HEX[i / 13] : '#fff'));
  for (let q = 0; q < 4; q++) for (let p = 51; p < 56; p++) sq(...cell(q, p), HEX[q]);
  SAFE.forEach((i) => {
    const [r, c] = TRACK[i];
    const pts = Array.from({ length: 10 }, (_, k) => { const a = (Math.PI / 5) * k - Math.PI / 2; const m = k % 2 ? 0.15 : 0.35; return `${c + 0.5 + Math.cos(a) * m},${r + 0.5 + Math.sin(a) * m}`; }).join(' ');
    s += `<polygon points="${pts}" fill="${i % 13 ? '#c4d0e0' : '#fff'}"/>`;
  });
  const mid = '7.5 7.5';
  [['6 6', '6 9'], ['6 6', '9 6'], ['9 6', '9 9'], ['6 9', '9 9']].forEach(([a, z], q) => { s += `<path d="M${a}L${mid}L${z}z" fill="${HEX[q]}" stroke="#fff" stroke-width=".06"/>`; });
  return s;
}

export function create(root, ctx) {
  const b = board(root, 1, 'ludo');
  b.insertAdjacentHTML('afterbegin', svg(15, 15, art()));
  const men = new Pieces(b, 15, 15);
  const taps = el('div', 'layer');
  b.append(taps);
  let t = null;
  const die = ctx.demo ? null : new Die(root, () => { if (t.myTurn && !t.g.die) ctx.send('r'); });

  const xy = (q, p, k) => { const [r, c] = cell(q, p, k); return [c, r]; };
  return {
    update(x) {
      t = x;
      const { g } = t;
      const live = t.myTurn && g.die ? movable(g) : [];
      const all = [];
      g.tok.forEach((toks, s) => { if (!g.out[s]) toks.forEach((p, k) => all.push({ s, k, p, xy: xy(g.q[s], p, k) })); });
      // Tokens sharing a square fan out so each stays visible.
      const crowd = {};
      all.forEach((a) => { (crowd[a.xy] = crowd[a.xy] || []).push(a); });
      const items = all.map((a) => {
        const mates = crowd[a.xy];
        const n = mates.indexOf(a);
        const off = mates.length > 1 ? (n - (mates.length - 1) / 2) * Math.min(0.32, 0.9 / mates.length) : 0;
        a.at = [a.xy[0] + off, a.xy[1] - 0.12];
        const it = { k: `${a.s}-${a.k}`, x: a.at[0], y: a.at[1], cls: `tok${live.includes(a.k) && a.s === g.t ? ' live' : ''}`, html: pawn(g.q[a.s]) };
        const l = g.last;
        if (l && l.t === a.s && l.k === a.k) {
          it.path = [];
          for (let p = Math.max(0, l.from); p <= l.to; p++) it.path.push(xy(g.q[a.s], p, a.k).map((v, i) => v - (i ? 0.12 : 0)));
          if (l.from === -1) it.path.unshift(xy(g.q[a.s], -1, a.k));
          it.path[it.path.length - 1] = a.at;
        } else if (l && l.hit.some(([p, k]) => p === a.s && k === a.k)) it.wait = Math.min(1400, 130 * (l.to - l.from + 1));
        return it;
      });
      men.sync(items);
      taps.innerHTML = '';
      if (die) {
        all.filter((a) => a.s === g.t && live.includes(a.k)).forEach((a) => {
          const btn = el('button', 'tokbtn');
          btn.type = 'button';
          btn.setAttribute('aria-label', `Move token ${a.k + 1}`);
          Object.assign(btn.style, { left: `${((a.at[0] - 0.25) / 15) * 100}%`, top: `${((a.at[1] - 0.25) / 15) * 100}%` });
          btn.onclick = () => ctx.send(a.k);
          taps.append(btn);
        });
        const r = g.roll;
        die.update({ rolls: g.rolls, value: r && r.d, color: t.colors[g.t], can: t.myTurn && !g.die, text: r && r.why ? `${t.names[r.t]} rolled ${r.d}. ${r.why}.` : r ? `${t.names[r.t]} rolled ${r.d}` : 'Roll a six to bring a token out' });
      }
    },
  };
}
