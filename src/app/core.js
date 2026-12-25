// Small things every part of the site uses.
import words from './words.js';
export const HTML = document.documentElement;
export const HERE = new URL('../../', import.meta.url); // the folder the site is in
/** A telephone, held either way: it gets smaller pictures (tools/build.mjs makes them), because its connection is often slow. */
export const phone = innerWidth < 760 || Math.min(screen.width, screen.height) < 500;
export const art = name => new URL('art/' + (phone && /^[dp]_/.test(name) ? 's/' : '') + name, HERE).href;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const lang = () => (HTML.lang.startsWith('zh') ? 'zh' : 'en');
export const W = k => words[lang()][k] ?? k;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));
export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
export const data = root => JSON.parse($('.data', root)?.textContent ?? '{}');
export const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private window: nothing is kept */
    }
  },
};

const I = new Map();
let asked = 0,
  came = 0;
/** How much of the pictures asked for so far is here, 0 to 1. */
export const share = () => (asked ? came / asked : 0);
export const img = src => {
  if (!I.has(src)) {
    asked++;
    const p = new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => {
        I.delete(src);
        no(Error('Picture did not load: ' + src));
      };
      i.src = src;
    });
    I.set(src, p);
    p.catch(() => {}).finally(() => came++);
  }
  return I.get(src);
};
export async function tries(fn, n = 2) {
  for (;;)
    try {
      return await fn();
    } catch (e) {
      if (--n < 0) throw e;
      await new Promise(r => setTimeout(r, 700));
    }
}

/**
 * Runs a drawing on a canvas: size, pointer, clock. The scene may have size(w,h,d), draw(dt,t), down, move, up(x|null), hover-less move, wheel, key.
 * It stops when the canvas is out of sight or the page is hidden.
 */
export function stage(canvas, scene, { max = 2, wheel = false, least = 1 } = {}) {
  let D = 1,
    raf = 0,
    last = 0,
    seen = true,
    keep = 1, // of the pixels: fewer where drawing them all would be slow
    slow = 0,
    pace = 0, // milliseconds from one drawing to the next, evened out
    trial = 0,
    before = [],
    pid = null,
    dead = false,
    faults = 0;
  const box = () => canvas.getBoundingClientRect();
  const size = () => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    D = Math.min(devicePixelRatio || 1, max) * keep;
    const w = Math.round(r.width * D),
      h = Math.round(r.height * D);
    if (canvas.width !== w || canvas.height !== h || !scene.sized) {
      canvas.width = w;
      canvas.height = h;
      scene.sized = 1;
      scene.size(w, h, D);
    }
  };
  const tick = now => {
    raf = 0;
    if (dead) return;
    if (last && now - last < 10.5) return run(); // on a screen of 120 pictures a second every other one is enough
    const real = now - (last || now),
      dt = Math.min(0.05, real / 1000);
    last = now;
    if (least < 1 && real) {
      // a third of a second of slow frames, and the drawing gets coarser, so that the page stays quick to answer.
      // If that does not help, something else on this computer is slow: the drawing goes back to being sharp and stays so.
      pace = pace ? pace + (Math.min(real, 200) - pace) * 0.15 : real;
      if (trial > 0) {
        trial -= real;
        if (trial <= 0 && pace > before[0] * 0.88) {
          least = keep = before[1];
          size();
        }
      } else {
        slow = real > 27 ? slow + real : Math.max(0, slow - real * 2);
        if (slow > 360 && keep > least) {
          before = [pace, keep];
          keep = Math.max(least, keep * 0.78);
          slow = 0;
          trial = 1100;
          size();
        }
      }
    }
    try {
      scene.draw(dt, now / 1000);
      faults = 0;
    } catch (e) {
      if (++faults > 3) {
        console.error(e);
        dead = true;
        scene.fail?.(e);
        return;
      }
    }
    run();
  };
  const run = () => {
    if (!raf && !dead && seen && !document.hidden) raf = requestAnimationFrame(tick);
    if (!seen || document.hidden) last = 0;
  };
  const at = e => {
    const r = box();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const on = [],
    listen = (t, k, f, o) => {
      t.addEventListener(k, f, o);
      on.push(() => t.removeEventListener(k, f, o));
    };
  listen(canvas, 'pointerdown', e => {
    if (pid != null || (e.button && e.pointerType === 'mouse')) return;
    pid = e.pointerId;
    if (scene.holds?.(...at(e)) !== false)
      try {
        canvas.setPointerCapture(pid);
      } catch {
        /* pointer already gone */
      }
    scene.move?.(...at(e), e);
    scene.down?.(...at(e), e);
  });
  listen(canvas, 'pointermove', e => {
    if (pid == null || e.pointerId === pid) scene.move?.(...at(e), e);
  });
  const end = ok => e => {
    if (e.pointerId !== pid) return;
    pid = null;
    scene.up?.(...(ok ? at(e) : [null, null]), e);
  };
  listen(canvas, 'pointerup', end(true));
  listen(canvas, 'pointercancel', end(false));
  listen(canvas, 'pointerleave', () => pid == null && scene.away?.());
  if (wheel)
    listen(
      canvas,
      'wheel',
      e => {
        e.preventDefault();
        scene.wheel(e.deltaMode ? e.deltaY * 30 : e.deltaY);
      },
      { passive: false },
    );
  listen(document, 'visibilitychange', run);
  listen(window, 'resize', size);
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  const io = new IntersectionObserver(a => {
    seen = a.at(-1).isIntersecting;
    run();
  });
  io.observe(canvas);
  size();
  run();
  return {
    size,
    stop() {
      dead = true;
      cancelAnimationFrame(raf);
      on.forEach(f => f());
      ro.disconnect();
      io.disconnect();
    },
    get D() {
      return D;
    },
  };
}
