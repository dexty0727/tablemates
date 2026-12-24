// A tiny MQTT 5 client over WebSocket: just enough to subscribe to one topic tree and publish.
const enc = new TextEncoder();
const dec = new TextDecoder();
const WEEK = 7 * 24 * 3600;

function varint(n) {
  const out = [];
  do {
    let b = n & 127;
    n >>>= 7;
    if (n) b |= 128;
    out.push(b);
  } while (n);
  return out;
}
const str = (s) => {
  const b = enc.encode(s);
  return [b.length >> 8, b.length & 255, ...b];
};
const packet = (head, body) => Uint8Array.from([head, ...varint(body.length), ...body]);

function readVarint(buf, i) {
  let n = 0;
  for (let shift = 0; shift < 28; shift += 7) {
    if (i >= buf.length) return null;
    const b = buf[i++];
    n |= (b & 127) << shift;
    if (!(b & 128)) return [n, i];
  }
  throw new Error('Bad length');
}

export class Mqtt {
  constructor(url, topic, { onMessage, onStatus }) {
    Object.assign(this, { url, topic, onMessage, onStatus, up: false, closed: false, wait: 1000 });
    this.open();
  }

  open() {
    clearTimeout(this.retry);
    if (this.closed) return;
    let ws;
    try {
      ws = new WebSocket(this.url, 'mqtt');
    } catch (e) {
      this.later();
      return;
    }
    this.ws = ws;
    this.buf = new Uint8Array(0);
    this.heard = Date.now();
    ws.binaryType = 'arraybuffer';
    // A socket that never finishes connecting would otherwise hang for minutes.
    const slow = setTimeout(() => this.drop(ws), 10000);
    ws.onopen = () => {
      const id = `tm${Math.random().toString(36).slice(2, 14)}`;
      ws.send(packet(0x10, [...str('MQTT'), 5, 2, 0, 30, 0, ...str(id)]));
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      this.heard = Date.now();
      const d = new Uint8Array(e.data);
      const all = new Uint8Array(this.buf.length + d.length);
      all.set(this.buf);
      all.set(d, this.buf.length);
      this.buf = all;
      try {
        this.drain(() => clearTimeout(slow));
      } catch (err) {
        this.drop(ws);
      }
    };
    ws.onclose = () => { clearTimeout(slow); this.drop(ws); };
    ws.onerror = () => { clearTimeout(slow); this.drop(ws); };
    clearInterval(this.beat);
    this.beat = setInterval(() => {
      if (Date.now() - this.heard > 40000) this.drop(ws);
      else if (this.up) this.send(Uint8Array.of(0xc0, 0));
    }, 15000);
  }

  drain(connected) {
    for (;;) {
      if (this.buf.length < 2) return;
      const v = readVarint(this.buf, 1);
      if (!v || this.buf.length < v[1] + v[0]) return;
      const [len, at] = v;
      const type = this.buf[0] >> 4;
      const flags = this.buf[0] & 15;
      const body = this.buf.slice(at, at + len);
      this.buf = this.buf.slice(at + len);
      if (type === 2) {
        if (body[1] !== 0) throw new Error('Refused');
        connected();
        // Option 4 = "no local": do not echo our own messages back.
        this.send(packet(0x82, [0, 1, 0, ...str(`${this.topic}/#`), 4]));
      } else if (type === 9) {
        if (body[body.length - 1] >= 128) throw new Error('Subscription refused');
        this.up = true;
        this.wait = 1000;
        this.onStatus(true);
      } else if (type === 3) {
        const n = (body[0] << 8) | body[1];
        const topic = dec.decode(body.subarray(2, 2 + n));
        let i = 2 + n + (flags & 6 ? 2 : 0);
        const p = readVarint(body, i);
        i = p[1] + p[0];
        this.onMessage(topic, body.slice(i));
      } else if (type === 14) throw new Error('Server closed');
    }
  }

  send(bytes) {
    if (this.ws && this.ws.readyState === 1) this.ws.send(bytes);
  }

  publish(sub, payload, retain) {
    if (!this.up) return;
    // Property 2 is message expiry: tables disappear from the relay after a week.
    const props = [2, (WEEK >>> 24) & 255, (WEEK >>> 16) & 255, (WEEK >>> 8) & 255, WEEK & 255];
    this.send(packet(0x30 | (retain ? 1 : 0), [...str(`${this.topic}/${sub}`), props.length, ...props, ...payload]));
  }

  drop(ws) {
    if (this.ws !== ws) return;
    this.ws = null;
    clearInterval(this.beat);
    try { ws.close(); } catch (e) { /* already closed */ }
    const was = this.up;
    this.up = false;
    if (was) this.onStatus(false);
    this.later();
  }

  later() {
    if (this.closed) return;
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.open(), this.wait * (0.7 + Math.random() * 0.6));
    this.wait = Math.min(this.wait * 2, 15000);
  }

  // Phones silently kill sockets in the background, so check as soon as the app is back.
  wake() {
    if (this.closed) return;
    this.wait = 1000;
    if (!this.ws) this.open();
    else if (this.up && Date.now() - this.heard > 20000) this.drop(this.ws);
  }

  close() {
    this.closed = true;
    clearTimeout(this.retry);
    clearInterval(this.beat);
    if (this.ws) this.ws.close();
    this.ws = null;
  }
}
