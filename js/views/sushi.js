import { DISH, plateScore, rolls } from '../rules/sushi.js';
import { add, button, el, picture, svg } from './kit.js';

const INK = '#14213d';
const rice = (y = 38) => `<rect x="12" y="${y}" width="36" height="14" rx="7" fill="#fff" stroke="${INK}" stroke-width="2"/>`;
const maki = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1f3b33" stroke="${INK}" stroke-width="1.500"/><circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r * 0.34}" fill="#ff7a5c"/>`;
const smile = (x, y) => `<path d="M${x - 5} ${y}v2M${x + 5} ${y}v2M${x - 2.5} ${y + 4}q2.500 2.500 5 0" stroke="${INK}" stroke-width="1.800" stroke-linecap="round" fill="none"/>`;
const ART = {
  tempura: `<path d="M10 44Q8 22 32 16 44 14 44 24 46 36 28 44 16 50 10 44z" fill="#f2b04a" stroke="${INK}" stroke-width="2"/><path d="M18 40l3-5M26 38l2-6M34 32l1-6" stroke="#c87f1d" stroke-width="2.500" stroke-linecap="round"/><path d="M42 18l10-8 2 9-6 5z" fill="#ff7a5c" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>${smile(24, 24)}`,
  sashimi: `<path d="M8 40Q12 16 30 16T52 40Q30 48 8 40z" fill="#ff8f6b" stroke="${INK}" stroke-width="2"/><path d="M17 38Q20 24 27 19M30 42Q30 28 36 19M42 40Q42 30 45 25" stroke="#ffd9c7" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  dumpling: `<path d="M8 42Q8 24 30 20 52 24 52 42 30 52 8 42z" fill="#fff3d9" stroke="${INK}" stroke-width="2"/><path d="M16 27q3 5 1 8M25 22q2 6 0 9M35 22q-2 6 0 9M44 27q-3 5-1 8" stroke="#d9b779" stroke-width="2.200" fill="none" stroke-linecap="round"/>${smile(30, 37)}`,
  roll1: maki(30, 32, 17), roll2: maki(18, 34, 13) + maki(43, 30, 13), roll3: maki(30, 20, 12) + maki(17, 41, 12) + maki(43, 41, 12),
  salmon: `${rice()}<path d="M8 38Q12 20 30 20T52 38Q30 34 8 38z" fill="#ff8f6b" stroke="${INK}" stroke-width="2"/><path d="M20 34q1-7 5-11M33 33q1-6 5-10" stroke="#ffd9c7" stroke-width="3" fill="none"/>${smile(30, 42)}`,
  squid: `${rice()}<path d="M8 38Q12 20 30 20T52 38Q30 34 8 38z" fill="#f4e6ff" stroke="${INK}" stroke-width="2"/><rect x="25" y="19" width="10" height="33" fill="#1f3b33"/>`,
  egg: `${rice()}<rect x="9" y="24" width="42" height="14" rx="5" fill="#ffd23e" stroke="${INK}" stroke-width="2"/><rect x="25" y="23" width="10" height="29" fill="#1f3b33"/>`,
  mochi: `<ellipse cx="30" cy="36" rx="21" ry="15" fill="#ffb8d2" stroke="${INK}" stroke-width="2"/><path d="M14 30Q30 14 46 30 38 36 30 30 22 36 14 30z" fill="#fff" stroke="${INK}" stroke-width="1.500"/>${smile(30, 37)}`,
  wasabi: `<path d="M8 44Q12 26 24 28 26 14 36 20 50 22 52 44 30 54 8 44z" fill="#8bc34a" stroke="${INK}" stroke-width="2"/><text x="31" y="42" font-size="16" font-weight="800" text-anchor="middle" fill="${INK}">×3</text>`,
  sticks: `<path d="M12 50L44 8M22 54L52 14" stroke="#b5562e" stroke-width="5" stroke-linecap="round"/><path d="M36 18l5 4M44 24l4 3" stroke="#ffc62e" stroke-width="3"/>`,
};
const TINT = { tempura: '#e6dcf5', sashimi: '#d6efd9', dumpling: '#cfe4fb', roll1: '#ffd9d0', roll2: '#ffd9d0', roll3: '#ffd9d0', salmon: '#fff0c2', squid: '#fff0c2', egg: '#fff0c2', mochi: '#ffe1ec', wasabi: '#fff0c2', sticks: '#d3f1ef' };
export const dish = (k) => svg(60, 60, `<rect x="1" y="1" width="58" height="58" rx="10" fill="${TINT[k]}"/>${ART[k]}`, '');

export function demo(root) {
  const at = [['salmon', 8, 10, -6], ['roll3', 52, 6, 5], ['dumpling', 6, 52, 5], ['tempura', 51, 50, -5]];
  root.innerHTML = svg(100, 100, `<rect width="100" height="100" fill="#ef5f4c"/><path d="M-5 48Q50 38 105 50" stroke="#fff" stroke-width="3" fill="none" opacity=".45" stroke-dasharray="7 5"/>${at.map(([k, x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})">${dish(k).replace('class=""', 'width="42" height="42"')}</g>`).join('')}`, 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let two = false;
  let first = -1;
  const ORDER = Object.keys(DISH);
  function plate(parent, p, small) {
    const items = t.g.plate[p];
    const row = add(parent, 'div', `dishes${small ? ' small' : ''}`);
    ORDER.forEach((k) => {
      [false, true].forEach((hot) => {
        const n = items.filter((x) => x.k === k && !!x.hot === hot).length;
        if (!n) return;
        const d = el('div', '', `${dish(k)}${n > 1 ? `<b>${n}</b>` : ''}${hot ? '<i>×3</i>' : ''}`);
        d.setAttribute('role', 'img');
        d.setAttribute('aria-label', `${n} ${DISH[k].name}${hot ? ' on wasabi' : ''}`);
        row.append(d);
      });
    });
    if (!items.length) add(row, 'span', 'quiet', 'Nothing yet');
  }
  function draw() {
    const { g, seat, names } = t;
    root.textContent = '';
    const start = g.plate.every((x) => !x.length);
    if (g.sum && (start || t.over)) {
      const s = add(root, 'section', 'panel');
      add(s, 'h3', '', `Round ${g.sum.round} is over`);
      g.sum.gain.forEach((v, p) => { if (!g.out[p]) add(s, 'p', 'line', `${names[p]} scored ${v}${g.sum.sweet && g.sum.sweet[p] ? `, mochi ${g.sum.sweet[p] > 0 ? '+' : ''}${g.sum.sweet[p]}` : ''}. Total ${g.pts[p]}`); });
    }
    const picked = seat >= 0 ? g.pick[seat] : null;
    if (!t.over && seat >= 0 && !g.out[seat]) {
      const box = add(root, 'div', 'belt');
      g.hand[seat].forEach((k, i) => {
        const on = picked ? picked.includes(i) : first === i;
        const b = picture(box, `${dish(k)}<span>${DISH[k].name}</span>`, `${DISH[k].name}. ${DISH[k].text}`, () => {
          if (two && first < 0) { first = i; draw(); return; }
          if (two && first === i) { first = -1; draw(); return; }
          const c = two ? [first, i] : [i];
          two = false;
          first = -1;
          ctx.send({ k: 'pick', n: g.turn, c });
        }, on ? 'on' : picked ? 'dim' : '');
        b.setAttribute('aria-pressed', on);
      });
      const look = picked ? DISH[g.hand[seat][picked[0]]] : null;
      add(root, 'p', 'tip', two ? (first < 0 ? 'Tap your first dish' : 'Now tap your second dish') : look ? `${look.name}: ${look.text}. Tap another to change your mind.` : 'Tap the dish you want. The rest of the hand moves on.');
      if (g.plate[seat].some((x) => x.k === 'sticks') && g.hand[seat].length > 1) {
        const b = button(root, two ? 'Taking two dishes' : 'Use your chopsticks to take two', 'wide', () => { two = !two; first = -1; draw(); });
        b.setAttribute('aria-pressed', two);
      }
    }
    const list = g.plate.map((_, p) => p).filter((p) => !g.out[p]);
    if (seat >= 0 && list.includes(seat)) { list.splice(list.indexOf(seat), 1); list.unshift(seat); }
    if (!start) {
      list.forEach((p) => {
        const s = add(root, 'section', 'panel');
        add(s, 'h3', '', `${p === seat ? 'Your plate' : names[p]}: ${plateScore(g.plate[p])} ${plateScore(g.plate[p]) === 1 ? 'point' : 'points'}${rolls(g.plate[p]) ? `, ${rolls(g.plate[p])} ${rolls(g.plate[p]) === 1 ? 'roll' : 'rolls'}` : ''}${g.mochi[p] ? `, ${g.mochi[p]} mochi saved` : ''}`);
        plate(s, p, p !== seat);
      });
    }
    const help = add(root, 'details', 'help');
    add(help, 'summary', '', 'What does each dish score?');
    ORDER.filter((k) => !/roll[12]/.test(k)).forEach((k) => add(help, 'p', '', `${k === 'roll3' ? 'Rolls' : DISH[k].name}: ${DISH[k].text}`));
  }
  return {
    update(x) { if (!t || t.g.turn !== x.g.turn) { two = false; first = -1; } t = x; draw(); },
    status({ g, seat, names }) {
      const wait = g.pick.map((c, p) => (!c && !g.out[p] ? p : -1)).filter((p) => p >= 0);
      if (seat >= 0 && wait.includes(seat)) return ['Pick a dish', `Round ${g.round} of 3`];
      return [wait.length > 2 ? `Waiting for ${wait.length} players` : `Waiting for ${wait.map((p) => names[p]).join(' and ')}`, `Round ${g.round} of 3`];
    },
  };
}
