// Where the lines of the index run, and how they are drawn. One place after the other is joined to the nearest part of what is there already. The lines may pass
// behind the works, their loose ends come out again on another side, and each is a few strokes of a pen that presses now more and now less.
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
    over(r.x, r.y + r.h, r.x + Math.min(r.w, 190), r.y + r.h + (narrow ? 44 : 56), c => c + 2.5); // the caption
  }
  // Lines go on behind a work and come out somewhere else. Only along its sides nothing runs: that would look like a frame.
  for (const r of R) {
    over(r.x + S * 0.4, r.y, r.x + r.w - S * 0.4, r.y + r.h, c => 0.5 + c * (narrow ? 0.7 : 1.2));
    for (const x of [r.x, r.x + r.w]) over(x - S * 1.2, r.y + S, x + S * 1.2, r.y + r.h - S, c => c + 2.2);
  }

  if (list) for (const t of T) over(t.x + S * 0.5, t.y - S, t.x + t.w, t.y + t.h + S, () => 40);
  // One line comes out of the word and goes some way before anything leaves it, on a telephone until it is behind the first work.
  const free = narrow ? (R[0]?.y ?? from[1]) + 24 : from[1] + 58;
  over(0, 0, W, from[1] + (narrow ? 14 : 24), () => 14);

  const cell = (x, y) => clamp(Math.round(y / S), 0, Y - 1) * X + clamp(Math.round(x / S), 0, X - 1);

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
    if (l.hair && l.p.length > 4) {
      // a loose one does not run across a name
      const cut = l.p.findIndex(([x, y], i) => i > 3 && T.some(t => x > t.x - 8 && x < t.x + t.w + 8 && y > t.y - 2 && y < t.y + t.h + 2));
      if (cut > 0) {
        l.p.length = cut;
        l.d = l.d.map((d, i) => d * (1 - (i / cut) ** 2 * 0.8));
      }
    }
    // no corners
    for (let n = l.hair ? 5 : 9, p = l.p; n; n--)
      for (let i = 1; i < p.length - 1; i++) p[i] = [(p[i - 1][0] + 2 * p[i][0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * p[i][1] + p[i + 1][1]) / 4];
    const o = L.push(l) - 1;
    if (l.hair) return l;
    l.base = l.from ? l.from.base + l.at : 0;
    l.p.forEach(([x, y], i) => {
      const c = cell(x, y);
      if (own[c] >= 0 || (!l.from && y < free) || i >= (l.end ?? 1e9)) return;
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
      same = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1),
      lean = same < 0.25 ? 0 : Math.min(w.at, Math.round((narrow ? 4 : 5) + rnd() * 3)),
      at = w.at - lean,
      P = [m.p[at]],
      every = narrow ? 5 : 6;
    // the steps of the grid are ironed out
    const Q = w.P.map(p => [...p]);
    for (let n = 0; n < 14; n++)
      for (let i = 1; i < Q.length - 1; i++) for (const a of [0, 1]) Q[i][a] = (Q[i - 1][a] + 2 * Q[i][a] + Q[i + 1][a]) / 4;
    if (lean > 3) {
      const [ax, ay] = m.p[Math.min(at + 2, m.p.length - 1)],
        [bx, by] = Q[Math.min(2, Q.length - 1)] ?? [x, y];
      P.push([ax + clamp((bx - ax) * 0.12, -4, 4), ay + clamp((by - ay) * 0.12, -4, 4)]);
    }
    for (let i = 3; i < Q.length - 3; i += every) P.push([clamp(Q[i][0] + (rnd() - 0.5) * S, 4, W - 4), Q[i][1]]);
    P.push([x, y]);
    // what comes from below stops there: turning round would make a hook
    const z = Q[Math.max(0, Q.length - 4)] ?? [x, y];
    if (tail.length && (more.name || (x - z[0]) * (tail[0][0] - x) + (y - z[1]) * (tail[0][1] - y) >= -1)) P.push(...tail);
    // it runs along the other line for a little while before it leaves
    const start0 = lean ? Math.max(0, at - 5) : same > -0.35 ? Math.max(0, at - 10) : at,
      p = [...m.p.slice(start0, at).map(q => [...q]), ...thread(P, step, narrow ? 2.6 : 4.4, rnd)],
      bend = same < 0.75 && start0 < at ? Math.min(p.length - 1, at - start0 + 18) : 0;
    // and where it turns off sharply, it does so in a wide curve
    for (let n = 0; n < 60; n++) for (let i = 1; i < bend; i++) for (const a of [0, 1]) p[i][a] = (p[i - 1][a] + 2 * p[i][a] + p[i + 1][a]) / 4;
    // nothing else is joined to a loose end
    if (more.loose) more.end = p.findIndex(q => Math.hypot(q[0] - x, q[1] - y) < step) + 2;
    return add({ p, from: m, at: start0, f: rnd() * 6, own: 1, ...more });
  }

  {
    const [x, y] = from,
      s = x > W / 2 ? -1 : 1,
      u = narrow ? 0.62 : 1,
      down = Math.max(free + 26 - y, 84);
    add({
      p: thread(
        [
          [x, y],
          [x - s * 5 * u, y + down * 0.4],
          [x + s * 2 * u, y + down],
        ],
        step * 0.6,
        narrow ? 1 : 2,
        rnd,
      ),
      from: null,
      at: 0,
      f: 1,
      own: 0,
      k: '',
    });
  }

  // One line for every work. It goes in behind it, and its loose end comes out again on another side.
  const top = [...R].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const r of top) {
    const s = r.x + r.w / 2 < from[0] ? 1 : -1, // where it comes from
      x = r.x + r.w * (0.5 + s * (0.08 + rnd() * 0.24)),
      y = r.y + Math.min(r.h * 0.4, narrow ? 40 : 90),
      far = r.w * (0.3 + rnd() * 0.3),
      down = narrow ? 22 + rnd() * 30 : 50 + rnd() * 70;
    join(
      [x, y],
      [
        [x - s * far * 0.5, r.y + r.h * 0.75],
        [x - s * far * 0.8, r.y + r.h + down * 0.4],
        [x - s * far * (0.9 + rnd() * 0.3), r.y + r.h + down],
      ],
      { k: r.k, work: r.i, own: 1.1, loose: true },
    );
  }
  // the names
  for (const t of T) {
    const [x, y] = list ? [t.x - 5, t.y + t.h / 2 + 1] : [t.x + t.w / 2, t.y + 5];
    join(
      list ? [x - 30 - rnd() * 16, y - 12] : [clamp(x + (rnd() - 0.5) * 70, 20, W - 20), y - 64 - rnd() * 80],
      list
        ? [
            [x - 12, y - 1],
            [x, y],
          ]
        : [
            [x + (rnd() - 0.5) * 6, y - 24],
            [x, y],
          ],
      {
        k: t.k,
        name: true,
        loose: true,
        own: 0.5 + rnd() * 1.6,
      },
    );
  }
  // and the empty places, the emptiest first
  const low = T.length ? T[0].y - (narrow ? 30 : 60) : H,
    many = Math.round((W * low) / (narrow ? 30000 : 90000));
  for (let n = 0; n < many; n++) {
    let best = 0,
      to = null;
    for (let q = 0; q < 16; q++) {
      const x = 8 + rnd() * (W - 16),
        y = from[1] + 50 + rnd() * (low - from[1] - 50);
      if (cost[cell(x, y)] > 9 || R.some(r => x > r.x - 8 && x < r.x + r.w + 8 && y > r.y - 8 && y < r.y + r.h + 40)) continue;
      let d = 1e9;
      for (const l of L) for (let i = 0; i < l.p.length; i += 4) d = Math.min(d, (l.p[i][0] - x) ** 2 + (l.p[i][1] - y) ** 2);
      if (d > best) [best, to] = [d, [x, y]];
    }
    if (best > (narrow ? 300 : 2600)) join(to, [], { k: '', own: 0.22 + rnd() * 0.3 });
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
    for (let j = 1; j < n; j++) l.d[j] = Math.max(l.d[j], l.d[j - 1] * (l.from ? 0.955 : 0.85));
    const end = l.name ? 0.35 : 0.75;
    for (let j = 0; j < n; j++) l.d[j] *= 1 - end * clamp((j - n * 0.45) / (n * 0.55)) ** 1.5 * (l.kids?.some(c => c.at > j) ? 0 : 1);
  }
  L[0].d.forEach((d, i) => (L[0].d[i] = d * (0.45 + 0.55 * clamp(i / 14)))); // out of the word it comes thin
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
    if (n < 16) continue;
    const many = (m.sum > 4 ? 2 : 1) + (narrow ? 1 : 0);
    for (let q = 0; q < many; q++)
      loose.push(
        beside(
          m,
          Math.floor(rnd() * n * 0.45),
          n - 1 - Math.floor(rnd() * n * 0.25),
          (narrow ? 6 : 9) + rnd() * (narrow ? 26 : 26),
          0.5 + rnd() * 0.7,
          m.name ? 0 : Math.floor(rnd() * (narrow ? 24 : 22)),
        ),
      );
  }
  // Few tendrils, some of them very long. They leave almost along the line, swing out and curl at the end.
  const twig = (m, at, s, n, w, deep) => {
    let [x, y] = m.p[at];
    const [ax, ay] = m.p[Math.max(0, at - 2)],
      [bx, by] = m.p[Math.min(m.p.length - 1, at + 2)],
      p = [[x, y]],
      out = 0.5 + rnd() * 0.6, // how far it swings away from the line
      curl = rnd() < 0.6 ? s : -s;
    let a = Math.atan2(by - ay, bx - ax) + s * 0.12;
    for (let q = 0; q < n; q++) {
      const t = q / n;
      a += t < 0.4 ? (s * out) / (n * 0.4) : (curl * (0.25 + 2.6 * (t - 0.4) ** 2) * 2.2) / n + (rnd() - 0.5) * 0.08;
      p.push([(x += Math.cos(a) * step * 0.85), (y += Math.sin(a) * step * 0.85)]);
    }
    const l = add({ p, d: Float32Array.from(p, (_, i) => w * (1 - 0.85 * (i / n) ** 1.3)), from: m, at, f: rnd() * 6, k: m.k, hair: true });
    n = p.length;
    if (deep && n > 12) twig(l, Math.floor(n * (0.25 + rnd() * 0.3)), -s, Math.floor(n * (0.4 + rnd() * 0.4)), w * 0.7, deep - 1);
  };
  for (const m of [...bones, ...loose]) {
    let s = rnd() < 0.5 ? -1 : 1;
    for (let i = 8 + Math.floor(rnd() * 22); i < m.p.length - 4; i += Math.floor((narrow ? 11 : 18) + rnd() * (narrow ? 26 : 44))) {
      if (m.p[i][1] < from[1] + 34) continue;
      twig(m, i, s, Math.floor(9 + rnd() ** (narrow ? 1.5 : 2.2) * (narrow ? 34 : 46)), 0.6 + rnd() * 0.5, rnd() < 0.4 ? 1 : 0);
      if (rnd() < 0.7) s = -s;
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
  let best = [],
    least = 1e9;
  for (const seed of [4, 1, 9]) {
    try {
      const l = veins({ ...o, rnd: dice(seed) }),
        k = knots(l);
      if (k < least) [least, best] = [k, l];
      if (k < 14) break;
    } catch (e) {
      console.warn(e);
    }
  }
  return best;
}

const wave = (t, f) => 0.5 + 0.28 * Math.sin(t + f) + 0.22 * Math.sin(t * 2.3 + f * 1.7); // 0 … 1

/**
 * Draws a line from one of its points to another. A line is a few loose strokes of the pen that part and meet again, press hard and nearly lift off, with a
 * little soft pencil under the strong ones, as in Quinn's drawing of the machine. `ink`: the pencil; `pens`: the colours when it is touched.
 */
export function trace(g, D, l, a, b, ink, pens, shift = (x, y) => [x, y]) {
  const { p, d, f } = l,
    n = p.length;
  if (b <= a) return;
  if (pens && b - a > 9) {
    for (let i = a; i < b; i += 8) trace(g, D, l, i, Math.min(b, i + 8), ink, pens, shift);
    return;
  }
  l.pens ??= l.hair ? 1 : clamp(Math.round(1.2 + Math.max(...d) * 0.8), 2, 5);
  const C = [];
  for (let j = a; j <= b; j++) {
    const [x, y] = shift(...p[j], f),
      [ax, ay] = p[Math.max(0, j - 1)],
      [bx, by] = p[Math.min(n - 1, j + 1)],
      q = Math.hypot(bx - ax, by - ay) || 1;
    C.push([x, y, -(by - ay) / q, (bx - ax) / q, d[j], j]);
  }
  const shape = (off, wide) => {
    const A = [],
      B = [];
    for (const [x, y, nx, ny, d, j] of C) {
      const o = off(d, j),
        w = wide(d, j) / 2;
      A.push([x + nx * (o + w), y + ny * (o + w)]);
      B.push([x + nx * (o - w), y + ny * (o - w)]);
    }
    g.beginPath();
    for (const [x, y] of A.concat(B.reverse())) g.lineTo(x * D, y * D);
    g.fill();
  };
  if (!pens && !l.hair && d[a] > 1.1) {
    g.fillStyle = ink;
    g.globalAlpha = 0.2;
    shape(
      (d, j) => d * 1.6 * (wave(j * 0.13, f * 2) - 0.5),
      (d, j) => d * (0.6 + 3.4 * wave(j * 0.17, f + 1) ** 2),
    );
  }
  g.globalAlpha = l.hair ? 0.82 : 0.92;
  g.fillStyle = pens ? pens[Math.min(pens.length - 1, Math.floor((0.5 + 0.5 * Math.sin(a * 0.045 + f)) * pens.length))] : '#131313';
  for (let k = 0; k < l.pens; k++) {
    const side = k - (l.pens - 1) / 2,
      F = f + k * 2.17;
    shape(
      (d, j) => d * (side * (0.35 + 1.9 * wave(j * 0.11, f * 3) ** 2) + 1.1 * (wave(j * 0.16, F) - 0.5)) * Math.min(1, j / 8),
      (d, j) => {
        const press = Math.max(l.name && !k ? 0.5 : 0, clamp(wave(j * 0.24, F * 1.3) * 1.6 - 0.32));
        return (k ? 0.2 + d * 0.3 : 0.32 + d * 0.42) * (k ? press : 0.16 + 0.9 * press) * (1 + 0.25 * Math.sin(j * 1.9 + F)) + (pens ? 0.5 : 0);
      },
    );
  }
  g.globalAlpha = 1;
}
