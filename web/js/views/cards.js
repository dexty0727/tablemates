// Playing cards with big corners, so they read well on a phone.
import { svg } from './kit.js';

export const PIP = [
  'M0-1C.3-.5 1-.2 1 .35 1 .8.4.85.15.55L.35 1H-.35L-.15.55C-.4.85-1 .8-1 .35-1-.2-.3-.5 0-1z',
  'M0 1C-.4.5-1 .1-1-.4-1-.9-.3-1 0-.45.3-1 1-.9 1-.4 1 .1.4.5 0 1z',
  'M0-1L.75 0 0 1-.75 0z',
  'M-.2 .55A.45 .45 0 1 1-.45-.15 .45 .45 0 1 1 .45-.15 .45 .45 0 1 1 .2 .55L.35 1H-.35z',
];
const INK = ['#14213d', '#d62f2f', '#d62f2f', '#14213d'];
export const SUIT = ['spades', 'hearts', 'diamonds', 'clubs'];
const LONG = { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack' };
const HAT = {
  K: 'M-9 0L-11-11-5-5 0-13 5-5 11-11 9 0z',
  Q: 'M-9 0C-10-6-6-10 0-6 6-10 10-6 9 0zM0-13a2.500 2.500 0 1 0 .1 0z',
  J: 'M-10 0C-10-9 4-13 10-5L6-3 9 0z',
};
const shape = (s, x, y, r) => `<path d="${PIP[s]}" transform="translate(${x} ${y}) scale(${r})" fill="${INK[s]}"/>`;
const frame = (fill, edge = '#9db0c8') => `<rect x="1" y="1" width="58" height="82" rx="7" fill="${fill}" stroke="${edge}" stroke-width="2"/>`;

// r: 'A', '2' … '10', 'J', 'Q', 'K'. s: 0 spades, 1 hearts, 2 diamonds, 3 clubs.
export function face(r, s, wild) {
  const court = HAT[r];
  return svg(60, 84, `${frame(wild ? '#fff4c9' : '#fff', wild ? '#d99a00' : undefined)}
<text x="${r === '10' ? 3.5 : 6}" y="28" font-size="${r === '10' ? 25 : 28}" font-weight="800" letter-spacing="${r === '10' ? -2 : 0}" fill="${INK[s]}">${r}</text>${shape(s, 14, 41, 8.5)}
${court ? `<g transform="translate(38 62)"><circle r="12" cy="2" fill="#f3c79c" stroke="#14213d" stroke-width="1.600"/><path d="${court}" transform="translate(0 -5)" fill="${s % 3 ? '#ffc62e' : '#6f8fd0'}" stroke="#14213d" stroke-width="1.600" stroke-linejoin="round"/><path d="M-4 1v2M4 1v2M-3.500 7q3.500 3 7 0" stroke="#14213d" stroke-width="1.800" stroke-linecap="round" fill="none"/></g>` : shape(s, 39, 60, 16)}`, '');
}
export const joker = () => svg(60, 84, `${frame('#fff4c9', '#d99a00')}<text x="30" y="21" font-size="15" font-weight="800" text-anchor="middle" fill="#14213d">Joker</text><g transform="translate(30 53)"><path d="M-14-4C-24-22-6-26-3-12 0-28 12-26 8-11 18-24 28-12 14-4z" fill="#9150c8" stroke="#14213d" stroke-width="1.600"/><circle cy="6" r="13" fill="#f3c79c" stroke="#14213d" stroke-width="1.600"/><path d="M-5 3v3M5 3v3M-6 11q6 5 12 0" stroke="#14213d" stroke-width="1.800" stroke-linecap="round" fill="none"/></g>`, '');
export const back = (n) => svg(60, 84, `${frame('#2f62d9', '#14213d')}<rect x="7" y="7" width="46" height="70" rx="4" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/><path d="M30 20L46 42 30 64 14 42z" fill="#ffc62e"/>${n === undefined ? '' : `<text x="30" y="48" font-size="17" font-weight="800" text-anchor="middle" fill="#14213d">${n}</text>`}`, '');
export const empty = () => svg(60, 84, '<rect x="2" y="2" width="56" height="80" rx="7" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="5 5" opacity=".45"/>', '');
export const words = (r, s) => `${LONG[r] || r} of ${SUIT[s]}`;
