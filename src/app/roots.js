// The top of the index. One root grows out of the word that was pressed, forks behind the works and ends in the names of the categories: every category has
// its own roots, and they hold on to the works that belong to it. On a work or a name, those roots take on the colours of the skin. Near the pointer they
// tremble a little. The works and the names are ordinary links; without this file only the roots are missing.
import { $, $$, calm, clamp, el, phone } from './core.js';
import { dice, pencil, thread } from './rope.js';
import { coat } from './skin.js';

let been = false; // the roots are quicker the second time

const SEED = 11,
  NEAR = 130; // how far the pointer is felt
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
    was = '',
    L = [], // every line: points p, width w, where on its parent it begins (from, at), how far it has grown (n), its category and works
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
      word = $('#top nav a[aria-current=page]') ?? $('#top nav a'),
      r = word.getBoundingClientRect(),
      narrow = innerWidth < 760,
      from = [r.left - o.left + r.width / 2, r.bottom - o.top - 3 - Math.max(0, r.top - o.top - 60)],
      R = pics.map(rect),
      T = names.map(rect),
      now = JSON.stringify([from, R, T].flat(2).map(v => (typeof v === 'number' ? Math.round(v) : Object.values(v).map(Math.round))));
    if (now === was) return;
    was = now;
    W = root.clientWidth;
    H = Math.ceil(T.at(-1).y + T.at(-1).h + 12);
    D = Math.min(devicePixelRatio || 1, narrow ? 1.5 : 1.75, Math.sqrt(9e6 / (W * H)));
    canvas.width = Math.round(W * D);
    canvas.height = Math.round(H * D);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ink = pencil(g);
    skins = [];
    g.lineCap = g.lineJoin = 'round';
    const grown = L.map(l => l.n / l.p.length);
    lay(from, R, T, narrow);
    L.forEach((l, i) => (l.n = whole ? l.p.length : Math.floor((grown[i] ?? 0) * l.p.length)));
    paint();
  }

  /** Where all the roots run. */
  function lay(from, R, T, narrow) {
    const rnd = dice(SEED),
      step = narrow ? 8 : 9,
      list = T.at(1) && T[1].y > T[0].y + T[0].h * 0.6 && Math.abs(T[1].x - T[0].x) < 4, // the names stand under each other
      hold = R.map((r, i) => ({ ...r, i, k: works[i].dataset.cat }));
    // a place that would be hidden behind a picture moves to the nearer edge of it
    const beside = (x, y, pad) => {
      for (const r of hold)
        if (y > r.y - 4 && y < r.y + r.h + 4 && x > r.x - pad && x < r.x + r.w + pad) x = x < r.x + r.w / 2 ? r.x - pad : r.x + r.w + pad;
      return clamp(x, 3, W - 3);
    };
    L = [];
    T.forEach((t, c) => {
      const k = names[c].dataset.cat,
        mine = hold.filter(r => r.k === k).sort((a, b) => a.y - b.y),
        // works beside each other share the roots of their category between them
        rows = [];
      for (const r of mine) {
        const row = rows.find(q => q.some(b => r.y < b.y + b.h * 0.8 && b.y < r.y + r.h * 0.8) && r.i !== 0);
        if (row) row.push(r);
        else rows.push([r]);
      }
      const many = narrow ? Math.min(5, 2 + mine.length) : Math.min(9, 3 + mine.length * 2),
        end = list ? [t.x - 5, t.y + t.h / 2 + 1] : [t.x + t.w / 2, t.y + 5];
      for (let j = 0; j < many; j++) {
        const P = [[from[0] + (rnd() - 0.5) * 7, from[1]]],
          held = [];
        P.push([from[0] + (rnd() - 0.5) * 16, from[1] + 12 + rnd() * 8]);
        // free: down towards its own end, along the edges of whatever is in the way
        const wander = (to, last) => {
          const a = P.at(-1),
            dy = to[1] - a[1],
            n = Math.floor(dy / (narrow ? 150 : 210));
          for (let q = 1; q <= n; q++) {
            const f = q / (n + 1),
              x = a[0] + (to[0] - a[0]) * (last ? f * f * (3 - 2 * f) : f) + (rnd() - 0.5) * W * (narrow ? 0.2 : 0.075),
              y = a[1] + dy * f + (rnd() - 0.5) * 40;
            P.push([beside(x, y, 5 + rnd() * (narrow ? 6 : 13)), y]);
          }
        };
        for (const row of rows) {
          const r = row[j % row.length],
            pad = 4 + rnd() * (narrow ? 6 : 13),
            a = P.at(-1),
            turn = Math.floor(j / row.length) % 2,
            left = a[0] < r.x + r.w / 2 ? !turn : !!turn,
            x = clamp(left ? r.x - pad : r.x + r.w + pad, 3, W - 3),
            inn = left ? 1 : -1;
          held.push(r.i);
          wander([x, r.y - 20], false);
          P.push(
            [x + inn * r.w * (0.1 + rnd() * 0.16), r.y - 5 - rnd() * 9],
            [x, r.y + r.h * (0.16 + rnd() * 0.12)],
            [x + (rnd() - 0.5) * 5, r.y + r.h * (0.5 + rnd() * 0.2)],
          );
          P.push([x + inn * (4 + rnd() * r.w * 0.12), r.y + r.h + 6 + rnd() * 16]);
        }
        if (list) {
          // down the margin beside the names, then across to its own
          const lane = 7 + (c / T.length) * 26 + rnd() * 22;
          wander([lane, T[0].y - 30], true);
          P.push([lane, Math.min(T[0].y - 20 + rnd() * 20, end[1] - 34)]);
          if (end[1] - T[0].y > 90) P.push([lane + (rnd() - 0.5) * 9, (T[0].y + end[1]) / 2]);
          P.push([lane + 5, end[1] - 24 + rnd() * 6], [(lane + end[0]) / 2 + 6, end[1] - 3 + rnd() * 5], end);
        } else {
          wander([end[0], end[1] - 60], true);
          P.push([end[0] + (rnd() - 0.5) * 34, end[1] - 46 - rnd() * 16], [end[0] + (rnd() - 0.5) * 3, end[1]]);
        }
        const p = thread(P, step, narrow ? 2.6 : 4.6, rnd),
          main = {
            p,
            w: (narrow ? 1.9 : 2.5) * (0.55 + rnd() * 0.6),
            thin: 0.62,
            f: rnd() * 6,
            from: null,
            at: 0,
            n: 0,
            k,
            held,
            v: 0.75 + rnd() * 0.5,
          };
        L.push(main);
        hairs(main, rnd, narrow, step);
      }
    });
    for (const l of L) {
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1e9,
        y1 = -1e9;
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
  /** Fine side roots. */
  function hairs(m, rnd, narrow, step) {
    const every = narrow ? 13 : 9;
    for (let i = 7 + Math.floor(rnd() * every); i < m.p.length - 5; i += Math.floor(every * (0.4 + rnd() * 1.4))) {
      const grow = (from, at, x, y, a, n, w) => {
        const p = [[x, y]];
        let turn = (rnd() - 0.5) * 0.2;
        for (let q = 0; q < n; q++) {
          turn = turn * 0.82 + (rnd() - 0.5) * 0.24;
          a += turn + 0.045 * Math.cos(a);
          p.push([(x += Math.cos(a) * step * 0.72), (y += Math.sin(a) * step * 0.72)]);
        }
        const l = { p, w, thin: 0.85, f: rnd() * 6, from, at, n: 0, k: m.k, held: m.held, v: 0.5 };
        L.push(l);
        if (n > 9 && rnd() < 0.5) {
          const q = 3 + Math.floor(rnd() * (n - 6));
          grow(l, q, ...p[q], a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5), Math.floor(n * 0.5), w * 0.7);
        }
      };
      const [ax, ay] = m.p[i - 1],
        [bx, by] = m.p[i + 1];
      grow(
        m,
        i,
        ...m.p[i],
        Math.atan2(by - ay, bx - ax) + (rnd() < 0.5 ? -1 : 1) * (0.45 + rnd() * 0.75),
        Math.floor((narrow ? 4 : 5) + rnd() ** 2 * (narrow ? 13 : 24)),
        0.6 + rnd() * 0.5,
      );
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
  function stroke(l, a, b, pens) {
    const n = l.p.length - 1;
    for (let i = a; i < b; i += 4) {
      const e = Math.min(b, i + 4),
        q = 0.5 + 0.5 * Math.sin(i * 0.17 + l.f);
      g.strokeStyle = pens ? pens[Math.min(pens.length - 1, Math.floor((0.5 + 0.5 * Math.sin(i * 0.045 + l.f)) * pens.length))] : ink;
      g.globalAlpha = (0.42 + 0.55 * q) * (l.from ? 0.8 : 1);
      g.lineWidth = Math.max(0.45, l.w * (0.62 + 0.55 * q) * (1 - (l.thin * i) / n) + (pens ? 0.55 : 0)) * D;
      g.beginPath();
      let [x, y] = shift(...l.p[i], l.f);
      g.moveTo(x * D, y * D);
      for (let j = i + 1; j <= e; j++) {
        [x, y] = shift(...l.p[j], l.f);
        g.lineTo(x * D, y * D);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }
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
        if (ends && ends[0] < e && ends[1] > a) stroke(l, Math.max(a, ends[0]), Math.min(e, ends[1]), skins);
      });
    }
    g.restore();
  }

  // growing -------------------------------------------------------------------------------------------------------
  function grow(dt) {
    const line = scrollY - root.offsetTop + innerHeight * (phone ? 1.05 : 0.94);
    let more = false;
    for (const l of L) {
      const n = l.p.length;
      if (l.n >= n) continue;
      if (l.from && l.from.n <= l.at) {
        more ||= l.from.n < l.from.p.length;
        continue;
      }
      const head = l.p[Math.min(n - 1, Math.floor(l.n))][1];
      if (!l.from && head > line) continue; // waits for the visitor
      const late = Math.max(0, line - head - innerHeight * 0.5) * 4,
        // in small jerks, like something that pushes through the ground
        go = l.from ? 34 : ((been ? 2.4 : 1) * 1150 + late) / 9,
        to = Math.min(n, l.n + go * l.v * dt * (0.35 + 1.3 * Math.max(0, Math.sin(clock * 9 + l.f))));
      const a = Math.floor(l.n),
        b = Math.floor(to);
      if (b > a && b > 1) stroke(l, Math.max(0, a - 1), Math.min(n - 1, b - 1));
      l.n = to;
      more = true;
    }
    return more;
  }
  /** The colour runs from the place that was touched along its roots, both ways. */
  function colour(dt) {
    if (!lit) return false;
    let more = false;
    for (const [l, e] of lit.ends) {
      if (l.from && !e.on) {
        const p = lit.ends.get(l.from);
        if (!p || p[0] > l.at || p[1] < l.at) {
          more ||= !!p && (p[0] > 0 || p[1] < l.from.n - 1);
          continue;
        }
        e.on = true;
      }
      const [a, b] = e,
        go = Math.ceil(dt * (l.from ? 60 : 300)),
        top = Math.max(0, Math.floor(l.n) - 1);
      e[0] = Math.max(0, a - go);
      e[1] = Math.min(top, b + go);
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
      ends = new Map();
    skins = coat().map(c => pencil(g, rgb(c)));
    for (const l of L) {
      if (w >= 0 ? !l.held.includes(w) : l.k !== a.dataset.cat) continue;
      let i = l.from ? 0 : l.p.length - 1;
      if (!l.from && w >= 0) {
        // begins where the line passes the work
        const r = pics[w].getBoundingClientRect(),
          y = r.top + r.height / 2 - root.getBoundingClientRect().top,
          near = l.p.reduce((m, p, q) => (Math.abs(p[1] - y) < m[0] ? [Math.abs(p[1] - y), q] : m), [1e9, 0]);
        i = near[1];
      }
      i = Math.min(i, Math.max(0, Math.floor(l.n) - 1));
      ends.set(l, [i, i]);
    }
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
  measure();
  if (!whole) wake();
  document.fonts?.ready.then(() => !dead && measure());
  ro.observe(root);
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
