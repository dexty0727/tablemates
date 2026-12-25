import { fail, hash32, pickOne, range, shuffle, stamp } from './util.js';

export const ROLES = {
  traitor: { name: 'Traitor', team: 'dark', text: 'Each night you and the other traitors choose who dies. By day, lie. You win when traitors are half of those left.', ask: 'Who dies tonight?' },
  detective: { name: 'Detective', team: 'light', text: 'Each night, check one person. At dawn you learn whether they are a traitor.', ask: 'Who will you check?' },
  doctor: { name: 'Doctor', team: 'light', text: 'Each night, protect one person, yourself included. Not the same person twice in a row.', ask: 'Who will you protect?' },
  avenger: { name: 'Avenger', team: 'light', text: 'If you die or are sent away, you take one person with you.', ask: 'Who do you suspect?' },
  joker: { name: 'Joker', team: 'joker', text: 'You win if the others vote you out. Act suspicious, but not too suspicious.', ask: 'Who do you pretend to suspect?' },
  witness: { name: 'Witness', team: 'light', text: 'Each night, follow one person. At dawn you learn who they visited.', ask: 'Who will you follow?' },
  mayor: { name: 'Mayor', team: 'light', text: 'Your vote secretly counts twice.', ask: 'Who do you suspect?' },
  guest: { name: 'Guest', team: 'light', text: 'No special power. Watch, listen and find the traitors.', ask: 'Who do you suspect?' },
};
export const TWISTS = {
  dark: ['The lights are out', 'Tonight’s vote is secret. Nobody will see who voted for whom.'],
  seance: ['The séance', 'The dead may each point at one living person. But were the dead honest?'],
  silence: ['The storm', 'The thunder is too loud to talk. No discussion today. Vote on instinct.'],
  shield: ['The old shield', 'The shield on the wall is missing. Someone in this room has it, and it stops one murder.'],
};
const FOUND = [
  'The hall clock stopped at 3:12. {v} was found in the library beside a cold cup of tea.',
  'The piano played one note in the night. {v} was found beneath the lid.',
  'The cook opened the pantry and screamed. {v} will not be coming to breakfast.',
  'The greenhouse door was swinging in the wind. {v} lay among the roses.',
  'A trail of candle wax led to the cellar, and to {v}.',
  'The dog would not stop barking at the boathouse. {v} was inside.',
  'Room six was locked from the inside. {v} was in it. So was an open window.',
  'The dinner gong rang at midnight. Nobody admits to ringing it. {v} is dead.',
];
const SAVED = [
  'A scream, running feet, and then a heartbeat. The doctor got there in time. Nobody died.',
  'Someone was poisoned last night, and someone had the cure. Everyone is alive.',
];
const SHIELDED = ['A blade struck old iron in the dark. The shield did its work. Nobody died.'];
const ACCUSE = [
  'A muddy footprint outside the kitchen. It fits only {list}. At least one of them is a traitor.',
  'A torn page from the guest book names {list}. At least one of them is a traitor.',
  'The maid saw a candle in a window. Only {list} have rooms on that side. At least one is a traitor.',
  'A glove was left on the stairs. It belongs to {list}. At least one of them is a traitor.',
];
const CLEAR = [
  'The night porter swears {list} never left their room. They are not a traitor.',
  '{list} was playing cards with the cook until dawn. They are not a traitor.',
];
const GONE = [
  'The carriage doors close on {v}. As it pulls away, the truth comes out.',
  '{v} is led out into the rain without a word.',
  'The vote is done. {v} leaves a letter on the table.',
];
const seatName = (p) => `{${p}}`;
const both = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} or ${a[a.length - 1]}`);

export const lightRoles = (n) => ['detective', 'doctor', ...(n >= 6 ? ['avenger'] : []), ...(n >= 7 ? ['joker'] : []), ...(n >= 8 ? ['witness'] : []), ...(n >= 10 ? ['mayor'] : [])];
export const traitors = (n) => (n >= 12 ? 3 : n >= 7 ? 2 : 1);
export const clueSize = (n, left) => (n === 6 ? 3 : n === 7 || n === 8 || n === 12 ? 2 : left >= 6 ? 3 : 2);
export const living = (s) => range(s.n).filter((p) => s.alive[p]);
export const isBad = (s, p) => s.role[p] === 'traitor';
const tell = (s, k, text) => { s.news.push({ day: s.day, k, text }); };
const note = (s, p, text) => { s.notes[p].push({ day: s.day, text }); };
const phase = (s, k) => { s.phase = k; s.ph++; s.ready = Array(s.n).fill(false); s.votes = Array(s.n).fill(null); s.points = Array(s.n).fill(null); };

function kill(s, p, how) {
  s.alive[p] = false;
  s.fate[p] = { day: s.day, how };
  if (s.role[p] === 'avenger' && how !== 'left') s.avenger = p;
}
function checkEnd(s) {
  const bad = living(s).filter((p) => isBad(s, p)).length;
  const good = living(s).length - bad;
  if (bad && bad < good) return false;
  if (!bad && !good) return false;
  const dark = bad > 0;
  s.dark = dark;
  s.phase = 'end';
  s.ph++;
  const w = range(s.n).filter((p) => !s.out[p] && (s.role[p] === 'joker' ? s.fate[p] && s.fate[p].how === 'vote' : isBad(s, p) === dark));
  s.res = { winners: w, title: dark ? 'The traitors win' : 'The guests win', why: dark ? 'They now hold the house' : 'Every traitor has been found' };
  tell(s, 'end', dark ? 'The last candle goes out. The traitors raise their glasses. The house is theirs.' : 'The sun comes up over a quiet house. The last traitor is gone.');
  return true;
}

function night(s) {
  s.day++;
  phase(s, 'night');
  s.acts = Array(s.n).fill(null);
  tell(s, 'night', s.day === 1 ? 'Night falls over the manor. Everyone, close your eyes. Traitors, choose.' : 'The candles burn low and the doors are locked. Night falls again.');
}

function clue(s) {
  const l = living(s);
  if (l.length < 4 && s.forge < 0) return;
  const bad = l.filter((p) => isBad(s, p));
  const good = l.filter((p) => !isBad(s, p));
  const key = `${s.seed}/clue${s.day}`;
  if (s.forge < 0 && hash32(`${key}k`) % 3 === 0 && good.length > 2) {
    const p = pickOne(good, key);
    tell(s, 'clue', pickOne(CLEAR, `${key}t`).replace('{list}', seatName(p)));
    s.clues.push({ day: s.day, who: [p], clear: true, fake: false });
    return;
  }
  // How many names a clue gives. Tuned by simulation so neither side wins too often.
  const size = clueSize(s.n, l.length);
  const fake = s.forge >= 0 && s.alive[s.forge];
  const lead = fake ? s.forge : pickOne(bad, key);
  const others = shuffle(good.filter((p) => p !== lead), key).slice(0, size - 1);
  const who = [lead, ...others].sort((a, b) => a - b);
  s.forge = -1;
  tell(s, 'clue', pickOne(ACCUSE, `${key}t`).replace('{list}', both(who.map(seatName))));
  s.clues.push({ day: s.day, who, clear: false, fake });
}

function day(s) {
  if (checkEnd(s)) return;
  phase(s, 'day');
  s.twist = s.day >= 2 ? s.twists[s.day - 2] || '' : '';
  if (s.twist === 'seance' && !range(s.n).some((p) => !s.alive[p] && !s.out[p])) s.twist = 'dark';
  clue(s);
  if (s.twist) tell(s, 'twist', `${TWISTS[s.twist][0]}. ${TWISTS[s.twist][1]}`);
  if (s.twist === 'shield') {
    s.shield = pickOne(living(s), `${s.seed}/shield`);
    note(s, s.shield, 'You have the old shield. It will stop one murder. Tell nobody, or tell everybody.');
  }
  if (s.twist === 'silence') vote(s);
}
function vote(s) {
  phase(s, 'vote');
  tell(s, 'vote', 'The talking stops. Point at the one you want gone.');
}
function afterDeath(s, then) {
  s.then = then;
  if (s.avenger >= 0) {
    phase(s, 'revenge');
    tell(s, 'revenge', `${seatName(s.avenger)} was the Avenger, and will not go alone.`);
    return;
  }
  if (then === 'day') day(s);
  else if (!checkEnd(s)) night(s);
}

function dawn(s) {
  const who = living(s);
  const picks = {};
  const target = (p) => s.acts[p].t;
  who.filter((p) => isBad(s, p)).forEach((p) => { picks[target(p)] = (picks[target(p)] || 0) + 1; if (s.acts[p].f !== undefined && !s.forged) { s.forged = true; s.forge = s.acts[p].f; } });
  const most = Math.max(...Object.values(picks));
  const victim = pickOne(Object.keys(picks).filter((k) => picks[k] === most).map(Number), `${s.seed}/kill${s.day}`);
  const visits = {};
  who.forEach((p) => {
    const r = s.role[p];
    if (r === 'traitor') visits[p] = victim;
    if (r === 'detective' || r === 'doctor' || r === 'witness') visits[p] = target(p);
    if (r !== 'traitor' && r !== 'doctor') { s.seen[p]++; if (isBad(s, target(p))) s.sharp[p]++; }
  });
  let safe = false;
  who.forEach((p) => {
    const t = target(p);
    if (s.role[p] === 'doctor') { s.lastSave = t; if (t === victim) safe = true; }
    if (s.role[p] === 'detective') note(s, p, `${seatName(t)} is ${isBad(s, t) ? 'a TRAITOR' : 'not a traitor'}.`);
    if (s.role[p] === 'witness') note(s, p, visits[t] === undefined ? `${seatName(t)} stayed in their room.` : visits[t] === t ? `${seatName(t)} went nowhere but was busy in their room.` : `${seatName(t)} visited ${seatName(visits[t])}.`);
  });
  const story = { day: s.day, victim, saved: '' };
  if (safe) { tell(s, 'dawn', pickOne(SAVED, `${s.seed}/s${s.day}`)); story.saved = 'doctor'; s.saves++; } else if (s.shield === victim) {
    s.shield = -1;
    story.saved = 'shield';
    tell(s, 'dawn', SHIELDED[0]);
  } else {
    kill(s, victim, 'night');
    tell(s, 'dawn', `${shuffle(FOUND, s.seed)[(s.day - 1) % FOUND.length].replace('{v}', seatName(victim))} ${seatName(victim)} was ${ROLES[s.role[victim]].name === 'Avenger' ? 'the Avenger' : s.role[victim] === 'guest' ? 'a guest' : `the ${ROLES[s.role[victim]].name}`}.`);
  }
  s.story.push(story);
  afterDeath(s, 'day');
}

function count(s) {
  const got = Array(s.n + 1).fill(0);
  living(s).forEach((p) => { got[s.votes[p] < 0 ? s.n : s.votes[p]] += s.role[p] === 'mayor' ? 2 : 1; });
  s.votes.forEach((v) => { if (v >= 0) s.heat[v]++; });
  const top = Math.max(...got);
  const lead = range(s.n + 1).filter((i) => got[i] === top);
  s.tally = { day: s.day, votes: s.votes.slice(), got: got.slice(0, s.n), secret: s.twist === 'dark' };
  if (lead.length > 1 || lead[0] === s.n) {
    s.tally.gone = -1;
    tell(s, 'vote', lead.length > 1 ? 'The votes are tied. Nobody leaves tonight.' : 'The house chose mercy. Nobody leaves tonight.');
    night(s);
    return;
  }
  const p = lead[0];
  s.tally.gone = p;
  const r = s.role[p];
  kill(s, p, 'vote');
  tell(s, 'gone', `${pickOne(GONE, `${s.seed}/g${s.day}`).replace('{v}', seatName(p))} ${seatName(p)} was ${r === 'traitor' ? 'a TRAITOR' : r === 'guest' ? 'an innocent guest' : `the ${ROLES[r].name}`}.${r === 'joker' ? ' And that is exactly what the Joker wanted.' : ''}`);
  s.story.push({ day: s.day, gone: p });
  afterDeath(s, 'night');
}

// Moves the game on once everyone it is waiting for has acted.
function settle(s) {
  const l = living(s);
  if (s.res) return;
  if (s.phase === 'deal' && l.every((p) => s.ready[p])) night(s);
  else if (s.phase === 'night' && l.every((p) => s.acts[p])) dawn(s);
  else if (s.phase === 'day' && l.filter((p) => s.ready[p]).length * 2 > l.length) vote(s);
  else if (s.phase === 'vote' && l.every((p) => s.votes[p] !== null)) count(s);
}

// Who may be chosen at night by player p.
export function choices(s, p) {
  const r = s.role[p];
  if (s.phase === 'revenge') return living(s);
  return living(s).filter((q) => (r === 'traitor' ? !isBad(s, q) : r === 'doctor' ? q !== s.lastSave : q !== p));
}
// Where p may write: 0 the room, 1 traitors only, 2 the dead. -1 nowhere.
export function channel(s, p) {
  if (s.phase === 'deal' || s.phase === 'end') return 0;
  if (!s.alive[p]) return 2;
  if (s.phase === 'night') return isBad(s, p) && traitors(s.n) > 1 ? 1 : -1;
  return s.phase === 'day' ? 0 : -1;
}
export const canRead = (s, p, c) => c.ch === 0 || s.phase === 'end' || (p >= 0 && (!s.alive[p] || (c.ch === 1 && isBad(s, p))));

export default {
  id: 'mafia',
  name: 'Midnight Mafia',
  min: 4,
  max: 12,
  cafe: true,
  adv: true,
  hidden: true,
  simul: true,
  seatless: true,
  about: 'A dark manor, secret roles, and traitors among you. The app is the host: it deals roles, tells the story, drops clues and counts the votes. Best with 6 or more.',
  init(n, seed) {
    const bad = traitors(n);
    const light = lightRoles(n);
    const roles = shuffle([...Array(bad).fill('traitor'), ...light, ...Array(Math.max(0, n - bad - light.length)).fill('guest')], `${seed}/roles`);
    const s = { n, seed, role: roles, alive: Array(n).fill(true), out: Array(n).fill(false), seq: Array(n).fill(0), day: 0, ph: 0, fate: Array(n).fill(null), notes: range(n).map(() => []), news: [], chat: [], clues: [], story: [], twists: shuffle(Object.keys(TWISTS), `${seed}/twists`), twist: '', acts: Array(n).fill(null), forged: false, forge: -1, shield: -1, lastSave: -1, avenger: -1, sharp: Array(n).fill(0), seen: Array(n).fill(0), heat: Array(n).fill(0), saves: 0, tally: null, then: '', dark: false, res: null };
    phase(s, 'deal');
    tell(s, 'deal', `Welcome to the manor. ${n} guests sat down to dinner, and ${['', 'one of you is a traitor', 'two of you are traitors', 'three of you are traitors'][bad]}. Look at your card, and let nobody see it.`);
    return s;
  },
  turn(s) { const w = range(s.n).filter((p) => this.wait(s, p)); return w.length ? w[0] : -1; },
  can: (s, p) => !s.res && !s.out[p],
  wait(s, p) {
    if (s.res || s.out[p] || !s.alive[p]) return s.phase === 'revenge' && p === s.avenger;
    if (s.phase === 'deal' || s.phase === 'day') return !s.ready[p];
    if (s.phase === 'night') return !s.acts[p];
    if (s.phase === 'vote') return s.votes[p] === null;
    return false;
  },
  moves(s, p) {
    const n = s.ph;
    if (s.phase === 'deal' || s.phase === 'day') return [{ k: 'ready', n }];
    if (s.phase === 'night') return choices(s, p).map((t) => ({ k: 'act', n, t }));
    if (s.phase === 'vote') return [...living(s).filter((q) => q !== p), -1].map((t) => ({ k: 'vote', n, t }));
    return living(s).map((t) => ({ k: 'avenge', n, t }));
  },
  apply(s, m) {
    stamp(s, m);
    const { p, t } = m;
    if (m.k === 'say') {
      const ch = channel(s, p);
      if (ch < 0 || m.c !== ch || typeof t !== 'string' || !t.trim() || t.length > 200 || s.chat.length >= 500) fail('you cannot talk now');
      s.chat.push({ p, ch, t: t.trim(), day: s.day });
      return;
    }
    if (m.n !== s.ph) fail('that moment has passed');
    if (m.k === 'avenge') {
      if (s.phase !== 'revenge' || p !== s.avenger || !s.alive[t]) fail('no revenge now');
      s.avenger = -1;
      const r = s.role[t];
      kill(s, t, 'avenger');
      tell(s, 'gone', `${seatName(p)} pulled ${seatName(t)} down too. ${seatName(t)} was ${r === 'traitor' ? 'a TRAITOR' : r === 'guest' ? 'an innocent guest' : `the ${ROLES[r].name}`}.`);
      s.story.push({ day: s.day, avenged: t, by: p });
      afterDeath(s, s.then);
      return;
    }
    if (m.k === 'point') {
      if (s.phase !== 'day' || s.twist !== 'seance' || s.alive[p] || !s.alive[t]) fail('the dead are silent');
      s.points[p] = t;
      return;
    }
    if (!s.alive[p]) fail('you are dead');
    if (m.k === 'ready' && (s.phase === 'deal' || s.phase === 'day')) s.ready[p] = true;
    else if (m.k === 'act' && s.phase === 'night' && choices(s, p).includes(t)) {
      s.acts[p] = { t };
      if (m.f !== undefined) {
        if (!isBad(s, p) || s.forged || !s.alive[m.f] || isBad(s, m.f)) fail('no clue to forge');
        s.acts[p].f = m.f;
      }
    } else if (m.k === 'vote' && s.phase === 'vote' && (t === -1 || (Number.isInteger(t) && s.alive[t] && t !== p))) s.votes[p] = t;
    else fail('not now');
    settle(s);
  },
  drop(s, p) {
    const was = s.alive[p];
    s.out[p] = true;
    if (s.phase === 'revenge' && s.avenger === p) { s.avenger = -1; afterDeath(s, s.then); return; }
    if (!was || s.res) return;
    kill(s, p, 'left');
    if (s.forge === p) s.forge = -1;
    tell(s, 'gone', `${seatName(p)} fled into the night. They were ${isBad(s, p) ? 'a TRAITOR' : s.role[p] === 'guest' ? 'an innocent guest' : `the ${ROLES[s.role[p]].name}`}.`);
    if (s.phase !== 'revenge' && checkEnd(s)) return;
    if (s.acts) s.acts = s.acts.map((a) => (a && (a.t === p || a.f === p) ? null : a));
    s.votes = s.votes.map((v) => (v === p ? null : v));
    settle(s);
  },
  result: (s) => s.res,
  note: () => '',
  colors: (s) => ['#ff6b57', '#2f6fed', '#ffc62e', '#22a06b', '#9150c8', '#f0872a', '#6fcfc4', '#e0559a', '#8a5a33', '#7a8194', '#b8d432', '#20243a'].slice(0, s.n),
};
