import { byId, canAct, play, start, turnOf, waitsFor } from './rules/index.js';

// One table: who is sitting at it and every move played. There is no server and no host.
// Each phone keeps the full move list, replays it through the rules, and always adopts the
// further-along valid copy, so phones agree even after being offline or restarted.

const isId = (s) => typeof s === 'string' && /^[A-Z0-9]{10}$/.test(s);
const cut = (s) => String(s || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 16) || 'Player';

function clean(s) {
  if (!s || typeof s !== 'object' || s.v !== 1) return null;
  const game = byId(s.game);
  if (!game || !Array.isArray(s.players) || !Array.isArray(s.moves) || s.moves.length > 8000) return null;
  if (!Number.isInteger(s.round) || s.round < 0 || s.round > 1e6 || typeof s.seed !== 'string' || s.seed.length > 40) return null;
  const players = s.players.map((p) => p && { id: p.id, name: cut(p.name), at: Number(p.at) || 0 });
  if (!players.length || players.length > game.max || players.some((p) => !p || !isId(p.id))) return null;
  if (new Set(players.map((p) => p.id)).size !== players.length) return null;
  if (s.on && players.length < game.min) return null;
  const gone = {};
  for (const k of Object.keys(s.gone || {}).slice(0, 40)) if (isId(k)) gone[k] = Number(s.gone[k]) || 0;
  return { v: 1, game: game.id, seed: s.seed, round: s.round, on: !!s.on, players, gone, moves: s.on ? s.moves : [] };
}

const isQuit = (m) => !!m && typeof m === 'object' && 'r' in m;
const print = (s) => JSON.stringify([s.game, s.seed, s.players.map((p) => p.id), s.moves]);

// Positive when a is the copy everyone should keep. Any two phones reach the same answer.
export function rank(a, b) {
  if (a.round !== b.round) return a.round - b.round;
  if (a.on !== b.on) return a.on ? 1 : -1;
  if (a.moves.length !== b.moves.length) return a.moves.length - b.moves.length;
  const qa = isQuit(a.moves[a.moves.length - 1]);
  const qb = isQuit(b.moves[b.moves.length - 1]);
  if (qa !== qb) return qa ? 1 : -1;
  const [pa, pb] = [print(a), print(b)];
  return pa === pb ? 0 : pa < pb ? 1 : -1;
}

function mergeLobby(a, b) {
  const gone = { ...a.gone };
  for (const k of Object.keys(b.gone)) gone[k] = Math.max(gone[k] || 0, b.gone[k]);
  const by = new Map();
  for (const p of [...a.players, ...b.players]) {
    const old = by.get(p.id);
    if (!old || p.at > old.at) by.set(p.id, p);
  }
  const players = [...by.values()]
    .filter((p) => p.at > (gone[p.id] || 0))
    .sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1))
    .slice(0, byId(a.game).max);
  return { ...a, gone, players };
}

export class Table {
  // net: object with send(msg, keep), or null for same-phone play.
  constructor({ me, name, snap = null, net = null, onChange = () => {}, onSave = () => {}, onSay = () => {}, now = Date.now }) {
    Object.assign(this, { me, name: cut(name), net, onChange, onSave, onSay, now });
    this.local = !net;
    this.snap = null;
    this.eng = null;
    this.seen = {};
    this.wantQuit = -1; // the round this phone asked to leave
    this.sent = 0;
    this.ver = 0;
    this.mine = []; // this phone's own moves, for games where everyone acts at once
    const s = snap && clean(snap);
    if (s) this.adopt(s, false);
    this.recall();
  }

  static fresh({ game, players, seed, on }) {
    return { v: 1, game, seed, round: 0, on: !!on, players, gone: {}, moves: [] };
  }

  get seat() {
    if (!this.snap) return -1;
    if (this.local) return this.eng ? turnOf(this.eng) : 0;
    return this.snap.players.findIndex((p) => p.id === this.me);
  }

  get myTurn() {
    return !!this.eng && waitsFor(this.eng, this.seat);
  }

  get full() {
    return !!this.snap && (this.snap.on || this.snap.players.length >= byId(this.snap.game).max);
  }

  online(id) {
    return id === this.me || this.local || this.now() - (this.seen[id] || 0) < 40000;
  }

  // Take a new copy of the table. Throws if its moves break the rules.
  adopt(s, notify = true) {
    let eng = null;
    if (s.on) {
      const old = this.snap;
      const extend = this.eng && old.round === s.round && old.game === s.game && old.players.length === s.players.length
        && old.moves.length <= s.moves.length && JSON.stringify(old.moves) === JSON.stringify(s.moves.slice(0, old.moves.length));
      if (extend) {
        eng = this.eng;
        try {
          for (const m of s.moves.slice(old.moves.length)) play(eng, m);
        } catch (e) {
          // A refused move may have been half applied, so rebuild from the moves we trust.
          this.eng = old.moves.reduce(play, start(old.game, old.players.length, `${old.seed}:${old.round}`));
          throw e;
        }
      } else {
        eng = s.moves.reduce(play, start(s.game, s.players.length, `${s.seed}:${s.round}`));
      }
    }
    this.snap = s;
    this.eng = eng;
    this.ver += 1; // two answers at once can swap a move without changing how many there are
    this.onSave(s);
    if (notify) this.onChange();
  }

  share() {
    this.sent = this.now();
    if (this.net && this.snap) this.net.send({ k: 'state', s: this.snap }, true);
  }

  hello(k = 'hello') {
    if (!this.net) return;
    const s = this.snap;
    this.net.send({ k, id: this.me, at: s ? [s.round, s.on ? 1 : 0, s.moves.length, s.players.length] : null });
  }

  receive(m) {
    if (!m || typeof m !== 'object') return;
    if (isId(m.id) && m.id !== this.me) {
      this.seen[m.id] = m.k === 'bye' ? 0 : this.now();
      if (m.k === 'hello') this.hello('here'); // 'hello' asks who is around, 'here' only answers
      if (m.k === 'say' && Number.isInteger(m.i)) this.onSay(m.id, m.i);
      // Anti-entropy: whoever is behind gets our copy.
      if ((m.k === 'hello' || m.k === 'here') && this.snap) {
        const s = this.snap;
        const mine = [s.round, s.on ? 1 : 0, s.moves.length, s.players.length];
        const i = m.at ? mine.findIndex((v, j) => v !== m.at[j]) : 0;
        if (i >= 0 && (!m.at || mine[i] > m.at[i])) this.share();
      }
      this.onChange();
    }
    if (m.k === 'state') {
      // A friend with a newer app may be playing a game this one has never heard of.
      if (m.s && typeof m.s === 'object' && m.s.v === 1 && typeof m.s.game === 'string' && !byId(m.s.game)) {
        this.newer = true;
        this.onChange();
        return;
      }
      this.consider(clean(m.s));
    }
  }

  consider(s) {
    if (!s) return;
    const mine = this.snap;
    try {
      if (!mine) this.adopt(s);
      else if (!mine.on && !s.on && mine.round === s.round && mine.game === s.game && mine.seed === s.seed) {
        const both = mergeLobby(mine, s);
        const differs = (x) => JSON.stringify([x.players.map((p) => p.id), x.gone]) !== JSON.stringify([both.players.map((p) => p.id), both.gone]);
        const tell = differs(s);
        if (differs(mine)) this.adopt(both);
        if (tell) this.share();
      } else {
        const r = rank(s, mine);
        if (r > 0) {
          const fresh = !mine.on || mine.round !== s.round || mine.game !== s.game;
          this.adopt(s);
          if (fresh) this.recall();
          else this.resend();
        }
        else if (r < 0 && this.now() - this.sent > 1500) this.share();
      }
    } catch (e) {
      return; // broke the rules: keep our copy
    }
    if (this.wantQuit === this.snap.round) this.quit();
  }

  // Sit down. A two-player game starts the moment the second player arrives.
  join() {
    const s = this.snap;
    if (!s || this.local || this.seat >= 0 || this.full) return false;
    const at = Math.max(this.now(), ...s.players.map((p) => p.at + 1), (s.gone[this.me] || 0) + 1);
    const n = { ...s, players: [...s.players, { id: this.me, name: this.name, at }] };
    n.on = byId(s.game).max === 2 && n.players.length === 2;
    this.adopt(n);
    this.share();
    return true;
  }

  begin() {
    const s = this.snap;
    if (!s || s.on || this.seat !== 0 || s.players.length < byId(s.game).min) return;
    this.adopt({ ...s, on: true });
    this.recall();
    this.share();
  }

  move(mv) {
    if (!this.eng || !canAct(this.eng, this.seat)) return false;
    if (!this.eng.game.simul) return this.append(mv);
    const m = { ...mv, p: this.seat, i: this.eng.g.seq[this.seat] };
    this.mine[m.i] = m;
    if (this.append(m)) return true;
    this.mine.length = m.i;
    return false;
  }

  // When several people act at the same instant only one copy wins, so the others put their moves
  // back on top. Each player's moves are numbered, which is how a phone knows one went missing.
  resend() {
    const seat = this.seat;
    if (!this.eng || !this.eng.game.simul || seat < 0) return;
    let any = false;
    while (!this.eng.res && this.eng.g.seq[seat] < this.mine.length) {
      const i = this.eng.g.seq[seat];
      const m = { ...this.mine[i], i };
      try {
        this.adopt({ ...this.snap, moves: [...this.snap.moves, m] });
        this.mine[i] = m;
        any = true;
      } catch (e) {
        this.mine.splice(i, 1); // too late: that moment has passed
      }
    }
    if (any) this.share();
  }

  recall() {
    const seat = this.seat;
    this.mine = this.eng && this.eng.game.simul && seat >= 0 ? this.snap.moves.filter((m) => m && m.p === seat && !isQuit(m)) : [];
  }

  append(mv) {
    try {
      this.adopt({ ...this.snap, moves: [...this.snap.moves, mv] });
    } catch (e) {
      return false;
    }
    this.share();
    return true;
  }

  // Leaving can happen out of turn, so it is retried if another move got in first.
  quit() {
    const s = this.snap;
    if (!s) return;
    if (!s.on) {
      const p = s.players[this.seat];
      if (!p || this.local) return;
      this.adopt({ ...s, players: s.players.filter((x) => x !== p), gone: { ...s.gone, [p.id]: p.at } });
      this.net.send({ k: 'state', s: this.snap }, true);
      return;
    }
    const seat = this.seat;
    if (seat < 0 || this.eng.res || this.eng.out[seat]) return;
    this.wantQuit = s.round;
    this.append({ r: seat });
  }

  // Free a seat whose player has been away, so three or four players are not stuck.
  remove(seat) {
    if (this.eng && !this.eng.res && this.snap.players.length > 2 && !this.eng.out[seat]) this.append({ r: seat });
  }

  // Next round at the same table, same link. First turn moves round by one seat.
  again(game = this.snap.game) {
    const s = this.snap;
    const g = byId(game);
    if (!this.eng || !this.eng.res || this.seat < 0 && !this.local || s.players.length < g.min || s.players.length > g.max) return;
    this.adopt({ ...s, game, round: s.round + 1, players: [...s.players.slice(1), s.players[0]], moves: [] });
    this.recall();
    this.share();
  }

  say(i) {
    if (this.net) this.net.send({ k: 'say', id: this.me, i });
    this.onSay(this.me, i);
  }
}
