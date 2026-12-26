// How a branch is drawn, on the index and under the word “Index” on the first page. A branch is a few thin lines that wind round each other, part and meet
// again, so that the paper shows between them. They run straight for a little and then turn, and where they turn the pencil presses. The end is one fine line.
import { clamp } from './core.js';
import { dice } from './rope.js';

const N = Float32Array.from({ length: 4096 }, dice(11)),
  at = i => N[i & 4095];
/** 0 … 1, a smooth hill and valley for every whole number of t; another landscape for every s. */
const hill = (t, s) => {
  const i = Math.floor(t),
    u = t - i,
    o = s * 131 + i;
  return at(o) + (at(o + 1) - at(o)) * u * u * (3 - 2 * u);
};

/** Pencil on paper with a tooth: a colour with holes in it. */
export function graphite(g, D = 1, [red, green, blue] = [22, 22, 24]) {
  const c = document.createElement('canvas'),
    n = (c.width = c.height = 256),
    x = c.getContext('2d'),
    d = x.createImageData(n, n),
    rnd = dice(5),
    big = Float32Array.from({ length: n * n }, rnd),
    z = Math.max(1, D * 0.8); // the size of a grain
  for (let i = 0; i < n * n; i++) {
    const X = i % n,
      Y = (i - X) / n,
      v = 0.62 * big[(Math.floor(Y / z) * n + Math.floor(X / z)) % (n * n)] + 0.38 * rnd();
    d.data[4 * i] = red;
    d.data[4 * i + 1] = green;
    d.data[4 * i + 2] = blue;
    d.data[4 * i + 3] = 255 * clamp((v - 0.04) * 1.9) ** 0.9;
  }
  x.putImageData(d, 0, 0);
  return g.createPattern(c, 'repeat');
}

/** Takes the smoothness out of a way: straight pieces, turns, here and there a step to the side. The first `keep` points and the last one stay. */
export function gnarl(p, step, wide, rnd, keep = 1) {
  const s = [0];
  for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const all = s.at(-1),
    P = [];
  let i = clamp(keep, 1, p.length - 1),
    side = rnd() < 0.5 ? -1 : 1;
  const from = s[i - 1],
    put = (t, o) => {
      while (i < p.length - 1 && s[i] < t) i++;
      const [ax, ay] = p[Math.max(0, i - 3)],
        [bx, by] = p[Math.min(p.length - 1, i + 3)],
        q = Math.hypot(bx - ax, by - ay) || 1,
        u = clamp((t - s[i - 1]) / (s[i] - s[i - 1] || 1));
      P.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u - ((by - ay) / q) * o, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u + ((bx - ax) / q) * o]);
    };
  for (let t = from + wide * (1.4 + rnd() * 2); t < all - wide * 1.6; t += wide * (2.6 + rnd() * 4.6)) {
    const o = side * wide * (0.35 + 0.9 * rnd()) * Math.min(1, (all - t) / (wide * 6));
    put(t, o);
    if (rnd() < 0.2) put((t += wide * (0.7 + rnd() * 0.4)), o - side * wide * (0.6 + rnd() * 0.4));
    if (rnd() < 0.8) side = -side;
  }
  const Q = [p[keep - 1] ?? p[0], ...P, p.at(-1)],
    out = p.slice(0, keep - 1).map(q => [...q]);
  for (let j = 0; j < Q.length - 1; j++) {
    const a = Q[Math.max(0, j - 1)],
      b = Q[j],
      c = Q[j + 1],
      d = Q[Math.min(Q.length - 1, j + 2)],
      far = Math.hypot(c[0] - b[0], c[1] - b[1]),
      tight = far < wide * 1.6 ? 0.8 : 1.05, // round turns, and now and then a sharp one
      n = Math.max(1, Math.round(far / step)),
      way = (u, v) => {
        const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
        return [((v[0] - u[0]) / l) * far * tight, ((v[1] - u[1]) / l) * far * tight];
      },
      e = way(a, c),
      f = way(b, d);
    for (let k = 0; k < n; k++) {
      const t = k / n,
        m = 1 - t,
        h = [(1 + 2 * t) * m * m, t * m * m, t * t * (3 - 2 * t), -t * t * m];
      out.push([0, 1].map(v => h[0] * b[v] + h[1] * e[v] + h[2] * c[v] + h[3] * f[v]));
    }
  }
  out.push([...p.at(-1)]);
  return out;
}

/** A free end goes on for a little and curls in. */
export function hook(p, step, long, rnd) {
  const [ax, ay] = p[Math.max(0, p.length - 4)],
    side = rnd() < 0.5 ? 1 : -1,
    all = 0.7 + rnd() * 1.9, // how far round
    n = Math.max(3, Math.round(long / step));
  let [x, y] = p.at(-1),
    a = Math.atan2(y - ay, x - ax);
  for (let i = 1; i <= n; i++) {
    a += (side * all * 2 * i) / (n * (n + 1));
    p.push([(x += Math.cos(a) * step), (y += Math.sin(a) * step)]);
  }
}

/**
 * Draws a line { p points, d thickness at each, f any number, hair? } from one of its points to another. `ink`: graphite; `pens`: the colours when it is
 * touched; `l.tip`: it is only there up to this point and gets thin before it.
 */
export function trace(g, D, l, a, b, ink, pens, shift) {
  const { p, d, f } = l,
    n = p.length;
  b = Math.min(b, n - 1);
  if (b <= a) return;
  if (pens && b - a > 9) {
    for (let i = a; i < b; i += 8) trace(g, D, l, i, Math.min(b, i + 8), ink, pens, shift);
    return;
  }
  if (!l.s) {
    // how far each point is along the line, and how sharply it turns there
    l.s = [0];
    for (let i = 1; i < n; i++) l.s.push(l.s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    l.turn = p.map((_, i) => {
      const [u, v, w] = [p[Math.max(0, i - 2)], p[i], p[Math.min(n - 1, i + 2)]],
        [ax, ay, bx, by] = [v[0] - u[0], v[1] - u[1], w[0] - v[0], w[1] - v[1]];
      return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    });
    l.most = l.hair ? 1 : clamp(Math.round(1.7 + Math.max(...d) * 0.55), 2, 5);
    l.seed = Math.floor(Math.abs(f) * 917) % 4000;
  }
  const sd = l.seed,
    C = [];
  for (let j = a; j <= b; j++) {
    const m = j < b ? Math.max(1, Math.round((l.s[j + 1] - l.s[j]) / 1.7)) : 1,
      [x, y] = p[j],
      [x2, y2] = p[Math.min(n - 1, j + 1)],
      no = i => {
        const [ax, ay] = p[Math.max(0, i - 1)],
          [bx, by] = p[Math.min(n - 1, i + 1)],
          q = Math.hypot(bx - ax, by - ay) || 1;
        return [-(by - ay) / q, (bx - ax) / q];
      },
      [ux, uy] = no(j),
      [vx, vy] = no(Math.min(n - 1, j + 1));
    for (let k = 0; k < m; k++) {
      const t = k / m,
        J = Math.min(n - 1, j + 1),
        s = l.s[j] + (l.s[J] - l.s[j]) * t;
      let e = d[j] + (d[J] - d[j]) * t;
      if (l.tip) e *= clamp((l.tip - j - t) / 12);
      const at = [x + (x2 - x) * t, y + (y2 - y) * t];
      C.push([...(shift ? shift(at[0], at[1], f) : at), ux + (vx - ux) * t, uy + (vy - uy) * t, e, s, l.turn[j] + (l.turn[J] - l.turn[j]) * t]);
    }
  }
  const many = l.most,
    way = C.map(([, , , , e, s]) => {
      const open = clamp((hill(s / 62, sd) - 0.24) * 1.8);
      return [
        open,
        s * 0.023 + 4.4 * hill(s / 105, sd + 3) + f,
        Math.max(0, e - 0.45) * (0.34 + 1.75 * open) * (l.from === undefined ? 1 : clamp(s / 34)),
      ];
    }),
    off = k => (_, i) => {
      const s = C[i][5],
        [, turn, wide] = way[i];
      return (
        wide * Math.sin(turn + (6.283 * k) / many + 1.5 * (hill(s / 43, sd + 10 + k) - 0.5)) +
        C[i][4] * 0.45 * (hill(s / 17, sd + 20 + k) - 0.5) +
        0.9 * (hill(s / 5.5, sd + 30 + k) - 0.5)
      );
    },
    shape = (A, B) => {
      g.beginPath();
      C.forEach(([x, y, nx, ny], i) => g.lineTo((x + nx * A[i]) * D, (y + ny * A[i]) * D));
      for (let i = C.length - 1; i >= 0; i--) g.lineTo((C[i][0] + C[i][2] * B[i]) * D, (C[i][1] + C[i][3] * B[i]) * D);
      g.fill();
    },
    O = Array.from({ length: many }, (_, k) => C.map(off(k)));
  g.fillStyle = pens ? pens[Math.min(pens.length - 1, Math.floor((0.5 + 0.5 * Math.sin(a * 0.045 + f)) * pens.length))] : ink;
  for (let k = 0; k < many; k++) {
    const press = C.map(([, , , , e, s, turn], i) => {
        const bend = clamp((Math.abs(turn) - 0.2) * 1.5) * (Math.sign(turn) * O[k][i] <= 0 || !k ? 1 : 0.35);
        return l.hair ? 0 : Math.max(clamp((hill(s / 24, sd + 60 + k) - 0.58) * 2.8), bend, (1 - way[i][0]) * 0.2) * clamp(e / 0.7);
      }),
      there = C.map(
        ([, , , , e, s]) =>
          (k ? clamp((e - 0.5 - 0.22 * k) * 2.6) * clamp(hill(s / 58, sd + 70 + k) * 2.6 - 0.35) : 1) * (l.from ? clamp(s / 14) : 1),
      ),
      side = (w, q, rough) => (o, i) => {
        const c = Math.round(C[i][5] / 1.7);
        return w[i] < 0.12 ? o : o + q * (w[i] / 2 + (at(c * 3 + sd + 97 * k + 1200 * (q + 1)) - 0.5) * (rough + 0.24 * w[i]));
      },
      stroke = (w, rough) => w.some(v => v > 0.12) && shape(O[k].map(side(w, 1, rough)), O[k].map(side(w, -1, rough)));
    // the light line first; then what is pressed into it
    g.globalAlpha = pens ? 1 : 0.72;
    stroke(
      C.map(([, , , , e], i) => there[i] * (0.8 + 0.07 * e + press[i] * (0.3 + 0.42 * e)) + (pens && there[i] ? 0.4 : 0)),
      0.7,
    );
    if (pens) continue;
    g.globalAlpha = 0.95;
    stroke(
      C.map(([, , , , e], i) => there[i] * (press[i] < 0.12 ? 0 : 0.2 + press[i] * (0.3 + 0.36 * e))),
      0.6,
    );
  }
  g.globalAlpha = 1;
}
