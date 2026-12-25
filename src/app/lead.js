// The first page, after some play: fine roots come down from the word “Index”, and small works hang on them. That is where they all are.
// The index goes on in the same way (roots.js). Pressing one of them, or the word, opens it.
import { $, calm, el, img } from './core.js';
import { pencil } from './rope.js';
import { coat } from './skin.js';
import { lay as vessels, trace } from './veins.js';

// where the works hang: the middle of the upper edge and the width; in hundredths of the room to the right of the word, seen from the word
const WIDE = [
    [14, 24, 34],
    [54, 17, 27],
    [88, 27, 26],
    [36, 66, 30],
    [75, 62, 35],
  ],
  NARROW = [
    [26, 22, 32],
    [62, 16, 25],
    [92, 25, 21],
    [54, 58, 36],
  ];

/** `works`: [{ src, w, h }]. Returns what takes everything away again. */
export default async function lead(root, works) {
  const a = $('#top nav a'),
    word = $('.word', a) ?? a,
    canvas = el('canvas'),
    g = canvas.getContext('2d'),
    // the word in the menu is the link for the keyboard and for readers; these only repeat it
    box = el('a', { className: 'lead', href: a.href, tabIndex: -1 }, canvas);
  box.setAttribute('aria-hidden', 'true');
  let L = [],
    D = 1,
    ink = null,
    skins = null,
    raf = 0,
    prev = 0,
    clock = 0,
    done = calm,
    gone = false,
    was = '';
  const pics = (
    await Promise.all(
      works.map(async w => {
        const i = await img(w.src).catch(() => null);
        return i && el('img', { src: w.src, alt: '', draggable: false });
      }),
    )
  ).filter(Boolean);
  box.append(...pics);

  function lay() {
    const r = word.getBoundingClientRect(),
      narrow = innerWidth < 760,
      m = parseFloat(getComputedStyle(a.closest('#top')).paddingRight) || 16,
      now = [r.left, r.right, r.bottom, innerWidth, innerHeight].map(Math.round).join();
    if (now === was || !r.width) return;
    was = now;
    const x0 = r.left + r.width / 2,
      y0 = a.getBoundingClientRect().bottom - 2,
      u = Math.min(innerWidth - m - x0, narrow ? 1e3 : 370) / 100,
      R = [];
    let high = 0;
    pics.forEach((p, i) => {
      const s = (narrow ? NARROW : WIDE)[i];
      p.hidden = !s;
      if (!s) return;
      const w = s[2] * u,
        h = (w * works[i].h) / works[i].w,
        x = x0 + s[0] * u - w / 2,
        y = y0 + s[1] * u;
      R.push({ x, y, w, h, k: '', i });
      Object.assign(p.style, { left: `${x.toFixed(1)}px`, top: `${y.toFixed(1)}px`, width: `${w.toFixed(1)}px`, height: `${h.toFixed(1)}px` });
      high = Math.max(high, y + h);
    });
    // The same vessels as on the index, laid in the piece of the page around the works.
    const left = Math.round(Math.min(...R.map(r => r.x)) - 34);
    high = Math.ceil(high + 46);
    L = vessels({ from: [x0 - left, y0], R: R.map(r => ({ ...r, x: r.x - left })), T: [], list: false, narrow: true, W: innerWidth - left, H: high });
    for (const l of L) {
      for (const p of l.p) p[0] += left;
      // a little stronger than on the index: here they lie beside the lines of the machine
      l.d = l.d.map(d => d * (l.hair ? 1.25 : 1.6));
      l.n = 0;
      l.v ??= l.hair ? 0.45 : 1;
    }
    D = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * D);
    canvas.height = Math.round(high * D);
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = high + 'px';
    ink = pencil(g);
    g.lineCap = g.lineJoin = 'round';
    if (done) {
      for (const l of L) l.n = l.p.length;
      for (const p of pics) p.classList.add('in');
      paint();
    }
  }
  function paint() {
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const l of L) if (l.n > 1) stroke(l, 0, Math.floor(l.n) - 1);
  }
  function stroke(l, a, b) {
    if (!l.hair) {
      // the drawing of the machine keeps clear of it
      g.strokeStyle = '#e9e9e9';
      g.globalAlpha = 0.85;
      g.lineWidth = (l.d[a] + 5) * D;
      g.beginPath();
      for (let j = a; j <= b; j++) g.lineTo(l.p[j][0] * D, l.p[j][1] * D);
      g.stroke();
    }
    trace(g, D, l, a, b, ink, skins);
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
      const to = Math.min(l.p.length, l.n + 60 * l.v * dt * (0.3 + 1.5 * Math.max(0, Math.sin(clock * 8 + l.f * 0.2)))),
        a = Math.floor(l.n),
        b = Math.floor(to);
      if (b > a && b > 1) stroke(l, Math.max(0, a - 1), b - 1);
      l.n = to;
      // a work comes out where the root has got to
      if (l.work !== undefined && !l.hair && l.n > l.p.length * 0.4) pics[l.work].classList.add('in');
      more = true;
    }
    done = !more;
    raf = more ? requestAnimationFrame(frame) : 0;
  }
  const again = () => {
      done = true;
      cancelAnimationFrame(raf);
      requestAnimationFrame(() => gone || lay());
    },
    colour = on => () => {
      skins = on
        ? coat().map(c =>
            pencil(
              g,
              [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)),
            ),
          )
        : null;
      paint();
    },
    enter = colour(true),
    out = colour(false),
    end = () => {
      gone = true;
      cancelAnimationFrame(raf);
      removeEventListener('resize', again);
      a.removeEventListener('pointerenter', enter);
      a.removeEventListener('pointerleave', out);
      box.remove();
    };
  if (!root.isConnected) return end;
  root.append(box);
  lay();
  if (!done) raf = requestAnimationFrame(frame);
  addEventListener('resize', again);
  for (const e of [box, a]) {
    e.addEventListener('pointerenter', enter);
    e.addEventListener('pointerleave', out);
  }
  return end;
}
