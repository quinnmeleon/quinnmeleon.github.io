// A category page. The thing thrown out of the drum stays at the side. Pencil lines leave it, go out of the page and drag in the first work of
// every series; each work drags in the next one. The page itself is ordinary HTML: without this file every work is simply there.
import { $, $$, HTML, calm, clamp, el, img } from './core.js';
import { jerk, mkgrain, rope, strands } from './rope.js';

const been = new Set(); // categories already seen in this visit come back at rest

export default async function threads(root, { flight, back }) {
  const seat = $('.emblem', root),
    fig = $('img', seat ?? el('p')),
    side = $('.cat-side', root),
    canvas = el('canvas', { className: 'ropes' }),
    g = canvas.getContext('2d');
  canvas.setAttribute('aria-hidden', 'true');
  let items = [],
    W = 1,
    H = 1,
    D = 1,
    top = 0,
    tall = 1,
    pts = [],
    dirty = 1,
    clock = 0,
    gap = 0,
    last = -1,
    raf = 0,
    prev = 0,
    ft = 1,
    from = null,
    dead = false,
    narrow = false,
    em = { x: 0, y: 0, w: 1, h: 1 },
    seenY = -1;
  const calmNow = calm || (been.has(root.dataset.id) && back);
  root.classList.add('pull');
  root.prepend(canvas);
  for (const s of $$('.series', root)) {
    let p = null;
    for (const w of $$('.w', s)) {
      const o = {
        el: w,
        pic: $('.pic', w),
        im: $('img', w),
        s: strands(p ? 3 : 4 + (items.length % 2)),
        q: Math.random(),
        sg: Math.random() < 0.5 ? -1 : 1,
        st: 0,
        t: 0,
        f: 0,
        r0: 0,
        dx: 0,
        dy: 0,
        prev: p,
      };
      p = o;
      items.push(o);
    }
  }
  const off = e => {
    let x = 0,
      y = 0;
    while (e && e !== root) {
      x += e.offsetLeft;
      y += e.offsetTop;
      e = e.offsetParent;
    }
    return [x, y];
  };
  const rest = o => {
    o.st = 2;
    o.f = 1;
    o.el.style.transform = '';
    o.el.classList.add('in');
    dirty = 1;
  };

  function anchors(im) {
    // places near the right edge of the figure, and which way is out
    const n = 64,
      c = el('canvas', { width: n, height: n }),
      x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, n, n);
    const a = x.getImageData(0, 0, n, n).data,
      on = (i, j) => i >= 0 && j >= 0 && i < n && j < n && a[(j * n + i) * 4 + 3] > 150;
    pts = [];
    for (let j = 2; j < n - 2; j += 2)
      for (let i = 2; i < n - 2; i += 2)
        if (on(i, j)) {
          let ox = 0,
            oy = 0;
          for (let b = -4; b <= 4; b += 2)
            for (let q = -4; q <= 4; q += 2)
              if (!on(i + q, j + b)) {
                ox += q;
                oy += b;
              }
          if (ox > 4) pts.push([(i + 0.5) / n, (j + 0.5) / n, Math.atan2(oy, ox)]);
        }
    if (!pts.length) pts = [[0.8, 0.5, 0]];
    for (const o of items) o.p = pts[Math.floor(o.q * pts.length)];
  }
  function measure() {
    W = root.clientWidth;
    H = innerHeight;
    narrow = W < 760;
    const d = Math.min(devicePixelRatio || 1, 1.75);
    tall = Math.round(H * 2);
    if (canvas.width !== Math.round(W * d) || canvas.height !== Math.round(tall * d)) {
      D = d;
      canvas.width = Math.round(W * D);
      canvas.height = Math.round(tall * D);
      canvas.style.width = W + 'px';
      canvas.style.height = tall + 'px';
      mkgrain(g);
    }
    for (const o of items) {
      [o.x, o.y] = off(o.pic);
      o.w = o.pic.offsetWidth;
      o.h = o.pic.offsetHeight;
    }
    em.w = fig?.offsetWidth ?? 1;
    em.h = fig?.offsetHeight ?? 1;
    dirty = 1;
  }
  // where a line starts: on the figure for the first work of a series, under the edge of the work before it for the others
  function start(o) {
    const p = o.prev;
    if (!p) return fig ? [em.x + o.p[0] * em.w, em.y + o.p[1] * em.h, o.p[2]] : [0, o.y + o.h / 2, 0];
    const mx = p.st === 1 ? p.dx * (1 - p.f) : 0,
      my = p.st === 1 ? p.dy * (1 - p.f) : 0,
      cx = p.x + p.w / 2 + mx,
      cy = p.y + p.h / 2 + my,
      dx = o.x + o.w / 2 - cx,
      dy = o.y + o.h / 2 - cy,
      across = Math.abs(dx) / p.w > Math.abs(dy) / p.h,
      q = (o.q - 0.5) * 0.5;
    return across
      ? [cx + Math.sign(dx) * p.w * 0.44, cy + q * p.h, dx > 0 ? 0 : Math.PI]
      : [cx + q * p.w, cy + Math.sign(dy) * p.h * 0.44, dy > 0 ? Math.PI / 2 : -Math.PI / 2];
  }
  const page = () => scrollY - root.offsetTop;
  // On a phone one work fills the screen, so it is on its way before its place comes into view, and quicker.
  const early = () => H * (narrow ? 1.7 : 0.92);
  function draw(now) {
    raf = 0;
    if (dead) return;
    try {
      frame(now);
    } catch (e) {
      // whatever happens to the lines, the works have to be there
      console.error(e);
      dead = true;
      canvas.remove();
      items.forEach(rest);
      return;
    }
    if (!document.hidden) raf = requestAnimationFrame(draw);
  }
  function frame(now) {
    const dt = Math.min(0.1, (now - (prev || now)) / 1000);
    prev = now;
    clock += dt;
    const y = page();
    if (fig?.isConnected) {
      // the figure stands still beside the works; coming from the drum it flies to its place first
      const r = seat.getBoundingClientRect(),
        x0 = r.left + (r.width - em.w) / 2,
        y0 = r.top + (r.height - em.h) / 2;
      em.x = x0;
      em.y = y0 + y;
      if (ft < 1) {
        ft = Math.min(1, ft + dt / 0.55);
        const e = 1 - (1 - ft) ** 3;
        fig.style.transform =
          ft < 1 ? `translate(${(from.x - x0) * (1 - e)}px,${(from.y - y0) * (1 - e)}px) scale(${1 + (from.w / em.w - 1) * (1 - e)})` : '';
        dirty = 1;
      }
    }
    let going = 0;
    for (const o of items) if (o.st === 1) going++;
    for (const o of items) {
      const t = o.y - y;
      if (!o.st && t < early() && ft >= 1 && (!o.prev || o.prev.st || o.prev.y - y > early())) {
        if (t + o.h < H * 0.2) rest(o);
        else if (going < (narrow ? 4 : 3) && clock > gap && (o.im.complete || (o.wait = (o.wait || 0) + dt) > 1.2)) {
          o.st = 1;
          o.t = 0;
          o.f = 0;
          going++;
          gap = clock + (narrow ? 0.1 : 0.3);
          const right = narrow ? o.sg > 0 : true;
          o.dx = right ? W - o.x + 40 : -o.x - o.w - 40;
          o.dy = (Math.random() - 0.5) * H * (narrow ? 0.2 : 0.5);
          o.r0 = (Math.random() - 0.5) * (narrow ? 0.3 : 0.6);
        }
      }
      if (o.st === 1) {
        o.t += narrow ? dt * 2.1 : dt;
        const f = (o.f = jerk((o.t - 0.62) / 1.35));
        o.el.classList.add('in');
        o.el.style.transform = `translate(${(o.dx * (1 - f)).toFixed(1)}px,${(o.dy * (1 - f)).toFixed(1)}px) rotate(${(o.r0 * (1 - f)).toFixed(4)}rad)`;
        if (o.t > 2) rest(o);
        dirty = 1;
      }
    }
    const b = calm ? 0 : Math.floor(clock * 4) % 3,
      moves = Math.abs(y - seenY) > 0.3,
      left = y < top + H * 0.15 || y + H > top + tall - H * 0.15; // the visitor has come to the edge of what is drawn
    // on a phone the figure moves with the page, so scrolling alone changes nothing in the drawing
    if (narrow ? (b !== last && !moves) || (moves && left) : b !== last || moves) {
      dirty = 1;
      last = b;
    }
    seenY = y;
    if (dirty) {
      dirty = 0;
      const full = root.offsetHeight;
      if (left) top = Math.round(clamp(y - H * 0.5, 0, Math.max(0, full - tall)));
      canvas.style.transform = `translateY(${top}px)`;
      g.clearRect(0, 0, canvas.width, canvas.height);
      if (ft >= 1)
        for (const o of items) {
          if (!o.st) continue;
          const f = o.f,
            k = o.st === 1 ? 1 - f : 0,
            cx = o.x + o.w / 2 + o.dx * k,
            cy = o.y + o.h / 2 + o.dy * k;
          if (cy + o.h / 2 < (narrow ? top : y) - H * 0.35 || cy - o.h / 2 > (narrow ? top + tall : y + H) + H * 0.1) continue;
          const [ax, ay, aa] = start(o);
          rope(
            g,
            { x: cx * D, y: (cy - top) * D, w: o.w * D, h: o.h * D, r: o.r0 * k, ax: ax * D, ay: (ay - top) * D, aa, sg: o.sg, s: o.s },
            D,
            o.st === 1 ? clamp(o.t / 0.45) : 1,
            o.st === 1 ? clamp((o.t - 0.35) / 0.4) : 1,
            b * 0.35,
          );
        }
    }
  }
  const wake = () => {
    prev = 0;
    if (!raf && !dead && !document.hidden) raf = requestAnimationFrame(draw);
  };
  const focus = e => {
    const o = items.find(o => o.el === e.target.closest?.('.w'));
    if (o && o.st < 2)
      for (const q of items) {
        if (q.st < 2) rest(q);
        if (q === o) break;
      }
  };

  // series list: where the visitor is
  const nav = $$('.cat-nav a', root),
    secs = nav.map(a => document.getElementById(a.hash.slice(1) || a.getAttribute('href').slice(1)));
  const spy = () => {
    let n = 0;
    secs.forEach((s, i) => {
      if (s && s.getBoundingClientRect().top < H * 0.5) n = i;
    });
    nav.forEach((a, i) => a.toggleAttribute('aria-current', i === n));
  };

  if (fig) {
    if (flight?.src && (await img(flight.src).catch(() => null))) {
      from = flight;
      ft = 0;
      $('source', seat)?.remove();
      fig.src = flight.src;
      fig.removeAttribute('width');
      fig.removeAttribute('height');
    }
    const im = await img(fig.currentSrc || fig.src).catch(() => null);
    if (im) {
      await fig.decode?.().catch(() => {});
      try {
        anchors(im);
      } catch {
        pts = [[0.8, 0.5, 0]];
      }
    } else ft = 1;
  }
  for (const o of items) o.p ??= [0.8, 0.5, 0];
  measure();
  if (calm) ft = 1;
  if (calmNow) items.forEach(rest);
  been.add(root.dataset.id);
  const ro = new ResizeObserver(measure);
  ro.observe(root);
  addEventListener('resize', measure);
  addEventListener('scroll', spy, { passive: true });
  document.addEventListener('visibilitychange', wake);
  root.addEventListener('focusin', focus);
  spy();
  wake();
  HTML.dataset.ropes = '1';
  return {
    get items() {
      return items;
    },
    leave() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener('resize', measure);
      removeEventListener('scroll', spy);
      document.removeEventListener('visibilitychange', wake);
    },
  };
}
