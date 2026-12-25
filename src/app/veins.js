// Where the roots of the index run. They are laid the way blood vessels are: one place after the other is joined to the nearest part of what is there
// already, round the works and not through them, and a vessel is as thick as everything that it feeds. So nothing runs side by side in a bundle.
import { clamp } from './core.js';
import { dice, thread } from './rope.js';

/**
 * from: where the first one begins; R: works { x, y, w, h, k, i }; T: names { x, y, w, h, k }; list: the names stand under each other.
 * Every line: p points, d thickness at each, from/at where on another line it begins, k category, work it leads to, name it ends in, hair.
 */
function veins({ from, R, T, list, narrow, W, H, rnd }) {
  const S = W / (narrow ? 48 : 100), // everything goes by the width, so that a wider window shows the same roots
    FAR = narrow ? 0.12 : 0.42,
    step = S * (narrow ? 0.86 : 0.6),
    X = Math.ceil(W / S) + 1,
    Y = Math.ceil(H / S) + 1,
    cost = new Float32Array(X * Y),
    own = new Int32Array(X * Y).fill(-1), // which line passes here, and where on it
    far = new Float64Array(X * Y), // not rounded: a rounded one would be passed again and again
    back = new Int32Array(X * Y),
    L = [];

  // The ground: soft and hard places make the lines wind. Works are walls, their edges are good to hold on to.
  const soft = (() => {
    const n = narrow ? 6 : 7,
      w = Math.ceil(X / n) + 2,
      v = Float32Array.from({ length: w * 99 }, rnd),
      s = t => t * t * (3 - 2 * t);
    return (x, y) => {
      const a = Math.floor(x / n),
        b = Math.floor(y / n),
        u = s(x / n - a),
        q = s(y / n - b),
        o = Math.min(b, 97) * w + a;
      return (v[o] * (1 - u) + v[o + 1] * u) * (1 - q) + (v[o + w] * (1 - u) + v[o + w + 1] * u) * q;
    };
  })();
  for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) cost[y * X + x] = 0.35 + 2.4 * soft(x, y) ** 1.6 + (x < 1 || x > X - 3 ? 1 : 0);
  const over = (x0, y0, x1, y1, f) => {
    for (let y = Math.max(0, Math.round(y0 / S)); y <= Math.min(Y - 1, Math.round(y1 / S)); y++)
      for (let x = Math.max(0, Math.round(x0 / S)); x <= Math.min(X - 1, Math.round(x1 / S)); x++) cost[y * X + x] = f(cost[y * X + x]);
  };
  for (const r of R) {
    over(r.x - S, r.y - S, r.x + r.w + S, r.y + r.h + S, c => c * 0.6);
    over(r.x, r.y + r.h, r.x + Math.min(r.w, 190), r.y + r.h + (narrow ? 44 : 56), c => c + 2.5); // the caption
  }
  for (const r of R) over(r.x + S * 0.4, r.y + S * 0.4, r.x + r.w - S * 0.4, r.y + r.h - S * 0.4, () => 14);

  if (list) for (const t of T) over(t.x + S * 0.5, t.y - S, t.x + t.w, t.y + t.h + S, () => 40);
  const free = from[1] + (narrow ? 14 : 24); // nothing runs behind the menu: the first fork comes under it
  over(0, 0, W, free - S * 0.5, () => 14);

  const cell = (x, y) => clamp(Math.round(y / S), 0, Y - 1) * X + clamp(Math.round(x / S), 0, X - 1),
    outside = (x, y, pad) => {
      for (const r of R)
        if (y > r.y - 3 && y < r.y + r.h + 3 && x > r.x - pad && x < r.x + r.w + pad) x = x < r.x + r.w / 2 ? r.x - pad : r.x + r.w + pad;
      return clamp(x, 5, W - 5);
    };

  // the cheapest way from a place to anything that is already there
  const heap = [];
  const push = (c, d) => {
    let i = heap.push([d, c]) - 1;
    while (i) {
      const u = (i - 1) >> 1;
      if (heap[u][0] <= heap[i][0]) break;
      [heap[u], heap[i]] = [heap[i], heap[u]];
      i = u;
    }
  };
  const pop = () => {
    const top = heap[0],
      last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let c = 2 * i + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[i][0] <= heap[c][0]) break;
        [heap[c], heap[i]] = [heap[i], heap[c]];
        i = c;
      }
    }
    return top;
  };
  function way(x, y, k) {
    far.fill(1e9);
    heap.length = 0;
    const start = cell(x, y);
    far[start] = 0;
    back[start] = -1;
    push(start, 0);
    let best = 1e9,
      end = -1;
    while (heap.length) {
      const [d, c] = pop();
      if (d >= best) break;
      if (d > far[c]) continue;
      if (own[c] >= 0) {
        // a long way round to the word counts as well: so there are several strong ones instead of one that everything hangs on
        const l = L[own[c] >> 12],
          i = own[c] & 4095,
          t = d + (k && l.k !== k ? (narrow ? 7 : 5) : 0) + (i < 3 && l.from ? 6 : 0) + (l.base + i) * FAR;
        if (t < best) [best, end] = [t, c];
      }
      const cx = c % X,
        cy = (c - cx) / X;
      for (let v = -1; v < 2; v++)
        for (let u = -1; u < 2; u++) {
          const nx = cx + u,
            ny = cy + v;
          if ((!u && !v) || nx < 0 || ny < 0 || nx >= X || ny >= Y) continue;
          const n = ny * X + nx,
            // blood runs down: a way that has to climb is a long way
            t = d + (u && v ? 1.41 : 1) * cost[n] * (v > 0 ? 2.6 : v ? 1 : 1.25);
          if (t < far[n]) {
            far[n] = t;
            back[n] = c;
            push(n, t);
          }
        }
    }
    if (end < 0) return null;
    const P = [];
    for (let c = back[end]; c >= 0; c = back[c]) P.push([(c % X) * S, Math.floor(c / X) * S]);
    return { l: L[own[end] >> 12], at: own[end] & 4095, P };
  }
  function add(l) {
    const o = L.push(l) - 1;
    if (l.hair) return l;
    l.base = l.from ? l.from.base + l.at : 0;
    l.p.forEach(([x, y], i) => {
      const c = cell(x, y);
      if (own[c] >= 0 || (!l.from && y < free)) return;
      own[c] = (o << 12) | i;
      // the next one keeps its distance
      for (let v = -2; v < 3; v++)
        for (let u = -2; u < 3; u++) {
          const n = c + v * X + u;
          if (n >= 0 && n < cost.length && cost[n] < 9) cost[n] += (u || v ? 0.5 : 1.5) * (l.p.length - i > 6 ? 1 : 0);
        }
    });
    return l;
  }
  /** Joins the place to the rest; `tail` goes on from there. */
  function join([x, y], tail, more) {
    const w = way(x, y, more.k);
    if (!w) return null;
    const m = w.l,
      // leaves the other line earlier and in its direction, so that the fork is a narrow one
      // whether the new line goes on in about the direction that the other one has there
      go = (a, b) => [b[0] - a[0], b[1] - a[1]],
      [ux, uy] = go(m.p[Math.max(0, w.at - 3)], m.p[Math.min(m.p.length - 1, w.at + 3)]),
      [vx, vy] = w.P.length > 1 ? go(w.P[0], w.P[Math.min(4, w.P.length - 1)]) : [ux, uy],
      lean = ux * vx + uy * vy < 0 || !m.from ? 0 : Math.min(w.at, Math.round((narrow ? 4 : 5) + rnd() * 3)),
      at = w.at - lean,
      pad = () => (narrow ? 4 + rnd() * 4 : 7 + rnd() * 8),
      P = [m.p[at]],
      every = narrow ? 6 : 5;
    // the steps of the grid are ironed out
    const Q = w.P.map(p => [...p]);
    for (let n = 0; n < 4; n++)
      for (let i = 1; i < Q.length - 1; i++) for (const a of [0, 1]) Q[i][a] = (Q[i - 1][a] + 2 * Q[i][a] + Q[i + 1][a]) / 4;
    if (lean > 3) {
      const [ax, ay] = m.p[Math.min(at + 2, m.p.length - 1)],
        [bx, by] = Q[Math.min(2, Q.length - 1)] ?? [x, y];
      P.push([ax + clamp((bx - ax) * 0.12, -4, 4), ay + clamp((by - ay) * 0.12, -4, 4)]);
    }
    for (let i = 3; i < Q.length - 3; i += every) P.push([outside(Q[i][0] + (rnd() - 0.5) * S * 0.7, Q[i][1], pad()), Q[i][1]]);
    P.push([x, y]);
    // what comes from below stops there: turning round would make a hook
    const z = Q[Math.max(0, Q.length - 4)] ?? [x, y];
    if (tail.length && (x - z[0]) * (tail[0][0] - x) + (y - z[1]) * (tail[0][1] - y) >= -1) P.push(...tail);
    return add({ p: thread(P, step, narrow ? 1.6 : 3.4, rnd), from: m, at, f: rnd() * 6, own: 1, ...more });
  }

  add({
    p: thread([from, [from[0] + 2, from[1] + (narrow ? 11 : 17)], [from[0] - 2, from[1] + (narrow ? 26 : 42)]], step * 0.5, 0, rnd),
    from: null,
    at: 0,
    f: 1,
    own: 0,
    k: '',
  });

  // two arms for every work: down its sides and in under it
  const top = [...R].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const r of top) {
    const gap = narrow ? 5 : 9,
      small = r.w < W * 0.16,
      sides = [-1, 1].sort((a, b) => Math.abs(r.x + (a > 0 ? r.w : 0) - from[0]) - Math.abs(r.x + (b > 0 ? r.w : 0) - from[0]));
    if (small && rnd() < 0.55) sides.pop();
    sides.forEach((s, n) => {
      const x = clamp(s < 0 ? r.x - gap - rnd() * 4 : r.x + r.w + gap + rnd() * 4, 3, W - 3),
        y = r.y + r.h * (0.5 + rnd() * 0.3),
        under = r.y + r.h + 7 + rnd() * 10,
        inn = r.w * (0.1 + rnd() * 0.2);
      join(
        [x, y],
        [
          [x + s * rnd() * 3, r.y + r.h - 8],
          [x - s * inn * 0.45, under],
          [x - s * inn, under + 12 + rnd() * 16],
        ],
        { k: r.k, work: r.i, own: n ? 0.8 : 1.3 },
      );
    });
  }
  // the names
  for (const t of T) {
    const [x, y] = list ? [t.x - 5, t.y + t.h / 2 + 1] : [t.x + t.w / 2, t.y + 5];
    join(
      list ? [x - 30 - rnd() * 16, y - 12] : [x + (rnd() - 0.5) * 16, y - 34],
      list
        ? [
            [x - 12, y - 1],
            [x, y],
          ]
        : [
            [x + 1, y - 14],
            [x, y],
          ],
      {
        k: t.k,
        name: true,
        own: 0.5 + rnd() * 1.6,
      },
    );
  }
  // and the empty places, the emptiest first
  const low = T.length ? T[0].y - (narrow ? 30 : 60) : H,
    many = Math.round((W * low) / (narrow ? 62000 : 90000));
  for (let n = 0; n < many; n++) {
    let best = 0,
      to = null;
    for (let q = 0; q < 16; q++) {
      const x = 8 + rnd() * (W - 16),
        y = from[1] + 50 + rnd() * (low - from[1] - 50);
      if (cost[cell(x, y)] > 9) continue;
      let d = 1e9;
      for (const l of L) for (let i = 0; i < l.p.length; i += 4) d = Math.min(d, (l.p[i][0] - x) ** 2 + (l.p[i][1] - y) ** 2);
      if (d > best) [best, to] = [d, [x, y]];
    }
    if (best > (narrow ? 500 : 2600)) join(to, [], { k: '', own: 0.22 + rnd() * 0.3 });
  }

  // thickness: what a line carries at each of its points
  for (let i = L.length - 1; i >= 0; i--) {
    const l = L[i],
      n = l.p.length;
    l.sum = l.own;
    const load = new Float32Array(n);
    for (const c of l.kids ?? []) {
      l.sum += c.sum;
      load[c.at] += c.sum;
    }
    if (l.from) (l.from.kids ??= []).push(l);
    l.d = new Float32Array(n);
    let f = l.own;
    for (let j = n - 1; j >= 0; j--) {
      f += load[j];
      l.d[j] = (narrow ? 0.92 : 1.3) * f ** 0.5;
    }
    // no steps where something branches off, and a fine end
    for (let j = 1; j < n; j++) l.d[j] = Math.max(l.d[j], l.d[j - 1] * 0.955);
    const end = l.name ? 0.35 : 0.75;
    for (let j = 0; j < n; j++) l.d[j] *= 1 - end * clamp((j - n * 0.45) / (n * 0.55)) ** 1.5 * (l.kids?.some(c => c.at > j) ? 0 : 1);
  }
  L[0].d.forEach((d, i) => (L[0].d[i] = d * (0.4 + 0.6 * clamp(i / L[0].d.length)))); // out of the word it comes thin
  const bones = L.slice(1);

  // Thinner ones go with them, loosely, now on this side and now on the other. Round a work they are more, and hang on below it.
  const beside = (m, i0, i1, wide, w, tail) => {
    const p = [],
      n = i1 - i0,
      f = [rnd() * 6, rnd() * 6],
      s = rnd() < 0.5 ? -1 : 1,
      long = 0.05 + rnd() * 0.05;
    for (let i = 0; i <= n; i++) {
      const [x, y] = m.p[i0 + i],
        [ax, ay] = m.p[Math.max(0, i0 + i - 3)],
        [bx, by] = m.p[Math.min(m.p.length - 1, i0 + i + 3)],
        q = Math.hypot(bx - ax, by - ay) || 1,
        o = s * wide * (0.35 + Math.sin(i * long + f[0]) + 0.35 * Math.sin(i * long * 2.7 + f[1])) * Math.min(1, i / 12, tail ? 1 : (n - i) / 12);
      p.push([x - ((by - ay) / q) * o, y + ((bx - ax) / q) * o]);
    }
    if (tail) {
      let [x, y] = p.at(-1),
        a = Math.atan2(y - p.at(-4)[1], x - p.at(-4)[0]),
        b = (rnd() - 0.5) * 0.1;
      for (let q = 0; q < tail; q++) {
        b = b * 0.95 + (rnd() - 0.5) * 0.06;
        a += b + 0.07 * Math.cos(a); // falls
        p.push([(x += Math.cos(a) * step), (y += Math.sin(a) * step)]);
      }
    }
    const e = p.length - 1;
    return add({ p, d: Float32Array.from(p, (_, i) => w * (1 - 0.6 * (i / e) ** 2)), from: m, at: i0, f: rnd() * 6, k: m.k, hair: true, v: 3 });
  };
  const loose = [];
  for (const m of bones) {
    const n = m.p.length;
    if (n < 14) continue;
    if (m.work !== undefined)
      for (let q = 0; q < (narrow ? 2 : 3); q++)
        loose.push(
          beside(
            m,
            Math.floor(rnd() * n * 0.35),
            n - 3 - Math.floor(rnd() * n * 0.15),
            (narrow ? 3 : 6) + rnd() * (narrow ? 5 : 12),
            0.8 + rnd() * 0.8,
            Math.floor(5 + rnd() * (narrow ? 14 : 24)),
          ),
        );
    else if (n > 24)
      loose.push(
        beside(
          m,
          Math.floor(rnd() * n * 0.3),
          n - 1 - Math.floor(rnd() * n * 0.2),
          (narrow ? 4 : 7) + rnd() * (narrow ? 5 : 12),
          0.8 + rnd() * 0.7,
          0,
        ),
      );
    if (m.sum > 6) loose.push(beside(m, Math.floor(rnd() * n * 0.4), n - 1, (narrow ? 5 : 9) + rnd() * (narrow ? 5 : 10), 1 + rnd() * 0.8, 0));
  }
  // capillaries leave in the direction of the flow and fork once or twice
  const twig = (m, at, a, n, w, bend, deep) => {
    let [x, y] = m.p[at];
    const p = [[x, y]];
    let b = bend;
    for (let q = 0; q < n; q++) {
      b = b * 0.97 + (rnd() - 0.5) * 0.05;
      a += b;
      p.push([(x += Math.cos(a) * step * 0.8), (y += Math.sin(a) * step * 0.8)]);
    }
    const l = add({ p, d: Float32Array.from(p, (_, i) => Math.max(0.4, w * (1 - (0.65 * i) / n))), from: m, at, f: rnd() * 6, k: m.k, hair: true });
    if (deep && n > 6) {
      const q = Math.floor(n * (0.3 + rnd() * 0.3)),
        s = bend > 0 ? -1 : 1;
      twig(
        l,
        q,
        Math.atan2(p[q + 1][1] - p[q][1], p[q + 1][0] - p[q][0]) + s * (0.35 + rnd() * 0.35),
        Math.floor(n * (0.45 + rnd() * 0.3)),
        w * 0.75,
        s * 0.03,
        deep - 1,
      );
    }
  };
  for (const m of [...bones, ...loose]) {
    let s = rnd() < 0.5 ? -1 : 1;
    for (let i = 6 + Math.floor(rnd() * 16); i < m.p.length - 3; i += Math.floor((narrow ? 13 : 12) + rnd() * 22)) {
      if (m.p[i][1] < from[1] + 40) continue;
      const [ax, ay] = m.p[i - 1],
        [bx, by] = m.p[i + 1];
      twig(
        m,
        i,
        Math.atan2(by - ay, bx - ax) + s * (0.4 + rnd() * 0.4),
        Math.floor((narrow ? 5 : 8) + rnd() * (narrow ? 13 : 22)),
        0.75 + rnd() * 0.45,
        s * (rnd() - 0.35) * 0.09,
        rnd() < 0.6 ? 2 : 1,
      );
      if (rnd() < 0.75) s = -s;
    }
  }
  return L;
}

/** How awkward they came out: hooks, loops and ways that climb, thick ones above all. */
function knots(L) {
  let sum = 0;
  for (const { p, d, hair } of L) {
    if (hair) continue;
    let up = 0;
    for (let i = 5; i < p.length - 5; i++) {
      const [x, y] = p[i],
        [ax, ay] = [x - p[i - 5][0], y - p[i - 5][1]],
        [bx, by] = [p[i + 5][0] - x, p[i + 5][1] - y],
        turn = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
      if (turn > 1.5) sum += (turn - 1.5) * d[i];
      up = p[i + 1][1] < y ? up + y - p[i + 1][1] : 0;
      if (up > 18) sum += 0.12 * d[i];
      for (let j = i + 14; j < Math.min(p.length, i + 60); j += 3) if (Math.hypot(p[j][0] - x, p[j][1] - y) < 9) sum += 0.5 * d[i];
    }
  }
  return sum;
}

/** Every window is another ground: of a few ways to lay them, the first without knots, or the one with the fewest. */
export function lay(o) {
  let best = null,
    least = 1e9;
  for (const seed of [4, 1, 9]) {
    const l = veins({ ...o, rnd: dice(seed) }),
      k = knots(l);
    if (k < least) [least, best] = [k, l];
    if (k < 14) break;
  }
  return best;
}

/** Draws a line from one of its points to another, in pencil or in the colours of `pens`. */
export function trace(g, D, l, a, b, ink, pens, shift = (x, y) => [x, y]) {
  for (let i = a; i < b; i += 4) {
    const e = Math.min(b, i + 4),
      q = 0.5 + 0.5 * Math.sin(i * 0.17 + l.f),
      w = l.d[i];
    g.fillStyle = g.strokeStyle = pens ? pens[Math.min(pens.length - 1, Math.floor((0.5 + 0.5 * Math.sin(i * 0.045 + l.f)) * pens.length))] : ink;
    g.globalAlpha = w > 2.2 ? 0.94 : (0.42 + 0.55 * q) * (l.hair ? 0.8 : 1);
    if (w > 2.2) {
      // a thick one is a shape with two uneven sides, a thin one a line
      const A = [],
        B = [];
      for (let j = i; j <= e; j++) {
        const [x, y] = shift(...l.p[j], l.f),
          [ax, ay] = shift(...l.p[Math.max(0, j - 1)], l.f),
          [bx, by] = shift(...l.p[Math.min(l.p.length - 1, j + 1)], l.f),
          d = Math.hypot(bx - ax, by - ay) || 1,
          nx = -(by - ay) / d,
          ny = (bx - ax) / d,
          r = l.d[j] * 0.5 + (pens ? 0.3 : 0),
          u = r * (1 + 0.16 * Math.sin(j * 0.9 + l.f) + 0.1 * Math.sin(j * 2.3)),
          v = r * (1 + 0.16 * Math.sin(j * 0.7 + l.f * 2) + 0.1 * Math.sin(j * 2.9));
        A.push([(x + nx * u) * D, (y + ny * u) * D]);
        B.unshift([(x - nx * v) * D, (y - ny * v) * D]);
      }
      g.beginPath();
      for (const p of A.concat(B)) g.lineTo(...p);
      g.fill();
      continue;
    }
    g.lineWidth = Math.max(0.45, w * (0.72 + 0.5 * q) + (pens ? 0.55 : 0)) * D;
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
