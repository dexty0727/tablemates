import { HEROES, STATS } from '../rules/heroes.js';
import { add, button, el, svg } from './kit.js';

const SKIN = ['#f3c79c', '#c98a56', '#8d5a36', '#e6b07e', '#5f3b24'];
const HAIR = ['#2a1c18', '#7a3b1c', '#e8c25a', '#d9dde6', '#b2352a'];
const LOGO = ['M-6-5a6 6 0 1 0 12 0Q0 4-6-5z', 'M-6-6H6V1Q6 6 0 8-6 6-6 1z', 'M0-7a7 7 0 1 0 .1 0zM0-3a3 3 0 1 1-.1 0z', 'M2-8L-6 2h5l-2 7 8-11H0z', 'M0-8l2.300 5 5.500.6-4.100 3.700 1.200 5.400L0 4l-4.900 2.700 1.200-5.400-4.100-3.700 5.500-.6z', 'M-7-2h14v4H-7zM-2-7h4V7h-4z', 'M0-7Q8-4 8 5 4 0 0 4-4 0-8 5-8-4 0-7z', 'M0 8C-9 3-7-6 0-8 7-6 9 3 0 8z'];
const MOUTH = ['M-4 0q4 3 8 0', 'M-4 1h8', 'M-4 0q4 5 8 0z', 'M-3 1q4-2 7 0'];

// A bust in the hero's own colours: the same name always looks the same.
export function portrait(id) {
  const { col: [suit, cape], mask, mark } = HEROES[id];
  const skin = SKIN[(id * 7 + 2) % 5];
  const hair = HAIR[(id * 3 + 1) % 5];
  const long = id % 3 === 1;
  const ray = [...Array(9)].map((_, i) => `<path d="M60 56L${-40 + i * 25}-30h13z" fill="#fff" opacity=".16"/>`).join('');
  const head = {
    0: `<path d="${long ? 'M38 44C36 14 84 14 82 44L86 66H74L76 40Q60 34 44 40L46 66H34z' : 'M41 42C36 16 84 14 79 42Q72 30 58 33 46 32 41 42z'}" fill="${hair}"/><path d="M44 41h32v7q-8 5-13 0h-6q-5 5-13 0z" fill="${suit}"/>`,
    1: `<path d="M40 46C38 12 82 12 80 46L78 58Q74 48 60 48 46 48 42 58z" fill="${suit}"/>`,
    2: `<path d="M41 42C36 14 84 14 79 42 76 26 44 26 41 42z" fill="${hair}"/><path d="M42 39q18 6 36 0l-3 10q-9 4-13-2h-4q-4 6-13 2z" fill="#14213d"/>`,
    3: `<path d="M40 46C37 24 47 18 55 17L60 3 65 17C73 18 83 24 80 46L76 56Q70 47 60 47T44 56z" fill="${suit}"/><path d="M57 12L60 3 63 12V30H57z" fill="${cape}"/>`,
    4: `<path d="M39 54C34 10 86 10 81 54L74 62V44H46v18z" fill="${suit}"/><rect x="43" y="39" width="34" height="11" rx="5" fill="${cape}" stroke="#14213d" stroke-width="1.600"/>`,
  }[mask];
  const eyes = mask === 4 ? '' : `<path d="M48 44l8 1.500-7 3zM72 44l-8 1.500 7 3z" fill="#fff"/>`;
  return svg(120, 96, `<rect width="120" height="96" fill="${cape}"/>${ray}<g stroke="#14213d" stroke-width="2" stroke-linejoin="round"><path d="M22 96Q22 66 50 64h20q28 2 28 32z" fill="${suit}"/><path d="M24 96Q18 60 46 60L38 96zM96 96Q102 60 74 60L82 96z" fill="${cape}"/><path d="M53 58h14v10q-7 5-14 0z" fill="${skin}"/><path d="M43 38Q43 22 60 22T77 38V48Q74 62 60 63 46 62 43 48z" fill="${skin}"/>${head}</g>${eyes}<path d="${MOUTH[id % 4]}" transform="translate(60 55)" fill="${id % 4 === 2 ? '#fff' : 'none'}" stroke="#14213d" stroke-width="1.800" stroke-linecap="round"/><g transform="translate(60 82)"><circle r="11" fill="#fff" stroke="#14213d" stroke-width="2"/><path d="${LOGO[mark]}" transform="scale(.82)" fill="${suit === '#a9cbe8' || suit === '#9fd8f2' ? '#14213d' : suit}" fill-rule="evenodd"/></g>`, '').replace('<svg', '<svg preserveAspectRatio="xMidYMid slice"');
}

export function demo(root) {
  const mini = (id, x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect width="44" height="62" rx="5" fill="#fff" stroke="#14213d" stroke-width="1.600"/><svg x="3" y="3" width="38" height="30.400" viewBox="0 0 120 96">${portrait(id).replace(/<svg[^>]*>|<\/svg>/g, '')}</svg>${[0, 1, 2].map((i) => `<rect x="4" y="${38 + i * 7}" width="36" height="4" rx="2" fill="#d5e4f3"/><rect x="4" y="${38 + i * 7}" width="${(HEROES[id].v[i] / 100) * 36}" height="4" rx="2" fill="${HEROES[id].col[0]}"/>`).join('')}</g>`;
  root.innerHTML = svg(100, 100, `<rect width="100" height="100" fill="#7a1f3d"/>${mini(5, 8, 25, -11)}${mini(35, 48, 16, 9)}`, 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let up = false;
  function hero(parent, id, tap) {
    const x = HEROES[id];
    const c = add(parent, 'div', 'hero');
    c.append(el('div', 'art', portrait(id)));
    const side = add(c, 'div', 'about');
    add(side, 'h3', '', x.name);
    add(side, 'p', '', x.tag);
    const ul = add(side, 'div', 'stats');
    STATS.forEach((n, i) => {
      const b = add(ul, tap ? 'button' : 'div', 'stat');
      add(b, 'span', '', n);
      add(b, 'b', '', up && tap ? `${x.v[i]} ×2` : `${x.v[i]}`);
      const bar = add(b, 'i');
      bar.style.width = `${Math.min(100, i === 4 ? x.v[i] / 3.3 : x.v[i])}%`;
      if (tap) b.onclick = () => { const m = { x: i }; if (up) m.up = 1; up = false; ctx.send(m); };
    });
  }
  function clash(parent) {
    const { g, names } = t;
    const l = g.last;
    const box = add(parent, 'section', 'panel clash');
    add(box, 'h3', '', `${names[l.by]} called ${STATS[l.x]}${l.up ? ', powered up' : ''}`);
    const row = add(box, 'div', 'duel');
    l.cards.slice().sort((a, b) => b.v - a.v).forEach((c) => {
      const f = add(row, 'div', c.p === l.win ? 'won' : '');
      f.append(el('div', 'art', portrait(c.id)));
      add(f, 'b', '', `${c.v}`);
      add(f, 'span', '', names[c.p]);
      add(f, 'small', '', HEROES[c.id].name);
    });
    add(box, 'p', 'mid', l.win < 0 ? `A tie! ${g.pot.length} cards wait for the next winner.` : `${names[l.win]} takes ${l.cards.length + l.pot} cards.`);
  }
  function draw() {
    const { g, seat, names } = t;
    root.textContent = '';
    if (g.last) clash(root);
    if (t.over || seat < 0) return;
    if (!g.hand[seat].length) { add(root, 'p', 'tip', 'You are out of cards. Watch the rest fight it out.'); return; }
    if (t.myTurn && g.boost[seat]) {
      const b = button(root, up ? 'Powered up: your number counts double' : 'Power up, once per game', 'wide', () => { up = !up; draw(); });
      b.setAttribute('aria-pressed', up);
    }
    hero(root, g.hand[seat][0], t.myTurn);
    add(root, 'p', 'tip', t.myTurn ? `You have ${g.hand[seat].length} cards. Highest number wins.` : `This is your next hero. ${names[g.t]} is choosing.`);
  }
  return { update(x) { t = x; if (!x.myTurn) up = false; draw(); } };
}
