// The first page, after some play: a root creeps out of the drum, up to the word “Index”, and takes hold of it.
// It wears the colours of the skin, so that it is not taken for a part of the drawing. The index goes on from there (roots.js).
import { $, calm, el } from './core.js';
import { dice, pencil, thread } from './rope.js';
import { coat } from './skin.js';

/** `drum` tells where the machine is: { x, y, r } in the window. Returns what takes the root away again. */
export default function lead(root, drum) {
  const canvas = el('canvas', { className: 'lead' }),
    g = canvas.getContext('2d');
  canvas.setAttribute('aria-hidden', 'true');
  let L = [],
    D = 1,
    ink = [],
    raf = 0,
    prev = 0,
    clock = 0,
    done = calm,
    was = '';
  function lay() {
    const a = $('#top nav a'),
      w = $('.word', a) ?? a,
      r = w.getBoundingClientRect(),
      m = drum(),
      now = [r.left, r.right, r.bottom, m.x, m.y, m.r, innerWidth, innerHeight].map(Math.round).join();
    if (now === was || !r.width) return;
    was = now;
    const narrow = innerWidth < 760,
      rnd = dice(4),
      y = a.getBoundingClientRect().bottom + 1,
      // out over the rim, on the side of the word
      an = narrow ? -1.12 : -0.98,
      from = [m.x + Math.cos(an) * m.r * 0.93, m.y + Math.sin(an) * m.r * 0.93],
      out = [m.x + Math.cos(an + 0.08) * m.r * 1.2, m.y + Math.sin(an + 0.08) * m.r * 1.2],
      gap = out[1] - y;
    L = [];
    for (let i = 0; i < 9; i++) {
      const j = () => (rnd() - 0.5) * (narrow ? 9 : 16),
        // beside the machine the way is short: along under the word. On a phone it leads up past the things that were thrown out.
        P = narrow
          ? [
              [from[0] + j() * 0.9, from[1] + j() * 0.5],
              [out[0] + j(), out[1] + j()],
              [r.right + 62 + j() * 1.4, y + gap * 0.78 + j()],
              [r.right + 20 + j() * 1.6, y + gap * 0.5 + j()],
              [r.right + 44 + j() * 1.4, y + gap * 0.24 + j()],
              [r.right + 20 + j() * 0.7, y + 10 + j() * 0.4],
              [r.right - 4 + j() * 0.3, y + 3 + rnd() * 3],
              [r.left + r.width * (0.5 + rnd() * 0.1), y + rnd() * 2.4],
              [r.left - 3 - rnd() * 9, y + 1 + rnd() * 4],
            ]
          : [
              [from[0] + j() * 0.9, from[1] + j() * 0.5],
              [from[0] + (r.left - from[0]) * 0.36 + j(), Math.max(from[1], y) + 26 + j()],
              [from[0] + (r.left - from[0]) * 0.72 + j(), y + 24 + j() * 0.8],
              [r.left - 6 + j() * 0.4, y + 5 + rnd() * 5],
              [r.left + r.width * (0.45 + rnd() * 0.1), y + rnd() * 2.4],
              [r.right + 2 + rnd() * 5, y + 1 + rnd() * 5],
              [r.right + 12 + rnd() * 30, y + 12 + rnd() * 34],
            ],
        p = thread(P, 7, narrow ? 2.6 : 3.6, rnd),
        main = { p, w: (narrow ? 1.3 : 1.9) + rnd() * 1.3, f: rnd() * 6, n: 0, v: 0.8 + rnd() * 0.45, from: null, at: 0 };
      L.push(main);
      for (let q = 6 + Math.floor(rnd() * 8); q < p.length - 14; q += 5 + Math.floor(rnd() * 13)) {
        let [x, v] = p[q],
          a = Math.atan2(p[q + 1][1] - p[q - 1][1], p[q + 1][0] - p[q - 1][0]) + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.8),
          turn = 0;
        const h = [[x, v]];
        for (let k = 4 + Math.floor(rnd() ** 2 * 13); k > 0; k--) {
          turn = turn * 0.8 + (rnd() - 0.5) * 0.5;
          a += turn;
          h.push([(x += Math.cos(a) * 5), (v += Math.sin(a) * 5)]);
        }
        L.push({ p: h, w: 0.8 + rnd() * 0.5, f: rnd() * 6, n: 0, v: 0.4, from: main, at: q });
      }
    }
    D = Math.min(devicePixelRatio || 1, 2);
    const h = Math.ceil(Math.max(from[1], y) + 90);
    canvas.width = Math.round(innerWidth * D);
    canvas.height = Math.round(h * D);
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = h + 'px';
    ink = coat().map(c =>
      pencil(
        g,
        [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)),
      ),
    );
    g.lineCap = g.lineJoin = 'round';
    if (done)
      for (const l of L) {
        l.n = l.p.length;
        stroke(l, 0, l.p.length - 1);
      }
  }
  function stroke(l, a, b) {
    for (let i = a; i < b; i += 4) {
      g.strokeStyle = ink[Math.min(2, Math.floor((0.5 + 0.5 * Math.sin(i * 0.06 + l.f)) * 3))];
      const e = Math.min(b, i + 4),
        q = 0.5 + 0.5 * Math.sin(i * 0.19 + l.f);
      g.globalAlpha = 0.6 + 0.4 * q;
      g.lineWidth = Math.max(0.5, l.w * (0.65 + 0.5 * q) * (1 - (0.55 * i) / l.p.length)) * D;
      g.beginPath();
      g.moveTo(l.p[i][0] * D, l.p[i][1] * D);
      for (let j = i + 1; j <= e; j++) g.lineTo(l.p[j][0] * D, l.p[j][1] * D);
      g.stroke();
    }
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - (prev || now)) / 1000);
    prev = now;
    clock += dt;
    let more = false;
    for (const l of L) {
      if (l.n >= l.p.length || (l.from && l.from.n <= l.at)) {
        more ||= l.n < l.p.length;
        continue;
      }
      const to = Math.min(l.p.length, l.n + 46 * l.v * dt * (0.3 + 1.5 * Math.max(0, Math.sin(clock * 8 + l.f * 0.2)))),
        a = Math.floor(l.n),
        b = Math.floor(to);
      if (b > a && b > 1) stroke(l, Math.max(0, a - 1), b - 1);
      l.n = to;
      more = true;
    }
    done = !more;
    raf = more ? requestAnimationFrame(frame) : 0;
  }
  const again = () => {
    done = true;
    cancelAnimationFrame(raf);
    requestAnimationFrame(lay);
  };
  root.append(canvas);
  lay();
  if (!done) raf = requestAnimationFrame(frame);
  addEventListener('resize', again);
  return () => {
    cancelAnimationFrame(raf);
    removeEventListener('resize', again);
    canvas.remove();
  };
}
