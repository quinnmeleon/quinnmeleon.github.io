// The top of the index. One root grows out of the word that was pressed, forks behind the works and ends in the names of the categories: every category has
// its own roots, and they hold on to the works that belong to it. On a work or a name, those roots take on the colours of the skin. Near the pointer they
// tremble a little. The works and the names are ordinary links; without this file only the roots are missing.
import { graphite, trace } from './branch.js';
import { $, $$, calm, el } from './core.js';
import { coat } from './skin.js';
import { lay as laid } from './veins.js';

let been = false; // the roots are quicker the second time

const NEAR = 130; // how far the pointer is felt
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

export default function roots(root, { back } = {}) {
  const front = $('.front', root);
  if (!front) return { leave() {} };
  const canvas = el('canvas', { className: 'roots' }),
    g = canvas.getContext('2d'),
    names = $$('.kinds a', root),
    works = $$('.f', front),
    pics = works.map(w => $('.pic', w));
  canvas.setAttribute('aria-hidden', 'true');
  root.prepend(canvas);
  let W = 1,
    H = 1,
    D = 1,
    was = [], // where everything was when the lines were laid
    L = [], // every line, see veins.js; n: how far it has grown
    ink = null,
    skins = [],
    lit = null, // { k: which lines, a pair of ends for each }
    raf = 0,
    prev = 0,
    clock = 0,
    dead = false,
    whole = calm || back,
    ptr = { x: 0, y: 0, go: 0, box: null };

  function measure() {
    const o = root.getBoundingClientRect(),
      rect = e => {
        const r = e.getBoundingClientRect();
        return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
      },
      // the words under a work, as far as they reach
      words = w => {
        const rows = [...$('.cap', w).children].map(rect).filter(r => r.w);
        if (!rows.length) return { x: 0, y: 0, w: 0, h: 0, rows };
        const x = Math.min(...rows.map(r => r.x)),
          y = Math.min(...rows.map(r => r.y));
        return { x, y, w: Math.max(...rows.map(r => r.x + r.w)) - x, h: Math.max(...rows.map(r => r.y + r.h)) - y, rows };
      },
      word = $('#top nav a[aria-current=page]') ?? $('#top nav a'),
      r = word.getBoundingClientRect(),
      narrow = innerWidth < 760,
      from = [r.left - o.left + r.width / 2, r.bottom - o.top - 3 - Math.max(0, r.top - o.top - 60)],
      R = pics.map(rect),
      C = works.map(words),
      T = names.map(rect),
      now = [from, R, C, T].flat(2).flatMap(v => (typeof v === 'number' ? v : [v.x, v.y, v.w, v.h]));
    if (now.length === was.length && now.every((v, i) => Math.abs(v - was[i]) < 2.5)) return;
    was = now;
    W = root.clientWidth;
    H = Math.ceil(T.at(-1).y + T.at(-1).h + 12);
    D = Math.min(devicePixelRatio || 1, narrow ? 1.5 : 1.75, Math.sqrt(9e6 / (W * H)));
    canvas.width = Math.round(W * D);
    canvas.height = Math.round(H * D);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ink = graphite(g, D);
    skins = [];
    g.lineCap = g.lineJoin = 'round';
    const grown = L.map(l => l.n / l.p.length);
    lay(from, R, C, T, narrow);
    L.forEach((l, i) => (l.n = whole ? l.p.length : Math.floor((grown[i] ?? 0) * l.p.length)));
    paint();
  }

  /** Where all the roots run. */
  function lay(from, R, C, T, narrow) {
    const list = T.at(1) && T[1].y > T[0].y + T[0].h * 0.6 && Math.abs(T[1].x - T[0].x) < 4; // the names stand under each other
    R.forEach((r, i) => Object.assign(r, { i, k: works[i].dataset.cat }));
    T.forEach((t, i) => (t.k = names[i].dataset.cat));
    L = laid({ from, R, C, T, list, narrow, W, H });
    for (const l of L) {
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1e9,
        y1 = -1e9;
      l.n = 0;
      l.v ??= l.hair ? 0.5 : 0.75 + 0.5 * Math.abs(Math.sin(l.f * 3));
      l.boxes = [];
      l.p.forEach(([x, y], i) => {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
        if (i % 24 === 23 || i === l.p.length - 1) {
          l.boxes.push([x0, y0, x1, y1]);
          x0 = x1 = x;
          y0 = y1 = y;
        }
      });
    }
  }

  // drawing -------------------------------------------------------------------------------------------------------
  const shift = (x, y, f) => {
    if (!ptr.go) return [x, y];
    const dx = x - ptr.x,
      dy = y - ptr.y,
      d = Math.hypot(dx, dy);
    if (d > NEAR) return [x, y];
    const m = (1 - d / NEAR) ** 2 * ptr.go,
      s = Math.sin(clock * 21 + f + d * 0.05) * 3.4 + 3;
    return [x + (dx / (d || 1)) * m * s, y + (dy / (d || 1)) * m * s];
  };
  const stroke = (l, a, b, pens) => trace(g, D, l, a, b, ink, pens, shift);
  /** Everything there is so far, or only what lies in a box [x0, y0, x1, y1]. */
  function paint(box) {
    g.save();
    if (box) {
      g.beginPath();
      g.rect(...[box[0], box[1], box[2] - box[0], box[3] - box[1]].map(v => Math.round(v * D)));
      g.clip();
    }
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const l of L) {
      const ends = lit?.ends.get(l);
      l.boxes.forEach((b, i) => {
        const a = i * 24 ? i * 24 - 1 : 0,
          e = Math.min(l.n - 1, i * 24 + 23);
        if (e <= a || (box && (b[2] < box[0] - 8 || b[0] > box[2] + 8 || b[3] < box[1] - 8 || b[1] > box[3] + 8))) return;
        stroke(l, a, e);
        if (ends && ends[0] >= 0 && ends[0] < e && ends[1] > a) stroke(l, Math.max(a, ends[0]), Math.min(e, ends[1]), skins);
      });
    }
    g.restore();
  }

  // growing -------------------------------------------------------------------------------------------------------
  function grow(dt) {
    const line = scrollY - root.offsetTop + innerHeight * 1.05; /* never to be seen waiting */
    let more = false;
    for (const l of L) {
      const n = l.p.length;
      if (l.n >= n) continue;
      if (l.from && l.from.n <= l.at) {
        more ||= l.from.n < l.from.p.length;
        continue;
      }
      const head = l.p[Math.min(n - 1, Math.floor(l.n))][1];
      if (!l.hair && head > line) continue; // waits for the visitor
      const late = Math.max(0, line - head - innerHeight * 0.5) * 4,
        // in small jerks, like something that pushes through the ground
        go = l.hair ? 34 : ((been ? 2.4 : 1) * 1150 + late) / 9,
        to = Math.min(n, l.n + go * l.v * dt * (0.35 + 1.3 * Math.max(0, Math.sin(clock * 9 + l.f))));
      const a = Math.floor(l.n),
        b = Math.floor(to);
      if (b > a && b > 1) stroke(l, Math.max(0, a - 1), Math.min(n - 1, b - 1));
      l.n = to;
      more = true;
    }
    return more;
  }
  /** The colour runs from the place that was touched along its roots, up to the word and out into the fine ones. */
  function colour(dt) {
    if (!lit) return false;
    let more = false;
    for (const [l, e] of lit.ends) {
      if (e[0] < 0) {
        // not reached yet
        const p = l.hair ? lit.ends.get(l.from) : null,
          at = l.hair
            ? p && p[0] >= 0 && p[0] <= l.at && p[1] >= l.at
              ? 0
              : -1
            : Math.max(-1, ...e.kids.filter(c => lit.ends.get(c)[0] === 0).map(c => c.at));
        more = true;
        if (at < 0) continue;
        e[0] = e[1] = Math.min(at, Math.max(0, Math.floor(l.n) - 1));
      }
      const [a, b] = e,
        go = Math.ceil(dt * (l.hair ? 60 : 300)),
        top = Math.min(e.top, Math.max(0, Math.floor(l.n) - 1));
      e[0] = Math.max(0, a - go);
      e[1] = Math.max(b, Math.min(top, b + go));
      if (e[0] < a) stroke(l, e[0], a, skins);
      if (e[1] > b) stroke(l, b, e[1], skins);
      more ||= e[0] > 0 || e[1] < top;
    }
    return more;
  }
  function touch(a) {
    const key = a ? (a.dataset.cat ?? '') + works.indexOf(a) : '';
    if (key === (lit?.key ?? '')) return;
    const clean = lit;
    lit = null;
    if (clean) paint();
    if (!a) return;
    const w = works.indexOf(a),
      ends = new Map(),
      on = (l, from, top, kids = []) => ends.set(l, Object.assign([from, from], { top, kids }));
    skins = coat().map(c => graphite(g, D, rgb(c)));
    // the arms of the work, or of all works of the category and its name; then everything above them, up to the word
    for (const l of L)
      if (!l.hair && (w >= 0 ? l.work === w || (l.name && l.k === a.dataset.cat) : l.k && l.k === a.dataset.cat)) {
        const end = Math.max(0, Math.min(l.p.length, Math.floor(l.n)) - 1);
        on(l, end, l.p.length - 1);
      }
    for (const l of [...ends.keys()])
      for (let c = l, m = l.from; m; c = m, m = m.from) {
        const e = ends.get(m);
        if (!e) on(m, -1, c.at, [c]);
        else {
          e.top = Math.max(e.top, c.at);
          if (e.kids.includes(c)) break;
          e.kids.push(c);
        }
      }
    for (const l of L) if (l.hair && ends.has(l.from) && l.at <= ends.get(l.from).top) on(l, -1, l.p.length - 1);
    lit = { key, ends };
    wake();
  }

  function frame(now) {
    raf = 0;
    if (dead) return;
    const dt = Math.min(0.05, (now - (prev || now)) / 1000);
    prev = now;
    clock += dt;
    let more = false;
    try {
      more = grow(dt);
      if (ptr.go > 0) {
        // what trembles is drawn again, together with the place where it trembled before
        const b = [ptr.x - NEAR - 12, ptr.y - NEAR - 12, ptr.x + NEAR + 12, ptr.y + NEAR + 12],
          o = ptr.box ?? b;
        ptr.go = ptr.go < 0.03 ? 0 : ptr.go * Math.exp(-3.2 * dt);
        paint([Math.min(b[0], o[0]), Math.min(b[1], o[1]), Math.max(b[2], o[2]), Math.max(b[3], o[3])]);
        ptr.box = ptr.go ? b : null;
        more = true;
      }
      more = colour(dt) || more;
    } catch (e) {
      console.error(e);
      leave();
      canvas.remove();
      return;
    }
    if (more) wake();
    else prev = 0;
  }
  // the bar at the top lies over the page only when the page has moved
  const still = () => root.classList.toggle('atop', scrollY < 6);
  const scrolled = () => {
    still();
    wake();
  };
  const wake = () => {
    if (!raf && !dead && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const move = e => {
    if (e.pointerType !== 'mouse' || calm) return;
    const o = root.getBoundingClientRect(),
      x = e.clientX - o.left,
      y = e.clientY - o.top;
    if (y < H + NEAR) {
      ptr.go = Math.min(1, ptr.go + Math.hypot(x - ptr.x, y - ptr.y) * 0.006);
      ptr.x = x;
      ptr.y = y;
      wake();
    }
  };
  const over = e => e.pointerType === 'mouse' && touch(e.target.closest?.('.f,.kinds a') ?? null),
    focus = e => touch(e.target.closest?.('.f,.kinds a') ?? null),
    ro = new ResizeObserver(measure);
  // once, when the words have their letters: the places of the names depend on them
  Promise.race([document.fonts?.ready, new Promise(ok => setTimeout(ok, 700))]).then(() => {
    if (dead) return;
    measure();
    ro.observe(root);
    if (!whole) wake();
  });
  root.addEventListener('pointermove', move, { passive: true });
  root.addEventListener('pointerover', over, { passive: true });
  root.addEventListener('focusin', focus);
  addEventListener('scroll', scrolled, { passive: true });
  still();
  document.addEventListener('visibilitychange', wake);
  function leave() {
    dead = true;
    been = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    removeEventListener('scroll', scrolled);
    document.removeEventListener('visibilitychange', wake);
  }
  return { leave };
}
