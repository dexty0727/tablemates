import { asked, COST, EDGE, HEX, PORTS, rate, RES, roadOk, stock, townOk, VERT, victims } from '../rules/harbour.js';
import { sum } from '../rules/util.js';
import { add, button, el, face, history, picture, press, svg } from './kit.js';

const LAND = ['#2f7d4a', '#c9603b', '#a5d46a', '#f2c63c', '#8b95a8', '#ead9a8'];
const CARD = {
  knight: ['Knight', 'Move the robber and take a card. Three knights earn 2 points.'],
  vp: ['Point', 'Worth 1 point. Stays secret until the game ends.'],
  roads: ['Two roads', 'Build two roads for free.'],
  plenty: ['Plenty', 'Take any two goods from the bank.'],
  mono: ['Monopoly', 'Take all of one good from everyone.'],
};
const ICON = [
  '<path d="M0-.8L.55 .1H.22L.6 .6H-.6L-.22 .1H-.55z" fill="#12502c"/><path d="M-.09 .6h.18v.25h-.18z" fill="#5b3a1e"/>',
  '<path d="M-.75-.35h.95v.4h-.95zM-.2 .12h.95v.4h-.95zM.28-.35h.47v.4H.28zM-.75 .12h.47v.4h-.47z" fill="#7d2f17"/>',
  '<path d="M-.6 .1a.3 .3 0 0 1 .1-.5 .35 .35 0 0 1 .6-.1 .32 .32 0 0 1 .5 .4 .3 .3 0 0 1-.2 .5h-.8a.3 .3 0 0 1-.2-.3z" fill="#fff" stroke="#51604a" stroke-width=".07"/><path d="M-.3 .4v.35M.2 .4v.35" stroke="#51604a" stroke-width=".12"/><circle cx=".62" cy="-.12" r=".17" fill="#51604a"/>',
  '<path d="M0 .8V-.2M0-.1q-.4-.1-.35-.5 .35 0 .35 .5 0-.5 .35-.5 .05 .4-.35 .5M0 .3q-.4-.1-.35-.5 .35 0 .35 .5 0-.5 .35-.5 .05 .4-.35 .5M0-.4q-.2-.2 0-.5 .2 .3 0 .5" fill="#fff3bf" stroke="#8a6200" stroke-width=".07"/>',
  '<path d="M-.75 .5L-.35-.35 0 .05 .3-.6 .8 .5z" fill="#4c566b"/><path d="M.3-.6L.12-.2 .3-.1 .47-.22zM-.35-.35L-.5-.03-.34 .06-.17-.13z" fill="#fff"/>',
  '<circle cx="-.2" cy=".1" r=".09" fill="#b79f61"/><circle cx=".25" cy="-.1" r=".07" fill="#b79f61"/><circle cx=".2" cy=".35" r=".08" fill="#b79f61"/>',
];
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const good = (r, n) => svg(44, 56, `<rect x="1" y="1" width="42" height="54" rx="7" fill="${LAND[r]}" stroke="#14213d" stroke-width="2"/><g transform="translate(22 20) scale(14)">${ICON[r]}</g>${n === undefined ? '' : `<circle cx="22" cy="42" r="10" fill="#fff"/><text x="22" y="47.500" font-size="16" font-weight="850" text-anchor="middle" fill="#14213d">${n}</text>`}`, '');
const hexPath = (h, k = 0.965) => `M${h.v.map((v) => `${h.x + (VERT[v].x - h.x) * k} ${h.y + (VERT[v].y - h.y) * k}`).join('L')}z`;

function island(g, colors) {
  let h = `<rect x="-5.400" y="-5.150" width="10.800" height="10.300" fill="#2f86b8"/><path d="${HEX.map((x) => hexPath(x, 1.12)).join('')}" fill="#f3e3b0"/>`;
  PORTS.forEach((e, i) => {
    const [a, b] = [VERT[EDGE[e].a], VERT[EDGE[e].b]];
    const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    const d = Math.hypot(mx, my);
    const [x, y] = [mx + (mx / d) * 0.62, my + (my / d) * 0.62];
    h += `<path d="M${a.x} ${a.y}L${x} ${y}L${b.x} ${b.y}" fill="none" stroke="#8a5a33" stroke-width=".09" stroke-dasharray=".14 .08"/><circle cx="${x}" cy="${y}" r=".46" fill="${g.ports[i] === 5 ? '#fff' : LAND[g.ports[i]]}" stroke="#14213d" stroke-width=".05"/>${g.ports[i] === 5 ? `<text x="${x}" y="${y + 0.13}" font-size=".4" font-weight="800" text-anchor="middle" fill="#14213d">3:1</text>` : `<g transform="translate(${x} ${y - 0.16}) scale(.23)">${ICON[g.ports[i]]}</g><text x="${x}" y="${y + 0.34}" font-size=".34" font-weight="800" text-anchor="middle" fill="#14213d" stroke="#fff" stroke-width=".06" paint-order="stroke">2:1</text>`}`;
  });
  HEX.forEach((x, i) => {
    h += `<path d="${hexPath(x)}" fill="${LAND[g.land[i]]}"/><g transform="translate(${x.x} ${x.y - 0.5}) scale(.36)">${ICON[g.land[i]]}</g>`;
    if (g.num[i]) h += `<circle cx="${x.x}" cy="${x.y + 0.26}" r=".4" fill="#fffaf0"${g.rolled === g.num[i] && g.rolled !== 7 ? ' stroke="#14213d" stroke-width=".09"' : ''}/><text x="${x.x}" y="${x.y + 0.36}" font-size=".44" font-weight="850" text-anchor="middle" fill="${g.num[i] === 6 || g.num[i] === 8 ? '#c4321c' : '#14213d'}">${g.num[i]}</text>${[...Array(6 - Math.abs(7 - g.num[i]))].map((_, k, a) => `<circle cx="${x.x + (k - (a.length - 1) / 2) * 0.1}" cy="${x.y + 0.52}" r=".035" fill="${g.num[i] === 6 || g.num[i] === 8 ? '#c4321c' : '#14213d'}"/>`).join('')}`;
    if (g.robber === i) h += `<g transform="translate(${x.x + 0.48} ${x.y + 0.1})"><path d="M-.2 .35q0-.45 .2-.5 .2 .05 .2 .5z" fill="#14213d" stroke="#fff" stroke-width=".05"/><circle cy="-.25" r=".15" fill="#14213d" stroke="#fff" stroke-width=".05"/></g>`;
  });
  g.road.forEach((p, e) => {
    if (p < 0) return;
    const [a, b] = [VERT[EDGE[e].a], VERT[EDGE[e].b]];
    const f = (k) => `${a.x + (b.x - a.x) * k} ${a.y + (b.y - a.y) * k}`;
    h += `<path d="M${f(0.2)}L${f(0.8)}" stroke="#14213d" stroke-width=".25" stroke-linecap="round"/><path d="M${f(0.2)}L${f(0.8)}" stroke="${colors[p]}" stroke-width=".15" stroke-linecap="round"/>`;
  });
  Object.keys(g.at).forEach((v) => {
    const b = g.at[v];
    h += `<path transform="translate(${VERT[v].x} ${VERT[v].y})" d="${b.city ? 'M-.32 .25V-.1H-.08V-.22L.12-.42 .32-.22V.25z' : 'M-.21 .2V-.06L0-.27 .21-.06V.2z'}" fill="${colors[b.p]}" stroke="#14213d" stroke-width=".07" stroke-linejoin="round"/>`;
  });
  return h;
}

export function demo(root) {
  const g = { land: [0, 2, 3, 4, 3, 1, 0, 2, 1, 5, 0, 4, 3, 2, 4, 1, 3, 0, 2], num: [5, 2, 6, 3, 8, 10, 9, 12, 11, 0, 4, 8, 10, 9, 4, 5, 6, 3, 11], ports: [5, 0, 5, 1, 2, 5, 3, 5, 4], robber: 9, rolled: 0, road: Array(72).fill(-1), at: {} };
  [[HEX[4].v[2], 0], [HEX[14].v[0], 1], [HEX[11].v[4], 2]].forEach(([v, p]) => { g.at[v] = { p, city: p === 1 }; VERT[v].e.slice(0, 2).forEach((e) => { g.road[e] = p; }); });
  root.innerHTML = `<svg class="full" viewBox="-3.300 -3.300 6.600 6.600" aria-hidden="true">${island(g, ['#ff6b57', '#2f6fed', '#fff'])}</svg>`;
}

export function create(root, ctx) {
  root.classList.add('cafe');
  let t = null;
  let mode = '';
  let lose = Array(5).fill(0);
  const has = (h, c) => c.every((v, i) => h[i] >= v);
  const price = (c) => c.map((v, i) => (v ? `${v} ${RES[i]}` : '')).filter(Boolean).join(', ');

  function trade() {
    const { g } = t;
    const h = g.hand[t.seat];
    ctx.sheet((b, close) => {
      const give = Array(5).fill(0);
      const want = Array(5).fill(0);
      add(b, 'h2', '', 'Trade');
      const table = add(b, 'div', 'trade');
      const foot = add(b, 'div', 'stack');
      const show = () => {
        table.textContent = '';
        ['You have', 'You give', 'You get'].forEach((x) => add(table, 'span', 'quiet', x));
        RES.forEach((r, i) => {
          table.append(el('div', 'goodrow', `${good(i, h[i])}<span>${r}</span>`));
          [[give, h[i], want], [want, 9, give]].forEach(([v, max, other], side) => {
            const s = add(table, 'div', 'stepper');
            const w = side ? 'get' : 'give';
            button(s, '−', '', () => { v[i]--; show(); }, !v[i]).setAttribute('aria-label', `${w} one less ${r}`);
            add(s, 'b', '', String(v[i]));
            button(s, '+', '', () => { v[i]++; show(); }, v[i] >= max || other[i] > 0).setAttribute('aria-label', `${w} one more ${r}`);
          });
        });
        foot.textContent = '';
        const [a, z] = [sum(give), sum(want)];
        button(foot, 'Offer to everyone', 'main wide', () => { close(); ctx.send({ k: 'offer', g: give, w: want }); }, !a || !z);
        const gi = give.findIndex(Boolean);
        const wi = want.findIndex(Boolean);
        const n = gi >= 0 ? rate(g, t.seat, gi) : 0;
        const fair = give.filter(Boolean).length === 1 && z === 1 && give[gi] === n && g.bank[wi] > 0;
        button(foot, fair ? `Swap with the bank, ${n} for 1` : `Bank rates: ${RES.map((r, i) => `${r} ${rate(g, t.seat, i)}`).join(', ')}`, 'wide small', () => { close(); ctx.send({ k: 'bank', g: gi, w: wi }); }, !fair);
      };
      show();
    });
  }
  function chooseGoods(title, many, fn) {
    ctx.sheet((b, close) => {
      const c = Array(5).fill(0);
      add(b, 'h2', '', title);
      const row = add(b, 'div', 'goods');
      const show = () => {
        row.textContent = '';
        RES.forEach((r, i) => picture(row, good(i, c[i] || undefined), r, () => {
          if (many === 1) { close(); fn(i); return; }
          c[i]++;
          if (sum(c) === many) { close(); fn(c); } else show();
        }));
      };
      show();
    });
  }
  function playCard(k) {
    ctx.sheet((b, close) => {
      add(b, 'h2', '', CARD[k][0]);
      add(b, 'p', '', CARD[k][1]);
      const mine = t.g.dev[t.seat].filter((c) => c.k === k);
      const ok = k !== 'vp' && t.myTurn && t.g.t === t.seat && ['main', 'roll'].includes(t.g.phase) && !t.g.played && mine.some((c) => !c.fresh);
      if (k !== 'vp' && !ok) add(b, 'p', 'quiet', t.g.played ? 'You already played a card this turn.' : mine.every((c) => c.fresh) ? 'You bought this just now. It can be played from your next turn.' : 'Play it on your turn.');
      if (ok) button(b, 'Play it', 'main wide', () => {
        close();
        if (k === 'plenty') chooseGoods('Take two goods', 2, (c) => ctx.send({ k, c }));
        else if (k === 'mono') chooseGoods('Which good do you want?', 1, (x) => ctx.send({ k, x }));
        else ctx.send({ k });
      });
      button(b, 'Close', 'wide', close);
    });
  }

  function draw() {
    const { g, seat, myTurn } = t;
    const act = myTurn && t.g.t === seat && !g.res;
    root.textContent = '';
    const box = add(root, 'div', 'island');
    const setup = g.phase === 'setup';
    const now = !act ? '' : setup ? (g.spot < 0 ? 'town' : 'road') : g.phase === 'rob' ? 'rob' : g.phase === 'main' ? (g.free ? 'road' : mode) : '';
    let marks = '';
    if (now === 'town') VERT.forEach((v, i) => { if (townOk(g, i, seat, setup)) marks += `<g class="spot" data-k="v" data-i="${i}"><circle cx="${v.x}" cy="${v.y}" r=".42" fill="transparent"/><circle cx="${v.x}" cy="${v.y}" r=".2" fill="#fff" stroke="#14213d" stroke-width=".06"/></g>`; });
    if (now === 'city') Object.keys(g.at).forEach((i) => { if (g.at[i].p === seat && !g.at[i].city) marks += `<g class="spot" data-k="c" data-i="${i}"><circle cx="${VERT[i].x}" cy="${VERT[i].y}" r=".45" fill="#ffc62e" fill-opacity=".4" stroke="#14213d" stroke-width=".07"/></g>`; });
    if (now === 'road') EDGE.forEach((e, i) => { if (roadOk(g, i, seat)) marks += `<g class="spot" data-k="e" data-i="${i}"><path d="M${VERT[e.a].x} ${VERT[e.a].y}L${VERT[e.b].x} ${VERT[e.b].y}" stroke="transparent" stroke-width=".55"/><path d="M${VERT[e.a].x * 0.75 + VERT[e.b].x * 0.25} ${VERT[e.a].y * 0.75 + VERT[e.b].y * 0.25}L${VERT[e.a].x * 0.25 + VERT[e.b].x * 0.75} ${VERT[e.a].y * 0.25 + VERT[e.b].y * 0.75}" stroke="#14213d" stroke-width=".26" stroke-linecap="round"/><path d="M${VERT[e.a].x * 0.75 + VERT[e.b].x * 0.25} ${VERT[e.a].y * 0.75 + VERT[e.b].y * 0.25}L${VERT[e.a].x * 0.25 + VERT[e.b].x * 0.75} ${VERT[e.a].y * 0.25 + VERT[e.b].y * 0.75}" stroke="#fff" stroke-width=".16" stroke-linecap="round"/></g>`; });
    if (now === 'rob') HEX.forEach((x, i) => { if (i !== g.robber) marks += `<path class="spot" data-k="h" data-i="${i}" d="${hexPath(x, 0.9)}" fill="#fff" fill-opacity=".25" stroke="#fff" stroke-width=".06"/>`; });
    box.innerHTML = `<svg viewBox="-5.400 -5.150 10.800 10.300">${island(g, t.colors)}${marks}</svg>`;
    box.querySelectorAll('.spot').forEach((s) => {
      const i = Number(s.dataset.i);
      const k = s.dataset.k;
      const near = (v) => VERT[v].hex.map((x) => (g.land[x] === 5 ? 'desert' : `${RES[g.land[x]]} ${g.num[x]}`)).join(', ');
      press(s, k === 'v' ? `Town by ${near(i)}` : k === 'c' ? `City by ${near(i)}` : k === 'e' ? `Road between ${near(EDGE[i].a)} and ${near(EDGE[i].b)}` : `Robber to ${g.land[i] === 5 ? 'desert' : `${RES[g.land[i]]} ${g.num[i]}`}`, () => {
        if (k === 'v') { mode = ''; ctx.send({ k: 'town', v: i }); }
        if (k === 'c') { mode = ''; ctx.send({ k: 'city', v: i }); }
        if (k === 'e') { mode = ''; ctx.send({ k: 'road', e: i }); }
        if (k === 'h') {
          const v = victims(g, i);
          if (v.length < 2) ctx.send({ k: 'rob', h: i, from: v.length ? v[0] : -1 });
          else ctx.sheet((b, close) => { add(b, 'h2', '', 'Take a card from'); v.forEach((p) => button(b, `${t.names[p]}, ${sum(g.hand[p])} cards`, 'wide', () => { close(); ctx.send({ k: 'rob', h: i, from: p }); })); });
        }
      });
    });

    if (g.dice) box.append(el('div', 'pair', face(g.dice[0]) + face(g.dice[1])));

    if (g.offer && !g.res) {
      const o = add(root, 'div', 'panel offer');
      const mineNow = seat === g.t;
      add(o, 'p', '', mineNow ? `You offered ${price(g.offer.g)} for ${price(g.offer.w)}. Waiting for an answer.` : `${t.names[g.t]} gives ${price(g.offer.g)} and wants ${price(g.offer.w)}.`);
      const row = add(o, 'div', 'tools');
      if (mineNow) button(row, 'Take back the offer', '', () => ctx.send({ k: 'close' }));
      else if (seat >= 0 && asked(g, seat)) {
        button(row, 'No thanks', '', () => ctx.send({ k: 'no', p: seat }));
        button(row, has(g.hand[seat], g.offer.w) ? 'Accept' : 'You don’t have that', 'main', () => ctx.send({ k: 'yes', p: seat }), !has(g.hand[seat], g.offer.w));
      }
    }
    if (g.last && g.last.stole !== undefined && (seat === g.last.by || seat === g.last.from)) add(root, 'p', 'tip', seat === g.last.by ? `You took 1 ${RES[g.last.stole]} from ${t.names[g.last.from]}` : `${t.names[g.last.by]} took 1 ${RES[g.last.stole]} from you`);

    if (seat >= 0) {
      const h = g.hand[seat];
      const dis = myTurn && g.phase === 'discard' && g.owe[0][0] === seat;
      const owe = dis ? g.owe[0][1] : 0;
      const row = add(root, 'div', 'goods');
      h.forEach((n, i) => picture(row, good(i, n - lose[i]), `${n} ${RES[i]}`, dis && n > lose[i] && sum(lose) < owe ? () => { lose[i]++; draw(); } : null, n ? '' : 'none'));
      if (dis) {
        const bar = add(root, 'div', 'tools');
        button(bar, 'Start over', '', () => { lose.fill(0); draw(); }, !sum(lose));
        button(bar, `Give up ${sum(lose)} of ${owe}`, 'main', () => { const c = lose.slice(); lose.fill(0); ctx.send({ k: 'lose', c }); }, sum(lose) !== owe);
      }
      if (act && g.phase === 'roll') button(root, 'Roll the dice', 'main wide', () => ctx.send({ k: 'roll' }));
      if (act && g.phase === 'main' && !g.free) {
        const left = stock(g, seat);
        const bar = add(root, 'div', 'build');
        const make = (k, label, off) => { const b = el('button', 'btn', `<b>${label}</b><small>${price(COST[k])}</small>`); b.type = 'button'; b.disabled = off || !has(h, COST[k]); b.setAttribute('aria-pressed', mode === k); b.onclick = () => { if (k === 'card') { ctx.send({ k }); return; } mode = mode === k ? '' : k; draw(); }; bar.append(b); };
        make('road', 'Road', !left.road || !EDGE.some((_, e) => roadOk(g, e, seat)));
        make('town', 'Town', !left.town || !VERT.some((_, v) => townOk(g, v, seat)));
        make('city', 'City', !left.city || !Object.values(g.at).some((b) => b.p === seat && !b.city));
        make('card', 'Card', !g.deck.length);
        if (mode) add(root, 'p', 'tip', `Tap a marked place for your ${mode}`);
        const end = add(root, 'div', 'tools');
        button(end, 'Trade', '', trade, !sum(h) || !!g.offer);
        button(end, 'End turn', 'main', () => { mode = ''; ctx.send({ k: 'end' }); });
      }
      if (g.dev[seat].length) {
        add(root, 'h3', '', 'Your cards');
        const row2 = add(root, 'div', 'acts');
        const kinds = {};
        g.dev[seat].forEach((c) => { kinds[c.k] = (kinds[c.k] || 0) + 1; });
        Object.keys(kinds).forEach((k) => button(row2, `${CARD[k][0]}${kinds[k] > 1 ? ` ×${kinds[k]}` : ''}`, '', () => playCard(k)));
      }
    }
    const f = add(root, 'div', 'folk');
    t.names.forEach((x, p) => { if (!g.out[p]) add(f, 'p', '', `${x}: ${sum(g.hand[p])} goods, ${many(g.dev[p].length, 'card')}, ${many(g.knights[p], 'knight')}${g.armyBy === p ? ' (largest army +2)' : ''}, road ${g.len[p]}${g.longBy === p ? ' (longest +2)' : ''}`); });
    history(root, g.log, t.names, 5);
  }
  return {
    update(x) { t = x; lose = Array(5).fill(0); if (!t.myTurn) mode = ''; draw(); },
    status({ g, seat, names, myTurn }) {
      if (g.res) return null;
      if (g.offer && seat >= 0 && asked(g, seat)) return [`${names[g.t]} offers a trade`, 'Answer below'];
      if (g.phase === 'discard') { const p = g.owe[0][0]; return p === seat ? ['Too many goods', `Give up ${g.owe[0][1]}`] : [`${names[p]} is giving up goods`, 'A seven was rolled']; }
      return myTurn ? null : [`${names[g.t]}’s turn`, ''];
    },
  };
}
