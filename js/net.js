import { Mqtt } from './mqtt.js';

// Two unrelated public relays. Every message goes to both, so either one can be down.
export const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];

const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // no 0/O, 1/I/L
export function newCode() {
  let s = '';
  while (s.length < 10) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 248 && s.length < 10) s += ABC[b % 31];
    }
  }
  return s;
}
export function cleanCode(text) {
  const m = String(text).toUpperCase().match(/#\/R\/([^/?&\s]+)/) || String(text).toUpperCase().match(/\/\/R\/([^/?&\s]+)/);
  const s = (m ? m[1] : String(text).toUpperCase()).replace(/[^A-Z0-9]/g, '');
  return s.length === 10 && [...s].every((c) => ABC.includes(c)) ? s : null;
}
export const showCode = (c) => `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6)}`;

const enc = new TextEncoder();

// The code is the only secret. The relay sees a hashed topic name and encrypted bytes.
export class Net {
  constructor(code, { onMessage, onStatus }, relays = RELAYS) {
    this.me = newCode();
    this.seen = new Set();
    this.queue = Promise.resolve();
    this.closed = false;
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.links = [];
    this.ready = this.setup(code, relays);
  }

  async setup(code, relays) {
    const digest = (s) => crypto.subtle.digest('SHA-256', enc.encode(s));
    const t = new Uint8Array(await digest(`tablemates topic ${code}`));
    this.key = await crypto.subtle.importKey('raw', await digest(`tablemates key ${code}`), 'AES-GCM', false, ['encrypt', 'decrypt']);
    if (this.closed) return;
    const topic = `tablemates/1/${[...t.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
    this.links = relays.map((url) => new Mqtt(url, topic, {
      onMessage: (_, bytes) => { this.queue = this.queue.then(() => this.receive(bytes)); },
      onStatus: (up) => this.onStatus(this.up, up),
    }));
  }

  get up() {
    return this.links.some((l) => l.up);
  }

  async receive(bytes) {
    let m;
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) }, this.key, bytes.subarray(12));
      m = JSON.parse(new TextDecoder().decode(plain));
    } catch (e) {
      return; // not from someone holding the link
    }
    if (this.closed || !m || m.from === this.me || this.seen.has(m.mid)) return;
    this.seen.add(m.mid);
    if (this.seen.size > 400) this.seen.delete(this.seen.values().next().value);
    this.onMessage(m);
  }

  async send(msg, keep = false) {
    await this.ready;
    if (this.closed) return;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, enc.encode(JSON.stringify({ ...msg, from: this.me, mid: newCode() }))));
    const all = new Uint8Array(12 + body.length);
    all.set(iv);
    all.set(body, 12);
    this.links.forEach((l) => l.publish(keep ? 'state' : 'live', all, keep));
  }

  wake() {
    this.links.forEach((l) => l.wake());
  }

  close() {
    this.closed = true;
    this.links.forEach((l) => l.close());
  }
}
