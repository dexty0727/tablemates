import { FLEET, fleetCells, randomFleet, shipCells } from '../rules/sea.js';
import { board, buttons, el, svg } from './kit.js';

const at = (i) => `left:${(i % 10) * 10}%;top:${Math.floor(i / 10) * 10}%`;
const name = (i) => `${'ABCDEFGHIJ'[Math.floor(i / 10)]}${(i % 10) + 1}`;

function water(b) {
  let d = '';
  for (let i = 1; i < 10; i++) d += `M${i} 0v10M0 ${i}h10`;
  b.insertAdjacentHTML('afterbegin', svg(10, 10, `<rect width="10" height="10" fill="#176087"/><path d="${d}" stroke="#2f7ea8" stroke-width=".04"/>`));
}
function ship(k, [i, down], cls = '') {
  const len = FLEET[k];
  const w = down ? 1 : len;
  const h = down ? len : 1;
  const holes = Array.from({ length: len }, (_, n) => `<circle cx="${down ? 0.5 : n + 0.5}" cy="${down ? n + 0.5 : 0.5}" r=".11" fill="#6f83a3"/>`).join('');
  return `<div class="ship ${cls}" style="${at(i)};width:${w * 10}%;height:${h * 10}%">${svg(w, h, `<rect x=".1" y=".1" width="${w - 0.2}" height="${h - 0.2}" rx=".4" fill="#dbe4f0"/>${holes}`)}</div>`;
}
const shots = (grid, last) => grid.map((v, i) => (v ? `<i class="shot v${v}${last === i ? ' new' : ''}" style="${at(i)}"></i>` : '')).join('');

export function create(root, ctx) {
  root.classList.add('sea');
  const theirs = el('section', 'waters');
  const label = el('h3');
  if (!ctx.demo) theirs.append(label);
  const big = board(theirs, 1, 'sea');
  water(big);
  const bigIn = el('div', 'layer');
  big.append(bigIn);
  root.append(theirs);
  let t = null;
  let sel = -1;
  let mode = '';
  if (ctx.demo) return { update(x) { bigIn.innerHTML = [0, 1, 3].map((k) => ship(k, ctx.demo[k])).join('') + shots(x.g.shots[0]); } };

  const taps = buttons(big, 10, 10, tap);
  const tools = el('div', 'tools');
  const shuffle = el('button', 'btn', 'Shuffle');
  const turn = el('button', 'btn', 'Turn ship');
  const ready = el('button', 'btn main', 'Ready');
  tools.append(shuffle, turn, ready);
  root.append(tools);
  const mine = el('section', 'waters small');
  mine.append(el('h3', '', 'Your fleet'));
  const small = board(mine, 1, 'sea');
  water(small);
  const smallIn = el('div', 'layer');
  small.append(smallIn);
  root.append(mine);

  const secret = () => {
    let s = t.secret.get();
    if (!s) {
      s = { layout: randomFleet(), salt: Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join(''), ready: false };
      t.secret.set(s);
    }
    return s;
  };
  const relay = (layout) => { if (!fleetCells(layout)) return false; t.secret.set({ ...secret(), layout }); draw(); return true; };
  shuffle.onclick = () => { sel = -1; relay(randomFleet()); };
  turn.onclick = () => {
    if (sel < 0) return;
    const { layout } = secret();
    const [i, down] = layout[sel];
    // Turn on the spot, or slide to the nearest place where it fits.
    const [r, c] = [Math.floor(i / 10), i % 10];
    const tries = Array.from({ length: 100 }, (_, k) => k).sort((a, b) => Math.hypot(Math.floor(a / 10) - r, (a % 10) - c) - Math.hypot(Math.floor(b / 10) - r, (b % 10) - c));
    for (const k of tries) if (relay(layout.map((s, n) => (n === sel ? [k, down ? 0 : 1] : s)))) return;
  };
  ready.onclick = () => { t.secret.set({ ...secret(), ready: true }); sel = -1; ctx.poke(); draw(); };

  function tap(i) {
    if (mode === 'place') {
      const { layout } = secret();
      const hit = layout.findIndex((s, k) => shipCells(s, FLEET[k]).includes(i));
      if (hit >= 0 && hit !== sel) sel = hit;
      else if (sel >= 0) {
        const down = layout[sel][1];
        const len = FLEET[sel];
        const r = Math.min(Math.floor(i / 10), down ? 10 - len : 9);
        const c = Math.min(i % 10, down ? 9 : 10 - len);
        if (relay(layout.map((s, n) => (n === sel ? [r * 10 + c, down] : s)))) return;
      }
      draw();
    } else if (t.myTurn && t.g.phase === 'shoot' && !t.g.shots[t.seat][i]) ctx.send({ s: i });
  }

  function draw() {
    const { g, seat } = t;
    const sec = seat >= 0 ? secret() : null;
    mode = !t.over && sec && !g.commits[seat] && !sec.ready ? 'place' : 'play';
    tools.style.display = mode === 'place' ? '' : 'none';
    turn.disabled = sel < 0;
    mine.style.display = mode === 'place' ? 'none' : '';
    const me = seat >= 0 ? seat : 0;
    const foe = 1 - me;
    if (mode === 'place') {
      label.textContent = 'Tap a ship, then tap where it goes';
      bigIn.innerHTML = sec.layout.map((s, k) => ship(k, s, k === sel ? 'sel' : '')).join('');
    } else {
      label.textContent = `${t.names[foe]}'s waters, ${5 - g.sunk[me]} afloat`;
      const last = g.last && g.last.t === me ? g.last.i : -1;
      const shown = g.fleets[foe] ? g.fleets[foe].map((s, k) => ship(k, s)).join('') : '';
      bigIn.innerHTML = shown + shots(g.shots[me], last) + (g.phase === 'answer' && g.shooter === me ? `<i class="shot v0" style="${at(g.pend)}"></i>` : '');
      mine.firstChild.textContent = seat >= 0 ? `Your fleet, ${5 - g.sunk[foe]} afloat` : `${t.names[0]}'s waters`;
      const own = seat >= 0 ? sec.layout : g.fleets[me];
      smallIn.innerHTML = (own ? own.map((s, k) => ship(k, s)).join('') : '') + shots(g.shots[foe], g.last && g.last.t === foe ? g.last.i : -1);
    }
    const aim = mode === 'play' && t.myTurn && g.phase === 'shoot';
    big.classList.toggle('aim', aim);
    taps.forEach((btn, i) => {
      const v = mode === 'play' ? g.shots[me][i] : 0;
      btn.disabled = mode === 'play' && (!aim || v > 0);
      btn.setAttribute('aria-label', `${name(i)}${v ? `, ${['', 'miss', 'hit', 'sunk'][v]}` : ''}`);
    });
  }
  return { update(x) { t = x; draw(); } };
}
