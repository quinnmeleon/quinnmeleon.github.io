// Strange people on every page but the first, where the drum sends them out itself. Now and then, when the reader has been still for a moment, one of them climbs
// over the edge of the window, from below or head down from above, where least of the page is covered. It takes a few steps and is gone; scrolling makes it duck
// at once. It takes no clicks from links or drawings under it. Click its head, body or legs to change that part. Never with reduced motion.
import { $, HTML, clamp, ease, el } from './core.js';
import { bodyRise, figure, load, topOf } from './figure.js';
import { cast, shuffle, trade } from './people.js';
import PT from './parts.js';

const FIRST = [12, 24], // seconds until the first one comes
  NEXT = [55, 110], // seconds between two of them
  KEEP = 'a,button,summary,input,textarea,select,label,canvas,iframe,[role=button]', // what keeps its own clicks
  FULL = KEEP + ',img,h1,h2,h3,p,dt,dd,li,blockquote'; // what is better not covered
const between = ([a, b]) => a + Math.random() * (b - a),
  tallness = c => PT.L[c.l].s - bodyRise(c.b)[1] + topOf(c.h);

export default function visit() {
  const c = el('canvas', { className: 'guest', hidden: true }),
    g = c.getContext('2d');
  c.setAttribute('aria-hidden', 'true');
  document.body.append(c);
  let p = null,
    U = 0, // the size of a person
    w = 0,
    h = 0,
    D = 1,
    last = 0,
    timer = 0,
    over = false,
    busyAt = 0;
  const touched = () => (busyAt = performance.now());
  const later = s => {
    clearTimeout(timer);
    timer = setTimeout(() => (busy() ? later(3) : come()), s * 1000);
  };
  const busy = () => {
    const page = $('#main')?.dataset.page,
      dive = page === 'about' && !HTML.classList.contains('no-dive') && $('.dive')?.getBoundingClientRect().bottom > innerHeight * 0.5;
    return (
      p ||
      page === 'home' ||
      dive ||
      document.hidden ||
      performance.now() - busyAt < 1500 ||
      $('dialog[open]') ||
      document.activeElement?.closest('input,textarea,select,iframe')
    );
  };
  // where a walk along this edge covers least
  const spot = (up, ceil) => {
    const far = Math.min(innerWidth * 0.3, U * 2.4);
    let best = null;
    for (const f of [1, -1])
      for (let i = 0; i <= 10; i++) {
        const x = U * 0.35 + ((innerWidth - U * 0.7) * i) / 10,
          to = x + f * far;
        if (to < U * 0.3 || to > innerWidth - U * 0.3) continue;
        let n = 0;
        for (let k = 0; k < 5; k++)
          for (const v of [0.15, 0.5, 0.85])
            if (document.elementFromPoint(x + ((to - x) * k) / 4, up ? ceil + v * U : innerHeight - v * U)?.closest(FULL)) n++;
        n += Math.random() * 1.5;
        if (!best || n < best.n) best = { x, f, far, n };
      }
    return best;
  };
  async function come(up = Math.random() < 0.45) {
    try {
      await load();
    } catch {
      return; // no pictures, no people
    }
    if (busy()) return later(3);
    U = Math.min(innerHeight * 0.18, innerWidth < 700 ? 116 : 162);
    w = U * 1.6;
    h = U * 1.36;
    D = Math.min(devicePixelRatio || 1, 2);
    c.width = Math.round(w * D);
    c.height = Math.round(h * D);
    c.style.width = w + 'px';
    c.style.height = h + 'px';
    const bar = $('#top'),
      ceil = getComputedStyle(bar).backgroundColor.endsWith(', 0)') ? 0 : bar.offsetHeight;
    let s = spot(up, ceil);
    const t = s?.n > 5 ? spot(!up, ceil) : null;
    if (t && t.n < s.n) [s, up] = [t, !up];
    if (!s) return later(between(NEXT));
    c.style.top = up ? ceil + 'px' : '';
    c.style.bottom = up ? '' : '0';
    // where everything is full it only puts its head out
    p = {
      ...s,
      c: cast(),
      up,
      shy: s.n > 6,
      from: s.x,
      page: scrollY,
      root: $('#main'),
      t: 0,
      go: 0,
      stop: 0,
      rise: 0,
      out: 0,
      looks: 0,
      trick: Math.random() < 0.6,
    };
    c.hidden = false;
    last = 0;
    requestAnimationFrame(draw);
  }
  function gone() {
    p = null;
    c.hidden = true;
    mind(false);
    later(between(NEXT));
  }
  function draw(now) {
    if (!p) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    p.t += dt;
    p.stop -= dt;
    if (over) p.stop = Math.max(p.stop, 0.9);
    if (p.out !== 2 && (p.root !== $('#main') || document.hidden || Math.abs(scrollY - p.page) > 16)) p.out = 2; // startled
    shuffle(p, dt);
    const tall = tallness(p.c),
      one = PT.L[p.c.l].p.length === 1,
      peek = p.shy || p.t < 0.9,
      way = Math.abs(p.x - p.from);
    // it looks one way, then the other
    if (peek && p.looks < (p.shy ? 3 : 2) && p.t > 0.42 * (p.looks + 1)) {
      p.looks++;
      p.f *= -1;
    }
    if (!p.out && p.stop <= 0 && (p.shy ? p.t > 2 : way >= p.far || p.t > 40)) p.out = 1;
    p.rise = ease(p.rise, p.out ? 0 : peek ? clamp((topOf(p.c.h) * 1.12) / tall) : 1, p.out === 2 ? 26 : p.out ? 10 : 15, dt);
    if (p.out && p.rise < 0.015) return gone();
    const on = !peek && !p.out && p.stop <= 0 && p.t > 1.3;
    if (on) p.go += dt;
    const q = Math.floor(p.go * 12) / 12,
      ph = q * 7.4;
    if (on && q !== p.q) {
      p.x += p.f * U * (one ? 0.42 : 0.38) * (q - (p.q ?? q));
      p.q = q;
      if (!p.half && way > p.far * 0.45) {
        p.half = 1;
        p.stop = 1.5;
        if (p.trick) trade(p, 'h');
      }
    }
    const jump = !peek && p.t < 1.25 ? Math.sin(clamp((p.t - 0.9) / 0.35) * Math.PI) * U * 0.1 : 0;
    g.setTransform(D, 0, 0, D, 0, 0);
    g.clearRect(0, 0, w, h);
    if (p.up) {
      g.translate(0, h);
      g.scale(1, -1);
    }
    figure(g, p.c, w / 2 + (p.sw && p.sw.i < 4 ? (p.sw.i % 2 ? 1 : -1) * U * 0.012 : 0), h + (1 - p.rise) * tall * U, U, {
      ph: on ? ph : p.stop > 0 ? 0.6 : 0,
      amp: on ? (one ? 0.3 : 0.42) : 0.05,
      lean: on ? 0.07 : Math.sin(p.t * 1.7) * 0.02,
      lift: jump + (on ? Math.abs(Math.sin(ph)) * U * (one ? 0.05 : 0.014) : 0),
      f: p.f,
    });
    c.style.transform = `translateX(${Math.round((p.x - w / 2) * D) / D}px)`;
    requestAnimationFrame(draw);
  }
  /** Which part of it is at this place in the window, if any. */
  const part = (x, y) => {
    if (!p || p.out || Math.abs(x - p.x) > U * 0.25) return null;
    const r = c.getBoundingClientRect(),
      a = (p.up ? y - r.top : r.bottom - y) / U,
      tall = tallness(p.c),
      b = a + (1 - p.rise) * tall,
      legs = PT.L[p.c.l].s;
    return a < 0 || b > tall ? null : b < legs ? 'l' : b < legs - bodyRise(p.c.b)[1] ? 'b' : 'h';
  };
  const mind = is => {
    if (is === over) return;
    over = is;
    HTML.classList.toggle('on-guest', is);
    document.dispatchEvent(new CustomEvent('keen', { detail: is ? '#111111' : null }));
  };
  document.addEventListener('pointermove', e => p && mind(e.pointerType === 'mouse' && !e.target.closest?.(KEEP) && !!part(e.clientX, e.clientY)), {
    passive: true,
  });
  document.addEventListener(
    'click',
    e => {
      const k = part(e.clientX, e.clientY);
      if (!k || e.target.closest?.(KEEP)) return;
      e.preventDefault();
      e.stopPropagation();
      p.stop = 4;
      trade(p, k);
    },
    true,
  );
  for (const t of ['scroll', 'pointerdown', 'keydown']) addEventListener(t, touched, { passive: true });
  later(between(FIRST));
  return {
    come,
    get now() {
      return p;
    },
  };
}
