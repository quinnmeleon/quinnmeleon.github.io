// The exquisite corpse: how a head, a body and legs from different drawings are joined.
import { img, art } from './core.js';
import P from './parts.js';
export const HEADS = Object.keys(P).filter(k => k.startsWith('h_')),
  BODIES = Object.keys(P).filter(k => k.startsWith('b_')),
  LEGS = Object.keys(P.L);
const S = {};
export const load = async () => {
  await Promise.all(
    Object.keys(P)
      .filter(k => k !== 'L')
      .map(async k => (S[k] = await img(art(`p_${k}.webp`)))),
  );
  for (const k of LEGS) {
    const L = P.L[k];
    let a = 1e9,
      b = -1e9;
    for (const n of L.p) {
      const q = P[n],
        v = vsrc(n);
      a = Math.min(a, v[1]);
      b = Math.max(b, v[1] + q.h / q.z);
    }
    L.top = L.t[1];
    L.H = b - L.t[1];
  }
};
// source coordinates of a leg piece's top left corner relative to its hip, recovered from its pivot
const ORG = {
  l_lamb1: [235, 392],
  l_lamb2: [412, 378],
  l_ram1: [228, 270],
  l_ram2: [430, 262],
  l_many0: [121, 352],
  l_many1: [211, 352],
  l_many2: [303, 352],
  l_many3: [397.5, 352],
  l_man: [262, 505],
  l_white0: [632, 620],
  l_white1: [606, 730],
  l_white2: [690, 710],
  l_bone0: [345, 1085],
  l_bone1: [150, 1235],
  l_bone2: [498, 1258],
};
const JZ = 1226 / 1100,
  unit = n => (n.startsWith('l_white') || n.startsWith('l_bone') ? JZ : 1);
const vsrc = n => {
  const q = P[n],
    u = unit(n);
  return [ORG[n][0] * u - q.v[0] / q.z, ORG[n][1] * u - q.v[1] / q.z];
};
const hip = k => {
  const u = k === 'white' || k === 'bone' ? JZ : 1;
  return [P.L[k].t[0] * u, P.L[k].t[1] * u];
};
export const legH = k => {
  const L = P.L[k];
  if (!L.hh) {
    const h = hip(k)[1];
    L.hh = Math.max(...L.p.map(n => vsrc(n)[1] + P[n].h / P[n].z)) - h;
  }
  return L.hh;
};
export const work = { h: k => P[k].k, b: k => P[k].k, l: k => P.L[k].k };
export const bodyRise = k => {
  const q = P[k],
    z = q.s / q.h;
  return [(q.t[0] - q.b[0]) * z, (q.t[1] - q.b[1]) * z];
};
export function legs(g, k, x, y, U, ph = 0, amp = 0, f = 1) {
  const L = P.L[k],
    z = (L.s * U) / legH(k),
    h = hip(k);
  g.save();
  g.translate(x, y);
  g.scale(f, 1);
  const n = L.p.length;
  L.p.forEach((id, i) => {
    const q = P[id],
      u = unit(id),
      px = (ORG[id][0] * u - h[0]) * z * ({ lamb: 0.52, ram: 0.46, many: 0.8 }[k] || 1),
      py = (ORG[id][1] * u - h[1]) * z,
      still = id.endsWith('0') && (k === 'white' || k === 'bone'),
      a = still ? 0 : n === 1 ? Math.sin(ph) * amp * 0.5 : Math.sin(ph + i * Math.PI * (k === 'many' ? 0.75 : 1)) * amp;
    g.save();
    g.translate(px, py);
    g.rotate(a);
    const s = z / q.z;
    g.drawImage(S[id], -q.v[0] * s, -q.v[1] * s, q.w * s, q.h * s);
    g.restore();
  });
  g.restore();
}
export function body(g, k, x, y, U, a = 0, f = 1) {
  const q = P[k],
    z = (q.s * U) / q.h;
  g.save();
  g.translate(x, y);
  g.scale(f, 1);
  g.rotate(a);
  g.drawImage(S[k], -q.b[0] * z, -q.b[1] * z, q.w * z, q.h * z);
  g.restore();
}
export function head(g, k, x, y, U, a = 0, f = 1) {
  const q = P[k],
    z = (q.s * U) / q.h;
  g.save();
  g.translate(x, y);
  g.scale(f, 1);
  g.rotate(a);
  g.drawImage(S[k], -q.b[0] * z, -q.b[1] * z, q.w * z, q.h * z);
  g.restore();
}
export const topOf = k => {
  const q = P[k];
  return (q.b[1] * q.s) / q.h;
};
export function figure(g, c, x, floor, U, { ph = 0, amp = 0, lean = 0, lift = 0, f = 1 } = {}) {
  const y = floor - P.L[c.l].s * U - lift,
    r = bodyRise(c.b),
    ca = Math.cos(lean),
    sa = Math.sin(lean),
    hx = x + f * (r[0] * ca - r[1] * sa) * U,
    hy = y + (r[0] * sa + r[1] * ca) * U;
  legs(g, c.l, x, y, U, ph, amp, f);
  body(g, c.b, x, y + 0.012 * U, U, lean + Math.sin(ph * 2) * amp * 0.1, f);
  head(g, c.h, hx, hy + 0.012 * U, U, lean * 1.4 + Math.sin(ph * 2 + 0.9) * amp * 0.22, f);
}
