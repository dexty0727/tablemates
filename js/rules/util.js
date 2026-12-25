// Small deterministic helpers shared by every game.
export function hash32(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

// Every phone must see the same dice, so the nth roll is a function of the table's seed.
export const die = (seed, n) => 1 + (hash32(`${seed}/${n}`) % 6);

export function fail(why) {
  throw new Error(`Illegal move: ${why}`);
}

// Synchronous SHA-256 (hex). Rules run synchronously, and WebCrypto is async only.
const K = [];
const H0 = [];
(() => {
  const frac = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
  for (let n = 2; K.length < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false;
    if (!prime) continue;
    if (H0.length < 8) H0.push(frac(Math.sqrt(n)));
    K.push(frac(Math.cbrt(n)));
  }
})();

export function sha256(text) {
  const src = new TextEncoder().encode(text);
  const len = ((src.length + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(len);
  buf.set(src);
  buf[src.length] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(len - 4, src.length * 8);
  const h = H0.slice();
  const w = new Int32Array(64);
  const rot = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < len; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getInt32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15];
      const b = w[i - 2];
      w[i] = (w[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + w[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) | 0;
    }
    let [a, b, c, d, e, f, g, z] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (z + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      z = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, z].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

// Same shuffle on every phone: the order depends only on the seed.
export function shuffle(list, seed) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = hash32(`${seed}/shuffle/${i}`) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const sum = (a) => a.reduce((x, y) => x + y, 0);
export const range = (n) => Array.from({ length: n }, (_, i) => i);
// Is v a list of n whole numbers from 0 up?
export const counts = (v, n) => Array.isArray(v) && v.length === n && v.every((x) => Number.isInteger(x) && x >= 0 && x < 1000);

// Next seat still in the game. Returns true when play passed the last seat, ending a round.
export function pass(s) {
  let wrapped = false;
  do {
    s.t++;
    if (s.t >= s.n) { s.t = 0; wrapped = true; }
  } while (s.out[s.t]);
  return wrapped;
}

// Highest total wins; ties go to the higher second number, then are shared.
export function best(s, scores, ties = scores.map(() => 0)) {
  const live = range(s.n).filter((p) => !s.out[p]);
  const top = Math.max(...live.map((p) => scores[p]));
  const even = live.filter((p) => scores[p] === top);
  const tie = Math.max(...even.map((p) => ties[p]));
  return even.filter((p) => ties[p] === tie);
}

// Games where everyone acts at once: each move carries its player p and that player's running
// number i, so a move lost to a race can be told apart from one that already counted.
export function stamp(s, m) {
  if (!m || typeof m !== 'object' || !Number.isInteger(m.p) || m.p < 0 || m.p >= s.n || s.out[m.p]) fail('who is this');
  if (m.i !== s.seq[m.p]) fail('already counted');
  s.seq[m.p]++;
}
export const pickOne = (list, seed) => list[hash32(seed) % list.length];
