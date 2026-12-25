import { canRead, channel, choices, isBad, living, ROLES, traitors, TWISTS } from '../rules/mafia.js';
import { range } from '../rules/util.js';
import { add, button, el, picture, svg, told } from './kit.js';

const SKIN = ['#f3c79c', '#c98a56', '#8d5a36', '#e6b07e', '#5f3b24', '#d9a06b'];
const HAIR = ['#2a1c18', '#7a3b1c', '#c98f2e', '#cfd4de', '#b2352a', '#3b2c4a'];
// Hair and hats, one look per seat.
const LOOK = [
  'M17 30Q14 10 30 10T43 30Q40 20 30 21 20 20 17 30z', 'M16 48Q12 10 30 10T44 48L40 46V26Q30 18 20 26V46z', 'M12 20h36M19 20V8h22v12z', 'M18 24Q12 14 22 12 24 4 32 8 42 6 42 16 48 20 42 26 36 16 18 24z',
  'M17 28Q16 12 30 12T43 28L38 20H22zM30 12a6 6 0 1 0-.1 0z', 'M14 22Q16 8 30 8T46 22L50 24H12z', 'M17 32V22Q18 10 30 10T43 22V32L40 22 34 18 24 20z', 'M16 26Q8 22 14 14 22 4 34 8 50 8 46 24 44 32 42 22 32 16 20 18z',
];
export function guest(i, color, dead) {
  const s = SKIN[(i * 5 + 1) % 6];
  const hat = LOOK[i % 8];
  const face = dead ? '<path d="M22 28l5 5M27 28l-5 5M33 28l5 5M38 28l-5 5M26 41h8" stroke="#14213d" stroke-width="2" stroke-linecap="round"/>' : '<path d="M24.500 30v2.500M35.500 30v2.500M26 39q4 3 8 0" stroke="#14213d" stroke-width="2.200" stroke-linecap="round" fill="none"/>';
  return svg(60, 60, `<rect width="60" height="60" rx="10" fill="${dead ? '#3a3548' : color}"/><path d="M8 60Q9 47 30 46 51 47 52 60z" fill="${dead ? '#58526a' : '#231d38'}"/><path d="M24 48l6 6 6-6-1 12H25z" fill="#fff"/><path d="M30 53l-5-3v6zM30 53l5-3v6z" fill="${dead ? '#8a849c' : color}" stroke="#14213d" stroke-width="1"/><ellipse cx="30" cy="31" rx="12.500" ry="15" fill="${dead ? '#a9a4b8' : s}" stroke="#14213d" stroke-width="1.600"/><path d="${hat}" fill="${dead ? '#6d6780' : HAIR[(i * 7 + 2) % 6]}" stroke="#14213d" stroke-width="1.600" stroke-linejoin="round"/>${face}`, '');
}

const SKY = { deal: ['#3a2a5e', '#8a4a6a'], night: ['#0d1230', '#27235a'], day: ['#f0a45e', '#f8dca2'], silence: ['#3c4453', '#77808f'], vote: ['#5a2147', '#d8663f'], revenge: ['#3d0f24', '#a52638'], end: ['#2f5fa8', '#ffd59a'] };
// The house. One window per guest, and it goes dark when they do.
export function manor(phase, lit, storm) {
  const [a, b] = SKY[storm ? 'silence' : phase];
  const n = lit.length;
  const top = Math.ceil(n / 2);
  const night = phase === 'night' || phase === 'deal' || phase === 'revenge';
  const win = lit.map((on, i) => {
    const row = i < top ? 0 : 1;
    const many = row ? n - top : top;
    const x = 180 + ((row ? i - top : i) - (many - 1) / 2) * (180 / top);
    const y = row ? 104 : 76;
    return `<g class="${on ? 'glow' : ''}"><path d="M${x - 7} ${y + 16}V${y + 5}a7 7 0 0 1 14 0v11z" fill="${on ? '#ffcf5c' : '#120e22'}" stroke="#0d0a1c" stroke-width="2"/><path d="M${x} ${y - 2}v18M${x - 7} ${y + 7}h14" stroke="#0d0a1c" stroke-width="1.500"/></g>`;
  }).join('');
  const stars = night ? [[24, 20], [58, 38], [92, 14], [140, 26], [226, 16], [262, 34], [338, 18], [310, 52], [18, 62]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.300" fill="#fff"/>`).join('') : '';
  const orb = storm ? '<path class="flash" d="M88 0L70 34h14L66 74l44-50H94L110 0z" fill="#fff6bf"/>' : night ? '<circle cx="296" cy="32" r="17" fill="#fbf0c8"/><circle cx="303" cy="27" r="14" fill="#1a1a44"/>' : `<circle cx="296" cy="${phase === 'vote' ? 78 : 40}" r="19" fill="#fff1bd"/>`;
  return svg(360, 150, `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="360" height="150" fill="url(#sky)"/>${stars}${orb}<path d="M0 128Q60 104 130 122T360 112V150H0z" fill="#17122a"/><g fill="#221b3a"><path d="M78 134V70h204v64z"/><path d="M70 72L96 46H264L290 72z"/><path d="M84 134V52l18-26 18 26v82zM240 134V52l18-26 18 26v82z"/><path d="M168 48V22h10v26zM196 48V28h9v20z"/></g><path d="M170 134v-8a10 10 0 0 1 20 0v8z" fill="#0d0a1c"/>${win}<path d="M20 134V96l-12 8 11-20-7 3 9-22 9 22-7-3 11 20-12-8v38zM340 136V92l-13 9 12-22-7 3 9-24 9 24-7-3 12 22-13-9v44z" fill="#0d0a1c"/><path d="M0 134H360V150H0z" fill="#0d0a1c"/>`, 'manorpic');
}

export function demo(root) {
  root.innerHTML = svg(100, 100, `<rect width="100" height="100" fill="#0d1230"/><svg x="-40" y="0" width="180" height="75" viewBox="0 0 360 150">${manor('night', [1, 0, 1, 1, 0, 1, 1, 1]).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><rect y="66" width="100" height="34" fill="#0d0a1c"/>${[2, 1, 5].map((k, i) => `<svg x="${8 + i * 29}" y="62" width="27" height="27" viewBox="0 0 60 60">${guest(k, ['#ff6b57', '#ffc62e', '#6fcfc4'][i], i === 1).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`).join('')}`, 'full');
}

const DO = { traitor: 'Kill', detective: 'Check', doctor: 'Protect', witness: 'Follow' };
const TALK = 180;

export function create(root, ctx) {
  root.classList.add('cafe', 'manor');
  const scene = add(root, 'div', 'scene');
  const news = add(root, 'section', 'news');
  const tell = add(news, 'div', 'tell');
  news.setAttribute('aria-live', 'polite');
  const voice = add(news, 'button', 'voice');
  const card = add(root, 'section', 'secret');
  const main = add(root, 'section', 'main');
  // The chat stays in place while everything else is redrawn, so nobody loses what they are typing.
  const chat = add(root, 'section', 'talk');
  const where = add(chat, 'h3', '');
  const list = add(chat, 'div', 'lines');
  const form = add(chat, 'form', 'join');
  const input = add(form, 'input');
  Object.assign(input, { maxLength: 200, placeholder: 'Say something', autocomplete: 'off' });
  input.setAttribute('aria-label', 'Your message');
  const sendB = add(form, 'button', 'btn main', 'Send');
  sendB.type = 'submit';
  const past = add(root, 'details', 'help');
  add(past, 'summary', '', 'The story so far');
  const pastList = add(past, 'div');
  const help = add(root, 'details', 'help');
  add(help, 'summary', '', 'Roles and rules');
  const helpList = add(help, 'div');

  let t = null;
  let open = false;
  let seen = false;
  let sel = null;
  let forge = null;
  let ph = -1;
  let told0 = -1;
  let since = 0;
  let said = 0;

  const label = () => { const on = ctx.voice(); voice.textContent = on ? 'Host voice is on' : 'Turn on the host’s voice'; voice.setAttribute('aria-pressed', on); };
  const read = () => ctx.speak(latest().map((x) => told(x.text, t.names)).join(' '));
  voice.type = 'button';
  voice.onclick = () => { ctx.voice(!ctx.voice()); label(); read(); };
  form.onsubmit = (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || !t) return;
    const c = channel(t.g, t.seat);
    if (c < 0) return;
    input.value = '';
    ctx.send({ k: 'say', c, t: text });
  };
  // What happened since the previous phase, which is what the host reads out.
  function latest() {
    const { g } = t;
    const all = g.news.filter((x) => x.day === g.day);
    if (g.phase === 'day' || g.phase === 'vote' || g.phase === 'revenge' || g.phase === 'end') {
      const keep = g.phase === 'vote' && g.twist !== 'silence' ? all.filter((x) => x.k === 'vote' || x.k === 'clue') : all.filter((x) => x.k !== 'night');
      return keep.slice(-4);
    }
    // At night the last vote still matters.
    return [...g.news.filter((x) => x.day === g.day - 1 && (x.k === 'gone' || x.k === 'vote') && !/^The talking stops/.test(x.text)), ...all];
  }
  function grid(parent, who, chosen, fn, marks = {}) {
    const box = add(parent, 'div', 'guests');
    who.forEach((p) => {
      const b = picture(box, guest(p, t.colors[p]), t.names[p] + (marks[p] ? `, ${marks[p]}` : ''), () => fn(p), chosen === p ? 'on' : '');
      b.setAttribute('aria-pressed', chosen === p);
      add(b, 'span', '', p === t.seat ? `${t.names[p]} (you)` : t.names[p]);
      if (marks[p]) add(b, 'small', '', marks[p]);
    });
  }
  const names = (a) => a.map((p) => t.names[p]).join(', ');

  function drawCard() {
    const { g, seat } = t;
    card.textContent = '';
    if (seat < 0 || g.phase === 'end') return;
    const r = ROLES[g.role[seat]];
    const b = add(card, 'button', `role ${open ? r.team : ''}`);
    b.setAttribute('aria-expanded', open);
    if (!open) {
      add(b, 'b', '', g.phase === 'deal' && !seen ? 'Tap to see your secret role' : 'Your role and notes');
      add(b, 'span', '', g.phase === 'day' ? 'Look every morning. There may be a new note.' : 'Make sure nobody is looking');
    } else {
      add(b, 'b', '', r.name);
      add(b, 'span', '', r.text);
      const pals = range(g.n).filter((p) => p !== seat && isBad(g, p));
      if (isBad(g, seat) && pals.length) add(b, 'span', 'pals', `With you: ${names(pals)}`);
      g.notes[seat].forEach((x) => add(b, 'span', 'note', `Night ${x.day}: ${told(x.text, t.names)}`));
      add(b, 'span', 'hidehint', 'Tap to hide');
    }
    b.onclick = () => { open = !open; seen = true; draw(); };
  }

  function night(g, seat) {
    const role = g.role[seat];
    const bad = isBad(g, seat);
    add(main, 'h3', '', ROLES[role].ask);
    const mine = g.acts[seat];
    const marks = {};
    if (bad) range(g.n).forEach((p) => { if (p !== seat && isBad(g, p) && g.acts[p]) marks[g.acts[p].t] = `${t.names[p]}’s pick`; });
    if (sel === null && mine) sel = mine.t;
    grid(main, choices(g, seat), sel, (p) => { sel = p; draw(); }, marks);
    if (bad && !g.forged) {
      const good = living(g).filter((p) => !isBad(g, p));
      const row = button(main, forge === null ? 'Plant a false clue, once per game' : `The clue will point at ${t.names[forge]}`, 'wide', () => ctx.sheet((b, close) => {
        add(b, 'h2', '', 'Frame whom?');
        add(b, 'p', '', 'Tomorrow’s clue will name this guest and other innocents. Everyone will think it is real.');
        good.forEach((p) => button(b, t.names[p], 'wide', () => { forge = p; close(); draw(); }));
        button(b, 'No false clue', 'wide', () => { forge = null; close(); draw(); });
      }));
      row.setAttribute('aria-pressed', forge !== null);
    }
    const same = mine && mine.t === sel && (mine.f === undefined ? null : mine.f) === forge;
    const verb = DO[role] || 'Suspect';
    button(main, same ? `Chosen: ${t.names[sel]}` : sel === null ? 'Choose someone' : `${verb} ${sel === seat ? 'yourself' : t.names[sel]}`, 'main wide', () => {
      const m = { k: 'act', n: g.ph, t: sel };
      if (forge !== null) m.f = forge;
      ctx.send(m);
    }, sel === null || same);
    const wait = living(g).filter((p) => !g.acts[p]).length;
    add(main, 'p', 'tip', same ? `Waiting for ${wait} more. You can still change your mind.` : DO[role] ? '' : 'Everyone taps at night, so nobody can tell who has a power.');
  }

  function drawMain() {
    const { g, seat } = t;
    main.textContent = '';
    const on = seat >= 0 && g.alive[seat];
    if (g.phase === 'end') { ending(); return; }
    if (g.phase === 'deal') {
      const n = g.ready.filter(Boolean).length;
      if (on) button(main, g.ready[seat] ? `Waiting for the others, ${n} of ${g.n} ready` : seen ? 'I’m ready' : 'Look at your role first', 'main wide', () => { open = false; ctx.send({ k: 'ready', n: g.ph }); }, g.ready[seat] || !seen);
    } else if (g.phase === 'night') {
      if (on) night(g, seat);
      else add(main, 'p', 'tip', seat < 0 ? 'The living are making their choices.' : 'You are dead. Watch the traitors at work, and talk with the other ghosts.');
    } else if (g.phase === 'day') {
      if (g.twist === 'seance') {
        const point = range(g.n).filter((p) => g.points[p] !== null);
        if (seat >= 0 && !on && !g.out[seat]) { add(main, 'h3', '', 'Point at one of the living'); grid(main, living(g), g.points[seat], (p) => ctx.send({ k: 'point', n: g.ph, t: p })); }
        add(main, 'p', 'tip', point.length ? point.map((p) => `${t.names[p]}’s ghost points at ${t.names[g.points[p]]}`).join('. ') : 'The dead are gathering their thoughts…');
      }
      const l = living(g);
      const n = l.filter((p) => g.ready[p]).length;
      const need = Math.floor(l.length / 2) + 1;
      const clock = add(main, 'p', 'clock');
      clock.id = 'mafiaclock';
      tick();
      if (on) button(main, g.ready[seat] ? `You are ready. ${need - n} more to start the vote` : `Ready to vote, ${n} of ${need}`, 'main wide', () => ctx.send({ k: 'ready', n: g.ph }), g.ready[seat]);
      else add(main, 'p', 'tip', `${n} of ${need} are ready to vote`);
    } else if (g.phase === 'vote') {
      const l = living(g);
      const left = l.filter((p) => g.votes[p] === null).length;
      if (on) {
        const mine = g.votes[seat];
        if (sel === null && mine !== null) sel = mine;
        add(main, 'h3', '', 'Who should leave the manor?');
        grid(main, l.filter((p) => p !== seat), sel, (p) => { sel = p; draw(); });
        const nob = button(main, 'Nobody', 'wide', () => { sel = -1; draw(); });
        nob.setAttribute('aria-pressed', sel === -1);
        const same = mine !== null && mine === sel;
        button(main, same ? `Your vote is in. Waiting for ${left} more` : sel === null ? 'Choose someone' : sel < 0 ? 'Vote for nobody' : `Vote for ${t.names[sel]}`, 'main wide', () => ctx.send({ k: 'vote', n: g.ph, t: sel }), sel === null || same);
        add(main, 'p', 'tip', g.twist === 'dark' ? 'This vote stays secret.' : 'Everyone will see who voted for whom.');
      } else add(main, 'p', 'tip', `The living are voting. ${left} to go.`);
    } else if (g.phase === 'revenge') {
      if (seat === g.avenger) { add(main, 'h3', '', 'Who do you take with you?'); grid(main, living(g), null, (p) => ctx.sheet((b, close) => { add(b, 'h2', '', `Take ${t.names[p]} with you?`); button(b, 'Yes', 'main wide', () => { close(); ctx.send({ k: 'avenge', n: g.ph, t: p }); }); button(b, 'No', 'wide', close); })); } else add(main, 'p', 'tip', `${t.names[g.avenger]} is choosing…`);
    }
    if (g.tally && g.phase !== 'vote' && g.phase !== 'day') tally(g);
    const dead = range(g.n).filter((p) => !g.alive[p]);
    if (dead.length) {
      const f = add(main, 'div', 'graves');
      dead.forEach((p) => { const d = add(f, 'div'); d.append(el('div', '', guest(p, t.colors[p], true))); add(d, 'b', '', t.names[p]); add(d, 'span', '', ROLES[g.role[p]].name); });
    }
  }
  function tally(g) {
    const box = add(main, 'div', 'tally');
    add(box, 'h3', '', `The vote on day ${g.tally.day}`);
    if (g.tally.secret) { add(box, 'p', '', range(g.n).filter((p) => g.tally.got[p]).map((p) => `${t.names[p]}: ${g.tally.got[p]}`).join(', ') || 'No names were called'); return; }
    range(g.n).forEach((p) => { const who = range(g.n).filter((q) => g.tally.votes[q] === p); if (who.length) add(box, 'p', '', `${t.names[p]}: ${names(who)}`); });
    const none = range(g.n).filter((q) => g.tally.votes[q] === -1);
    if (none.length) add(box, 'p', '', `Nobody: ${names(none)}`);
  }
  function ending() {
    const { g } = t;
    add(main, 'h3', '', 'Who was who');
    const f = add(main, 'div', 'graves all');
    range(g.n).sort((a, b) => isBad(g, b) - isBad(g, a)).forEach((p) => {
      const d = add(f, 'div', isBad(g, p) ? 'bad' : '');
      d.append(el('div', '', guest(p, t.colors[p], !g.alive[p])));
      add(d, 'b', '', t.names[p]);
      add(d, 'span', '', ROLES[g.role[p]].name);
      add(d, 'small', '', g.fate[p] ? { night: `Killed on night ${g.fate[p].day}`, vote: `Voted out on day ${g.fate[p].day}`, avenger: 'Taken by the Avenger', left: 'Fled' }[g.fate[p].how] : 'Survived');
    });
    add(main, 'h3', '', 'What really happened');
    const ul = add(main, 'ul', 'log');
    g.story.forEach((x) => {
      const n = t.names;
      add(ul, 'li', '', x.victim !== undefined ? `Night ${x.day}: the traitors went for ${n[x.victim]}${x.saved === 'doctor' ? ', but the doctor was there' : x.saved === 'shield' ? ', but the shield held' : ''}.`
        : x.gone !== undefined ? `Day ${x.day}: the house voted out ${n[x.gone]}, ${isBad(g, x.gone) ? 'a traitor' : g.role[x.gone] === 'joker' ? 'exactly as the Joker planned' : 'who was innocent'}.` : `${n[x.by]} took ${n[x.avenged]} along.`);
    });
    g.clues.filter((c) => c.fake).forEach((c) => add(ul, 'li', '', `The clue on day ${c.day} was forged by the traitors.`));
    const top = (v, ok) => { const w = range(g.n).filter(ok).sort((a, b) => v[b] - v[a]); return w.length && v[w[0]] > 0 ? w[0] : -1; };
    const prizes = [];
    const eye = top(g.sharp, (p) => !isBad(g, p));
    if (eye >= 0) prizes.push(['Sharpest eye', `${t.names[eye]} suspected a traitor on ${g.sharp[eye]} of ${g.seen[eye]} nights`]);
    if (g.saves) prizes.push(['Guardian angel', `${t.names[g.role.indexOf('doctor')]} saved ${g.saves === 1 ? 'a life' : `${g.saves} lives`}`]);
    const calm = range(g.n).filter((p) => isBad(g, p)).sort((a, b) => g.heat[a] - g.heat[b])[0];
    prizes.push(['Smoothest liar', `${t.names[calm]} got ${g.heat[calm] ? `${g.heat[calm]} ${g.heat[calm] === 1 ? 'vote' : 'votes'}` : 'no votes at all'}`]);
    const poor = top(g.heat, (p) => !isBad(g, p) && g.role[p] !== 'joker');
    if (poor >= 0) prizes.push(['Wrongly accused', `${t.names[poor]} got ${g.heat[poor]} ${g.heat[poor] === 1 ? 'vote' : 'votes'} while innocent`]);
    add(main, 'h3', '', 'Awards');
    prizes.forEach(([a, b]) => { const p = add(main, 'p', 'prize'); add(p, 'b', '', a); add(p, 'span', '', b); });
  }
  function tick() {
    const c = root.querySelector('#mafiaclock');
    if (!c || !t || t.g.phase !== 'day') return;
    const s = Math.max(0, TALK - Math.floor((Date.now() - since) / 1000));
    c.textContent = s ? `Talk it over. ${Math.floor(s / 60)}:${`${s % 60}`.padStart(2, '0')}` : 'Time is up. Vote when you are ready.';
  }
  const timer = setInterval(() => { if (root.isConnected || !t) tick(); else clearInterval(timer); }, 1000);

  function drawChat() {
    const { g, seat } = t;
    const c = seat >= 0 && !g.out[seat] && !t.over ? channel(g, seat) : -1;
    form.style.display = c < 0 ? 'none' : '';
    where.textContent = c === 1 ? 'Traitors only' : c === 2 ? 'Ghosts only. The living can’t read this' : c === 0 ? 'Talk to the room' : t.over ? 'Everything that was said' : g.phase === 'night' ? 'Nobody may talk at night' : 'No talking now';
    input.placeholder = c === 1 ? 'Whisper to the traitors' : c === 2 ? 'Whisper to the dead' : 'Say something';
    const down = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
    const see = g.chat.filter((x) => canRead(g, seat, x)).slice(-120);
    list.textContent = '';
    see.forEach((x) => {
      const p = add(list, 'p', ['', 'dark', 'ghost'][x.ch]);
      const n = add(p, 'b', '', `${t.names[x.p]}${['', ' to traitors', ' (ghost)'][x.ch]}`);
      n.style.setProperty('--c', t.colors[x.p]);
      add(p, 'span', '', x.t);
    });
    if (!see.length) add(list, 'p', 'quiet', 'No messages yet');
    if (down || see.length !== said) list.scrollTop = list.scrollHeight;
    said = see.length;
  }

  function draw() {
    drawCard();
    drawMain();
    drawChat();
  }
  return {
    update(x) {
      const first = !t;
      t = x;
      const { g } = t;
      if (g.ph !== ph) {
        ph = g.ph;
        sel = null;
        forge = null;
        since = Date.now();
        if (g.phase !== 'deal') { seen = true; open = false; }
      }
      const key = `${g.phase}/${g.alive}/${g.twist}/${g.day}`;
      if (scene._k !== key) { scene._k = key; scene.innerHTML = manor(g.phase, g.alive, g.twist === 'silence' && (g.phase === 'vote' || g.phase === 'day')); }
      if (g.news.length !== told0) {
        told0 = g.news.length;
        tell.textContent = '';
        latest().forEach((n, i) => { const p = add(tell, 'p', n.k, told(n.text, t.names)); p.style.animationDelay = `${i * 0.9}s`; });
        pastList.textContent = '';
        g.news.slice(0, -1).forEach((n) => add(pastList, 'p', '', told(n.text, t.names)));
        if (!first) read();
      }
      if (!helpList.firstChild) {
        add(helpList, 'p', '', `${traitors(g.n) === 1 ? '1 traitor hides' : `${traitors(g.n)} traitors hide`} among ${g.n} guests. Guests win by voting out every traitor. Traitors win when they are half of those left. Every day the host gives a clue. One clue in the game may be planted by the traitors.`);
        [...new Set(g.role)].sort().forEach((r) => add(helpList, 'p', '', `${ROLES[r].name}: ${ROLES[r].text}`));
        Object.values(TWISTS).forEach(([a, b]) => add(helpList, 'p', '', `${a}: ${b}`));
      }
      label();
      draw();
    },
    status({ g, seat, names: n }) {
      const l = g.phase === 'night' ? `Night ${g.day}` : g.phase === 'deal' ? 'The guests arrive' : `Day ${g.day}`;
      const on = seat >= 0 && g.alive[seat];
      const word = { deal: 'Look at your role', night: !on ? 'The house sleeps' : g.acts[seat] ? 'Waiting for the others' : 'Make your choice', day: 'Find the traitors', vote: !on ? 'The house votes' : g.votes[seat] !== null ? 'Waiting for the others' : 'Cast your vote', revenge: g.avenger === seat ? 'Take someone with you' : `${n[g.avenger]} takes revenge` }[g.phase];
      return [word, `${l}${g.twist && g.phase !== 'night' ? `. ${TWISTS[g.twist][0]}` : ''}${seat >= 0 && !on ? '. You are a ghost' : ''}`];
    },
  };
}
