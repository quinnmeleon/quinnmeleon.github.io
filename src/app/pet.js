// The pointer: the eye from Quinn's drawing The Sun Scorches My Eyes, on thin hairy legs like the ones it has there. The bead at the end of its feeler is the
// exact point that clicks; the eye hangs a little behind it, and its feet hold on to the page and let go one by one. Iris and bead wear the same coat as
// "meleon" in the corner (skin.js) and change with it. The slit pupil opens, and the hairs stand up, over anything that can be used. It is drawn in dark
// ink, and leg by leg in pale ink where it walks over something dark, so it needs no outline. The eye is open; the lid comes down like a cap while the page
// is scrolled down, and when it has been left alone for a while and falls asleep. Only for a mouse, never on touch screens, never with reduced motion.
import { $, HTML, art, clamp, ease, el, img } from './core.js';
import { coat } from './skin.js';

const S = 160,
  R = 12, // the eye
  DARK = [18, 18, 18],
  PALE = [240, 240, 238],
  REST = [18, 23], // from the bead to the middle of the eye
  // angle and reach of each leg, and the hairs on it: [place along the leg, side, length, lean]
  LEGS = [
    [-2.95, 24],
    [-0.12, 24],
    [0.55, 27],
    [1.12, 27],
    [1.95, 27],
    [2.6, 27],
  ].map(([a, r], i) => [
    a,
    r,
    Array.from({ length: 7 }, (_, k) => [0.24 + k * 0.105, k % 2 ? 1 : -1, 1.3 + ((k * 7 + i * 5) % 6) * 0.24, 0.35 + ((k * 3 + i) % 4) * 0.16]),
  ]);
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)),
  css = (c, a = 1) => `rgba(${c.map(Math.round)},${a})`,
  mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k),
  bright = (c, k) => mix(c, [255, 255, 255], k);

// How light a picture is at one point: each picture is looked at once, very small.
const N = 28,
  maps = new WeakMap(),
  probe = el('canvas', { width: N, height: N }).getContext('2d', { willReadFrequently: true });
function lightness(im, x, y) {
  let m = maps.get(im);
  if (!m || m.src !== im.currentSrc) {
    if (!im.complete || !im.naturalWidth) return null;
    m = { src: im.currentSrc, v: null };
    maps.set(im, m);
    try {
      probe.fillStyle = '#e9e9e9';
      probe.fillRect(0, 0, N, N);
      probe.drawImage(im, 0, 0, N, N);
      const d = probe.getImageData(0, 0, N, N).data;
      m.v = Float32Array.from({ length: N * N }, (_, i) => (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255);
    } catch {
      /* a picture that may not be read counts as light */
    }
  }
  const b = im.getBoundingClientRect(),
    i = Math.floor(((x - b.left) / b.width) * N),
    j = Math.floor(((y - b.top) / b.height) * N);
  return m.v && i >= 0 && j >= 0 && i < N && j < N ? m.v[j * N + i] : null;
}

export default async function pet() {
  const INK = await img(art('pet-ink.webp'));
  const c = el('canvas', { className: 'pet' }),
    g = c.getContext('2d'),
    D = Math.min(2, Math.max(1, devicePixelRatio || 1));
  c.width = c.height = S * D;
  c.style.width = c.style.height = S + 'px';
  c.setAttribute('aria-hidden', 'true');
  if ('popover' in c) c.popover = 'manual';
  let x = 0,
    y = 0,
    on = false,
    raf = 0,
    last = 0,
    idle = 0,
    bx = 0,
    by = 0,
    vx = 0,
    vy = 0,
    open = 0.2,
    lid = 0,
    cap = 0,
    alert = 0,
    skin = coat().map(rgb),
    below = [],
    looked = 0,
    body = 0,
    blink = 7,
    press = 0,
    use = false,
    look = [0, 0],
    t = 0,
    roll = 0,
    shown = null,
    away = false,
    word = null, // the word it points at: the eye hangs under it, so that it can be read
    drop = 0,
    faint = 0;
  const feet = LEGS.map(() => ({ x: 0, y: 0, fx: 0, fy: 0, p: 1, ink: 0 }));
  const top = () => {
    const d = $('dialog[open]') ?? document.body;
    if (d !== shown) {
      shown = d;
      if (!c.isConnected) document.body.append(c);
      try {
        if (c.matches(':popover-open')) c.hidePopover();
        c.showPopover();
      } catch {
        d.append(c);
      }
    }
  };
  function limb(ax, ay, kx, ky, fx, fy, w, col, hairs) {
    g.strokeStyle = col;
    const at = u => {
      const m = 1 - u;
      return [m * m * ax + 2 * m * u * kx + u * u * fx, m * m * ay + 2 * m * u * ky + u * u * fy];
    };
    let p = [ax, ay];
    for (let i = 1; i <= 6; i++) {
      const q = at(i / 6);
      g.lineWidth = w * (1.3 - i * 0.12);
      g.beginPath();
      g.moveTo(...p);
      g.lineTo(...q);
      g.stroke();
      p = q;
    }
    if (!hairs) return;
    // a few short hairs on both sides, leaning towards the foot; they stand up when the animal is alert
    g.lineWidth = 0.55;
    g.beginPath();
    for (const [u, side, len, lean] of hairs) {
      const [hx, hy] = at(u),
        [ex, ey] = at(u + 0.05),
        a = Math.atan2(ey - hy, ex - hx) + side * (lean + 0.35 + alert * 0.75),
        l = len * (1 + alert * 0.15);
      g.moveTo(hx, hy);
      g.quadraticCurveTo(
        hx + Math.cos(a) * l * 0.6,
        hy + Math.sin(a) * l * 0.6,
        hx + Math.cos(a - side * 0.4) * l,
        hy + Math.sin(a - side * 0.4) * l,
      );
    }
    g.stroke();
  }
  /** What the animal stands on: 0 where dark ink reads well, 1 where it has to be pale. Between the two it keeps what it had. */
  const ground = (px, py, was) => {
    let v = null;
    for (const im of below) if ((v = lightness(im, px, py)) !== null) break;
    return v === null || v > 0.47 ? 0 : v < 0.38 ? 1 : was;
  };
  const see = () => {
    const set = new Set();
    for (const [dx, dy] of [
      [0, 0],
      [-20, 12],
      [22, 12],
      [0, 24],
    ]) {
      const e = document.elementFromPoint(bx + dx, by + dy);
      if (!e || e.tagName === 'CANVAS') continue;
      const im = e.tagName === 'IMG' ? e : e.closest('.open,.pic,.ix-pic,.film-go,picture,.plate')?.querySelector('img');
      if (im) set.add(im);
    }
    below = [...set];
  };
  function draw(now) {
    raf = 0;
    if (!on) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    t += dt;
    idle += dt;
    top();
    drop = ease(drop, word?.isConnected ? clamp(word.getBoundingClientRect().bottom - y + R + 5 - REST[1], 0, 26) : 0, 16, dt);
    const gx = x + REST[0] - drop * 0.2,
      gy = y + REST[1] + drop,
      ox = bx,
      oy = by;
    bx = ease(bx, gx, 20, dt);
    by = ease(by, gy, 20, dt);
    if (Math.hypot(gx - bx, gy - by) > 34) {
      const k = 34 / Math.hypot(gx - bx, gy - by);
      bx = gx - (gx - bx) * k;
      by = gy - (gy - by) * k;
    }
    vx = ease(vx, (bx - ox) / (dt || 0.016), 10, dt);
    vy = ease(vy, (by - oy) / (dt || 0.016), 10, dt);
    const sp = Math.hypot(vx, vy);
    blink -= dt;
    if (blink < 0) blink = 6 + Math.random() * 9;
    cap = Math.max(0, cap - dt);
    const asleep = idle > 14;
    lid = ease(lid, asleep ? 1 : cap ? 0.5 : blink < 0.12 ? 1 : 0, asleep ? 1.6 : cap ? 11 : 22, dt);
    alert = ease(alert, use ? 1 : 0, 10, dt);
    open = ease(open, use ? 0.95 : 0.2 + 0.1 * Math.sin(t * 0.7), 9, dt);
    const worn = coat();
    skin = skin.map((c, i) => mix(c, rgb(worn[i]), 1 - Math.exp(-[7, 5, 5][i] * dt)));
    if (now - looked > 90) {
      looked = now;
      see();
    }
    body = ease(body, ground(bx, by, body > 0.5 ? 1 : 0), 14, dt);
    const lx = clamp(vx / 500, -1, 1) - (sp < 20 ? 0.45 : 0),
      ly = clamp(vy / 500, -1, 1) - (sp < 20 ? 0.5 : 0);
    look = [ease(look[0], lx, 7, dt), ease(look[1], ly, 7, dt)];
    // the feet: each stays where it is on the page until it is too far behind, then takes a step
    feet.forEach((f, i) => {
      const [an, r] = LEGS[i],
        hx = bx + Math.cos(an) * r + clamp(vx * 0.035, -9, 9),
        hy = by + Math.sin(an) * r * 0.8 + 5 + clamp(vy * 0.035, -9, 9),
        d = Math.hypot(hx - f.x, hy - f.y);
      f.ink = ease(f.ink, ground((bx + f.x) / 2 + Math.cos(an) * 5, (by + f.y) / 2, f.ink > 0.5 ? 1 : 0), 14, dt);
      if (d > 64) {
        f.x = hx;
        f.y = hy;
        f.p = 1;
      }
      if (f.p >= 1 && d > 8 + (i % 3) * 2.5 && feet.filter(q => q.p < 1).length < 3) {
        f.p = 0;
        f.fx = f.x;
        f.fy = f.y;
      }
      if (f.p < 1) {
        f.p = Math.min(1, f.p + dt / 0.075);
        f.x = f.fx + (hx - f.fx) * f.p;
        f.y = f.fy + (hy - f.fy) * f.p;
      }
    });
    const ox0 = Math.round((x - 44) * D) / D, // whole pixels of the screen, so that it stays sharp
      oy0 = Math.round((y - 44) * D) / D;
    c.style.transform = `translate(${ox0}px,${oy0}px)`;
    c.style.opacity = faint ? 0.55 : 1;
    g.setTransform(D, 0, 0, D, -ox0 * D, -oy0 * D);
    g.clearRect(ox0 - 5, oy0 - 5, S + 10, S + 10);
    g.lineCap = g.lineJoin = 'round';
    const b = (Math.floor(t * 5) % 3) * 0.25,
      line = css(mix(DARK, PALE, body));
    feet.forEach((f, i) => {
      const [an, , hairs] = LEGS[i],
        side = Math.sign(Math.cos(an)),
        ax = bx + Math.cos(an) * R * 0.85,
        ay = by + Math.sin(an) * R * 0.8,
        lift = f.p < 1 ? Math.sin(f.p * Math.PI) * 5 : 0,
        kx = (ax + f.x) / 2 + Math.cos(an) * 7 + b,
        ky = Math.min(ay, f.y) - 6 - lift,
        fy = f.y - lift,
        col = css(mix(DARK, PALE, f.ink));
      limb(ax, ay, kx, ky, f.x, fy, 1.1, col, hairs);
      limb(f.x, fy, f.x + side * 1.5, fy + 1.6, f.x + side * 3.6, fy - 0.4, 0.8, col);
    });
    // the feeler and its bead: the middle of the bead is the point
    const wag = Math.sin(t * 2.1) * (use ? 0.4 : 1.4);
    limb(bx - R * 0.55, by - R * 0.72, (bx + x) / 2 + 5 + wag, (by + y) / 2 - 7, x + 1.6, y + 1.8, 1.1, line);
    const glint = 0.5 + 0.5 * Math.sin(t * 1.7) * Math.sin(t * 0.63 + 1),
      bead = g.createRadialGradient(x - 1.2, y - 1.3, 0.2, x, y, 3.4);
    bead.addColorStop(0, css(bright(skin[2], 0.62 + glint * 0.3)));
    bead.addColorStop(0.38, css(bright(skin[2], 0.12)));
    bead.addColorStop(0.72, css(skin[1]));
    bead.addColorStop(1, css(mix(skin[1], DARK, 0.45)));
    g.fillStyle = bead;
    g.beginPath();
    g.arc(x, y, 3.3 + press * 0.7, 0, 7);
    g.fill();
    // now and then the bead catches the light
    const flash = Math.max(0, Math.sin(t * 0.9) - 0.93) * 14 + press * 0.6;
    if (flash > 0.02) {
      g.strokeStyle = css(bright(skin[0], 0.75), Math.min(1, flash));
      g.lineWidth = 0.7;
      g.beginPath();
      for (const a of [0.2, 1.77, 3.34, 4.91]) {
        g.moveTo(x + Math.cos(a) * 4.4, y + Math.sin(a) * 4.4);
        g.lineTo(x + Math.cos(a) * (5.4 + flash * 1.8), y + Math.sin(a) * (5.4 + flash * 1.8));
      }
      g.stroke();
    }
    roll += (clamp(vx, -600, 600) / R) * dt * 0.55;
    if (HTML.classList.contains('waiting')) {
      roll += dt * 7; // a page is on its way
      idle = 0;
    }
    g.save();
    g.translate(bx, by);
    g.scale(1 + press * 0.09, 1 - press * 0.13);
    // the iris: the first colour outside, the third around the pupil, a patch of the second that turns with the eye
    const im = g.createRadialGradient(look[0] * 2, look[1] * 2, 2, 0, 0, R);
    im.addColorStop(0, css(bright(skin[2], 0.55)));
    im.addColorStop(0.45, css(bright(skin[0], 0.36)));
    im.addColorStop(1, css(bright(skin[0], 0.08)));
    g.beginPath();
    g.arc(0, 0, R - 0.2, 0, 7);
    g.fillStyle = im;
    g.fill();
    g.save();
    g.clip();
    g.rotate(roll);
    const patch = g.createRadialGradient(R * 0.75, R * 0.5, 0, R * 0.75, R * 0.5, R * 0.95);
    patch.addColorStop(0, css(bright(skin[1], 0.22), 0.95));
    patch.addColorStop(1, css(bright(skin[1], 0.22), 0));
    g.fillStyle = patch;
    g.fillRect(-R, -R, 2 * R, 2 * R);
    g.globalAlpha = 0.74;
    g.drawImage(INK, -R - 0.4, -R - 0.4, 2 * R + 0.8, 2 * R + 0.8);
    g.restore();
    const ix = look[0] * 2.4,
      iy = look[1] * 2.2;
    g.fillStyle = css(bright(skin[2], 0.86));
    g.beginPath();
    g.ellipse(ix, iy, 2.1 + open * 3, 6.1 - open * 0.5, 0, 0, 7);
    g.fill();
    g.fillStyle = '#0c0c0c';
    g.beginPath();
    g.ellipse(ix, iy, 1.2 + open * 3.2, 5.5 - open * 0.5, 0, 0, 7);
    g.fill();
    if (lid > 0.02) {
      g.save();
      g.beginPath();
      g.arc(0, 0, R, 0, 7);
      g.clip();
      const e = -R + (R * 2 + 1) * lid;
      g.fillStyle = '#d9d9d8';
      g.fillRect(-R - 1, -R - 1, 2 * R + 2, e + R + 1);
      g.strokeStyle = css(DARK);
      g.lineWidth = 0.7;
      for (let i = 1; i < 4; i++) {
        g.beginPath();
        g.moveTo(-R, e - i * 3.1);
        g.quadraticCurveTo(0, e - i * 3.1 + 2.6, R, e - i * 3.1);
        g.stroke();
      }
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(-R, e - 1.6);
      g.quadraticCurveTo(0, e + 1.6, R, e - 1.6);
      g.stroke();
      g.restore();
    }
    g.strokeStyle = line;
    g.lineWidth = 1.15;
    g.beginPath();
    g.arc(0, 0, R, 0, 7);
    g.stroke();
    g.restore();
    press = ease(press, use === 2 ? 1 : 0, 18, dt);
    if (idle < 16 || lid < 0.98) raf = requestAnimationFrame(draw);
  }
  const wake = () => {
    if (!raf && on && !document.hidden) {
      last = 0;
      raf = requestAnimationFrame(draw);
    }
  };
  const hide = () => {
    if (!on) return;
    on = false;
    HTML.classList.remove('has-pet');
    c.style.visibility = 'hidden';
  };
  const can = 'a[href],button:not([disabled]),[role=button],summary,label,.tag',
    plain = 'input,textarea,select,iframe,video,[contenteditable],.own-pointer';
  let held = null;
  addEventListener(
    'pointermove',
    e => {
      if (e.pointerType !== 'mouse') return hide();
      const n = e.target;
      if (n?.closest?.(plain)) {
        away = true;
        return hide();
      }
      away = false;
      x = e.clientX;
      y = e.clientY;
      idle = 0;
      if (!on) {
        on = true;
        bx = x + REST[0];
        by = y + REST[1];
        feet.forEach((f, i) => {
          f.x = bx + Math.cos(LEGS[i][0]) * LEGS[i][1];
          f.y = by + Math.sin(LEGS[i][0]) * LEGS[i][1] * 0.8 + 5;
          f.p = 1;
        });
        HTML.classList.add('has-pet');
        c.style.visibility = 'visible';
        shown = null;
      }
      if (n && n !== held && n.tagName !== 'CANVAS') {
        held = n;
        const it = n.closest?.(can);
        use = !!it;
        word = it && !it.querySelector('img,canvas') && it.offsetHeight < 64 ? it : null;
        faint = !it && n.closest?.('p,dd,dt,li,h1,h2,h3') ? 1 : 0;
      } else if (n?.tagName === 'CANVAS') {
        held = n;
        word = null;
        faint = 0;
      }
      wake();
    },
    { passive: true },
  );
  document.addEventListener('keen', e => {
    use = !!e.detail;
  });
  // the page moves under its feet; on the way down it puts its cap on
  let page = scrollY;
  addEventListener(
    'scroll',
    () => {
      const d = scrollY - page;
      page = scrollY;
      if (!on || !d) return;
      feet.forEach(f => {
        f.y -= d;
        f.fy -= d;
      });
      if (d > 0) cap = 0.45;
      else cap = 0;
      idle = 0;
      wake();
    },
    { passive: true },
  );
  let was = false;
  addEventListener(
    'pointerdown',
    e => {
      if (e.pointerType === 'mouse') {
        was = use;
        use = 2;
        idle = 0;
        wake();
      } else hide();
    },
    { passive: true, capture: true },
  );
  addEventListener(
    'pointerup',
    () => {
      if (use === 2) use = was;
    },
    { passive: true, capture: true },
  );
  // whoever aims with the eye instead of the bead means what the eye is on
  document.addEventListener('click', e => {
    if (!on || e.target.closest?.(can)) return;
    const n = document.elementFromPoint(bx, by)?.closest(e.target.tagName === 'CANVAS' ? '#top a' : can);
    if (n) {
      e.stopPropagation();
      n.click();
    }
  });
  document.documentElement.addEventListener('pointerleave', hide);
  addEventListener('blur', hide);
  document.addEventListener('visibilitychange', () => (document.hidden ? hide() : 0));
}
