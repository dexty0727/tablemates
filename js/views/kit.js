// Shared pieces for drawing boards.
export function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const spot = (x, y) => `translate(${x * 100}%, ${y * 100}%)`;

// A layer of pieces kept by key, so moving a piece slides the same element.
export class Pieces {
  constructor(board, w, h) {
    this.layer = el('div', 'layer');
    this.w = w;
    this.h = h;
    this.map = new Map();
    board.append(this.layer);
  }

  // items: { k, x, y, cls, html, path } in cell units; path is a list of [x, y] to walk along.
  sync(items) {
    const keep = new Set();
    for (const it of items) {
      keep.add(it.k);
      let e = this.map.get(it.k);
      const isNew = !e;
      if (isNew) {
        e = el('div');
        e.style.width = `${100 / this.w}%`;
        e.style.height = `${100 / this.h}%`;
        this.map.set(it.k, e);
        this.layer.append(e);
      }
      const cls = `piece ${it.cls || ''}`;
      if (e.className !== cls) e.className = cls;
      if (e._html !== it.html) {
        e._html = it.html;
        e.innerHTML = it.html || '';
      }
      const to = spot(it.x, it.y);
      if (e._to !== to) {
        const from = e._to;
        e._to = to;
        e.style.transform = to;
        if (!calm() && e.animate) {
          if (it.path && it.path.length > 1) {
            e.animate(it.path.map(([x, y]) => ({ transform: spot(x, y) })), { duration: Math.min(1400, 130 * it.path.length), easing: 'linear' });
          } else if (!isNew) {
            e.animate([{ transform: from }, { transform: to }], { duration: 220, delay: it.wait || 0, fill: 'backwards', easing: 'cubic-bezier(.3,.8,.4,1)' });
          } else if (it.from) {
            e.animate([{ transform: spot(it.from[0], it.from[1]) }, { transform: to }], { duration: 120 + 60 * Math.abs(it.y - it.from[1]), easing: 'cubic-bezier(.5,0,.9,.6)' });
          }
        }
      }
    }
    for (const [k, e] of this.map) {
      if (keep.has(k)) continue;
      this.map.delete(k);
      if (calm() || !e.animate) e.remove();
      else e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: 100, fill: 'both' }).onfinish = () => e.remove();
    }
  }
}

// Invisible buttons over the squares: finger targets, keyboard focus and screen reader labels.
export function buttons(board, rows, cols, onTap) {
  const g = el('div', 'layer taps');
  g.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  g.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
  const all = [];
  for (let i = 0; i < rows * cols; i++) {
    const b = el('button');
    b.type = 'button';
    b.onclick = () => onTap(i);
    all.push(b);
    g.append(b);
  }
  board.append(g);
  return all;
}

export function board(root, ratio = 1, cls = '') {
  const b = el('div', `board ${cls}`);
  b.style.paddingTop = `${ratio * 100}%`;
  root.append(b);
  return b;
}

export const svg = (w, h, body, cls = 'layer') => `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`;

export function checks(b, n, light, dark) {
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if ((r + c) % 2) d += `M${c} ${r}h1v1h-1z`;
  b.insertAdjacentHTML('afterbegin', svg(n, n, `<rect width="${n}" height="${n}" fill="${light}"/><path fill="${dark}" d="${d}"/>`));
}

const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export const face = (n) => svg(36, 36, `<rect x="1.5" y="1.5" width="33" height="33" rx="8" fill="#fff" stroke="#14213d" stroke-width="2"/>${(PIPS[n] || []).map((p) => `<circle cx="${9 + (p % 3) * 9}" cy="${9 + Math.floor(p / 3) * 9}" r="3.1" fill="#14213d"/>`).join('')}`, 'pips');

// The die plus its caption. Rolling shows a quick tumble, then the real number.
export class Die {
  constructor(root, onRoll) {
    this.box = el('div', 'dice');
    this.btn = el('button', 'die');
    this.btn.type = 'button';
    this.btn.onclick = onRoll;
    this.txt = el('p', 'dicetext');
    this.box.append(this.btn, this.txt);
    root.append(this.box);
    this.n = 0;
    this.show(6);
  }

  show(n) {
    this.btn.innerHTML = face(n);
  }

  update({ rolls, value, color, can, text }) {
    this.btn.disabled = !can;
    this.btn.style.setProperty('--c', color);
    this.btn.setAttribute('aria-label', can ? 'Roll the die' : `Die shows ${value || 'nothing yet'}`);
    this.txt.textContent = text;
    const rolled = rolls > this.n && this.n >= 0 && this.started;
    this.n = rolls;
    this.started = true;
    clearInterval(this.spin);
    if (!value) return;
    if (!rolled || calm()) {
      this.show(value);
      return;
    }
    let k = 0;
    this.btn.classList.remove('tumble');
    void this.btn.offsetWidth;
    this.btn.classList.add('tumble');
    this.spin = setInterval(() => {
      if (++k > 5) {
        clearInterval(this.spin);
        this.show(value);
      } else this.show(1 + Math.floor(Math.random() * 6));
    }, 60);
  }
}

// ---------- Helpers for the café games ----------
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const told = (text, names) => text.replace(/\{(\d+)\}/g, (_, i) => names[i]);
export function add(parent, tag, cls, text) {
  const e = el(tag, cls);
  if (text !== undefined) e.textContent = text;
  if (tag === 'button') e.type = 'button';
  parent.append(e);
  return e;
}
export function button(parent, text, cls, fn, off) {
  const b = add(parent, 'button', `btn ${cls || ''}`, text);
  b.onclick = fn;
  b.disabled = !!off;
  return b;
}
// A button drawn as a picture, with words for screen readers.
export function picture(parent, html, label, fn, cls = '') {
  const b = el('button', `pic ${cls}`, html);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  if (fn) b.onclick = fn;
  else b.disabled = true;
  parent.append(b);
  return b;
}
export function history(parent, log, names, n = 4) {
  const ul = add(parent, 'ul', 'log');
  log.slice(-n).reverse().forEach((t) => add(ul, 'li', '', told(t, names)));
}
// Makes an SVG shape act like a button.
export function press(node, label, fn) {
  node.setAttribute('role', 'button');
  node.setAttribute('tabindex', '0');
  node.setAttribute('aria-label', label);
  node.addEventListener('click', fn);
  node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } });
}
