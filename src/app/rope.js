// Pencil line that behaves like rope. It leaves a figure, goes out of the page, ties itself round a work and drags it in, a jerk at a time.
import { clamp } from './core.js';
let grain;
export function mkgrain(g) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d'),
    d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random();
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 15;
    d.data[i + 3] = v < 0.3 ? 30 : v < 0.55 ? 130 : 235;
  }
  x.putImageData(d, 0, 0);
  grain = g.createPattern(c, 'repeat');
}
const rnd = Math.random;
export const strands = n => Array.from({ length: n }, () => [rnd() - 0.5, rnd() * 6.3, 0.4 + rnd() * 0.6]);
// p: {x,y (centre of the work), w,h,r, ax,ay (where the line leaves the figure), aa (its direction), sg, s (strands)}
function path(p, s, D, boil) {
  const pad = (6 + s[2] * 11) * D,
    c = Math.cos(p.r),
    n = Math.sin(p.r),
    P = [],
    turn = p.sg * (Math.PI * 2 * (0.55 + (s[2] - 0.4) * 1.9)),
    A = p.w / 2 + pad,
    B = p.h / 2 + pad,
    st = p.ax < p.x - p.w * 0.3 ? Math.PI : p.ax > p.x + p.w * 0.3 ? 0 : p.ay < p.y ? -Math.PI / 2 : Math.PI / 2,
    b = s[1] + boil;
  const orb = f => {
    const a = st + turn * f,
      g0 = 0.965 + 0.22 * f * Math.abs(s[0]) * 2 + 0.045 * Math.sin(a * 1.3 + b) + 0.03 * Math.sin(a * 2.7 + b * 2.3),
      co = Math.cos(a),
      si = Math.sin(a),
      q = 1 / Math.pow(Math.pow(Math.abs(co), 5) + Math.pow(Math.abs(si), 5), 1 / 5),
      u = co * q * (A + (g0 - 1) * 140 * D),
      v = si * q * (B + (g0 - 1) * 140 * D);
    return [p.x + c * u - n * v, p.y + n * u + c * v];
  };
  const e = orb(0),
    e2 = orb(0.03),
    tx = e2[0] - e[0],
    ty = e2[1] - e[1],
    tl = Math.hypot(tx, ty) || 1,
    l = Math.hypot(e[0] - p.ax, e[1] - p.ay),
    c1 = [p.ax + Math.cos(p.aa) * l * 0.42, p.ay + Math.sin(p.aa) * l * 0.42],
    c2 = [e[0] - (tx / tl) * l * 0.38, e[1] - (ty / tl) * l * 0.38];
  for (let j = 0; j <= 44; j++) {
    const t = j / 44,
      m = 1 - t,
      w = s[0] * 12 * D * Math.sin(t * Math.PI) * Math.sin(t * 6 + b);
    P.push([
      m * m * m * p.ax + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t * t * t * e[0] + w,
      m * m * m * p.ay + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t * t * t * e[1] - w,
    ]);
  }
  for (let j = 1; j <= 70; j++) P.push(orb(j / 70));
  return P;
}
export function rope(c, p, D, reach = 1, wrap = 1, boil = 0) {
  c.strokeStyle = grain;
  c.lineCap = c.lineJoin = 'round';
  for (const s of p.s) {
    const P = path(p, s, D, boil),
      n = Math.floor(44 * reach + 70 * wrap);
    for (let j = 0; j < n; j += 5) {
      const q = 0.5 + 0.5 * Math.sin(j * 0.11 + s[1] * 4);
      c.globalAlpha = clamp((0.35 + 0.6 * q) * (0.5 + 0.5 * s[2]));
      c.lineWidth = (0.7 + 2.3 * s[2] * q) * D * (1 - 0.55 * clamp((j - 60) / 54));
      c.beginPath();
      c.moveTo(...P[j]);
      for (let i = j + 1; i <= Math.min(n, j + 5); i++) c.lineTo(...P[i]);
      c.stroke();
    }
  }
  c.globalAlpha = 1;
}
// nine jerks
export const jerk = f => {
  f = clamp(f);
  const j = Math.floor(f * 9) / 9 + Math.min(1 / 9, ((f * 9) % 1) ** 3 / 9);
  return 1 - (1 - clamp(j)) ** 2;
};
