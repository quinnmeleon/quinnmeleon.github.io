// One skin for the whole animal. "meleon" in the corner, the iris of the eye and the bead on its feeler wear the same coat of green, blue and violet,
// and change it together: each time the pointer touches something that can be opened, on every new page, and now and then by themselves.
import { HTML, calm } from './core.js';

// [ground, patches, second patches]; every coat is far from the one before it
const COATS = [
  ['#0b9358', '#5d22c8', '#0b74a6'],
  ['#6a22cc', '#07907f', '#2a52de'],
  ['#07858f', '#7a1fc4', '#159a55'],
  ['#2150d4', '#0d9660', '#7b2bd1'],
];
let n = Math.floor(Math.random() * COATS.length),
  at = 0,
  touched = null;
export const coat = () => COATS[n];
const wear = () => COATS[n].forEach((c, i) => HTML.style.setProperty('--skin-' + 'abc'[i], c));
export function change() {
  const now = performance.now();
  if (now - at < 160) return;
  at = now;
  n = (n + 1) % COATS.length;
  wear();
}
/** `thing` is whatever the pointer is on: an element, a name, or null. Only something new changes the skin. */
export function touch(thing) {
  if (thing && thing !== touched) change();
  touched = thing;
}
wear();
if (!calm)
  setInterval(() => {
    if (!document.hidden && performance.now() - at > 9000) change();
  }, 3000);
