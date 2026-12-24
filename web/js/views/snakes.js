import { cell, LADDERS, SNAKES } from '../rules/snakes.js';
import { board, Die, Pieces, svg } from './kit.js';

const mid = (n) => { const [r, c] = cell(n); return [c + 0.5, r + 0.5]; };
const SKIN = ['#e8503c', '#8a4fd3', '#d9598c', '#2f6fed'];

function art() {
  let s = '';
  for (let n = 1; n <= 100; n++) {
    const [r, c] = cell(n);
    s += `<rect x="${c}" y="${r}" width="1" height="1" fill="${n === 100 ? '#ff6b57' : (r + c) % 2 ? '#ffd766' : '#ffeeb8'}"/><text x="${c + 0.07}" y="${r + 0.27}" font-size=".24" font-weight="600" fill="${n === 100 ? '#fff' : '#7a5a10'}">${n}</text>`;
  }
  for (const a of Object.keys(LADDERS)) {
    const [x1, y1] = mid(Number(a));
    const [x2, y2] = mid(LADDERS[a]);
    const len = Math.hypot(x2 - x1, y2 - y1);
    const [nx, ny] = [(-(y2 - y1) / len) * 0.2, ((x2 - x1) / len) * 0.2];
    s += `<g stroke="#1b7d52" stroke-linecap="round" stroke-width=".11"><path d="M${x1 + nx} ${y1 + ny}L${x2 + nx} ${y2 + ny}M${x1 - nx} ${y1 - ny}L${x2 - nx} ${y2 - ny}"/>`;
    const steps = Math.round(len / 0.42);
    for (let i = 1; i < steps; i++) { const k = i / steps; const [x, y] = [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k]; s += `<path stroke-width=".08" d="M${x + nx} ${y + ny}L${x - nx} ${y - ny}"/>`; }
    s += '</g>';
  }
  Object.keys(SNAKES).forEach((a, i) => {
    const [x1, y1] = mid(Number(a));
    const [x2, y2] = mid(SNAKES[a]);
    const len = Math.hypot(x2 - x1, y2 - y1);
    const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
    let d = `M${x1} ${y1}`;
    const waves = Math.max(2, Math.round(len / 1.1));
    for (let w = 0; w < waves; w++) {
      const a1 = ((w + 0.5) / waves) * len;
      const a2 = ((w + 1) / waves) * len;
      const k = (w % 2 ? -1 : 1) * 0.42;
      d += `Q${x1 + ux * a1 - uy * k} ${y1 + uy * a1 + ux * k} ${x1 + ux * a2} ${y1 + uy * a2}`;
    }
    const c = SKIN[i % 4];
    s += `<path d="${d}" fill="none" stroke="#14213d" stroke-width=".28" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width=".2" stroke-linecap="round"/><circle cx="${x1}" cy="${y1}" r=".23" fill="${c}" stroke="#14213d" stroke-width=".04"/><circle cx="${x1 - 0.08}" cy="${y1 - 0.05}" r=".05" fill="#fff"/><circle cx="${x1 + 0.08}" cy="${y1 - 0.05}" r=".05" fill="#fff"/>`;
  });
  return s;
}

const pawn = (c) => svg(40, 40, `<path d="M9 33c0-8 7-9 7-15h8c0 6 7 7 7 15z" fill="${c}" stroke="#14213d" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="12" r="8" fill="${c}" stroke="#14213d" stroke-width="2"/>`, '');

export function create(root, ctx) {
  const b = board(root, 1, 'snakes');
  b.insertAdjacentHTML('afterbegin', svg(10, 10, art()));
  const men = new Pieces(b, 10, 10);
  let t = null;
  const die = ctx.demo ? null : new Die(root, () => { if (t.myTurn) ctx.send('r'); });
  return {
    update(x) {
      t = x;
      const { g } = t;
      const xy = (n) => { const [r, c] = n ? cell(n) : [9, 0]; return [c, r]; };
      const items = [];
      g.pos.forEach((n, s) => {
        if (g.out[s] || (!n && ctx.demo)) return;
        const mates = g.pos.map((v, i) => i).filter((i) => g.pos[i] === n && !g.out[i]);
        const off = mates.length > 1 ? (mates.indexOf(s) - (mates.length - 1) / 2) * 0.24 : 0;
        const [px, py] = xy(n);
        const at = [px + off, py - 0.05];
        const it = { k: s, x: at[0], y: at[1], cls: n ? '' : 'waiting', html: pawn(t.colors[s]) };
        if (g.last && g.last.t === s) {
          it.path = [];
          for (let p = Math.max(1, g.last.from); p <= g.last.land; p++) it.path.push(xy(p));
          it.path.push(at);
        }
        items.push(it);
      });
      men.sync(items);
      if (die) {
        const r = g.roll;
        die.update({ rolls: g.rolls, value: r && r.d, color: t.colors[g.t], can: t.myTurn, text: r ? `${t.names[r.t]} rolled ${r.d}${r.why ? `. ${r.why}` : ''}` : 'Everyone starts off the board' });
      }
    },
  };
}
