// Home. The drum is Quinn's own drawing. Inside it are things cut out of the works; one spin throws out exactly one.
// What is out stays out while the visitor looks around the site and comes back.
import { $, W as word, art, calm, clamp, data, ease, el, img, phone, stage, tries } from './core.js';
import { people } from './people.js';
import vine from './vine.js';

const GROUND = '#e9e9e9',
  IN = 11,
  SHRINK = 0.6,
  UNDER = 0.5, // things inside at once, their size, how strongly the original drawing shows underneath
  STAY = 5.5, // seconds until the word “Index” fetches what was thrown out
  IDLE = 9;
const S = {};
let B = [],
  out = [],
  queue = null,
  said = 0,
  count = 0,
  P = null,
  W = 1,
  H = 1; // kept between visits

export default async function drum(root, { open }) {
  const { drum: items } = data(root),
    hint = $('.hint', root),
    holder = $('.stage', root),
    canvas = el('canvas');
  let around,
    ring,
    under,
    left, // a few more lines at its left side, from its right side
    crown,
    scene,
    live = true;
  // written in full: on the next page, a folder deeper, the short addresses would lead nowhere
  for (const it of items) it.src = new URL(phone ? it.small : it.src, document.baseURI).href;
  const ui = {
    hint: t => {
      if (live) hint.textContent = small() && out.some(o => o.i) ? '' : t; // on a phone a work and its name may be there
    },
  };
  const load = i =>
    S[i]
      ? Promise.resolve()
      : tries(() => img(items[i].src)).then(async im => {
          await im.decode?.().catch(() => {});
          S[i] = im;
        });
  P ??= people(ui);
  P.ui = ui;
  const machine = Promise.all(
    ['around', 'ring', 'under', 'left', ...(phone || innerWidth < innerHeight ? ['crown'] : [])].map(k => tries(() => img(art(`d_${k}.webp`)))),
  );
  if (!queue) {
    // the machine turns as soon as a few things are in it; the rest drop in while it is turning, and the people come last
    const first = items.slice(0, IN + 2).map((_, i) => i);
    let here = 0;
    await Promise.race([
      Promise.all(first.map(load)),
      new Promise(ok =>
        first.forEach(i =>
          load(i).then(
            () => ++here > 5 && machine.then(ok, ok),
            () => {},
          ),
        ),
      ),
    ]).catch(() => {});
    B = first.slice(0, IN).map((n, i) => {
      const an = i * 2.399,
        r = 0.5 * Math.sqrt((i + 0.5) / IN);
      return put(n, Math.cos(an) * r, Math.sin(an) * r, an);
    });
    queue = items.map((_, i) => i).slice(IN);
  }
  [around, ring, under, left, crown] = await machine;
  if (!live || !root.isConnected)
    return {
      leave() {
        live = false;
      },
    };
  // the others come two at a time, so that the first turns are smooth on a phone too
  const others = [...queue],
    next = async () => {
      while (live && others.length) await load(others.shift()).catch(() => {});
    };
  Promise.allSettled([next(), next()]).then(() => live && P.load().catch(() => {}));

  let D = 1,
    C = [0, 0],
    R = 1,
    a = 0,
    w = 0.28,
    hold = null,
    fast = 0,
    armed = true,
    quiet = 0,
    jolt = 0,
    over = null,
    pane = null, // the drawing around the drum with the original under it, at the size of this window
    rim = null, // the turning ring, the same
    above = 0,
    cut = new Map(); // the things, each no larger than it is shown
  function put(n, x, y, an) {
    return { n, s: items[n].in * SHRINK, x, y, vx: 0, vy: 0, an, va: 0, seen: 0 };
  }
  const small = () => W < H;
  const box = () => (small() ? [W * 0.5, H * 0.16] : [Math.min(W * 0.27, H * 0.48), H * 0.56]);
  const slot = i =>
    small()
      ? [
          [W * 0.3, H * 0.148],
          [W * 0.68, H * 0.835],
        ][i]
      : [
          [W * 0.165, H * 0.45],
          [W * 0.835, H * (way.low ? 0.6 : 0.45)],
        ][i];
  const fit = o => {
    const im = S[o.n],
      b = box();
    o.z1 = Math.min(b[0] / im.width, (b[1] * (way.low && o.i && !small() ? 0.86 : 1)) / im.height) * items[o.n].out;
    o.pw = im.width * o.z1;
    o.ph = im.height * o.z1;
  };
  const rect = o => ({ src: items[o.n].src, x: (o.x - o.pw / 2) / D, y: (o.y - o.ph / 2) / D, w: o.pw / D, h: o.ph / D });
  const enter = o => open(items[o.n].href, rect(o));
  function label(o) {
    const it = items[o.n],
      t = el(
        'a',
        { className: 'tag', href: it.href },
        el('b', { textContent: it.cat }),
        el('span', { textContent: [it.title, it.date].filter(Boolean).join(word('comma')) }),
      );
    t.dataset.tone = it.tone;
    o.tw = o.age = 0;
    o.sure = o.shown = o.place = null;
    t.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      enter(o);
    });
    root.append(t);
    return t;
  }
  const drop = o => {
    out = out.filter(q => q !== o);
    o.tag.remove();
  };
  // Scaling large pictures down for every frame is what makes a phone slow. It is done once for each size.
  const sheet = (w, h, paint) => {
    const c = el('canvas', { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) }),
      x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    paint(x, c.width, c.height);
    return c;
  };
  const light = (n, z, kind) => {
    const i = S[n],
      k = kind + n,
      s = z * 1.5; // a little larger than it is shown, so that it stays sharp when turned
    if (s >= 1) return i;
    if (!cut.has(k))
      cut.set(
        k,
        sheet(i.width * s, i.height * s, (x, w, h) => x.drawImage(i, 0, 0, w, h)),
      );
    return cut.get(k);
  };
  const sprite = (g, i, w, h, x, y, an) => {
    g.save();
    g.translate(x, y);
    g.rotate(an);
    g.drawImage(i, -w / 2, -h / 2, w, h);
    g.restore();
  };
  const keen = tone => {
    if (tone !== over) {
      over = tone;
      canvas.dispatchEvent(new CustomEvent('keen', { bubbles: true, detail: tone }));
    }
  };
  const g = canvas.getContext('2d');
  // What was thrown out is fetched by the word “Index” after a while (vine.js). On a computer what lies at the right makes room for what hangs there.
  const way = { low: 0, idle: 0 },
    index = vine({ canvas, S, light, back: n => queue.push(n) });

  scene = {
    size(w0, h0, d) {
      W = w0;
      H = h0;
      D = d;
      // on a phone the whole drawing is as wide as the screen, with the words written beside the machine
      R = small() ? Math.min(W * 0.361, H * 0.3) : Math.min(H * 0.428, W * 0.34);
      C = [W * 0.5 - (small() ? R * 0.064 : 0), small() ? H * 0.5 : H * 0.5 - R * 0.115];
      cut.clear();
      const q = R / 790;
      // In the drawing the machine touches the upper edge of the paper. Where there is room above it, it gets hair: lines from under the machine, turned round.
      above = crown && small() ? 250 * q : 0;
      pane = sheet(2122 * q, 1798 * q + above, (x, w, h) => {
        const off = above ? 1 - 10 / 1798 : 1; // without the upper edge of the paper
        const whole = im => x.drawImage(im, 0, im.height * (1 - off), im.width, im.height * off, 0, h - 1798 * q * off, w, 1798 * q * off);
        x.globalAlpha = UNDER;
        whole(under);
        x.globalAlpha = 1;
        whole(around);
        x.drawImage(left, 0, h - (1798 - 440) * q, 320 * q, 800 * q);
        if (above) x.drawImage(crown, 400 * q, 0, 1280 * q, 420 * q);
      });
      const r = Math.min(ring.width, ((2 * R * 820) / 814) * 1.5);
      rim = sheet(r, r, (x, w, h) => x.drawImage(ring, 0, 0, w, h));
      for (const o of out) {
        [o.tx, o.ty] = slot(o.i);
        fit(o);
        o.x = o.tx;
        o.y = o.ty;
        o.t = 1;
        o.tw = 0;
      }
      index.size(W, H, D, C[0] + (R * 1110) / 790);
      way.low = index.any && !small() ? 1 : 0;
      P.size(W, H, D, C, R);
    },
    spin(v) {
      w = clamp(v, -24, 24);
      quiet = 0;
    },
    wheel(y) {
      if (quiet > 0.5) armed = true;
      scene.spin(w + y * 0.011);
    },
    key(k) {
      if (k === 'ArrowRight' || k === 'ArrowLeft' || k === ' ') {
        armed = true;
        scene.spin(k === 'ArrowLeft' ? -15 : 15);
        return true;
      }
    },
    hit(x, y) {
      return [...out].reverse().find(o => o.t >= 1 && !o.fall && Math.abs(x - o.x) < o.pw * 0.46 && Math.abs(y - o.y) < o.ph * 0.48) ?? null;
    },
    inside(x, y) {
      let b = null,
        bd = 1e9;
      for (const q of B) {
        const d = Math.hypot(x - C[0] - q.x * R, y - C[1] - q.y * R);
        if (d < q.s * R * 0.3 && d < bd) {
          b = q;
          bd = d;
        }
      }
      return b;
    },
    down(x, y) {
      x *= D;
      y *= D;
      const p = P.hit(x, y),
        o = p ? null : scene.hit(x, y);
      const k = o || p ? null : index.hit(x, y);
      hold = { x, y, t: performance.now(), m: 0, o, p, k, b: o || p || k ? null : scene.inside(x, y) };
      if (!o && !p && !k) armed = true;
      way.idle = 0;
      canvas.style.cursor = 'grabbing';
    },
    move(x, y) {
      x *= D;
      y *= D;
      if (!hold) {
        const p = P.over(x, y),
          o = !p && scene.hit(x, y),
          k = !p && !o && index.hit(x, y),
          b = !p && !o && !k && scene.inside(x, y);
        for (const q of out) q.tag.classList.toggle('on', q === o);
        way.over = o;
        index.light(k);
        canvas.style.cursor = p || o || k || b ? 'pointer' : 'grab';
        keen(o || k ? items[(o || k).n].tone : b ? items[b.n].tone : p ? '#111111' : null);
        return;
      }
      const now = performance.now(),
        dt = Math.max(0.008, (now - hold.t) / 1000),
        dx = x - hold.x,
        dy = y - hold.y;
      hold.m += Math.hypot(dx, dy);
      if (hold.o) {
        hold.o.x += dx;
        hold.o.y += dy;
        hold.o.held = hold.o.moved = 1;
        if (hold.o.k) index.lose(hold.o);
      } else if (!hold.p && !hold.k && hold.m > 8 * D) {
        const A = (u, v) => Math.atan2(v - C[1], u - C[0]);
        let d = A(x, y) - A(hold.x, hold.y);
        d = Math.atan2(Math.sin(d), Math.cos(d));
        w += (clamp(d / dt, -24, 24) - w) * 0.32;
        hold.turn = (hold.turn || 0) + d;
        if (armed && Math.abs(hold.turn) > 4.4) scene.toss();
      }
      Object.assign(hold, { x, y, t: now });
    },
    away() {
      way.over = null;
      index.light(null);
      keen(null);
    },
    up(x) {
      const h = hold;
      hold = null;
      canvas.style.cursor = 'grab';
      if (!h) return;
      if (h.o) h.o.held = 0;
      if (x == null) return;
      if (h.m < 8 * D) {
        if (h.p) return P.swap(h.p, h.x, h.y);
        if (h.o) return enter(h.o);
        if (h.k) return open(items[h.k.n].href, { src: items[h.k.n].src, ...index.rect(h.k) });
        if (h.b) return scene.toss(h.b);
        return;
      }
      if (h.o && Math.hypot(h.o.x - C[0], h.o.y - C[1]) < R * 0.74) {
        const o = h.o;
        drop(o);
        B.push({ ...put(o.n, (o.x - C[0]) / R, (o.y - C[1]) / R, 0), seen: o.seen });
        w += w < 0 ? -2 : 2;
        jolt = 0.6;
        if (B.length > IN + 3) queue.push(B.shift().n);
      }
    },
    toss(b) {
      b ??= B.filter(q => S[q.n]).sort((p, q) => p.seen - q.seen || Math.hypot(q.x, q.y) - Math.hypot(p.x, p.y))[0];
      if (!b) return;
      armed = false;
      fast = 0;
      B.splice(B.indexOf(b), 1);
      const next = queue.findIndex(n => S[n]);
      if (next >= 0 && B.length < IN) B.push(put(queue.splice(next, 1)[0], (Math.random() - 0.5) * 0.4, -0.2, Math.random() * 6));
      const here = out.filter(o => !o.fall && !o.k?.quick),
        used = here.map(o => o.i),
        want = b.x * (small() ? 0 : 1) >= 0 ? 1 : 0,
        i = used.length > 1 ? here[0].i : used.includes(count % 2) ? 1 - (count % 2) : used.length ? count % 2 : want;
      const old = here.find(o => o.i === i);
      if (old && !index.fetch(old, true)) {
        old.fall = 1;
        old.tag.remove();
      }
      const im = S[b.n],
        o = {
          n: b.n,
          seen: b.seen + 1,
          i,
          t: 0,
          fall: 0,
          vy: 0,
          x0: C[0] + b.x * R,
          y0: C[1] + b.y * R,
          z0: (b.s * R) / Math.max(im.width, im.height),
          a0: Math.atan2(Math.sin(b.an), Math.cos(b.an)),
          sg: i ? 1 : -1,
          sw: 0,
          sv: 0,
        };
      [o.tx, o.ty] = slot(i);
      fit(o);
      o.x = o.x0;
      o.y = o.y0;
      o.tag = label(o);
      o.tag.style.opacity = 0;
      out.push(o);
      count++;
      jolt = 1;
      w *= 0.72;
      if (said < 1) {
        said = 1;
        ui.hint(small() ? '' : word('out'));
      } else if (said < 2) {
        said = 2;
        ui.hint('');
      }
      P.wait(count === 1 ? 2.4 : 0);
    },
    step(dt) {
      if (!hold || hold.o || hold.p) w = ease(w, Math.sign(w || 1) * (calm ? 0 : 0.28), 0.55, dt);
      a += w * dt;
      const f = Math.min(1, Math.abs(w) / 10);
      for (const b of B) {
        const r = b.s * 0.36,
          L = 0.8 - r * 0.9;
        b.vy += 2.3 * dt * (1 - f * 0.5);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.an += b.va * dt;
        b.vx *= 1 - 0.5 * dt;
        b.vy *= 1 - 0.5 * dt;
        const d = Math.hypot(b.x, b.y);
        if (d > L) {
          const nx = b.x / d,
            ny = b.y / d;
          b.x = nx * L;
          b.y = ny * L;
          const v = b.vx * nx + b.vy * ny;
          if (v > 0) {
            b.vx -= 1.2 * v * nx;
            b.vy -= 1.2 * v * ny;
          }
          const cur = -b.vx * ny + b.vy * nx,
            q = Math.min(1, dt * (3 + f * 6)),
            t = w * L * 0.92;
          b.vx += (t - cur) * -ny * q;
          b.vy += (t - cur) * nx * q;
          b.va += (w * 0.8 - b.va) * q;
        }
      }
      for (let i = 0; i < B.length; i++)
        for (let j = i + 1; j < B.length; j++) {
          const p = B[i],
            q = B[j],
            dx = q.x - p.x,
            dy = q.y - p.y,
            d = Math.hypot(dx, dy) || 1,
            mn = (p.s + q.s) * 0.29;
          if (d < mn) {
            const s = ((mn - d) / d) * 0.16;
            p.x -= dx * s;
            p.y -= dy * s;
            q.x += dx * s;
            q.y += dy * s;
          }
        }
    },
    draw(dt) {
      const n = Math.min(4, Math.ceil(dt / 0.01));
      for (let i = 0; i < n; i++) scene.step(dt / n);
      quiet += dt;
      if (Math.abs(w) > 5.5 && armed) fast += dt;
      else fast = 0;
      if (fast > 0.18) scene.toss();
      jolt = ease(jolt, 0, 9, dt);
      const f = clamp((Math.abs(w) - 4) / 12);
      g.globalAlpha = 1 - f * 0.8;
      g.fillStyle = GROUND;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
      g.imageSmoothingQuality = 'medium';
      const j = calm ? 0 : jolt * H * 0.016,
        jx = (Math.random() - 0.5) * j,
        jy = (Math.random() - 0.5) * j;
      // on whole pixels, so that the hand-drawn lines stay sharp
      g.drawImage(pane, Math.round(C[0] + jx - (R * 1012) / 790), Math.round(C[1] + jy - (R * 784) / 790 - above));
      g.save();
      g.translate(C[0] + jx, C[1] + jy);
      for (const b of B) {
        const im = S[b.n];
        if (!im) continue;
        const z = (b.s * R) / Math.max(im.width, im.height);
        sprite(g, light(b.n, z, 'in'), im.width * z, im.height * z, b.x * R, b.y * R, b.an);
      }
      g.rotate(a);
      g.drawImage(rim, (-R * 820) / 814, (-R * 820) / 814, (2 * R * 820) / 814, (2 * R * 820) / 814);
      g.restore();
      for (const o of out) {
        o.t = Math.min(1, o.t + dt / (calm ? 0.2 : 0.62));
        const e = 1 - (1 - o.t) ** 2.6,
          u = 1 - e;
        let an, z;
        if (o.t < 1) {
          // out through the mouth, wide of the mark, then back to it
          const cx = o.x0 + (o.tx - o.x0) * 1.15,
            cy = Math.min(o.y0, o.ty) - H * 0.2;
          o.x = u * u * o.x0 + 2 * u * e * cx + e * e * o.tx;
          o.y = u * u * o.y0 + 2 * u * e * cy + e * e * o.ty;
          an = o.a0 * u + o.sg * Math.PI * 2 * e * (1 - e) * 1.1;
          z = o.z0 + (o.z1 - o.z0) * e + o.z1 * 0.26 * Math.sin(e * Math.PI);
          o.sw = o.sg * 0.2;
        } else {
          if (way.low && o.i && !o.moved && !o.fall && !small()) o.y += (slot(1)[1] - o.y) * Math.min(1, dt * 2.4);
          if (small() && !o.moved && !o.fall) o.y += (o.ty - o.y) * Math.min(1, dt * 5);
          const k = (o.sw ? -o.sw * 62 : 0) - o.sv * 6.5;
          o.sv += k * dt;
          o.sw += o.sv * dt;
          an = o.sw;
          z = o.z1;
        }
        if (o.fall && !o.held) {
          o.vy += H * 2.6 * dt;
          o.y += o.vy * dt;
          an += (o.vy / H) * 0.25 * o.sg;
        }
        // when it has been looked at for a while; what the visitor has put somewhere stays there
        if (o.t < 1 || o.held || o.moved || o.fall || way.over === o) o.rest = 0;
        else if ((o.rest = (o.rest ?? 0) + dt) > STAY && !o.k) index.fetch(o);
        index.behind(g, o);
        sprite(g, light(o.n, o.z1, 'out'), S[o.n].width * z, S[o.n].height * z, o.x, o.y, an);
        index.over(g, o);
        const shown = o.t < 1 || o.held || o.fall || o.k?.quick ? 0 : 1;
        if (shown !== o.shown) o.tag.style.opacity = o.shown = shown;
        // its words are measured when they appear and once more when their letters are surely here
        o.age = (o.age ?? 0) + dt;
        if (!o.tw || (o.age > 1.5 && !o.sure)) {
          o.tw = o.tag.offsetWidth;
          o.th = o.tag.offsetHeight;
          o.sure = o.age > 1.5;
          // on a short phone its words need the room below it
          if (small() && o.i) o.ty = Math.min(o.ty, H - (o.th + 14) * D - o.ph / 2);
        }
        const half = o.tw / 2,
          tx = clamp(o.x / D, half + 6, W / D - half - 6),
          ty = Math.min((o.y + o.ph / 2) / D + 10, H / D - o.th - 6),
          place = `translate(-50%,0) translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px)`;
        if (place !== o.place) o.tag.style.transform = o.place = place;
      }
      for (const o of out) if (o.y > H + o.ph) queue.push(o.n);
      out = out.filter(o => o.y <= H + o.ph);
      index.draw(g, dt, o => {
        drop(o);
        if (!small()) way.low = 1;
      });
      // nobody has touched anything yet: it throws the first one out by itself
      if (!count && !calm && (way.idle += dt) > IDLE) scene.toss();
      P.draw(g, dt);
    },
    get state() {
      return { w, out, B, queue, P, armed };
    },
  };

  for (const o of out) o.tag = label(o);
  holder.append(canvas);
  const st = stage(canvas, scene, { wheel: true });
  holder.classList.add('on');
  ui.hint(said ? '' : word('spin'));
  P.wait(said ? 2 : 5);
  const key = e => {
    if (e.target.closest?.('a,button,input,dialog')) return;
    if (scene.key(e.key)) e.preventDefault();
  };
  addEventListener('keydown', key);
  scene.fail = () => {
    holder.classList.remove('on');
    canvas.remove();
  };
  return {
    scene,
    leave() {
      live = false;
      index.leave();
      st.stop();
      removeEventListener('keydown', key);
      out = out.filter(o => !o.fall);
      for (const o of out) {
        o.t = 1;
        o.held = 0;
      }
    },
  };
}
