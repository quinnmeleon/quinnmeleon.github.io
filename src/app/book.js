// Sketchbook. Quick drawings bound as a small book. Scrolling turns it, so does pulling or clicking a page, the arrow keys and the two buttons.
// Its last spread is shared with visitors (trace.js). Below the book every page is also listed as ordinary pictures.
import { $, W as word, art, calm, clamp, data, ease, el, img, stage } from './core.js';

const PAPER = '#f7f7f7',
  GROUND = '#e9e9e9',
  RATIO = 0.71;
const smooth = v => v * v * (3 - 2 * v);

/** A small tile of faint paper grain: fine dust and a few short fibres. */
let grain = null;
function paper() {
  if (grain) return grain;
  const n = 320,
    x = (grain = el('canvas', { width: n, height: n })).getContext('2d'),
    d = x.createImageData(n, n),
    R = Math.random;
  for (let j = 3; j < d.data.length; j += 4) d.data[j] = R() ** 4 * 13;
  x.putImageData(d, 0, 0);
  x.lineWidth = 0.7;
  for (let k = 0; k < 90; k++) {
    const a = R() * 7,
      u = R() * n,
      v = R() * n,
      r = 3 + R() * 9;
    x.strokeStyle = k % 3 ? 'rgba(255,255,255,.35)' : 'rgba(60,58,54,.06)';
    x.beginPath();
    x.moveTo(u, v);
    x.quadraticCurveTo(u + Math.cos(a) * r, v + Math.sin(a) * r, u + Math.cos(a + 0.7) * r * 2, v + Math.sin(a + 0.7) * r * 2);
    x.stroke();
  }
  return grain;
}

export default async function book(root, { go }) {
  const { book: LIST, line: lineSrc, trace: cfg } = data(root),
    wrap = $('.bk', root),
    inner = $('.bk-in', root),
    cap = $('.bk-cap', root),
    [prevB, nextB] = root.querySelectorAll('.bk-go button'),
    edge = $('.bk-edge', root),
    peek = el('span', { className: 'bk-peek', hidden: true }),
    canvas = el('canvas', { tabIndex: 0 }),
    g = canvas.getContext('2d');
  canvas.setAttribute('aria-label', word('sketchbook'));
  canvas.setAttribute('role', 'img');
  const own = LIST.map(e => ({ ...e })),
    cache = new Map();
  let pages = [],
    leaves = 1,
    W = 1,
    H = 1,
    D = 1,
    pw = 1,
    ph = 1,
    s = 0,
    to = 0,
    pos = 0,
    cam = 0,
    idle = 9,
    hold = null,
    shown = '',
    steps = 1,
    ticks = [],
    len = 300,
    line = null,
    traces = null,
    narrow = false,
    dead = false;

  function build() {
    pages = [{ t: 'cover' }, { t: 'end' }];
    for (const e of own) {
      if (e.a > 1.1) {
        if (pages.length % 2 === 0) pages.push({ t: 'paper' });
        pages.push({ t: 'img', e, half: 0 }, { t: 'img', e, half: 1 });
      } else pages.push({ t: 'img', e });
    }
    if (traces) {
      if (pages.length % 2 === 0) pages.push({ t: 'paper' });
      pages.push({ t: 'others' }, { t: 'yours' });
    } else if (pages.length % 2 === 0) pages.push({ t: 'paper' });
    pages.push({ t: 'back' });
    leaves = pages.length / 2;
    cache.clear();
  }
  const src = e => {
    const need = e.a > 1.1 ? pw * 2 : pw;
    return (e.src.find(f => f[0] >= need * 0.9) ?? e.src.at(-1))[1];
  };
  const load = e => {
    e.wait ??= img(src(e))
      .then(im => {
        e.im = im;
        pages.forEach((p, i) => {
          if (p.e === e) cache.delete(i);
        });
      })
      .catch(() => {
        setTimeout(() => {
          e.wait = null;
        }, 4000);
      });
  };
  function near() {
    const i = Math.round(pos) * 2;
    for (let j = i - 3; j < i + 6; j++) {
      const e = pages[j]?.e;
      if (e && !e.im) load(e);
    }
    for (const k of cache.keys()) if (Math.abs(k - i) > 8) cache.delete(k);
  }
  function face(i) {
    const p = pages[i];
    if (!p) return null;
    const had = cache.get(i);
    if (had) return had;
    const c = el('canvas', { width: Math.round(pw), height: Math.round(ph) }),
      x = c.getContext('2d'),
      w = c.width,
      h = c.height;
    cache.set(i, c);
    if (p.t === 'cover' || p.t === 'back') {
      x.fillStyle = '#171717';
      x.fillRect(0, 0, w, h);
      const d = x.getImageData(0, 0, w, h),
        a = d.data;
      for (let j = 0; j < a.length; j += 4) {
        const q = j / 4,
          n = (Math.random() - 0.5) * 9 + (((q % w) + ((q / w) | 0)) % 3 === 0 ? 3 : 0);
        a[j] += n;
        a[j + 1] += n;
        a[j + 2] += n;
      }
      x.putImageData(d, 0, 0);
      if (p.t === 'cover' && line) {
        const z = (h * 0.62) / line.height,
          t = el('canvas', { width: line.width * z, height: h * 0.62 }),
          y = t.getContext('2d');
        y.drawImage(line, 0, 0, t.width, t.height);
        y.globalCompositeOperation = 'source-in';
        y.fillStyle = '#d0d0cf';
        y.fillRect(0, 0, t.width, t.height);
        x.globalAlpha = 0.86;
        x.drawImage(t, (w - t.width) / 2, h * 0.17);
        x.globalAlpha = 1;
      }
      if (p.t === 'cover') {
        const l = x.createLinearGradient(0, 0, w * 0.07, 0);
        l.addColorStop(0, 'rgba(0,0,0,.5)');
        l.addColorStop(0.7, 'rgba(255,255,255,.05)');
        l.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = l;
        x.fillRect(0, 0, w, h);
      }
      return c;
    }
    x.fillStyle = p.t === 'end' ? '#e2e2e2' : PAPER;
    x.fillRect(0, 0, w, h);
    x.fillStyle = x.createPattern(paper(), 'repeat');
    x.fillRect(0, 0, w, h);
    const im = p.e?.im;
    if (p.e && !im) load(p.e);
    if (im) {
      const two = p.half != null,
        bw = two ? 2 * w : w,
        ar = im.width / im.height,
        fit = Math.abs(ar / (bw / h) - 1) < 0.14,
        z = fit ? Math.max(bw / im.width, h / im.height) : Math.min((bw * 0.94) / im.width, (h * 0.94) / im.height),
        iw = im.width * z,
        ih = im.height * z;
      x.imageSmoothingQuality = 'high';
      x.drawImage(im, (bw - iw) / 2 - (p.half ? w : 0), (h - ih) / 2, iw, ih);
    }
    if (p.t === 'others' || p.t === 'yours') traces.paint(x, w, h, p.t);
    // the fold; bare paper needs less shadow than a picture
    const right = i % 2 === 0,
      l = right ? x.createLinearGradient(0, 0, w * 0.16, 0) : x.createLinearGradient(w, 0, w * 0.84, 0),
      deep = p.e ? 1 : 0.58;
    l.addColorStop(0, `rgba(16,16,16,${0.42 * deep})`);
    l.addColorStop(0.25, `rgba(16,16,16,${0.14 * deep})`);
    l.addColorStop(1, 'rgba(16,16,16,0)');
    x.fillStyle = l;
    x.fillRect(0, 0, w, h);
    return c;
  }

  // On a wide screen one step is one leaf. On a phone one page fills the width, and a step is a turn or a slide to the facing page.
  const split = v => {
    if (!narrow) return [v, 0];
    const k = Math.floor(v / 2),
      f = v - 2 * k;
    return f < 1 ? [k + smooth(f), 1 - 2 * smooth(f)] : [k + 1, -1 + 2 * smooth(f - 1)];
  };
  const jump = n => {
    const v = clamp(n, 0, steps);
    to = v;
    idle = 9;
    scrollTo({ top: wrap.offsetTop + root.offsetTop + v * len, behavior: 'instant' });
  };
  const turn = d => jump(Math.round(to) + d);
  const last = () => (narrow ? to >= steps - 1.02 : to >= steps - 0.02);

  function captions() {
    const i = Math.round(pos),
      pair = [pages[2 * i - 1], pages[2 * i]],
      view = narrow ? [cam < 0 ? pair[0] : pair[1]] : pair,
      e = [...new Set(view.filter(p => p?.e).map(p => p.e))],
      key = e.map(x => x.id).join() + '|' + Math.round(to) + '|' + view.map(p => p?.t).join();
    if (key === shown) return;
    shown = key;
    cap.replaceChildren(
      ...e.map(x => {
        const a = el('a', { href: x.href }, el('b', { textContent: x.title }), el('span', { textContent: x.date }));
        a.dataset.tone = x.tone;
        return a;
      }),
    );
    if (!e.length && i === 0) cap.append(el('span', { className: 'soft', textContent: word('turn') }));
    if (view.some(p => p?.t === 'yours' || p?.t === 'others'))
      cap.append(el('p', {}, el('b', { textContent: word('trace') }), el('span', { textContent: word(cfg.endpoint ? 'trOpen' : 'trShut') })));
    const now = Math.round(to);
    ticks.forEach((t, k) => t.classList.toggle('on', k === now));
    edge.setAttribute('aria-valuenow', now);
    edge.setAttribute('aria-valuetext', nameOf(now));
    prevB.disabled = Math.round(to) <= 0;
    nextB.disabled = Math.round(to) >= steps;
    traces?.near(i >= leaves - 3);
  }

  // The edge of the book: a line for every opening. Pointing at a line shows what is there; pressing it, or pulling along the edge, opens the book there.
  const at = k => (narrow ? [pages[k]] : [pages[2 * k - 1], pages[2 * k]]).filter(Boolean),
    nameOf = k => {
      const p = at(k),
        n = [...new Set(p.filter(x => x.e).map(x => x.e.title))];
      return n.length ? n.join(word('comma')) : word(p.some(x => x.t === 'yours' || x.t === 'others') ? 'trace' : 'sketchbook');
    };
  function rule() {
    ticks = Array.from({ length: steps + 1 }, (_, k) => {
      const t = el('i');
      t.style.setProperty('--h', ((k * 7 + 3) % 11) / 11);
      return t;
    });
    if (traces) ticks.at(-1).className = 'trace';
    edge.replaceChildren(...ticks, peek);
    edge.setAttribute('aria-valuemin', 0);
    edge.setAttribute('aria-valuemax', steps);
  }
  let pull = false,
    seen = -1;
  const place = x => {
    const r = edge.getBoundingClientRect();
    return clamp(Math.round(((x - r.left) / r.width) * steps), 0, steps);
  };
  const point = k => {
    if (k === seen) return;
    seen = k;
    ticks.forEach((t, i) => t.classList.toggle('at', i === k));
    peek.hidden = k < 0;
    if (k < 0) return;
    const es = [
      ...new Set(
        at(k)
          .filter(p => p.e)
          .map(p => p.e),
      ),
    ];
    peek.replaceChildren(...(es.length ? es.map(e => el('img', { src: e.src[0][1], alt: '' })) : []), el('b', { textContent: nameOf(k) }));
    peek.style.left = (k / steps) * 100 + '%';
  };
  edge.addEventListener('pointerdown', e => {
    pull = true;
    edge.setPointerCapture(e.pointerId);
    point(place(e.clientX));
    jump(place(e.clientX));
  });
  edge.addEventListener('pointermove', e => {
    const k = place(e.clientX);
    if (pull && k !== seen) jump(k);
    point(k);
  });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave'])
    edge.addEventListener(n, e => {
      pull = false;
      if (n !== 'pointerup' || e.pointerType !== 'mouse') point(-1);
    });
  for (const a of root.querySelectorAll('.bk-last'))
    a.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      jump(steps);
      edge.focus({ preventScroll: true });
    });

  const scene = {
    size(w, h, d) {
      W = w;
      H = h;
      D = d;
      narrow = W / D < 760 && W < H;
      ph = Math.round(narrow ? Math.min(H * 0.74, (W * 0.93) / RATIO, H - 270 * D) : Math.min(H * 0.76, (W * 0.9) / (RATIO * 2)));
      pw = Math.round(ph * RATIO);
      cache.clear();
      const was = steps ? to / steps : 0;
      steps = narrow ? 2 * (leaves - 1) : leaves - 1;
      rule();
      len = Math.round(innerHeight * (narrow ? 0.3 : 0.42));
      wrap.style.height = `calc(100svh + ${steps * len}px)`;
      if (scene.sized > 1) jump(Math.round(was * steps));
      scene.sized++;
      shown = '';
    },
    holds: () => true,
    down(x) {
      x *= D;
      const r = x > spine();
      hold = { x, r, m: 0, s0: Math.round(to) };
    },
    move(x) {
      x *= D;
      if (!hold) {
        canvas.style.cursor = 'grab';
        return;
      }
      hold.m = Math.max(hold.m, Math.abs(x - hold.x));
      if (hold.m > 6 * D) {
        const d = (hold.x - x) / (pw * (narrow ? 1 : 1.7));
        to = clamp(hold.s0 + clamp(d, narrow || !hold.r ? -1 : 0, narrow || hold.r ? 1 : 0), 0, steps);
        idle = 0;
      }
    },
    up(x) {
      const h = hold;
      hold = null;
      if (!h) return;
      if (x == null) {
        to = h.s0;
        return;
      }
      if (h.m <= 6 * D) jump(h.s0 + (h.r ? 1 : -1));
      else {
        const f = to - h.s0;
        jump(h.s0 + (f > 0.2 ? 1 : f < -0.2 ? -1 : 0));
      }
    },
    draw(dt) {
      near();
      idle += dt;
      if (idle > 0.28 && !hold) to = Math.round(to);
      s = calm ? to : ease(s, to, hold ? 22 : 5, dt);
      if (Math.abs(s - to) < 0.0008) s = to;
      [pos, cam] = split(s);
      captions();
      g.fillStyle = GROUND;
      g.fillRect(0, 0, W, H);
      const X = spine(),
        Y = middle(),
        i = Math.min(leaves - 1, Math.floor(pos)),
        t = pos - i,
        right = i + 1 < leaves;
      const l0 = X - (pos > 0.02 ? pw * (i > 0 ? 1 : 0) : 0),
        r0 = X + pw * (i + 1 < leaves || t < 0.02 ? 1 : 0);
      g.save();
      g.shadowColor = 'rgba(20,20,20,.42)';
      g.shadowBlur = 60 * D;
      g.shadowOffsetY = 26 * D;
      g.shadowOffsetX = 10 * D;
      g.fillStyle = '#171717';
      if (r0 > l0) g.fillRect(l0, Y - ph / 2 + 2 * D, r0 - l0, ph - 4 * D);
      g.restore();
      const thick = k => Math.min(9, Math.ceil(k * 0.9)) * 1.1 * D,
        edge = (k, x) => {
          g.fillStyle = ((k / D / 1.1) | 0) % 2 ? '#d2d2d2' : '#f0f0f0';
          g.fillRect(x, Y - ph / 2 + k * 0.5, pw, ph - k * 0.4);
        };
      for (let k = thick(i); k > 0 && i > 0; k -= 1.1 * D) edge(k, X - pw - k);
      for (let k = thick(leaves - i - 1); k > 0 && right; k -= 1.1 * D) edge(k, X + k);
      const flat = (p, x) => {
        const c = face(p);
        if (c) g.drawImage(c, x, Y - ph / 2, pw, ph);
      };
      if (i > 0) flat(2 * i - 1, X - pw);
      if (t > 0) {
        if (right) flat(2 * i + 2, X);
      } else flat(2 * i, X);
      if (t > 0) {
        // the leaf being turned bends; it is drawn in narrow strips
        const N = 160,
          F = 3.1,
          hard = i === 0 || i === leaves - 1,
          lag = hard ? 0 : 0.42,
          A = u => Math.PI * clamp(t * (1 + lag) - lag * (1 - u) * (1 - u * 0.2));
        let x = 0,
          z = 0;
        const P = [[0, 0]];
        for (let k = 0; k < N; k++) {
          const a = A((k + 0.5) / N);
          x += Math.cos(a) / N;
          z += Math.sin(a) / N;
          P.push([x, z]);
        }
        const sx = P[N][0] * pw,
          sh = g.createLinearGradient(X, 0, X + sx * 1.25, 0),
          da = 0.34 * Math.sin(Math.PI * t);
        sh.addColorStop(0, `rgba(16,16,16,${da})`);
        sh.addColorStop(0.75, `rgba(16,16,16,${da * 0.6})`);
        sh.addColorStop(1, 'rgba(16,16,16,0)');
        g.fillStyle = sh;
        const bound = sx > 0 ? (right ? pw : 0) : i > 0 ? pw : 0;
        g.fillRect(Math.min(X, X + Math.sign(sx) * bound), Y - ph / 2, bound, ph);
        const f = face(2 * i),
          b = face(2 * i + 1);
        for (let k = 0; k < N; k++) {
          const s0 = F / (F - P[k][1] * 0.62),
            s1 = F / (F - P[k + 1][1] * 0.62),
            x0 = X + P[k][0] * pw * s0,
            x1 = X + P[k + 1][0] * pw * s1,
            q = (s0 + s1) / 2,
            front = x1 >= x0,
            c = front ? f : b,
            u = k / N;
          if (!c || Math.round(x0) === Math.round(x1)) continue;
          const dx = Math.round(Math.min(x0, x1)),
            w = Math.round(Math.max(x0, x1)) - dx,
            hh = ph * q,
            yy = Y - hh / 2 - P[k][1] * ph * 0.035;
          g.drawImage(c, (front ? u : 1 - u - 1 / N) * c.width, 0, Math.max(1, c.width / N), c.height, dx, yy, w, hh);
          const a = A((k + 0.5) / N),
            li = front ? 0.4 * Math.sin(a) : 0.1 + 0.3 * Math.abs(Math.sin(a)),
            shade = front ? li : Math.max(0, li * Math.sin(a));
          g.fillStyle = `rgba(16,16,16,${clamp(shade, 0, 0.5)})`;
          g.fillRect(dx, yy, w, hh);
        }
      }
      if (traces) {
        const open = Math.abs(pos - (leaves - 1)) < 0.001;
        traces.place(
          open
            ? {
                x: (X - pw) / D,
                y: (Y - ph / 2) / D,
                w: pw / D,
                h: ph / D,
                side: narrow ? (cam < -0.98 ? 'others' : cam > 0.98 ? 'yours' : '') : 'both',
              }
            : null,
        );
        inner.classList.toggle('last', open && last());
      }
    },
    fail() {
      wrap.hidden = true;
    },
  };
  const spine = () => W / 2 - (narrow ? (cam * pw) / 2 : (pw / 2) * clamp(1 - pos)),
    middle = () => H * (narrow ? 0.455 : 0.5);

  line = await img(lineSrc ?? art('d_chline.webp')).catch(() => null);
  if (cfg?.enabled) {
    const m = await import('./trace.js');
    traces = m.default(inner, cfg, {
      redraw: k => {
        pages.forEach((p, i) => {
          if (p.t === k) cache.delete(i);
        });
      },
    });
  }
  if (dead || !root.isConnected)
    return {
      leave() {
        dead = true;
      },
    };
  build();
  steps = 1;
  inner.prepend(canvas);
  scene.sized = 0;
  const st = stage(canvas, scene, { max: 2 });
  const y0 = () => wrap.offsetTop + root.offsetTop,
    scroll = () => {
      if (hold) return;
      const v = clamp((scrollY - y0()) / len, 0, steps);
      if (Math.abs(v - to) > 0.004) {
        to = v;
        idle = 0;
      }
    };
  const key = e => {
    if (e.target.closest?.('input,textarea,dialog,.tr') || scrollY > y0() + steps * len + innerHeight * 0.5) return;
    if (e.key === 'ArrowRight') {
      turn(1);
      e.preventDefault();
    }
    if (e.key === 'ArrowLeft') {
      turn(-1);
      e.preventDefault();
    }
    if (e.target === edge && (e.key === 'Home' || e.key === 'End')) {
      jump(e.key === 'End' ? steps : 0);
      e.preventDefault();
    }
  };
  prevB.onclick = () => turn(-1);
  nextB.onclick = () => turn(1);
  addEventListener('scroll', scroll, { passive: true });
  addEventListener('keydown', key);
  if (location.hash === '#trace') jump(steps);
  scroll();
  s = to = Math.round(to);
  return {
    scene,
    jump,
    trace: traces,
    get steps() {
      return steps;
    },
    get to() {
      return to;
    },
    leave() {
      dead = true;
      st.stop();
      traces?.leave();
      removeEventListener('scroll', scroll);
      removeEventListener('keydown', key);
    },
  };
}
