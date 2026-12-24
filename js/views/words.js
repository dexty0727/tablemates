import words, { TEAM } from '../rules/words.js';
import { add, button, el, picture, svg } from './kit.js';

const KEY = ['red', 'blue', 'none', 'bomb'];
const LABEL = ['red', 'blue', 'bystander', 'bomb'];

export function demo(root) {
  const w = ['moon', 'pilot', 'crown', 'river', 'tiger', 'piano', 'ghost', 'lemon', 'spy'];
  const f = ['#fff6e2', '#ff6b57', '#fff6e2', '#2f6fed', '#fff6e2', '#ff6b57', '#22222e', '#fff6e2', '#2f6fed'];
  root.innerHTML = svg(100, 100, `<rect width="100" height="100" fill="#d9b98a"/>${w.map((x, i) => { const [a, b] = [4 + (i % 3) * 31, 13 + Math.floor(i / 3) * 26]; const dark = '#fff6e2' !== f[i]; return `<rect x="${a}" y="${b}" width="29" height="22" rx="3" fill="${f[i]}"/><text x="${a + 14.5}" y="${b + 14}" font-size="8" font-weight="800" text-anchor="middle" fill="${dark ? '#fff' : '#14213d'}">${x.toUpperCase()}</text>`; }).join('')}`, 'full');
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let sel = -1;
  let n = 2;
  function draw() {
    const { g } = t;
    const boss = t.seat >= 0 && g.boss[t.seat % 2] === t.seat;
    root.textContent = '';
    const head = add(root, 'div', 'teams');
    [0, 1].forEach((k) => {
      const d = add(head, 'div', `team ${KEY[k]}${g.k === k && !g.res ? ' turn' : ''}`);
      add(d, 'b', '', `${words.remaining(g, k)}`);
      const names = t.names.map((x, i) => (i % 2 === k && !g.out[i] ? `${x}${g.boss[k] === i ? ' (spymaster)' : ''}` : '')).filter(Boolean);
      add(d, 'span', '', names.join(', '));
    });
    const grid = add(root, 'div', 'grid5');
    const guessing = t.myTurn && !!g.clue;
    g.words.forEach((w, i) => {
      const seen = g.open[i] || boss || g.res;
      const b = picture(grid, '', `${w}${seen ? `, ${LABEL[g.key[i]]}` : ''}${g.open[i] ? ', turned over' : ''}`, guessing && !g.open[i] ? () => { sel = sel === i ? -1 : i; draw(); } : null, `word${seen ? ` ${KEY[g.key[i]]}` : ''}${g.open[i] ? ' open' : ''}${sel === i ? ' on' : ''}${g.last === i ? ' new' : ''}`);
      b.textContent = w;
    });
    if (guessing) {
      const bar = add(root, 'div', 'tools');
      if (g.clue.used) button(bar, 'Stop here', '', () => ctx.send({ stop: 1 }));
      button(bar, sel >= 0 ? `Turn over “${g.words[sel]}”` : 'Tap a word', 'main', () => { const m = { g: sel }; sel = -1; ctx.send(m); }, sel < 0);
    } else if (t.myTurn) {
      const f = add(root, 'form', 'panel clue');
      const l = add(f, 'label', 'field');
      add(l, 'span', '', 'Your clue, one word');
      const i = add(l, 'input');
      Object.assign(i, { maxLength: 20, autocomplete: 'off', autocapitalize: 'none' });
      const row = add(f, 'div', 'step');
      add(row, 'span', '', 'How many words does it fit?');
      button(row, '−', '', () => { n = Math.max(1, n - 1); num.textContent = n; }).setAttribute('aria-label', 'Fewer');
      const num = add(row, 'b', '', String(n));
      button(row, '+', '', () => { n = Math.min(9, n + 1); num.textContent = n; }).setAttribute('aria-label', 'More');
      const err = add(f, 'p', 'err');
      err.setAttribute('role', 'alert');
      const go = button(f, 'Give the clue', 'main wide');
      go.type = 'submit';
      f.onsubmit = (e) => {
        e.preventDefault();
        const w = i.value.trim();
        const bad = words.badClue(g, w);
        if (bad) { err.textContent = bad; i.focus(); return; }
        ctx.send({ w, c: n });
      };
    }
    if (boss && !g.res) add(root, 'p', 'quiet mid', 'Only spymasters see the colours. The black card is the bomb.');
    if (g.log.length) {
      const ul = add(root, 'ul', 'log');
      g.log.slice().reverse().forEach((x) => { const li = add(ul, 'li'); li.append(el('i', `pipdot ${KEY[x.k]}`)); li.append(document.createTextNode(`${x.w}, ${x.c}`)); });
    }
  }
  return {
    update(x) { t = x; sel = -1; draw(); },
    status({ g, seat, names, myTurn }) {
      if (g.res) return null;
      const master = names[g.boss[g.k]];
      if (!g.clue) return [myTurn ? 'Your turn to give a clue' : `${master} is thinking of a clue`, TEAM[g.k]];
      return [`Clue: ${g.clue.w}, ${g.clue.c}`, myTurn ? `Your team can guess ${g.left} more` : seat >= 0 && seat % 2 === g.k ? 'Your team is guessing. Say nothing' : `${TEAM[g.k]} is guessing`];
    },
  };
}
