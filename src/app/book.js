// Sketchbook. Quick drawings bound as a small book. Scrolling turns it, so does pulling or clicking a page, the arrow keys and the two buttons.
// Its last spread is shared with visitors (trace.js). Below the book every page is also listed as ordinary pictures.
import { $, W as word, art, calm, clamp, data, ease, el, img, stage, phone } from './core.js';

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

export default async function book(root, { y }) {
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
    dead = false,
    stops = [{ k: 0, cam: 1, z: 1 }], // the views one goes through, see plan()
    whole = false, // the visitor has pinched the book small on a phone: whole openings instead of single pages
    mine = null, // the view the visitor has made with two fingers
    share = 0, // how far that view is on, 0 to 1
    pinch = null,
    past = 0, // how far a finger pulls beyond the edge of an enlarged page
    tapped = 0,
    stir = true, // something has changed that the numbers below do not show
    was = '';
  const seenAt = { z: 1, x: 0, y: 0 }, // what is drawn now: how large, and which point of the book (from the middle of the fold) is in the middle
    sharp = new Map(), // pages drawn finer, while they are enlarged
    veil = new Map(); // the shadow under the book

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
    forget();
  }
  const forget = () => {
    cache.clear();
    sharp.clear();
    stir = true;
  };
  const src = (e, q = 1) => {
    // on a phone a drawing over two pages is first seen whole, at half its size; enlarged, it gets the finer picture
    const need = (e.a > 1.1 ? pw * (narrow && q === 1 ? 1.2 : 2) : pw) * q;
    return e.src.find(f => f[0] >= need * 0.9) ?? e.src.at(-1);
  };
  const bare = e => {
    stir = true;
    pages.forEach((p, i) => {
      if (p.e === e) {
        cache.delete(i);
        sharp.delete(i);
      }
    });
  };
  const load = e => {
    e.wait ??= img(src(e)[1])
      .then(async im => {
        await im.decode?.().catch(() => {});
        e.im = im;
        bare(e);
      })
      .catch(() => {
        setTimeout(() => {
          e.wait = null;
        }, 4000);
      });
  };
  function near() {
    const i = Math.round(pos) * 2;
    for (let j = i - (narrow ? 1 : 3); j < i + (narrow ? 4 : 6); j++) {
      const e = pages[j]?.e;
      if (e && !e.im) load(e);
    }
    for (const k of cache.keys()) if (Math.abs(k - i) > 8) cache.delete(k);
  }
  /** One page as a picture; with q > 1 a finer one, for when it is enlarged. */
  function face(i, q = 1) {
    const p = pages[i],
      kept = q > 1 ? sharp : cache;
    if (!p) return null;
    const had = kept.get(i);
    if (had && (q === 1 || had.q === q)) return had;
    if (q > 1 && p.e) {
      const [w, u] = src(p.e, q);
      if (p.e.im && p.e.im.naturalWidth < w * 0.9 && !p.e.more) {
        p.e.more = 1;
        img(u).then(
          im => {
            p.e.im = im;
            bare(p.e);
          },
          () => (p.e.more = 0),
        );
      }
    }
    const c = el('canvas', { width: Math.round(pw * q), height: Math.round(ph * q) }),
      x = c.getContext('2d'),
      w = c.width,
      h = c.height;
    c.q = q;
    kept.set(i, c);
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
        // a drawing is shown whole, as large as the page allows; only one that has almost the shape of the page fills it
        fill = Math.abs(ar / (bw / h) - 1) < 0.04,
        z = Math[fill ? 'max' : 'min'](bw / im.width, h / im.height),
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

  // On a wide screen every view is an opening of the book. On a phone it is one page at a time, so that it can be read; a drawing that lies across
  // both pages is shown whole, and so is everything once the visitor has pinched the book small. k: the opening, cam: -1 left page, 0 both, 1 right.
  const fit = () => (W * 0.965) / (pw * 2);
  function plan() {
    stops = [];
    for (let k = 0; k < leaves; k++) {
      const across = pages[2 * k - 1]?.half === 0,
        end = traces && k === leaves - 1; // to draw on the visitors' page it has to be large
      if (!narrow) stops.push({ k, cam: k ? 0 : 1, z: 1 });
      else if (k && !end && (whole || across)) stops.push({ k, cam: 0, z: fit() });
      else {
        if (k) stops.push({ k, cam: -1, z: 1 });
        stops.push({ k, cam: 1, z: whole && !k ? fit() * 1.4 : 1 });
      }
    }
    steps = stops.length - 1;
  }
  const split = v => {
    const i = Math.min(steps, Math.floor(v)),
      a = stops[i],
      b = stops[Math.min(steps, i + 1)],
      f = narrow ? smooth(v - i) : v - i;
    return [a.k + (b.k - a.k) * f, a.cam + (b.cam - a.cam) * f, a.z + (b.z - a.z) * f];
  };
  const jump = n => {
    const v = clamp(n, 0, steps);
    if (v !== to) loose();
    to = v;
    idle = 9;
    scrollTo({ top: wrap.offsetTop + root.offsetTop + v * len, behavior: 'instant' });
  };
  const turn = d => jump(Math.round(to) + d);
  const last = () => stops[clamp(Math.floor(to + 0.02), 0, steps)].k === leaves - 1;
  /** Back from the visitor's own view to that of the page. */
  const loose = () => {
    if (mine) mine.go = 1;
    inner.classList.remove('close');
    canvas.style.touchAction = '';
  };
  /** The page is as long as the book has openings. A browser that does not know svh keeps the first of the two. */
  const tall = () => {
    for (const v of ['vh', 'svh']) wrap.style.height = `calc(100${v} + ${steps * len}px)`;
  };
  /** Other views, the same place in the book. */
  function again(side) {
    const { k } = stops[Math.round(to)];
    plan();
    rule();
    tall();
    let n = stops.findIndex(o => o.k === k);
    if (side > 0 && stops[n + 1]?.k === k) n++;
    s = to = n;
    shown = '';
    scrollTo({ top: wrap.offsetTop + root.offsetTop + n * len, behavior: 'instant' });
  }

  function captions() {
    const i = Math.round(pos),
      view = narrow ? at(Math.round(s)) : [pages[2 * i - 1], pages[2 * i]],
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
    if (!e.length && i === 0) cap.append(el('span', { className: 'soft', textContent: word(narrow ? 'turnPinch' : 'turn') }));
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
  const at = n => {
      const { k, cam } = stops[n];
      return [cam < 1 && pages[2 * k - 1], cam > -1 && pages[2 * k]].filter(Boolean);
    },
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
      // even numbers, so that the middle falls between two dots and the drawings stay sharp
      ph = 2 * Math.round((narrow ? Math.min(H * 0.74, (W * 0.93) / RATIO, H - 270 * D) : Math.min(H * 0.76, (W * 0.9) / (RATIO * 2))) / 2);
      pw = 2 * Math.round((ph * RATIO) / 2);
      forget();
      veil.clear();
      mine = pinch = null;
      share = 0;
      const { k, cam: side } = stops[Math.round(to)];
      plan();
      rule();
      len = Math.round(innerHeight * (narrow ? 0.3 : 0.42));
      tall();
      if (scene.sized > 1) {
        const n = stops.findIndex(o => o.k === Math.min(k, leaves - 1));
        jump(n + (side > 0 && stops[n + 1]?.k === k ? 1 : 0));
        s = to;
      }
      scene.sized++;
      shown = '';
    },
    holds: () => true,
    down(x, y) {
      if (pinch) return;
      x *= D;
      y *= D;
      hold = { x, y, r: x > W / 2 - seenAt.x * seenAt.z, m: 0, s0: Math.round(to), own: mine && !mine.go ? { ...mine } : null };
    },
    move(x, y) {
      x *= D;
      y *= D;
      if (pinch) return;
      if (!hold) {
        canvas.style.cursor = 'grab';
        return;
      }
      hold.m = Math.max(hold.m, Math.abs(x - hold.x), hold.own ? Math.abs(y - hold.y) : 0);
      if (hold.own) {
        // an enlarged page is moved about
        mine.x = hold.own.x - (x - hold.x) / mine.z;
        mine.y = hold.own.y - (y - hold.y) / mine.z;
        const x0 = mine.x;
        inBounds(mine);
        past = (x0 - mine.x) * mine.z;
        return;
      }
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
      if (h.own) {
        const p = past,
          now = performance.now();
        past = 0;
        // pulled well over the edge: the next page; two taps: back to the whole page
        if (x != null && Math.abs(p) > 70 * D) turn(Math.sign(p));
        else if (x != null && h.m <= 6 * D) {
          if (now - tapped < 340) loose();
          tapped = now;
        }
        return;
      }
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
      let z;
      [pos, cam, z] = split(s);
      captions();
      look(z, dt);
      settle();
      const now = [s, seenAt.z, seenAt.x, seenAt.y].map(v => v.toFixed(4)).join() + !!pinch;
      if (now === was && !stir) return; // nothing has moved: a phone may rest
      was = now;
      stir = false;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = GROUND;
      g.fillRect(0, 0, W, H);
      // from here on the middle of the fold is 0, 0
      g.setTransform(seenAt.z, 0, 0, seenAt.z, Math.round(W / 2 - seenAt.x * seenAt.z), Math.round(middle() - seenAt.y * seenAt.z));
      g.imageSmoothingQuality = 'high';
      const X = 0,
        Y = 0,
        fine = finer(),
        i = Math.min(leaves - 1, Math.floor(pos)),
        t = pos - i,
        right = i + 1 < leaves;
      const l0 = X - (pos > 0.02 ? pw * (i > 0 ? 1 : 0) : 0),
        r0 = X + pw * (i + 1 < leaves || t < 0.02 ? 1 : 0);
      if (r0 > l0) shadow(l0, r0 - l0);
      const thick = k => Math.min(9, Math.ceil(k * 0.9)) * 1.1 * D,
        edge = (k, x) => {
          g.fillStyle = ((k / D / 1.1) | 0) % 2 ? '#d2d2d2' : '#f0f0f0';
          g.fillRect(x, Y - ph / 2 + k * 0.5, pw, ph - k * 0.4);
        };
      for (let k = thick(i); k > 0 && i > 0; k -= 1.1 * D) edge(k, X - pw - k);
      for (let k = thick(leaves - i - 1); k > 0 && right; k -= 1.1 * D) edge(k, X + k);
      const flat = (p, x) => {
        const c = face(p, fine);
        if (c) g.drawImage(c, x, Y - ph / 2, pw, ph);
      };
      if (i > 0) flat(2 * i - 1, X - pw);
      if (t > 0) {
        if (right) flat(2 * i + 2, X);
      } else flat(2 * i, X);
      if (t > 0) {
        // the leaf being turned bends; it is drawn in narrow strips
        const N = narrow ? 84 : 160,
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
    },
    fail() {
      wrap.hidden = true;
    },
  };
  const middle = () => H * (narrow ? 0.455 : 0.5);
  /** Where the view is: that of the page, or the visitor's own, or on the way from one to the other. */
  function look(z, dt) {
    if (mine) {
      if (mine.go) share = calm ? 0 : share < 0.004 ? 0 : ease(share, 0, 11, dt);
      if (!share) mine = null;
    }
    const v = smooth(share);
    seenAt.z = z + ((mine?.z ?? z) - z) * v;
    seenAt.x = (cam * pw) / 2 + ((mine?.x ?? 0) - (mine ? (cam * pw) / 2 : 0)) * v;
    seenAt.y = (mine?.y ?? 0) * v;
    if (!mine && sharp.size) sharp.clear();
  }
  /** An enlarged page is drawn finer once the fingers have let go. */
  const finer = () => (mine && !mine.go && !pinch && s === to && mine.z > 1.15 ? Math.min(2.5, Math.ceil(mine.z * 2) / 2) : 1);
  /** Keeps the book in the window. */
  function inBounds(m) {
    const { k } = stops[Math.round(to)],
      lo = k ? -pw : 0,
      hi = pw,
      hw = W / 2 / m.z - 12 * D,
      hh = (H * 0.4) / m.z;
    m.x = hi - lo < 2 * hw ? (lo + hi) / 2 : clamp(m.x, lo + hw, hi - hw);
    m.y = ph < 2 * hh ? 0 : clamp(m.y, hh - ph / 2, ph / 2 - hh);
  }
  /** The visitors' page takes ink only where it lies still. */
  function settle() {
    if (!traces) return;
    const open = Math.abs(pos - (leaves - 1)) < 0.001;
    traces.place(
      open
        ? {
            x: (Math.round(W / 2 - seenAt.x) - pw) / D,
            y: (Math.round(middle()) - ph / 2) / D,
            w: pw / D,
            h: ph / D,
            side: mine ? '' : narrow ? (cam < -0.98 ? 'others' : cam > 0.98 ? 'yours' : '') : 'both',
          }
        : null,
    );
    inner.classList.toggle('last', open && last());
  }
  // The shadow is soft, so a small picture of it is enough. Working it out for every frame is slow on a phone.
  function shadow(x, w) {
    const out = 110 * D,
      k = 0.25;
    if (!veil.has(w)) {
      const c = el('canvas', { width: Math.ceil((w + 2 * out) * k), height: Math.ceil((ph + 2 * out) * k) }),
        q = c.getContext('2d');
      q.shadowColor = 'rgba(20,20,20,.42)';
      q.shadowBlur = 60 * D * k;
      q.shadowOffsetX = 10 * D * k + 4000;
      q.shadowOffsetY = 26 * D * k;
      q.fillRect(out * k - 4000, (out + 2 * D) * k, w * k, (ph - 4 * D) * k);
      veil.set(w, c);
    }
    g.drawImage(veil.get(w), x - out, -ph / 2 - out, w + 2 * out, ph + 2 * out);
    g.fillStyle = '#171717';
    g.fillRect(x, -ph / 2 + 2 * D, w, ph - 4 * D);
  }
  // Two fingers. The browser's own zoom is kept away from the book, so that it does not carry the buttons off.
  const both = e => {
    const r = canvas.getBoundingClientRect(),
      [a, b] = e.touches;
    return [
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) * D,
      ((a.clientX + b.clientX) / 2 - r.left) * D,
      ((a.clientY + b.clientY) / 2 - r.top) * D,
    ];
  };
  const touch = e => {
    if (e.touches.length === 2) {
      if (e.cancelable) e.preventDefault();
      const [d, x, y] = both(e);
      if (!pinch) {
        if (hold) to = hold.s0;
        hold = null;
        s = to = Math.round(to);
        mine = { ...seenAt };
        share = 1;
        // the place in the book between the two fingers stays between them
        pinch = { d, z: mine.z, x: mine.x + (x - W / 2) / mine.z, y: mine.y + (y - middle()) / mine.z };
      }
      mine.z = clamp((pinch.z * d) / (pinch.d || 1), (narrow ? fit() : 1) * 0.8, 4);
      mine.x = pinch.x - (x - W / 2) / mine.z;
      mine.y = pinch.y - (y - middle()) / mine.z;
    } else if ((pinch || (mine && !mine.go)) && e.type === 'touchmove' && e.cancelable) e.preventDefault();
  };
  const lift = e => {
    if (!pinch || e.touches.length > 1) return;
    pinch = null;
    hold = null;
    const here = stops[Math.round(to)],
      z = mine.z,
      small = Math.sqrt(fit()); // half way between a whole opening and one page
    stir = true;
    if (narrow && z < small && here.k && here.z === 1 && !(traces && here.k === leaves - 1)) {
      whole = true;
      again(0);
    } else if (narrow && whole && z >= small && z < 1.25 && pages[2 * here.k - 1]?.half !== 0) {
      whole = false;
      again(mine.x);
    } else if (z > here.z * 1.15) {
      inBounds(mine);
      canvas.style.touchAction = 'none';
      inner.classList.add('close');
      return;
    }
    loose();
  };
  const stopIt = e => e.preventDefault();
  canvas.addEventListener('touchstart', touch, { passive: false });
  canvas.addEventListener('touchmove', touch, { passive: false });
  canvas.addEventListener('touchend', lift);
  canvas.addEventListener('touchcancel', lift);
  canvas.addEventListener('gesturestart', stopIt);

  line = await img(phone ? art('d_chline.webp') : (lineSrc ?? art('d_chline.webp'))).catch(() => null);
  if (cfg?.enabled) {
    const m = await import('./trace.js');
    traces = m.default(inner, cfg, {
      redraw: k => {
        pages.forEach((p, i) => {
          if (p.t === k) {
            cache.delete(i);
            sharp.delete(i);
          }
        });
        stir = true;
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
  inner.append(el('button', { type: 'button', className: 'bk-back', textContent: word('smaller'), onclick: loose }));
  scene.sized = 0;
  const st = stage(canvas, scene, { max: 2 });
  const y0 = () => wrap.offsetTop + root.offsetTop,
    scroll = () => {
      if (hold || pinch) return;
      const v = clamp((scrollY - y0()) / len, 0, steps);
      if (Math.abs(v - to) > 0.004) {
        if (mine) loose();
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
  // an address can name a page: the book opens one leaf before it and turns to it
  const name = decodeURIComponent(location.hash.slice(1)),
    goal = !name || y ? -1 : name === 'trace' ? steps : stops.findIndex((_, n) => at(n).some(p => p.e?.id === name));
  if (goal >= 0) jump(goal);
  else if (y) {
    // coming back, or the same page in the other language: where one was, in the book or in the list below it
    const n = Math.round((y - y0()) / len);
    if (n <= steps) jump(n);
    else scrollTo({ top: y, behavior: 'instant' });
  }
  scroll();
  s = to = Math.round(to);
  if (goal > 0 && name !== 'trace' && !calm) s = goal - 1;
  return {
    get view() {
      return { ...seenAt, whole, mine: !!mine, stops, page: at(Math.round(s)) };
    },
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
