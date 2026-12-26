// The first page: what the drum throws out does not stay. After a while a line grows out of the word “Index”, winds itself round the thing and pulls it in, a jerk
// at a time. Small, it hangs under the word with the others; when there is no room left, the oldest goes into the word. So everybody sees where the works are kept.
import { $, calm, clamp, el } from './core.js';
import { dice, jerk, pencil, thread } from './rope.js';
import { coat } from './skin.js';
import { trace } from './veins.js';

// In hundredths of the room at the right, seen from its corner under the word: the branch, and where things hang: the middle of their upper edge, width, height.
// In a wide window that room begins where the drawing ends, so that nothing covers it; `tight`: there is none, and one thing is enough.
const PLAN = {
  narrow: {
    branch: [
      [0, 0],
      [1, 7],
      [9, 13],
      [27, 12],
      [47, 15],
      [67, 11],
      [86, 13],
      [102, 19],
    ],
    places: [
      [17, 23, 26, 27],
      [45, 28, 23, 25],
      [71, 21, 24, 27],
      [93, 28, 16, 22],
    ],
    order: [0, 1, 2, 3],
  },
  wide: {
    branch: [
      [0, 0],
      [0, 8],
      [10, 15],
      [30, 12],
      [52, 11],
      [72, 14],
      [90, 12],
      [103, 19],
    ],
    places: [
      [15, 26, 26, 31],
      [48, 21, 25, 33],
      [84, 25, 27, 31],
      [31, 64, 26, 30],
      [68, 61, 29, 31],
    ],
    order: [0, 1, 3, 2, 4],
  },
  tight: {
    branch: [
      [0, 0],
      [0, 7],
      [9, 13],
      [27, 11],
      [47, 13],
      [67, 11],
      [86, 13],
      [102, 18],
    ],
    places: [[86, 20, 21, 26]],
    order: [0],
  },
};
const REACH = 0.85,
  WRAP = 0.55,
  PULL = 1.7,
  GULP = 1.1; // seconds
const kept = []; // the things that hang here, the oldest first; they are still here when the visitor comes back

/** S: the pictures; light: a picture at the size it is shown; back: takes a thing that has gone into the word. */
export default function vine({ canvas, S, light, back }) {
  const link = $('#top nav a'),
    word = $('.word', link) ?? link,
    sheet = el('canvas'),
    s = sheet.getContext('2d'),
    busy = new Set(); // what a line is on its way to or pulls, by thing
  let D = 1,
    u = 1, // one hundredth, in CSS pixels
    x0 = 0,
    y0 = 0,
    ox = 0, // from the word to the room
    plan = PLAN.wide,
    branch = null,
    twigs = [],
    ink = null,
    pens = null,
    box = [0, 0, 1, 1],
    clock = 0,
    due = 0,
    flash = 0,
    was = '';

  /** `edge`: where the drawing ends at the right */
  function size(W, H, d, edge) {
    const r = word.getBoundingClientRect(),
      o = canvas.getBoundingClientRect(),
      narrow = W < H,
      pad = parseFloat(getComputedStyle(link.closest('#top')).paddingRight) || 16,
      right = W / d - pad,
      room = right - edge / d;
    if (!r.width) return;
    D = d;
    x0 = r.left + r.width / 2 - o.left;
    y0 = (narrow ? r.bottom - r.height * 0.24 : link.getBoundingClientRect().bottom - 3) - o.top;
    plan = narrow ? PLAN.narrow : room > 150 ? PLAN.wide : PLAN.tight;
    ox = plan === PLAN.wide ? Math.max(0, right - x0 - Math.min(room, 260)) : 0;
    u = Math.min(right - x0 - ox, narrow ? 300 : 280, (H / d) * (narrow ? 0.34 : 0.36)) / 100;
    const now = [x0, y0, u, ox, D, plan.places.length].map(v => Math.round(v * 10)).join();
    if (now === was) return;
    was = now;
    const rnd = dice(7),
      line = (P, d0, d1, f, more) => {
        const p = thread(P, 4, 1.1, rnd);
        for (let n = 0; n < 6; n++) for (let i = 1; i < p.length - 1; i++) p[i] = p[i].map((v, a) => (p[i - 1][a] + 2 * v + p[i + 1][a]) / 4);
        return { p, d: p.map((_, i) => d0 + ((d1 - d0) * i) / p.length), f, n: 0, ...more };
      };
    branch = line(
      plan.branch.map(([x, y], i) => [x0 + x * u + (i > 1 ? ox : 0), y0 + y * u]),
      3.1,
      1,
      1.3,
    );
    // a few loose ends
    twigs = [0.2, 0.34, 0.5, 0.66, 0.78, 0.9].map((t, i) => {
      const at = Math.floor(branch.p.length * t),
        [x, y] = branch.p[at],
        [ax, ay] = branch.p[at - 3],
        up = i % 2 ? 1 : -1,
        P = [[x, y]],
        long = (narrow ? 9 : 12) + rnd() * 12;
      let a = Math.atan2(y - ay, x - ax),
        [px, py] = P[0];
      for (let q = 0; q < long; q++) {
        a += up * (q < long * 0.4 ? 0.13 : 0.02 + 0.2 * (q / long - 0.4));
        P.push([(px += Math.cos(a) * 4), (py += Math.sin(a) * 4)]);
      }
      return { p: P, d: P.map((_, j) => 1.1 * (1 - 0.8 * (j / long))), f: rnd() * 6, n: 0, at, hair: true };
    });
    box = [Math.max(0, x0 - 40), Math.max(0, y0 - 4), right + pad - Math.max(0, x0 - 40), (plan === PLAN.tight ? 60 : 100) * u + 14];
    sheet.width = Math.ceil(box[2] * D);
    sheet.height = Math.ceil(box[3] * D);
    ink = pencil(s);
    // fewer places than before: only one thing on each
    const all = [...kept, ...busy].filter(k => k.place >= 0);
    for (const k of all) k.place = Math.min(k.place, plan.places.length - 1);
    all.forEach((k, i) => {
      if (!all.some((q, j) => j > i && q.place === k.place)) return;
      if (k.o) k.o.k = null;
      if (busy.delete(k) ? k.state === 'pull' : kept.splice(kept.indexOf(k), 1)) back(k.n);
    });
    if (kept.length) branch.n = need();
    due = 0;
  }
  const needs = i => {
      const x = x0 + ox + (plan.places[i][0] - 7) * u;
      return Math.max(
        12,
        branch.p.findIndex(p => p[0] > x && p[1] > y0 + 5 * u),
      );
    },
    // how far the branch has to be there
    need = () => Math.min(branch.p.length, Math.max(0, ...[...kept, ...busy].filter(k => k.place >= 0).map(k => needs(k.place))) + 16);

  /** Where a thing hangs: its middle, and its size. */
  function spot(k) {
    const [x, y, w, h] = plan.places[k.place],
      im = S[k.n],
      z = Math.min((w * u) / im.width, (h * u) / im.height),
      still = calm ? 0 : 1;
    return {
      x: x0 + ox + x * u + still * Math.sin(clock * 0.9 + k.f) * 1.3,
      y: y0 + y * u + (im.height * z) / 2,
      w: im.width * z,
      h: im.height * z,
      an: still * Math.sin(clock * 0.9 + k.f + 0.6) * 0.045,
    };
  }
  /** The line to a thing at q { x, y, w, h }: down from the branch and then round it. Front and back of the turns apart. */
  function strand(k, q, turns, loose) {
    const a = needs(k.place),
      [ax, ay] = branch.p[a],
      [bx, by] = branch.p[Math.max(0, a - 3)],
      tx = q.x + q.w * 0.06 * Math.sin(k.f),
      ty = q.y - q.h * 0.4,
      far = Math.hypot(tx - ax, ty - ay),
      go = Math.hypot(ax - bx, ay - by) || 1,
      lead = Math.min(far * 0.3, 26),
      sway = calm ? 0 : Math.sin(clock * 3 + k.f) * loose * Math.min(34, far * 0.12),
      c1 = [ax + ((ax - bx) / go) * lead + (tx - ax) * 0.18, ay + ((ay - by) / go) * lead + far * 0.1],
      c2 = [tx + sway, Math.max(y0 + 4, ty - far * 0.42)],
      n = clamp(Math.round(far / 6), 7, 90),
      p = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        m = 1 - t;
      p.push([0, 1].map(v => m * m * m * [ax, ay][v] + 3 * m * m * t * c1[v] + 3 * m * t * t * c2[v] + t * t * t * [tx, ty][v]));
    }
    const thick = 1 + clamp(q.h / 260) * 1.5,
      line = { p, d: p.map((_, i) => thick * (1 - 0.35 * (i / n))), f: k.f },
      round = [],
      N = Math.round(turns * 22);
    for (let i = 0, run = null, side = 0; i <= N; i++) {
      const a = (i / 22) * Math.PI * 2 - 0.2,
        front = Math.sin(a) > -0.12 ? 1 : -1,
        y = q.y - q.h * (0.34 - 0.5 * (i / 50)) + Math.sin(a) * q.h * 0.055,
        x = q.x + Math.cos(a) * q.w * (0.42 + 0.05 * Math.sin(i * 0.4 + k.f)),
        c = Math.cos(q.an ?? 0),
        d = Math.sin(q.an ?? 0),
        at = [q.x + (x - q.x) * c - (y - q.y) * d, q.y + (x - q.x) * d + (y - q.y) * c];
      if (front !== side) {
        run?.p.push(at);
        round.push((run = { p: [at], d: [], f: k.f + i, hair: true, front: front > 0 }));
        side = front;
      } else run.p.push(at);
      run.d = run.p.map(() => 0.75 * thick);
    }
    return { line, round };
  }
  const draw = (g, l, n = l.p.length - 1, c = null) => trace(g, D, l, 0, Math.min(l.p.length - 1, Math.floor(n)), ink, c);
  const thing = (g, k, q, kind) => {
    g.save();
    g.translate(q.x * D, q.y * D);
    g.rotate(q.an);
    g.drawImage(light(k.n, (q.w * D) / S[k.n].width, kind), (-q.w / 2) * D, (-q.h / 2) * D, q.w * D, q.h * D);
    g.restore();
  };

  /** The branch and what hangs on it. Drawn again a few times a second only, like a drawing that breathes. */
  function still() {
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.clearRect(0, 0, sheet.width, sheet.height);
    s.setTransform(1, 0, 0, 1, -box[0] * D, -box[1] * D);
    if (branch.n > 1) draw(s, branch, branch.n, pens);
    for (const t of twigs) if (branch.n > t.at) draw(s, t, Math.min(t.p.length - 1, branch.n - t.at), pens);
    for (const k of kept) {
      const q = spot(k),
        { line, round } = strand(k, q, 1.5, 0);
      for (const r of round) if (!r.front) draw(s, r, 99, pens);
      draw(s, line, 99, pens);
      thing(s, k, q, 'hang');
      for (const r of round) if (r.front) draw(s, r, 99, pens);
    }
  }
  /** The word shows that something has come. */
  function gulp() {
    flash = 1;
    const [a, b, c] = coat();
    word.style.setProperty('--a', a);
    word.style.setProperty('--b', b);
    word.style.setProperty('--c', c);
    word.classList.add('gulp');
  }
  const free = () => plan.order.find(i => ![...kept, ...busy].some(k => k.place === i));

  return {
    size,
    get any() {
      return kept.length + busy.size > 0;
    },
    /** A line sets out for the thing. `o` is still the drum's; `quick`: its place is needed. */
    fetch(o, quick) {
      if (!branch) return false;
      if (o.k) {
        if (quick) Object.assign(o.k, { quick, v: 3.2 });
        return true;
      }
      let place = free();
      if (place === undefined) {
        const old = kept.shift();
        if (!old) return false;
        place = old.place;
        busy.add(Object.assign(old, { t: 0, state: 'gone', q: spot(old) }));
        old.place = -1;
      }
      o.k = { n: o.n, place, f: 1 + (o.n % 7) * 0.8, t: 0, state: 'reach', v: quick ? 3.2 : 1, quick, o };
      busy.add(o.k);
      return true;
    },
    /** The visitor has taken it back. */
    lose(o) {
      busy.delete(o.k);
      o.k = null;
      due = 0;
    },
    /** What lies behind a thing that is being fetched, and then what lies over it. */
    behind(g, o) {
      const k = o.k;
      if (!k) return;
      const q = { x: o.x / D, y: o.y / D, w: o.pw / D, h: o.ph / D, an: o.sw },
        a = calm ? 1 : jerk(k.t / REACH),
        b = clamp((k.t - REACH) / WRAP),
        there = branch.n >= needs(k.place);
      k.now = strand(k, q, 2.3 * b, 1 - a * 0.7);
      k.reach = there ? a : 0;
      if (b) for (const r of k.now.round) if (!r.front) draw(g, r);
    },
    over(g, o) {
      const k = o.k;
      if (!k?.now) return;
      if (k.reach) draw(g, k.now.line, k.now.line.p.length * k.reach);
      for (const r of k.now.round) if (r.front) draw(g, r);
    },
    draw(g, dt, let_go) {
      if (!branch) return;
      clock += dt;
      due -= dt;
      const to = need();
      if (kept.length || busy.size) {
        if (branch.n < to) {
          branch.n = calm ? to : Math.min(to, branch.n + dt * (plan === PLAN.narrow ? 120 : 170));
          due = 0;
        }
      }
      for (const k of busy) {
        if (k.state === 'reach') {
          if (branch.n >= needs(k.place)) k.t += calm ? 9 : dt * k.v;
          if (k.t > REACH + WRAP) {
            // it lets go of the page
            const o = k.o;
            Object.assign(k, { state: 'pull', t: 0, q: { x: o.x / D, y: o.y / D, w: o.pw / D, h: o.ph / D, an: o.sw } });
            k.o = null;
            let_go(o);
          }
          continue;
        }
        k.t += dt * (k.v > 1 ? 1.4 : 1);
        const f = calm ? 1 : jerk(k.t / (k.state === 'pull' ? PULL : GULP)),
          a = k.q;
        if (k.state === 'pull') {
          const b = spot(k),
            m = Math.pow(b.h / a.h, f),
            hop = Math.sin(f * Math.PI),
            q = {
              x: a.x + (b.x - a.x) * f,
              y: a.y + (b.y - a.y) * f - hop * Math.min(60, Math.abs(b.x - a.x) * 0.08),
              w: a.w * m,
              h: a.h * m,
              an: a.an * (1 - f) + b.an * f + (calm ? 0 : Math.sin(clock * 11) * 0.13 * hop),
            },
            { line, round } = strand(k, q, 2.3 - 0.8 * f, 0.3 * (1 - f));
          for (const r of round) if (!r.front) draw(g, r);
          draw(g, line);
          thing(g, k, q, 'out');
          for (const r of round) if (r.front) draw(g, r);
          if (f >= 1) {
            busy.delete(k);
            kept.push({ n: k.n, place: k.place, f: k.f });
            due = 0;
            gulp();
          }
        } else {
          // along the branch into the word
          const P = branch.p,
            i = Math.min(
              P.length - 1,
              Math.max(
                0,
                P.findIndex(p => p[0] > a.x && p[1] > y0 + 4 * u),
              ),
            ),
            up = clamp(f / 0.35),
            along = P[Math.round(i * (1 - clamp((f - 0.35) / 0.65)))],
            q = {
              x: a.x + (along[0] - a.x) * up,
              y: a.y + (along[1] - a.y) * up,
              w: a.w * (1 - 0.8 * f),
              h: a.h * (1 - 0.8 * f),
              an: a.an + f * 1.2,
            };
          if (f < 1) thing(g, k, q, 'hang');
          else {
            busy.delete(k);
            gulp();
            back(k.n);
          }
        }
      }
      if (flash > 0 && (flash -= dt * 1.1) <= 0) word.classList.remove('gulp');
      if (!branch.n) return;
      if (due <= 0) {
        still();
        due = calm ? 1e9 : 0.11;
      }
      g.drawImage(sheet, Math.round(box[0] * D), Math.round(box[1] * D));
    },
    hit(x, y) {
      return (
        kept.find(k => {
          const q = spot(k);
          return Math.abs(x / D - q.x) < Math.max(18, q.w / 2 + 3) && Math.abs(y / D - q.y) < Math.max(18, q.h / 2 + 3);
        }) ?? null
      );
    },
    rect: k => {
      const q = spot(k);
      return { x: q.x - q.w / 2, y: q.y - q.h / 2, w: q.w, h: q.h };
    },
    light(on) {
      if (!!on === !!pens) return;
      pens = on
        ? coat().map(c =>
            pencil(
              s,
              [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)),
            ),
          )
        : null;
      due = 0;
    },
    leave() {
      // what was on its way is simply there the next time
      for (const k of busy)
        if (k.state === 'pull') kept.push({ n: k.n, place: k.place, f: k.f });
        else if (k.state === 'gone') back(k.n);
        else if (k.o) k.o.k = null;
      busy.clear();
      word.classList.remove('gulp');
    },
  };
}
