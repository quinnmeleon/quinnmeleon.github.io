// The words at the top of the page, and “Listen” at the bottom, are thin plates: where the animal stands on one, it breaks and gives way a little, harder when it is pressed, and it
// grows together again behind the animal. The real word stays in the page; while it is broken, clipped copies of it are shown in its place.
import { $, clamp, ease, el } from './core.js';

const live = new Map(); // link → its broken word
let raf = 0,
  last = 0,
  px = 0,
  down = false;
const rnd = (a, b) => a + Math.random() * (b - a);

/** One break: a jagged line from the top to the bottom of the word, with a small chip beside it. */
function fault(x, h) {
  const slant = rnd(3, 7) * (Math.random() < 0.5 ? -1 : 1),
    L = [0, 0.3, 0.46, 0.68, 1].map((u, i) => [x + slant * (u - 0.5) * 2 + (i % 2 ? rnd(1.2, 2.6) : -rnd(0.4, 1.8)), h * u]);
  L[0][1] = -h * 0.4;
  L[4][1] = h * 1.4;
  const side = Math.random() < 0.5 ? -1 : 1,
    j = Math.random() < 0.5 ? 1 : 2;
  return { x, L, side, j, tip: [L[j][0] + side * rnd(4.5, 7), L[j][1] + h * rnd(0.02, 0.16)], turn: rnd(9, 20) * side, open: 0, v: 0 };
}

class Plate {
  constructor(link) {
    this.link = link;
    this.word = $('.word', link);
    const r = this.word.getBoundingClientRect(),
      a = link.getBoundingClientRect();
    this.w = r.width;
    this.h = r.height;
    this.left = r.left;
    this.faults = [];
    this.box = el('span', { className: 'broken', ariaHidden: 'true' });
    this.box.style.cssText = `left:${r.left - a.left}px;top:${r.top - a.top}px;width:${r.width}px;height:${r.height}px`;
    link.append(this.box);
    link.classList.add('is-broken');
  }
  piece(points) {
    const e = this.word.cloneNode(true);
    e.style.clipPath = `polygon(${points.map(p => p.map(v => v.toFixed(2) + 'px').join(' ')).join(',')})`;
    this.box.append(e);
    return e;
  }
  build() {
    const { w, h, faults: F } = this,
      far = h * 0.4;
    this.box.replaceChildren();
    const edge = (f, side) => (f.side === side ? [...f.L.slice(0, f.j), f.tip, ...f.L.slice(f.j + 1)] : f.L);
    this.pieces = [];
    for (let i = 0; i <= F.length; i++) {
      const l = F[i - 1]
          ? edge(F[i - 1], 1)
          : [
              [-12, -far],
              [-12, h + far],
            ],
        r = F[i]
          ? edge(F[i], -1)
          : [
              [w + 12, -far],
              [w + 12, h + far],
            ];
      this.pieces.push(this.piece([...l, ...[...r].reverse()]));
    }
    this.chips = F.map(f => this.piece([f.L[f.j - 1], f.tip, f.L[f.j + 1], f.L[f.j]]));
  }
  step(dt, here) {
    const F = this.faults,
      x = clamp(px - this.left, 3, this.w - 3);
    if (here && !F.some(f => Math.abs(f.x - x) < 15)) {
      F.push(fault(x, this.h));
      F.sort((a, b) => a.x - b.x);
      if (F.length > 4) F.splice(F.indexOf([...F].sort((a, b) => Math.abs(b.x - x) - Math.abs(a.x - x))[0]), 1);
      this.build();
    }
    let most = 0;
    for (const f of F) {
      const to = here ? (down ? 1.9 : 1) * (0.22 + 0.78 * Math.exp(-(((f.x - x) / 13) ** 2))) : 0;
      // breaks at once, springs a little, heals slowly
      if (to > f.open) {
        f.v += ((to - f.open) * 520 - f.v * 26) * dt;
        f.open = Math.max(0, f.open + f.v * dt);
      } else {
        f.v = 0;
        f.open = ease(f.open, to, here ? 7 : 4.2, dt);
      }
      most = Math.max(most, f.open);
    }
    const Y = [0, ...F.map(f => f.open * 2.3), 0],
      X = [0, ...F.map(f => f.x), this.w];
    this.pieces.forEach((e, i) => {
      let dx = 0;
      F.forEach((f, k) => (dx += (k < i ? 1 : -1) * f.open));
      const a = Math.atan2(Y[i + 1] - Y[i], X[i + 1] - X[i]);
      e.style.transformOrigin = `${X[i]}px ${this.h / 2}px`;
      e.style.transform = `translate(${dx.toFixed(2)}px,${Y[i].toFixed(2)}px) rotate(${a.toFixed(4)}rad)`;
    });
    this.chips.forEach((e, i) => {
      const f = F[i];
      e.style.transformOrigin = `${f.tip[0]}px ${f.tip[1]}px`;
      e.style.transform = `translate(${(f.side * f.open * 0.6).toFixed(2)}px,${(f.open * 3.4).toFixed(2)}px) rotate(${(f.turn * f.open).toFixed(1)}deg)`;
    });
    return here || most > 0.03;
  }
  mend() {
    this.box.remove();
    this.link.classList.remove('is-broken');
  }
}

let on = null;
function tick(now) {
  raf = 0;
  const dt = Math.min(0.033, (now - (last || now)) / 1000 || 0.008);
  last = now;
  for (const [a, p] of live)
    if (!a.isConnected || !p.step(dt, a === on)) {
      p.mend();
      live.delete(a);
    }
  if (live.size) raf = requestAnimationFrame(tick);
}
const go = () => {
  if (raf) return;
  last = 0;
  raf = requestAnimationFrame(tick);
};
export default function crack() {
  document.addEventListener(
    'pointermove',
    e => {
      if (e.pointerType !== 'mouse') return;
      px = e.clientX;
      const a = e.target.closest?.('#top a,.listen') ?? null;
      if (a === on) return;
      on = a;
      if (a && !live.has(a) && $('.word', a)) live.set(a, new Plate(a));
      if (live.size) go();
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => (on = null));
  addEventListener('pointerdown', () => (down = true), { passive: true, capture: true });
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => (down = false), { passive: true, capture: true });
}
