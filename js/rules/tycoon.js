import { die, fail, pass, range, shuffle, sum } from './util.js';

export const GROUPS = ['#8a5a33', '#6fb7e9', '#e0559a', '#f0872a', '#d8362a', '#f2c318', '#1f9a5f', '#2b4fd0'];
const city = (name, price, g) => ({ k: 'city', name, price, g, cost: 50 * (1 + Math.floor(g / 2)), rent: [1, 5, 13, 30, 40, 50].map((x) => x * Math.round(price * 0.08)) });
const air = (name) => ({ k: 'air', name, price: 200 });
const works = (name) => ({ k: 'util', name, price: 150 });
export const CELLS = [
  { k: 'start', name: 'Start' }, city('Kathmandu', 60, 0), { k: 'luck', name: 'Telegram' }, city('Colombo', 60, 0), air('North Airport'), city('Nairobi', 100, 1), { k: 'tax', name: 'Income tax', price: 150 }, city('Lagos', 120, 1),
  { k: 'jail', name: 'Customs' }, city('Hanoi', 140, 2), works('Power company'), city('Manila', 160, 2), air('East Airport'), city('Cairo', 180, 3), { k: 'luck', name: 'Telegram' }, city('Istanbul', 200, 3),
  { k: 'fest', name: 'Festival' }, city('Mumbai', 220, 4), city('Bengaluru', 240, 4), air('South Airport'), city('Mexico City', 260, 5), works('Water company'), city('São Paulo', 280, 5), { k: 'luck', name: 'Telegram' },
  { k: 'go', name: 'Held at customs' }, city('Singapore', 300, 6), city('Dubai', 320, 6), air('West Airport'), city('Paris', 350, 7), { k: 'tax', name: 'Luxury tax', price: 100 }, city('Tokyo', 380, 7), city('New York', 420, 7),
];
export const ROUNDS = 25;
const FINE = 50;
const LUCK = [
  { text: 'Your street food stall went viral. Collect 150.', cash: 150 },
  { text: 'The bank made a mistake in your favour. Collect 200.', cash: 200 },
  { text: 'You won a quiz show. Collect 100.', cash: 100 },
  { text: 'Phone screen cracked. Pay 50.', cash: -50 },
  { text: 'Your cousin’s wedding. Pay 100 for gifts.', cash: -100 },
  { text: 'It’s your birthday. Every player gives you 25.', each: 25 },
  { text: 'You lost the bet. Pay every player 25.', each: -25 },
  { text: 'Night flight. Go to Start and collect 200.', to: 0 },
  { text: 'A film shoot in Mumbai. Go there now.', to: 17 },
  { text: 'New Year in New York. Go there now.', to: 31 },
  { text: 'Missed your stop. Go back 3 spaces.', back: 3 },
  { text: 'Your bag looks suspicious. Go to customs.', jail: 1 },
  { text: 'A diplomatic pass. Keep it to leave customs for free.', pass: 1 },
  { text: 'Repairs. Pay 30 for every house you own.', fix: 30 },
];
export const isLand = (i) => CELLS[i] && CELLS[i].price && CELLS[i].k !== 'tax';
export const group = (i) => range(32).filter((j) => (CELLS[i].k === 'city' ? CELLS[j].g === CELLS[i].g && CELLS[j].k === 'city' : CELLS[j].k === CELLS[i].k));
export const hasGroup = (s, i) => s.own[i] >= 0 && group(i).every((j) => s.own[j] === s.own[i]);

export function rent(s, i, roll) {
  const c = CELLS[i];
  const p = s.own[i];
  if (p < 0 || s.mort[i]) return 0;
  const many = group(i).filter((j) => s.own[j] === p).length;
  if (c.k === 'air') return 25 * 2 ** (many - 1);
  if (c.k === 'util') return roll * (many > 1 ? 10 : 4);
  return s.lvl[i] ? c.rent[s.lvl[i]] : c.rent[0] * (hasGroup(s, i) ? 2 : 1);
}
export const worth = (s, p) => s.cash[p] + sum(range(32).filter((i) => s.own[i] === p).map((i) => (s.mort[i] ? CELLS[i].price / 2 : CELLS[i].price) + s.lvl[i] * (CELLS[i].cost || 0)));
// What a player could raise by selling houses and mortgaging everything.
export const raise = (s, p) => sum(range(32).filter((i) => s.own[i] === p).map((i) => (s.mort[i] ? 0 : CELLS[i].price / 2) + s.lvl[i] * ((CELLS[i].cost || 0) / 2)));

const calm = (s) => ['roll', 'act', 'debt'].includes(s.phase) && !s.offer;
export const canUp = (s, i) => calm(s) && s.phase !== 'debt' && isLand(i) && CELLS[i].k === 'city' && s.own[i] === s.t && hasGroup(s, i) && s.lvl[i] < 5 && s.cash[s.t] >= CELLS[i].cost && group(i).every((j) => !s.mort[j] && s.lvl[j] >= s.lvl[i]);
export const canDown = (s, i) => calm(s) && isLand(i) && s.own[i] === s.t && s.lvl[i] > 0 && group(i).every((j) => s.lvl[j] <= s.lvl[i]);
export const canMort = (s, i) => calm(s) && isLand(i) && s.own[i] === s.t && !s.mort[i] && (CELLS[i].k !== 'city' || group(i).every((j) => !s.lvl[j]));
export const lift = (i) => Math.round(CELLS[i].price * 0.55);
export const canLift = (s, i) => calm(s) && s.phase !== 'debt' && isLand(i) && s.own[i] === s.t && s.mort[i] && s.cash[s.t] >= lift(i);
export const canSwap = (s, i) => isLand(i) && s.own[i] >= 0 && (CELLS[i].k !== 'city' || group(i).every((j) => !s.lvl[j]));

const say = (s, t) => { s.log.push(t); if (s.log.length > 40) s.log.shift(); };
const live = (s) => range(s.n).filter((p) => !s.out[p]);

function owe(s, to, amt, why) {
  const p = s.t;
  if (!amt) return;
  say(s, `{${p}} pays ${amt}${to >= 0 ? ` to {${to}}` : ''}${why ? ` ${why}` : ''}`);
  if (s.cash[p] >= amt) { s.cash[p] -= amt; if (to >= 0) s.cash[to] += amt; else s.pot += amt; return; }
  s.debt = { to, amt };
  s.phase = 'debt';
}
function hold(s) {
  const p = s.t;
  s.pos[p] = 8;
  s.jail[p] = 1;
  s.again = false;
  s.phase = 'act';
  say(s, `{${p}} is held at customs`);
}
function moveTo(s, to, bonus) {
  const p = s.t;
  if (bonus && to < s.pos[p]) { s.cash[p] += 200; say(s, `{${p}} passed Start and got 200`); }
  s.pos[p] = to;
  land(s);
}
function land(s) {
  const p = s.t;
  const i = s.pos[p];
  const c = CELLS[i];
  s.phase = 'act';
  if (c.k === 'go') { hold(s); return; }
  if (c.k === 'tax') { owe(s, -1, c.price, `for ${c.name.toLowerCase()}`); return; }
  if (c.k === 'fest') { if (s.pot) { say(s, `{${p}} won the festival pot of ${s.pot}`); s.cash[p] += s.pot; s.pot = 0; } return; }
  if (c.k === 'luck') {
    if (!s.luck.length) s.luck = shuffle(range(LUCK.length), `${s.seed}/luck${++s.mix}`);
    s.card = s.luck.pop();
    const l = LUCK[s.card];
    say(s, `{${p}} got a telegram: ${l.text}`);
    if (l.cash > 0) s.cash[p] += l.cash;
    else if (l.cash) owe(s, -1, -l.cash, '');
    else if (l.each > 0) live(s).forEach((q) => { if (q !== p) { const x = Math.min(l.each, s.cash[q]); s.cash[q] -= x; s.cash[p] += x; } });
    else if (l.each) live(s).forEach((q) => { if (q !== p) { const x = Math.min(-l.each, s.cash[p]); s.cash[p] -= x; s.cash[q] += x; } });
    else if (l.to !== undefined) moveTo(s, l.to, true);
    else if (l.back) moveTo(s, (i + 32 - l.back) % 32, false);
    else if (l.jail) hold(s);
    else if (l.pass) s.free[p]++;
    else if (l.fix) owe(s, -1, l.fix * sum(range(32).filter((j) => s.own[j] === p).map((j) => s.lvl[j])), 'for repairs');
    return;
  }
  if (!isLand(i)) return;
  if (s.own[i] < 0) { if (s.cash[p] >= c.price) s.phase = 'buy'; return; }
  if (s.own[i] !== p) owe(s, s.own[i], rent(s, i, s.dice[0] + s.dice[1]), `for ${c.name}`);
}
function finish(s) {
  const l = live(s);
  const w = l.map((p) => worth(s, p));
  const top = Math.max(...w);
  s.phase = 'end';
  s.res = { winners: l.filter((_, i) => w[i] === top), why: l.length === 1 ? 'Everyone else went bust' : `Worth ${top} after ${ROUNDS} rounds` };
}
function nextTurn(s) {
  s.again = false;
  s.doubles = 0;
  s.debt = null;
  s.offer = null;
  if (pass(s) && ++s.round > ROUNDS) { finish(s); return; }
  s.phase = 'roll';
}
function leave(s, p, to) {
  range(32).forEach((i) => {
    if (s.own[i] !== p) return;
    if (to >= 0) { s.cash[to] += s.lvl[i] * ((CELLS[i].cost || 0) / 2); s.own[i] = to; } else { s.own[i] = -1; s.mort[i] = false; }
    s.lvl[i] = 0;
  });
  if (to >= 0) s.cash[to] += Math.max(0, s.cash[p]);
  s.cash[p] = 0;
  s.out[p] = true;
  if (live(s).length === 1) { finish(s); return; }
  if (s.offer && s.offer.to === p) s.offer = null;
  if (s.t === p) nextTurn(s);
}

export default {
  id: 'tycoon',
  name: 'World Tycoon',
  min: 2,
  max: 6,
  cafe: true,
  adv: true,
  about: 'Buy cities, collect rent, build houses and trade. The app is the banker. Bankrupt everyone, or be the richest after 25 rounds.',
  init: (n, seed) => ({ n, seed, t: 0, round: 1, rolls: 0, dice: null, phase: 'roll', again: false, doubles: 0, out: Array(n).fill(false), cash: Array(n).fill(1500), pos: Array(n).fill(0), jail: Array(n).fill(0), free: Array(n).fill(0), own: Array(32).fill(-1), lvl: Array(32).fill(0), mort: Array(32).fill(false), pot: 0, luck: [], mix: 0, card: -1, debt: null, offer: null, log: [], res: null }),
  turn: (s) => (s.offer ? s.offer.to : s.t),
  can: (s, p) => !s.res && !s.out[p] && (p === s.t || (!!s.offer && p === s.offer.to)),
  wait: (s, p) => p === (s.offer ? s.offer.to : s.t),
  tag: (s, p) => (s.jail[p] ? 'Held' : ''),
  gone: (s, p) => (s.out[p] ? 'Bankrupt' : ''),
  legal(s) {
    if (s.offer) return [{ k: 'yes' }, { k: 'no' }].filter((m) => m.k === 'no' || this.fair(s, s.offer));
    const p = s.t;
    const out = [];
    if (s.phase === 'buy') return [{ k: 'buy' }, { k: 'skip' }];
    if (s.phase === 'debt') { if (s.cash[p] >= s.debt.amt) return [{ k: 'pay' }]; if (raise(s, p) + s.cash[p] < s.debt.amt) return [{ k: 'broke' }]; }
    if (s.phase === 'roll' || (s.phase === 'act' && s.again)) out.push({ k: 'roll' });
    if (s.phase === 'roll' && s.jail[p] && (s.free[p] || s.cash[p] >= FINE)) out.push({ k: 'bail' });
    if (s.phase === 'act' && !s.again) out.push({ k: 'end' });
    range(32).forEach((i) => {
      if (canUp(s, i)) out.push({ k: 'up', i });
      if (s.phase === 'debt' && canDown(s, i)) out.push({ k: 'down', i });
      if (s.phase === 'debt' && canMort(s, i)) out.push({ k: 'mort', i });
      if (canLift(s, i)) out.push({ k: 'lift', i });
    });
    return out;
  },
  // Can both sides still give what the offer says?
  fair(s, o) {
    const side = (p, x) => s.cash[p] >= x.m && x.c.every((i) => canSwap(s, i) && s.own[i] === p);
    return side(s.t, o.give) && side(o.to, o.want);
  },
  apply(s, m) {
    if (!m || typeof m !== 'object') fail('not a move');
    const p = s.t;
    if (s.offer) {
      const o = s.offer;
      if (m.k === 'yes') {
        if (!this.fair(s, o)) fail('that trade is no longer possible');
        s.cash[p] += o.want.m - o.give.m;
        s.cash[o.to] += o.give.m - o.want.m;
        o.give.c.forEach((i) => { s.own[i] = o.to; });
        o.want.c.forEach((i) => { s.own[i] = p; });
        const list = (x) => [...x.c.map((i) => CELLS[i].name), ...(x.m ? [x.m] : [])].join(', ') || 'nothing';
        say(s, `{${p}} gave {${o.to}} ${list(o.give)} for ${list(o.want)}`);
      } else if (m.k === 'no') say(s, `{${o.to}} said no to {${p}}’s offer`);
      else if (m.k !== 'close') fail('answer the offer first');
      s.offer = null;
      return;
    }
    const at = s.pos[p];
    const i = m.i;
    if (m.k === 'up') { if (!canUp(s, i)) fail('cannot build there'); s.cash[p] -= CELLS[i].cost; s.lvl[i]++; say(s, `{${p}} built ${s.lvl[i] === 5 ? 'a hotel' : 'a house'} in ${CELLS[i].name}`); return; }
    if (m.k === 'down') { if (!canDown(s, i)) fail('cannot sell that'); s.cash[p] += CELLS[i].cost / 2; s.lvl[i]--; say(s, `{${p}} sold a house in ${CELLS[i].name}`); return; }
    if (m.k === 'mort') { if (!canMort(s, i)) fail('cannot mortgage that'); s.cash[p] += CELLS[i].price / 2; s.mort[i] = true; say(s, `{${p}} mortgaged ${CELLS[i].name}`); return; }
    if (m.k === 'lift') { if (!canLift(s, i)) fail('cannot buy that back'); s.cash[p] -= lift(i); s.mort[i] = false; say(s, `{${p}} paid off ${CELLS[i].name}`); return; }
    if (m.k === 'offer') {
      const okSide = (x) => x && Number.isInteger(x.m) && x.m >= 0 && Array.isArray(x.c) && new Set(x.c).size === x.c.length && x.c.every(Number.isInteger);
      if (!calm(s) || !Number.isInteger(m.to) || m.to < 0 || m.to >= s.n || m.to === p || s.out[m.to] || !okSide(m.give) || !okSide(m.want)) fail('not a proper offer');
      const o = { to: m.to, give: { m: m.give.m, c: m.give.c.slice() }, want: { m: m.want.m, c: m.want.c.slice() } };
      if (!this.fair(s, o) || !(o.give.m + o.give.c.length + o.want.m + o.want.c.length)) fail('that trade is not possible');
      s.offer = o;
      return;
    }
    if (s.phase === 'buy') {
      if (m.k === 'buy') { s.cash[p] -= CELLS[at].price; s.own[at] = p; say(s, `{${p}} bought ${CELLS[at].name} for ${CELLS[at].price}`); } else if (m.k !== 'skip') fail('buy it or leave it');
      s.phase = 'act';
      return;
    }
    if (s.phase === 'debt') {
      const d = s.debt;
      if (m.k === 'pay') {
        if (s.cash[p] < d.amt) fail('not enough cash yet');
        s.cash[p] -= d.amt;
        if (d.to >= 0) s.cash[d.to] += d.amt; else s.pot += d.amt;
        s.debt = null;
        s.phase = 'act';
      } else if (m.k === 'broke') { say(s, `{${p}} went bankrupt`); leave(s, p, d.to); } else fail('pay what you owe');
      return;
    }
    if (m.k === 'bail') {
      if (s.phase !== 'roll' || !s.jail[p]) fail('you are not held');
      if (s.free[p]) s.free[p]--; else if (s.cash[p] >= FINE) { s.cash[p] -= FINE; s.pot += FINE; } else fail('not enough cash');
      s.jail[p] = 0;
      return;
    }
    if (m.k === 'roll') {
      if (s.phase !== 'roll' && !(s.phase === 'act' && s.again)) fail('you already rolled');
      s.dice = [die(s.seed, s.rolls * 2), die(s.seed, s.rolls * 2 + 1)];
      s.rolls++;
      s.card = -1;
      const twin = s.dice[0] === s.dice[1];
      const go = s.dice[0] + s.dice[1];
      s.again = false;
      if (s.jail[p]) {
        if (!twin && s.jail[p] < 3) { s.jail[p]++; s.phase = 'act'; say(s, `{${p}} rolled ${go} and stays at customs`); return; }
        s.jail[p] = 0;
        say(s, `{${p}} rolled ${go} and leaves customs`);
        moveTo(s, (at + go) % 32, true);
        return;
      }
      s.doubles = twin ? s.doubles + 1 : 0;
      if (s.doubles === 3) { say(s, `{${p}} rolled three doubles`); hold(s); return; }
      s.again = twin;
      say(s, `{${p}} rolled ${go}${twin ? ', a double' : ''}`);
      moveTo(s, (at + go) % 32, true);
      return;
    }
    if (m.k === 'end' && s.phase === 'act' && !s.again) { nextTurn(s); return; }
    fail('not now');
  },
  drop(s, p) { if (!s.out[p]) { say(s, `{${p}} left. Their cities are for sale again`); leave(s, p, -1); } },
  result: (s) => s.res,
  note: (s) => (s.offer ? 'Answer the offer' : s.phase === 'buy' ? 'Buy it, or leave it' : s.phase === 'debt' ? `Raise ${s.debt.amt} to pay` : s.phase === 'roll' ? `Round ${s.round} of ${ROUNDS}. Roll the dice` : s.again ? 'A double. Roll again' : 'Build, trade or end your turn'),
  score: (s) => s.cash.slice(),
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b', '#9150c8', '#2b2f45'].slice(0, s.n),
};
