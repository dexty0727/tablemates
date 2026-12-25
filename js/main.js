import { INVITE_BASE } from './config.js';
import { cleanCode, Net, newCode, showCode } from './net.js';
import { byId, canAct, GAMES, turnOf, waitsFor } from './rules/index.js';
import { Table } from './table.js';
import { demo, VIEWS } from './views/index.js';
import { el } from './views/kit.js';

const app = document.getElementById('app');
const native = window.TablematesApp || null;
const SAYS = ['Nice move', 'Oops!', 'Ha!', 'Hurry up!', 'So close', 'Good game'];
const SEATS = {
  chess: () => ['White', 'Black'],
  checkers: () => ['Red', 'Navy'],
  four: () => ['Red', 'Yellow'],
  reversi: () => ['Black', 'White'],
  ludo: (n) => (n === 2 ? ['Red', 'Yellow'] : ['Red', 'Green', 'Yellow', 'Blue']),
  dots: () => ['Red', 'Blue', 'Yellow', 'Green'],
  snakes: () => ['Red', 'Blue', 'Green', 'Purple'],
  gems: () => ['Red', 'Blue', 'Yellow', 'Green'],
  mosaic: () => ['Red', 'Blue', 'Yellow', 'Green'],
  towns: () => ['Red', 'Blue', 'Yellow', 'Black', 'Purple'],
  blocks: () => ['Red', 'Blue', 'Yellow', 'Green'],
  tycoon: () => ['Red', 'Blue', 'Yellow', 'Green', 'Purple', 'Black'],
};

const store = {
  get(k, d = null) { try { const v = localStorage.getItem(`tm:${k}`); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(`tm:${k}`, JSON.stringify(v)); } catch (e) { /* storage full or blocked: play on without saving */ } },
  del(k) { try { localStorage.removeItem(`tm:${k}`); } catch (e) { /* nothing to remove */ } },
};
let myId = store.get('id');
if (!myId) { myId = newCode(); store.set('id', myId); }
const myName = () => store.get('name', '');

const h = (tag, cls, text) => { const e = el(tag, cls); if (text !== undefined) e.textContent = text; return e; };
const btn = (text, cls, fn) => { const b = h('button', `btn ${cls || ''}`, text); b.type = 'button'; b.onclick = fn; return b; };
const players = (g) => (g.min === g.max ? `${g.min} players` : `${g.min} to ${g.max} players`);
const both = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const go = (hash) => { location.hash = hash; };

// ---------- Tables saved on this phone ----------
const tables = () => store.get('tables', []);
function remember(code, snap, local) {
  store.set(`t:${code}`, snap);
  store.set('tables', [{ code, local, at: Date.now() }, ...tables().filter((t) => t.code !== code)]);
}
function forget(code) {
  store.del(`t:${code}`);
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k.startsWith(`tm:s:${code}:`)) { localStorage.removeItem(k); i--; }
  }
  store.set('tables', tables().filter((t) => t.code !== code));
}

// ---------- Dialogs ----------
function sheet(fill) {
  const d = el('dialog');
  const close = () => { d.close(); };
  d.onclose = () => d.remove();
  d.onclick = (e) => { if (e.target === d) close(); };
  const body = el('div', 'stack');
  d.append(body);
  fill(body, close);
  document.body.append(d);
  d.showModal();
  return d;
}
function ask(title, text, yes, fn) {
  sheet((b, close) => {
    b.append(h('h2', '', title), h('p', '', text), btn(yes, 'main wide', () => { close(); fn(); }), btn('Cancel', 'wide', close));
  });
}
function nameField(label = 'Your name') {
  const l = h('label', 'field');
  l.append(h('span', '', label));
  const i = el('input');
  Object.assign(i, { value: myName(), maxLength: 16, autocomplete: 'nickname', placeholder: 'So friends know it’s you' });
  const err = h('p', 'err');
  err.hidden = true;
  l.append(i);
  return { nodes: [l, err], take() {
    const v = i.value.trim();
    if (!v) { err.textContent = 'Enter a name first'; err.hidden = false; i.focus(); return null; }
    store.set('name', v);
    return v;
  } };
}

// ---------- Invites ----------
function inviteUrl(code) {
  const web = /^https?:$/.test(location.protocol) && !native ? location.origin + location.pathname : INVITE_BASE;
  return web ? `${web}#/r/${code}` : `tablemates://r/${code}`;
}
async function invite(code, game) {
  const url = inviteUrl(code);
  const text = `Play ${byId(game).name} with me on Tablemates: ${url}${url.startsWith('http') ? '' : `\nOr open the app and enter ${showCode(code)}`}`;
  if (native) { native.share(text); return ''; }
  if (navigator.share) {
    try { await navigator.share({ text }); return ''; } catch (e) { if (e.name === 'AbortError') return ''; }
  }
  try { await navigator.clipboard.writeText(url); return 'Link copied'; } catch (e) { return url; }
}

// ---------- Host voice ----------
// The Android web view has no speech of its own, so the app offers it.
function speak(text) {
  if (text && !store.get('voice', false)) return;
  if (native && native.speak) { native.speak(text); return; }
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  if (!text) return;
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.92;
  u.pitch = 0.7;
  speechSynthesis.speak(u);
}

// ---------- Home ----------
function home() {
  document.title = 'Tablemates';
  const top = el('header', 'top');
  const who = h('button', 'who', myName() || 'Add your name');
  who.onclick = () => sheet((b, close) => {
    const f = nameField();
    b.append(h('h2', '', 'What should friends see?'), ...f.nodes, btn('Save', 'main wide', () => { if (f.take()) { close(); route(); } }));
  });
  top.append(h('h1', '', 'Tablemates'), who);

  const join = el('form', 'join');
  const input = el('input');
  Object.assign(input, { placeholder: 'Code or link from a friend', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false });
  input.setAttribute('aria-label', 'Code or link from a friend');
  const jb = h('button', 'btn main', 'Join');
  const err = h('p', 'err');
  err.hidden = true;
  err.setAttribute('role', 'alert');
  join.append(input, jb);
  join.onsubmit = (e) => {
    e.preventDefault();
    const code = cleanCode(input.value);
    if (code) go(`#/r/${code}`);
    else { err.textContent = 'That code isn’t right. It has 10 letters and numbers, like K7Q F9M 2XTD.'; err.hidden = false; join.after(err); }
  };
  app.append(top, join);

  const saved = tables().map((t) => {
    try { return { ...t, tb: new Table({ me: myId, name: '', net: t.local ? null : {}, snap: store.get(`t:${t.code}`) }) }; } catch (e) { return { ...t, tb: {} }; }
  }).filter((t) => t.tb.snap);
  // Unfinished games first in line; of the finished ones keep the last two, for a rematch.
  const over = saved.filter((t) => t.tb.eng && t.tb.eng.res);
  over.filter((t) => t.local).forEach((t) => forget(t.code));
  const list = saved.filter((t) => !over.includes(t) || (!t.local && over.filter((x) => !x.local).indexOf(t) < 2)).slice(0, 6);
  if (list.length) {
    const box = el('section', 'open');
    const ul = el('ul');
    list.forEach(({ code, local, tb }) => {
      const li = el('li');
      const b = h('button', 'go');
      const g = byId(tb.snap.game);
      const others = tb.snap.players.filter((p) => p.id !== myId).map((p) => p.name).join(', ');
      const state = !tb.eng ? 'Waiting for players' : tb.eng.res ? 'Finished' : local ? 'In progress' : tb.myTurn ? 'Your turn' : 'Waiting for their move';
      b.append(h('b', '', g.name), h('span', '', `${local ? 'Same phone' : others ? `With ${others}` : showCode(code)}. ${state}`));
      b.onclick = () => go(`#/${local ? 'l' : 'r'}/${code}`);
      const x = h('button', 'x', '×');
      x.setAttribute('aria-label', `Remove ${g.name} from this list`);
      x.onclick = () => ask(`Remove ${g.name}?`, local ? 'This deletes the saved game.' : 'It leaves this list only. You can come back with the link.', 'Remove', () => { forget(code); route(); });
      li.append(b, x);
      ul.append(li);
    });
    box.append(h('h2', '', 'Your tables'), ul);
    app.append(box);
  }

  [['Advanced', GAMES.filter((g) => g.adv)], ['Board game café', GAMES.filter((g) => g.cafe && !g.adv)], ['Classics', GAMES.filter((g) => !g.cafe)]].forEach(([title, games]) => {
    const part = el('section', 'part');
    const shelf = el('div', 'shelf');
    games.forEach((g) => {
      const t = el('button', 'tile');
      const lid = el('span', 'lid');
      const art = el('div');
      art.setAttribute('aria-hidden', 'true');
      lid.append(art);
      demo(art, g.id);
      t.append(lid, h('b', '', g.name), h('small', '', players(g)));
      t.onclick = () => pickGame(g);
      shelf.append(t);
    });
    part.append(h('h2', '', title), shelf);
    app.append(part);
  });
}

function pickGame(g) {
  sheet((b, close) => {
    const f = nameField();
    b.append(h('h2', '', g.name), h('p', '', g.about), ...f.nodes);
    b.append(btn('Invite friends with a link', 'main wide', () => {
      const name = f.take();
      if (!name) return;
      const code = newCode();
      remember(code, Table.fresh({ game: g.id, seed: newCode(), players: [{ id: myId, name, at: Date.now() }] }), false);
      close();
      go(`#/r/${code}`);
    }));
    if (g.hidden) {
      b.append(h('p', 'quiet', 'Everyone plays on their own phone, because hands are secret.'));
      return;
    }
    const local = (n) => {
      const code = newCode();
      const ps = Array.from({ length: n }, (_, i) => ({ id: `LOCAL0000${i}`, name: `P${i + 1}`, at: i + 1 }));
      remember(code, Table.fresh({ game: g.id, seed: newCode(), players: ps, on: true }), true);
      close();
      go(`#/l/${code}`);
    };
    if (g.max === 2) b.append(btn('Play on this phone', 'wide', () => local(2)));
    else {
      const seg = el('div', 'seg');
      for (let n = 2; n <= g.max; n++) seg.append(btn(`${n}`, '', () => local(n)));
      [...seg.children].forEach((x) => x.setAttribute('aria-label', `${x.textContent} players on this phone`));
      b.append(h('p', 'quiet', 'Or pass this phone around. How many players?'), seg);
    }
  });
}

// ---------- Table ----------
let room = null;

function openRoom(code, local) {
  const saved = store.get(`t:${code}`);
  if (local && !saved) { go('#/'); return; }
  const r = { code, local, view: null, viewKey: '', says: {}, stage: '', up: false, since: Date.now() };
  room = r;
  const alive = () => room === r;
  const net = local ? null : new Net(code, {
    onMessage: (m) => alive() && r.table.receive(m),
    onStatus: (up, now) => {
      if (!alive()) return;
      r.up = up;
      if (now) { r.table.hello(); if (r.table.snap && r.table.seat >= 0) r.table.share(); }
      draw();
    },
  });
  r.net = net;
  r.table = new Table({
    me: myId, name: myName(), snap: saved, net,
    onChange: () => alive() && draw(),
    onSave: (s) => { if (local || s.players.some((p) => p.id === myId)) remember(code, s, local); },
    onSay: (id, i) => {
      if (!alive() || !SAYS[i]) return;
      clearTimeout(r.says[id] && r.says[id].t);
      r.says[id] = { i, t: setTimeout(() => { delete r.says[id]; if (alive()) draw(); }, 3500) };
      draw();
    },
  });
  r.tick = setInterval(() => { r.table.hello('here'); draw(); }, 12000);
  r.close = () => {
    clearInterval(r.tick);
    clearTimeout(r.auto);
    if (net) { r.table.hello('bye'); setTimeout(() => net.close(), 300); }
  };
  draw();
  setTimeout(() => alive() && !r.table.snap && draw(), 8200);
}

const names = (r) => {
  const { snap } = r.table;
  if (r.local) return SEATS[snap.game](snap.players.length).slice(0, snap.players.length);
  return snap.players.map((p) => p.name);
};

function shell(r, stage, title) {
  if (r.stage === stage) return false;
  r.stage = stage;
  r.view = null;
  r.viewKey = '';
  app.textContent = '';
  const box = el('div', `room ${stage}`);
  const bar = el('header', 'bar');
  const back = el('button', 'back', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>');
  back.setAttribute('aria-label', 'All games');
  back.onclick = () => go('#/');
  r.title = h('h1', '', title);
  r.netEl = h('span', 'net');
  bar.append(back, r.title, r.netEl);
  box.append(bar);
  app.append(box);
  r.box = box;
  return true;
}

function status(r) {
  r.netEl.textContent = r.local ? 'Same phone' : r.up ? 'Online' : Date.now() - r.since < 5000 ? 'Connecting…' : 'Offline, retrying…';
  r.netEl.classList.toggle('off', !r.local && !r.up && Date.now() - r.since >= 5000);
  if (r.up) r.since = Date.now();
}

function getApp(r, card) {
  if (native || !/Android/.test(navigator.userAgent) || !location.protocol.startsWith('https')) return;
  const p = h('p', 'getapp', 'On Android: ');
  const a = h('a', '', 'Open in the app');
  a.href = `intent://r/${r.code}#Intent;scheme=tablemates;package=com.tablemates.app;S.browser_fallback_url=${encodeURIComponent(location.href)};end`;
  const d = h('a', '', 'Download the app');
  d.href = 'tablemates.apk';
  p.append(a, d);
  card.after(p);
}

function draw() {
  const r = room;
  const t = r.table;
  const s = t.snap;
  if (!s) {
    const late = Date.now() - r.since > 8000;
    if (shell(r, 'finding', 'Joining')) {
      r.msg = el('div', 'card stack');
      r.box.append(r.msg);
    }
    status(r);
    r.msg.textContent = '';
    if (t.newer) {
      const d = h('a', 'btn main wide', 'Get the latest app');
      d.href = `${INVITE_BASE}tablemates.apk`;
      r.msg.append(h('h2', '', 'This game needs a newer version'), h('p', '', 'Your friend picked a game that this version does not have yet. Update the app, then open the link again.'), d);
      return;
    }
    r.msg.append(h('h2', '', r.up && late ? 'No table here yet' : 'Finding the table…'), h('p', '', r.up && late ? 'Check the code with your friend, or ask them to open the app. This page will join as soon as the table appears.' : `Code ${showCode(r.code)}`));
    return;
  }
  const g = byId(s.game);
  if (!s.on && t.seat < 0) return drawInvite(r, g);
  if (!s.on) return drawLobby(r, g);
  drawGame(r, g);
}

function drawInvite(r, g) {
  const t = r.table;
  const key = `invite${t.full}`;
  if (shell(r, key, g.name)) {
    const c = el('div', 'card stack');
    if (t.full) c.append(h('h2', '', 'This table is full'), h('p', '', 'You can watch once the game starts.'), btn('Start your own', 'main', () => go('#/')));
    else {
      const f = nameField();
      c.append(h('h2', '', `${t.snap.players[0].name} invited you to ${g.name}`), h('p', '', g.about), ...f.nodes, btn('Take a seat', 'main wide', () => {
        const n = f.take();
        if (n) { t.name = n; t.join(); draw(); }
      }));
    }
    r.box.append(c);
    getApp(r, c);
  }
  status(r);
}

function drawLobby(r, g) {
  const t = r.table;
  const s = t.snap;
  if (shell(r, 'lobby', g.name)) {
    const c = el('div', 'card stack');
    const note = h('p', 'quiet');
    note.setAttribute('role', 'status');
    c.append(h('h2', '', g.max === 2 ? 'Invite a friend' : 'Invite your friends'),
      h('p', '', g.max === 2 ? 'The game starts as soon as they open the link.' : `Up to ${g.max} can play. Start when everyone is here.`),
      btn('Send the link', 'main wide', async () => { note.textContent = await invite(r.code, s.game); }), note);
    const code = el('p');
    code.append(h('span', 'quiet', 'Or read out this code'), h('b', 'code', showCode(r.code)));
    r.people = el('ul', 'people');
    r.start = btn('Start game', 'wide', () => t.begin());
    c.append(code, r.people, r.start);
    r.box.append(c);
    if (g.max > 2) {
      const f = el('div', 'foot');
      const b = h('button', '', 'Leave table');
      b.onclick = () => { t.quit(); forget(r.code); go('#/'); };
      f.append(b);
      r.box.append(f);
    }
  }
  status(r);
  const colors = g.colors({ n: g.max, q: g.id === 'ludo' ? (s.players.length <= 2 ? [0, 2, 1, 3] : [0, 1, 2, 3]) : [] });
  r.people.textContent = '';
  const rows = g.max > 6 ? Math.min(g.max, Math.max(g.min, s.players.length + 1)) : g.max;
  for (let i = 0; i < rows; i++) {
    const p = s.players[i];
    const li = h('li', p ? '' : 'empty');
    const dot = el('i');
    if (p) dot.style.background = colors[i];
    li.append(dot, document.createTextNode(p ? `${p.name}${p.id === myId ? ' (you)' : ''}${g.id === 'words' ? `, ${i % 2 ? 'blue' : 'red'}${i < 2 ? ' spymaster' : ' team'}` : ''}` : i < g.min ? 'Waiting for a friend' : 'Open seat'));
    r.people.append(li);
  }
  r.start.style.display = g.max > 2 ? '' : 'none';
  r.start.disabled = t.seat !== 0 || s.players.length < g.min;
  r.start.classList.toggle('main', !r.start.disabled);
  r.start.textContent = t.seat === 0 ? 'Start game' : `Waiting for ${s.players[0].name} to start`;
}

function drawGame(r, g) {
  const t = r.table;
  const { snap: s, eng } = t;
  if (shell(r, 'on', g.name)) {
    r.seats = el('div', 'seats');
    r.felt = el('div', 'felt');
    r.say = el('div', 'say');
    r.acts = el('div', 'acts');
    r.box.append(r.seats, r.felt, r.say, r.acts);
    if (!r.local) {
      const chat = el('div', 'chat');
      SAYS.forEach((x, i) => { const b = h('button', '', x); b.onclick = () => t.say(i); chat.append(b); });
      r.chat = chat;
      r.box.append(chat);
    }
    r.foot = el('div', 'foot');
    r.box.append(r.foot);
  }
  status(r);
  r.title.textContent = g.name;
  const who = names(r);
  const colors = g.colors(eng.g);
  const turn = turnOf(eng);
  const me = t.seat;
  if (r.chat) r.chat.style.display = me >= 0 && !g.seatless ? '' : 'none';

  // Seats
  r.seats.className = `seats${s.players.length > 2 ? ' many' : ''}${s.players.length > 4 ? ' crowd' : ''}`;
  r.seats.textContent = '';
  const pts = g.score ? g.score(eng.g) : [];
  s.players.forEach((p, i) => {
    const up = !eng.res && waitsFor(eng, i);
    const here = t.online(p.id);
    // Games that draw their own people only need this row for someone who is holding things up.
    if (g.seatless && (here || !up)) return;
    const gone = g.gone ? g.gone(eng.g, i) : '';
    const tag = gone || (g.tag ? g.tag(eng.g, i) : '');
    const c = h('div', `seat${up ? ' turn' : ''}${eng.out[i] || gone ? ' out' : ''}`);
    const dot = el('i');
    dot.style.background = colors[i];
    const tx = el('div');
    tx.append(h('b', '', !r.local && p.id === myId ? 'You' : who[i]));
    if (eng.out[i]) tx.append(h('small', '', 'Left the game'));
    else if (!here) tx.append(h('small', '', 'Away'));
    else if (tag) tx.append(h('small', '', tag));
    c.append(dot, tx);
    if (g.score) c.append(h('span', 'pts', String(pts[i])));
    if (!here && up && me >= 0 && !eng.out[me] && s.players.length > 2) {
      const b = h('button', 'rm', 'Remove');
      b.setAttribute('aria-label', `Take ${who[i]} out of the game`);
      b.onclick = () => ask(`Play on without ${who[i]}?`, 'They are away and the game is waiting for them. They can’t rejoin this round.', 'Play on', () => t.remove(i));
      c.append(b);
    }
    if (r.says[p.id]) c.append(h('span', 'bubble', SAYS[r.says[p.id].i]));
    r.seats.append(c);
  });

  // Board
  const key = `${s.game}/${s.round}`;
  if (r.viewKey !== key) {
    r.viewKey = key;
    r.felt.textContent = '';
    r.felt.className = 'felt';
    r.box.classList.toggle('tall', s.game === 'sea' || !!g.cafe);
    r.box.classList.toggle('free', !!g.cafe);
    r.box.classList.toggle('diced', s.game === 'ludo' || s.game === 'snakes');
    r.drawn = -1;
    r.view = VIEWS[s.game].create(r.felt, {
      send: (mv) => { if (t.move(mv) && navigator.vibrate) navigator.vibrate(12); },
      poke: () => { autoplay(r, true); draw(); },
      sheet,
      speak,
      voice: (on) => { if (on !== undefined) { store.set('voice', on); if (!on) speak(''); } return store.get('voice', false); },
      pick: (title, opts, fn) => sheet((b, close) => {
        const row = el('div', 'picks');
        opts.forEach((o) => { const x = el('button', '', o.html); x.setAttribute('aria-label', o.label); x.onclick = () => { close(); fn(o.value); }; row.append(x); });
        b.append(h('h2', '', title), row);
      }),
    });
  }
  const sk = `s:${r.code}:${s.round}`;
  const secret = { get: () => store.get(sk), set: (v) => store.set(sk, v) };
  // Presence changes redraw the seats often; only touch the board when a move was made.
  const mark = `${t.ver}/${eng.res ? 1 : 0}/${me}`;
  if (r.drawn !== mark) {
    const mineNow = t.myTurn && r.drawn !== -1 && !r.local && !r.wasMine;
    r.drawn = mark;
    r.wasMine = t.myTurn;
    r.view.update({ g: eng.g, seat: me, local: r.local, myTurn: t.myTurn, over: !!eng.res, colors, names: who, secret, rules: g });
    if (mineNow && navigator.vibrate) navigator.vibrate(30);
  }

  // Status
  const own = r.view.status && r.view.status({ g: eng.g, seat: me, names: who, myTurn: t.myTurn });
  let big;
  let small = '';
  if (eng.res) {
    const w = eng.res.winners;
    big = eng.res.title ? eng.res.title : !w.length ? 'It’s a draw' : eng.res.team ? (w.includes(me) ? 'Your team wins!' : `${eng.res.team} wins`) : !r.local && w.includes(me) ? (w.length > 1 ? 'You share the win' : 'You win!') : `${both(w.map((i) => who[i]))} ${w.length > 1 ? 'share the win' : 'wins'}`;
    small = eng.res.title && me >= 0 ? `${w.includes(me) ? 'You won' : 'You lost'}. ${eng.res.why}` : eng.res.why;
  } else if (own) {
    [big, small] = own;
    if (me < 0) small = small ? `${small}. You’re watching` : 'You’re watching';
  } else if (s.game === 'sea' && eng.g.phase === 'place' && me >= 0) {
    const sec = secret.get();
    big = sec && sec.ready ? `Waiting for ${who[1 - me]}’s fleet` : 'Place your fleet';
  } else {
    big = r.local ? `${who[turn]}’s turn` : t.myTurn ? 'Your turn' : `${who[turn]}’s turn`;
    if (t.myTurn || s.game === 'chess' || s.game === 'sea') small = g.note(eng.g);
    if (s.game === 'sea' && eng.g.phase === 'shoot' && !t.myTurn) small = '';
    if (me < 0) small = small ? `${small}. You’re watching` : 'You’re watching';
  }
  const line = `${big}|${small}`;
  if (r.line !== line || !r.say.firstChild) {
    r.line = line;
    r.say.textContent = '';
    r.say.append(h('b', '', big));
    if (small) r.say.append(h('span', '', small));
    document.getElementById('live').textContent = `${big}. ${small}`;
    document.title = t.myTurn && !r.local ? 'Your turn · Tablemates' : `${g.name} · Tablemates`;
  }

  // Actions
  const ak = eng.res ? 'over' : 'play';
  if (r.ak !== `${ak}${key}${me >= 0}`) {
    r.ak = `${ak}${key}${me >= 0}`;
    r.acts.textContent = '';
    r.foot.textContent = '';
    if (eng.res && (me >= 0 || r.local)) {
      r.acts.append(btn('Play again', 'main', () => t.again()), btn('Another game', '', () => sheet((b, close) => {
        const list = el('div', 'list');
        const n = s.players.length;
        GAMES.filter((x) => n >= x.min && n <= x.max && !(r.local && x.hidden)).forEach((x) => list.append(btn(x.name, '', () => { close(); t.again(x.id); })));
        b.append(h('h2', '', 'Play something else'), h('p', 'quiet', 'Same players, same link.'), list);
      })));
    } else if (!eng.res && me >= 0) {
      if (!r.local) {
        const inv = h('button', '', s.players.length > 1 ? 'Send link again' : 'Send link');
        inv.onclick = async () => { inv.textContent = (await invite(r.code, s.game)) || 'Send link again'; };
        r.foot.append(inv);
      }
      const q = h('button', '', r.local ? 'End game' : 'Leave game');
      q.onclick = () => (r.local
        ? ask('End this game?', 'It will be deleted from this phone.', 'End game', () => { forget(r.code); go('#/'); })
        : ask('Leave this game?', s.players.length > 2 ? 'The others can keep playing without you.' : 'This counts as giving up, so your friend wins.', 'Leave game', () => t.quit()));
      r.foot.append(q);
    }
  }
  autoplay(r);
}

// Moves the app makes for you: a forced Ludo token, or answering a shot at your own fleet.
function autoplay(r, force) {
  const t = r.table;
  // Redraws happen all the time; only a new move starts the clock again.
  if (!force && r.autoAt === t.ver) return;
  r.autoAt = t.ver;
  clearTimeout(r.auto);
  if (!t.eng || !t.eng.game.auto || !canAct(t.eng, t.seat)) return;
  const mv = () => t.eng.game.auto(t.eng.g, t.seat, store.get(`s:${r.code}:${t.snap.round}`));
  if (mv() === null) return;
  r.auto = setTimeout(() => {
    if (room !== r || !canAct(t.eng, t.seat)) return;
    const m = mv();
    if (m !== null) t.move(m);
  }, t.eng.game.autoDelay);
}

// ---------- Routing and app lifecycle ----------
function route() {
  document.querySelectorAll('dialog').forEach((d) => d.close());
  if (room) { room.close(); room = null; speak(''); }
  app.textContent = '';
  window.scrollTo(0, 0);
  const m = location.hash.match(/^#\/([rl])\/([^/?&]+)/);
  const code = m && cleanCode(m[2]);
  if (code) openRoom(code, m[1] === 'l');
  else home();
}
window.addEventListener('hashchange', route);
const wake = () => { if (room && room.net) { room.net.wake(); room.table.hello(); } };
document.addEventListener('visibilitychange', () => {
  if (!room || !room.net) return;
  if (document.hidden) room.table.hello('bye');
  else wake();
});
window.addEventListener('online', wake);

// The Android back button asks this first. False means there is nowhere left to go back to.
window.tablematesBack = () => {
  const d = document.querySelector('dialog');
  if (d) { d.close(); return true; }
  if (room) { go('#/'); return true; }
  return false;
};
window.tablematesWake = wake;
route();
