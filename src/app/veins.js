// Where the branches of the index run (branch.js draws them). One place after the other is joined to the nearest part of what is there already. They may pass
// behind the works, their loose ends come out again on another side. They are few, and there is paper between them.
import { gnarl, hook } from './branch.js';
import { clamp } from './core.js';
import { dice, thread } from './rope.js';

/**
 * from: where the first one begins; R: works { x, y, w, h, k, i }; C: the words under them { x, y, w, h, rows }; T: names { x, y, w, h, k };
 * list: the names stand under each other.
 * Every line: p points, d thickness at each, from/at where on another line it begins, k category, work it leads to, name it ends in.
 */
function veins({ from, R, C, T, list, narrow, W, H, rnd }) {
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
  for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) cost[y * X + x] = 0.35 + 2.4 * soft(x, y) ** 1.6 + (x < 2 || x > X - 4 ? 1.4 : 0);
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
  let many = 0;
  const key = new Float64Array(X * Y * 8), // a heap: how far, and which cell
    val = new Int32Array(X * Y * 8);
  const push = (c, d) => {
    let i = many++;
    while (i) {
      const u = (i - 1) >> 1;
      if (key[u] <= d) break;
      key[i] = key[u];
      val[i] = val[u];
      i = u;
    }
    key[i] = d;
    val[i] = c;
  };
  /** The nearest one goes; its cell. */
  const pop = () => {
    const top = val[0],
      d = key[--many],
      v = val[many];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= many) break;
      if (c + 1 < many && key[c + 1] < key[c]) c++;
      if (d <= key[c]) break;
      key[i] = key[c];
      val[i] = val[c];
      i = c;
    }
    key[i] = d;
    val[i] = v;
    return top;
  };
  function way(x, y, k) {
    far.fill(1e9);
    many = 0;
    const start = cell(x, y);
    far[start] = 0;
    back[start] = -1;
    push(start, 0);
    let best = 1e9,
      end = -1;
    while (many) {
      const d = key[0],
        c = pop();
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
          if (t < far[n] && t < best) {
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
    const end = l.end && l.p[l.end];
    for (let n = 4, p = l.p; n; n--)
      for (let i = 1; i < p.length - 1; i++) p[i] = [(p[i - 1][0] + 2 * p[i][0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * p[i][1] + p[i + 1][1]) / 4];
    l.p = gnarl(l.p, step, narrow ? 11 : 17, rnd, l.keep ?? 1);
    if (l.from && !l.name) hook(l.p, step, (narrow ? 26 : 38) * (0.6 + rnd() * 0.9), rnd);
    // nothing else is joined to a loose end
    if (end)
      l.end = l.p.reduce((b, q, i) => (Math.hypot(q[0] - end[0], q[1] - end[1]) < Math.hypot(l.p[b][0] - end[0], l.p[b][1] - end[1]) ? i : b), 0) + 1;
    const o = L.push(l) - 1;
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
    if (more.loose)
      more.end = Math.max(
        1,
        p.findIndex(q => Math.hypot(q[0] - x, q[1] - y) < step),
      );
    return add({ p, from: m, at: start0, f: rnd() * 6, own: 1, keep: Math.max(1, at - start0 + 3), ...more });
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
      down = narrow ? 26 + rnd() * 30 : 50 + rnd() * 70,
      small = r.w < W * 0.2, // of small ones that hang side by side, only some have an end that comes out again
      c = C[r.i],
      past = v => (c.w > 0 && v > c.x - 14 && v < c.x + c.w + 14 ? Math.min(c.x + c.w + 18 + far * 0.25, r.x + r.w - 8) : v); // beside the words, not through them
    join(
      [x, y],
      small && narrow && rnd() < 0.35
        ? []
        : [
            [past(x - s * far * 0.5), r.y + r.h * 0.75],
            [past(x - s * far * 0.8), r.y + r.h + down * 0.4],
            [past(x - s * far * (0.9 + rnd() * 0.3)), r.y + r.h + down],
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
    some = Math.round((W * low) / (narrow ? 52000 : 150000));
  for (let n = 0; n < some; n++) {
    let best = 0,
      to = null;
    for (let q = 0; q < 24; q++) {
      const x = 8 + rnd() * (W - 16),
        y = from[1] + 50 + rnd() * (low - from[1] - 50);
      if (cost[cell(x, y)] > 9 || R.some(r => x > r.x - 8 && x < r.x + r.w + 8 && y > r.y - 8 && y < r.y + r.h + 40)) continue;
      if (C.some(c => x < c.x + c.w + 44 && x > c.x - 20 && y > c.y - 20 && y < c.y + c.h + 20)) continue;
      let d = 1e9;
      for (const l of L) for (let i = 0; i < l.p.length; i += 4) d = Math.min(d, (l.p[i][0] - x) ** 2 + (l.p[i][1] - y) ** 2);
      if (d > best) [best, to] = [d, [x, y]];
    }
    if (best > (narrow ? 800 : 4000)) join(to, [[to[0] + (rnd() - 0.5) * 50, to[1] + 30 + rnd() * 30]], { k: '', own: 0.5 + rnd() * 0.5 });
  }

  // Nothing runs through the end of the words under a work: what would, is moved to the side, with everything that is joined to it there.
  for (const c of C.flatMap(c => c.rows)) {
    const end = c.x + c.w + (narrow ? 11 : 16),
      a = end - Math.min(70, c.w * 0.6),
      b = end + 90;
    for (const l of L)
      for (const q of l.p) {
        if (q[0] <= a || q[0] >= b) continue;
        const v = clamp((Math.min(q[1] - c.y, c.y + c.h - q[1]) + 42) / 40);
        q[0] += (end + ((q[0] - a) / (b - a)) * (b - end) - q[0]) * v * v * (3 - 2 * v);
      }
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
    const end = l.name ? 0.5 : 0.85;
    for (let j = 0; j < n; j++) l.d[j] *= 1 - end * clamp((j - n * 0.45) / (n * 0.55)) ** 1.5 * (l.kids?.some(c => c.at > j) ? 0 : 1);
  }
  L[0].d.forEach((d, i) => (L[0].d[i] = d * (0.45 + 0.55 * clamp(i / 14)))); // out of the word it comes thin
  return L;
}

/** How awkward they came out: hooks, loops and ways that climb, thick ones above all. */
function knots(L) {
  let sum = 0;
  for (const { p, d } of L) {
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
