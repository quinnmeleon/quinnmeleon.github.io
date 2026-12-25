// Strange people. Each is a head, a body and legs from three different drawings. They climb out of the drum and walk along the bottom of the page, or head down
// along the top. Click a head, a body or the legs to change that part. On the other pages visit.js lets them in.
import { clamp, calm, W as word } from './core.js';
import { load, figure, bodyRise, HEADS, BODIES, LEGS } from './figure.js';
import PT from './parts.js';
const pick = (l, not) => {
    const m = l.filter(x => x !== not);
    return m[Math.floor(Math.random() * m.length)];
  },
  ALL = { h: HEADS, b: BODIES, l: LEGS };
export const cast = () => ({ h: pick(HEADS), b: pick(BODIES), l: pick(LEGS) });
/** Starts changing one part (h, b or l): a few others flicker past, then it stays. */
export const trade = (p, k) => {
  const to = pick(ALL[k], p.c[k]);
  p.sw = { k, t: 0, to, seq: [0, 1, 2, 3].map(() => pick(ALL[k], to)).concat(to), i: -1 };
};
export const shuffle = (p, dt) => {
  if (!p.sw) return;
  p.sw.t += dt;
  const i = Math.min(p.sw.seq.length - 1, Math.floor(p.sw.t / 0.075));
  if (i !== p.sw.i) {
    p.sw.i = i;
    p.c = { ...p.c, [p.sw.k]: p.sw.seq[i] };
  }
  if (p.sw.t > 0.075 * p.sw.seq.length + 0.16) p.sw = null;
};
export function people(first) {
  const ui = { hint: t => (T.ui ?? first).hint(t) };
  let W = 1,
    H = 1,
    D = 1,
    C = [0, 0],
    R = 1,
    L = [],
    due = 9,
    n = 0,
    told = 0;
  const U = () => (W < H ? W * 0.5 : H * 0.37);
  const at = p => {
    const u = U() * p.z,
      hip = p.y - PT.L[p.c.l].s * u,
      r = bodyRise(p.c.b);
    return { u, hip, neck: hip + r[1] * u, hx: p.x + p.f * r[0] * u };
  };
  // those on the ceiling are drawn upside down: their floor is the top of the page
  const turned = (p, y) => (p.up ? p.y - y : y);
  function walk(g, p, dt) {
    p.t += dt;
    const u = U() * p.z;
    shuffle(p, dt);
    if (p.t < 0.7) {
      const f = clamp(p.t / 0.7),
        e = 1 - (1 - f) ** 2;
      const x = p.x0 + (p.x1 - p.x0) * e,
        y = (p.up ? p.y - C[1] : C[1]) * (1 - e) + R * 0.55 * (1 - e) + p.y * e - Math.sin(f * Math.PI) * H * (p.up ? 0.05 : 0.16);
      p.x = x;
      figure(g, p.c, x, y, u * (0.42 + 0.58 * e), { lean: 0.25 * Math.sin(f * Math.PI), amp: 0.7, ph: f * 9, f: p.f });
      return;
    }
    p.stop -= dt;
    const one = PT.L[p.c.l].p.length === 1,
      on = p.stop <= 0 && !calm;
    if (on) p.go += dt;
    const q = Math.floor(p.go * 12) / 12,
      ph = q * 7.4,
      step = u * (one ? 0.36 : 0.33);
    if (on && q !== p.q) {
      p.x += p.f * step * (q - (p.q ?? q));
      p.q = q;
    }
    if ((p.f > 0 && p.x > W * 0.95) || (p.f < 0 && p.x < W * 0.05)) {
      if (p.turns < 1) {
        p.turns++;
        p.f *= -1;
      } else if (p.x > W + u * 0.5 || p.x < -u * 0.5) p.gone = 1;
    }
    const j = p.sw && p.sw.i < 4 ? (p.sw.i % 2 ? 1 : -1) * u * 0.012 : 0,
      hop = p.sw ? Math.max(0, 1 - p.sw.t / 0.3) * u * 0.02 : 0;
    figure(g, p.c, p.x + j, p.y, u, {
      ph: on ? ph : p.stop > 0 ? 0.6 : 0,
      amp: on ? (one ? 0.3 : 0.42) : 0.05,
      lean: on ? 0.07 : Math.sin(p.t * 1.4) * 0.012,
      lift: hop + (on ? Math.abs(Math.sin(ph)) * u * (one ? 0.05 : 0.014) : 0),
      f: p.f,
    });
  }
  let ready = false;
  const T = {
    load: () => load().then(() => (ready = true)),
    wait(s) {
      due = s ? s : due;
    },
    size(w, h, d, c, r) {
      W = w;
      H = h;
      D = d;
      C = c;
      R = r;
      for (const p of L) p.y = H * 0.978;
    },
    come() {
      n++;
      const f = n % 2 ? 1 : -1,
        up = L.length ? !L[0].up : n > 1 && Math.random() < 0.4;
      L.push({
        c: cast(),
        up,
        z: up ? 0.76 : 1,
        f,
        t: 0,
        x0: C[0] + f * R * 0.2,
        x: C[0],
        y: H * 0.978,
        x1: C[0] + f * R * 0.92,
        go: 0,
        turns: 0,
        stop: 0,
        ph: 0,
      });
    },
    hit(x, y) {
      return [...L].reverse().find(p => {
        if (p.t < 0.7) return 0;
        const q = at(p),
          v = turned(p, y);
        return Math.abs(x - p.x) < q.u * 0.24 && v < p.y && v > q.neck - q.u * 0.44;
      });
    },
    over(x, y) {
      const p = T.hit(x, y);
      if (p) {
        p.stop = Math.max(p.stop, 0.8);
        if (!told) {
          told = 1;
          ui.hint(word('people'));
        }
      }
      return p;
    },
    part(p, y) {
      const q = at(p),
        v = turned(p, y);
      return v > q.hip ? 'l' : v > q.neck ? 'b' : 'h';
    },
    swap(p, x, y, k) {
      p.stop = 4;
      trade(p, k || T.part(p, y));
      if (told < 2) {
        told = 2;
        setTimeout(() => ui.hint(''), 2600);
      }
    },
    get list() {
      return L;
    },
    draw(g, dt) {
      due -= dt;
      if (due < 0 && ready && L.length < 2 && !document.hidden) {
        T.come();
        due = 7 + Math.random() * 9;
      }
      for (const p of L) {
        g.save();
        if (p.up) {
          g.translate(0, p.y);
          g.scale(1, -1);
        }
        walk(g, p, dt);
        g.restore();
      }
      L = L.filter(p => !p.gone);
    },
  };
  return T;
}
