// Looking closely at a picture: wheel, pinch, double click, drag, arrow keys, buttons. Esc closes.
import { $, $$, W as word, clamp, el, tries } from './core.js';

export function zoom(root) {
  const buttons = $$('.open', root);
  if (!buttons.length) return () => {};
  let box = null;
  const show = n => {
    let i = n,
      Z = 1,
      x = 0,
      y = 0,
      fit = 1,
      W = 1,
      H = 1,
      nw = 1,
      nh = 1,
      moved = 0,
      tap = 0;
    const P = new Map(),
      many = buttons.length > 1;
    const pic = el('img', { alt: '', draggable: false }),
      plate = el('div', { className: 'plate' }, pic),
      cap = el('p', { className: 'zoom-cap' }),
      num = el('p'),
      b = (k, f, t = word(k)) => el('button', { type: 'button', textContent: t, onclick: f });
    const bar = el(
      'div',
      { className: 'zoom-bar' },
      num,
      ...(many ? [b('previousPicture', () => step(-1), word('previous1')), b('nextPicture', () => step(1), word('next1'))] : []),
      b('smaller', () => by(1 / 1.6)),
      b('bigger', () => by(1.6)),
      b('close', () => box.close()),
    );
    box = el('dialog', { className: 'zoom' }, plate, bar, cap);
    document.body.append(box);
    box.showModal();
    const put = () => {
      const w = nw * fit * Z,
        h = nh * fit * Z;
      x = w <= W ? (W - w) / 2 : clamp(x, W - w, 0);
      y = h <= H ? (H - h) / 2 : clamp(y, H - h, 0);
      pic.style.transform = `translate(${x}px,${y}px) scale(${Z})`;
    };
    const most = () => Math.max(3, 1.6 / fit),
      at = (z, cx = W / 2, cy = H / 2) => {
        z = clamp(z, 1, most());
        x = cx - ((cx - x) * z) / Z;
        y = cy - ((cy - y) * z) / Z;
        Z = z;
        put();
      },
      by = k => at(Z * k);
    const size = () => {
      const r = plate.getBoundingClientRect();
      W = r.width;
      H = r.height;
      const pad = W < 760 ? [0, 96] : [48, 116];
      fit = Math.min((W - pad[0]) / nw, (H - pad[1]) / nh);
      pic.style.width = nw * fit + 'px';
      pic.style.height = nh * fit + 'px';
      put();
    };
    const load = () => {
      const from = $('img', buttons[i]),
        big = from.srcset.split(',').at(-1).trim().split(' ')[0] || from.src;
      nw = +from.getAttribute('width');
      nh = +from.getAttribute('height');
      pic.style.backgroundColor = from.style.backgroundColor;
      pic.src = from.currentSrc || from.src;
      // the full picture takes its place once it is ready to be shown; the one from the page stays if it does not come
      const here = i,
        url = new URL(big, document.baseURI).href;
      tries(async () => {
        const full = new Image();
        full.src = url;
        await full.decode();
      }).then(
        () => {
          if (here === i && box) pic.src = url;
        },
        () => {},
      );
      pic.alt = from.alt;
      box.setAttribute('aria-label', from.alt);
      cap.textContent = [...(buttons[i].closest('figure')?.querySelectorAll('figcaption>*') ?? [])].map(e => e.textContent).join(word('comma'));
      num.textContent = many ? `${i + 1} / ${buttons.length}` : '';
      Z = 1;
      size();
    };
    const step = d => {
      i = (i + d + buttons.length) % buttons.length;
      load();
    };
    plate.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        const r = plate.getBoundingClientRect();
        at(Z * Math.exp(-(e.deltaMode ? e.deltaY * 30 : e.deltaY) * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX - r.left, e.clientY - r.top);
      },
      { passive: false },
    );
    plate.addEventListener('pointerdown', e => {
      plate.setPointerCapture(e.pointerId);
      P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 1) moved = 0;
    });
    plate.addEventListener('pointermove', e => {
      const o = P.get(e.pointerId);
      if (!o) return;
      const n = [e.clientX, e.clientY];
      if (P.size === 2) {
        const q = [...P].find(([k]) => k !== e.pointerId)[1],
          d0 = Math.hypot(o[0] - q[0], o[1] - q[1]),
          d1 = Math.hypot(n[0] - q[0], n[1] - q[1]);
        at((Z * d1) / (d0 || 1), (n[0] + q[0]) / 2, (n[1] + q[1]) / 2);
        moved = 99;
      } else {
        x += n[0] - o[0];
        y += n[1] - o[1];
        moved += Math.hypot(n[0] - o[0], n[1] - o[1]);
        put();
        if (Z === 1) P.dx = (P.dx ?? 0) + n[0] - o[0];
      }
      P.set(e.pointerId, n);
    });
    const up = e => {
      if (!P.delete(e.pointerId)) return;
      const dx = P.dx ?? 0;
      P.dx = 0;
      if (Z === 1 && many && e.pointerType !== 'mouse' && Math.abs(dx) > 60) return step(dx < 0 ? 1 : -1);
      if (moved < 6 && e.type === 'pointerup') {
        const now = performance.now();
        if (now - tap < 320) {
          at(Z > 1.05 ? 1 : Math.max(2.4, 1 / fit), e.clientX, e.clientY);
          tap = 0;
        } else tap = now;
      }
    };
    plate.addEventListener('pointerup', up);
    plate.addEventListener('pointercancel', up);
    box.addEventListener('keydown', e => {
      const k = {
        ArrowRight: () => many && step(1),
        ArrowLeft: () => many && step(-1),
        '+': () => by(1.6),
        '=': () => by(1.6),
        '-': () => by(1 / 1.6),
        0: () => at(1),
      }[e.key];
      if (k) {
        e.preventDefault();
        e.stopPropagation();
        k();
      }
    });
    addEventListener('resize', size);
    box.addEventListener('close', () => {
      removeEventListener('resize', size);
      box.remove();
      box = null;
      buttons[i].focus({ preventScroll: i === n });
    });
    load();
  };
  buttons.forEach((b, i) => b.addEventListener('click', () => show(i)));
  return () => box?.close();
}
