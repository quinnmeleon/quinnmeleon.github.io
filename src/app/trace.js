// The last spread of the sketchbook. On the left lie the drawings and words of earlier visitors; on the right is an empty page for this one.
// Nobody can change what somebody else left: a trace is only ever added, on a free place of the shared page.
import { W as word, calm, clamp, el } from './core.js';
import { INKS, LIMIT, NIBS, PH, PW, SIZES, check, lay, pack, stroke, text, textBox, thin } from './trace-data.js';
import { draft, mine, service } from './trace-store.js';

export default function trace(holder, cfg, { redraw }) {
  const net = service(cfg.endpoint ?? ''),
    pages = new Map(),
    keep = draft.get();
  let D = { s: keep?.s?.map(q => [q[0], q[1], q[2]]) ?? [], x: keep?.x ?? [] },
    past = [],
    ink = 0,
    nib = 0,
    tool = 'pen',
    now = null,
    at = 0,
    last = 0,
    asked = false,
    failed = false,
    started = 0,
    rect = null,
    landing = null,
    busy = false,
    typing = null,
    raf = 0;
  const pad = el('canvas', { className: 'tr-pad own-pointer' }),
    g = pad.getContext('2d'),
    say = el('p', { className: 'tr-say' }),
    left = el('div', { className: 'tr-left' }),
    tools = el('div', { className: 'tr-tools' }),
    acts = el('div', { className: 'tr-acts' }),
    root = el('div', { className: 'tr', hidden: true }, pad, left, tools, acts, say);
  say.setAttribute('role', 'status');
  tools.setAttribute('role', 'toolbar');
  tools.setAttribute('aria-label', word('trTools'));
  pad.setAttribute('role', 'img');
  pad.setAttribute('aria-label', word('trPad'));
  holder.append(root);

  // ---- tools
  const button = (label, on, extra = {}) => el('button', { type: 'button', textContent: label, onclick: on, ...extra });
  // the three things one can do here, large and with a name
  const ICON = {
    pen: '<path d="M4 20l1.300-5L16.500 3.800l3.700 3.700L9 18.700z"/><path d="M14 6.300l3.700 3.700"/>',
    type: '<path d="M5 7V4.500h14V7M12 4.500v15M9 19.500h6"/>',
    rub: '<path d="M8.500 19.500L3.500 14.500 13.500 4.500l7 7-8 8zM8.500 9.500l7 7M8 19.500h12"/>',
  };
  const kind = (id, label, on) => {
    const b = button('', on, { className: 'tr-kind' });
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[id]}</svg><span></span>`;
    b.lastChild.textContent = label;
    return b;
  };
  const pen = kind('pen', word('trPen'), () => {
    tool = 'pen';
    state();
  });
  const inks = INKS.map((c, i) => {
    const b = button(
      '',
      () => {
        ink = i;
        if (tool === 'rub') tool = 'pen';
        state();
      },
      { className: 'ink', title: word('trInk') + ' ' + (i + 1) },
    );
    b.style.setProperty('--c', c);
    b.setAttribute('aria-label', word('trInk') + ' ' + (i + 1));
    return b;
  });
  const nibs = NIBS.map((w, i) => {
    const b = button(
      '',
      () => {
        nib = i;
        state();
      },
      { className: 'nib' },
    );
    b.style.setProperty('--w', [1.5, 3.5, 7][i] + 'px');
    b.setAttribute('aria-label', word('trNib') + ' ' + (i + 1));
    return b;
  });
  const rub = kind('rub', word('trRub'), () => {
      tool = 'rub';
      state();
    }),
    type = kind('type', word('trType'), e => {
      tool = 'type';
      nib ||= 1; // the thinnest line would be a very small hand
      state();
      // from the keyboard there is no place to point at: the words start on the next free line
      if (tool === 'type' && !e.detail && !typing) {
        started ||= performance.now();
        write([90, 150 + D.x.reduce((y, q) => Math.max(y, q[3]), 0)]);
      }
    }),
    undo = button(word('trUndo'), () => {
      if (past.length) {
        D = past.pop();
        changed();
      }
    }),
    wipe = button(word('trClear'), () => {
      if (D.s.length + D.x.length) {
        save();
        D = { s: [], x: [] };
        changed();
      }
    }),
    send = button(word('trLeave'), leave, { className: 'go' });
  tools.append(el('div', { className: 'tr-kinds' }, pen, type, rub), el('div', { className: 'inks' }, ...inks), el('div', { className: 'nibs' }, ...nibs));
  acts.append(undo, wipe, send);
  const older = button(word('trOlder'), () => turnTo(at - 1)),
    newer = button(word('trNewer'), () => turnTo(at + 1)),
    where = el('span', { className: 'soft' });
  left.append(older, where, newer);
  function state() {
    inks.forEach((b, i) => b.setAttribute('aria-pressed', i === ink && tool !== 'rub'));
    nibs.forEach((b, i) => b.setAttribute('aria-pressed', i === nib));
    pen.setAttribute('aria-pressed', tool === 'pen');
    rub.setAttribute('aria-pressed', tool === 'rub');
    type.setAttribute('aria-pressed', tool === 'type');
    undo.disabled = !past.length;
    wipe.disabled = send.disabled = busy || !(D.s.length + D.x.length);
    left.hidden = last < 2;
    older.disabled = at <= 1;
    newer.disabled = at >= last;
    where.textContent = last > 1 ? word('trPage').replace('{n}', at) : '';
    pad.dataset.tool = tool;
  }
  const tell = (t, act, name = 'retry') => {
    say.replaceChildren(t ?? '');
    if (act) say.append(' ', button(word(name), act, { className: 'u' }));
  };

  // ---- the visitor's page
  const save = () => {
    past.push({ s: D.s.slice(), x: D.x.slice() });
    if (past.length > 60) past.shift();
  };
  let timer = 0;
  function changed() {
    clearTimeout(timer);
    timer = setTimeout(() => draft.set({ s: D.s, x: D.x }), 250);
    state();
    paintPad();
    redraw('yours');
  }
  const units = e => {
    const r = pad.getBoundingClientRect();
    return [clamp(((e.clientX - r.left) / r.width) * PW, 0, PW), clamp(((e.clientY - r.top) / r.height) * PH, 0, PH)];
  };
  const count = () => D.s.reduce((n, q) => n + q[2].length, 0);
  function paintPad() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const z = pad.width / PW;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, pad.width, pad.height);
      if (!rect) return;
      g.setTransform(z, 0, 0, z, 0, 0);
      g.lineCap = g.lineJoin = 'round';
      for (const q of D.s) stroke(g, q);
      if (now) stroke(g, now);
      for (const q of D.x) if (q !== typing?.old) text(g, q);
    });
  }
  function rubAt([x, y]) {
    // cuts lines where the rubber touches them, and lifts whole words
    const r = [20, 34, 60][nib];
    let hit = false;
    const out = [];
    for (const q of D.s) {
      const dense = [];
      q[2].forEach((p, i) => {
        if (i) {
          const o = q[2][i - 1],
            n = Math.ceil(Math.hypot(p[0] - o[0], p[1] - o[1]) / 6);
          for (let k = 1; k < n; k++) dense.push([o[0] + ((p[0] - o[0]) * k) / n, o[1] + ((p[1] - o[1]) * k) / n]);
        }
        dense.push(p);
      });
      if (!dense.some(p => Math.hypot(p[0] - x, p[1] - y) < r)) {
        out.push(q);
        continue;
      }
      hit = true;
      let run = [];
      for (const p of [...dense, null])
        if (p && Math.hypot(p[0] - x, p[1] - y) >= r) run.push(p);
        else {
          if (run.length > 1) out.push([q[0], q[1], thin(run, 0.8)]);
          run = [];
        }
    }
    const words = D.x.filter(q => {
      const [a, b, w, h] = textBox(g, q);
      return !(x > a - 8 && x < a + w + 8 && y > b - 8 && y < b + h + 8);
    });
    if (words.length !== D.x.length) hit = true;
    if (hit) {
      D = { s: out, x: words };
      paintPad();
    }
    return hit;
  }
  let pid = null;
  pad.addEventListener('pointerdown', e => {
    if (pid != null || busy || e.button || typing) {
      typing?.done();
      return;
    }
    pid = e.pointerId;
    e.preventDefault();
    const p = units(e);
    started ||= performance.now();
    tell('');
    if (tool === 'type') {
      pid = null;
      write(p);
      return;
    }
    pad.setPointerCapture(pid);
    save();
    if (tool === 'rub') {
      now = null;
      pad.rub = rubAt(p);
    } else {
      now = [ink, nib, [p]];
      paintPad();
    }
  });
  pad.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return;
    for (const c of e.getCoalescedEvents?.() ?? [e]) {
      const p = units(c);
      if (tool === 'rub') pad.rub = rubAt(p) || pad.rub;
      else if (now) {
        const l = now[2].at(-1);
        if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 1.6) now[2].push(p);
      }
    }
    paintPad();
  });
  const end = e => {
    if (e.pointerId !== pid) return;
    pid = null;
    if (now) {
      const p = thin(now[2]);
      now = null;
      if (count() + p.length > LIMIT.points || D.s.length >= LIMIT.strokes) {
        past.pop();
        tell(word('trFull'));
      } else D = { s: [...D.s, [ink, nib, p.map(q => q.map(Math.round))]], x: D.x };
    } else if (tool === 'rub' && !pad.rub) past.pop();
    changed();
  };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
  function write([x, y]) {
    // typing straight onto the page
    if (D.x.length >= LIMIT.texts) return tell(word('trFull'));
    const k = pad.getBoundingClientRect().width / PW,
      s = SIZES[nib],
      t = el('textarea', { className: 'tr-text', maxLength: LIMIT.letters, rows: 1, spellcheck: false });
    x = clamp(Math.round(x), 20, PW - 220);
    y = clamp(Math.round(y - s * 0.6), 10, PH - Math.round(s * 1.4));
    t.setAttribute('aria-label', word('trType'));
    Object.assign(t.style, {
      left: pad.offsetLeft + x * k + 'px',
      top: pad.offsetTop + y * k + 'px',
      width: (PW - x - 16) * k + 'px',
      fontSize: s * k + 'px',
      color: INKS[ink],
    });
    const colour = ink,
      size = nib;
    const grow = () => {
      t.style.height = 'auto';
      t.style.height = t.scrollHeight + 'px';
    };
    t.oninput = grow;
    const done = () => {
      if (!typing) return;
      typing = null;
      const v = wrap(t.value, size, PW - x - 16);
      t.remove();
      if (v) {
        save();
        D = { s: D.s, x: [...D.x, [colour, size, x, y, v]] };
      }
      changed();
    };
    typing = { done };
    t.addEventListener('blur', done);
    t.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        t.value = '';
        done();
      }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) done();
    });
    root.append(t);
    setTimeout(() => {
      t.focus({ preventScroll: true });
      grow();
    });
  }
  function wrap(v, size, max) {
    textBox(g, [0, size, 0, 0, '']);
    return v
      .replace(/[ \t]+\n/g, '\n')
      .trim()
      .split('\n')
      .flatMap(l => {
        const out = [];
        let c = '';
        for (const w of l.match(/[\u2e80-\u9fff\uff00-\uffef]|[^\s\u2e80-\u9fff\uff00-\uffef]+\s*|\s+/g) ?? ['']) {
          if (c && g.measureText(c + w.trimEnd()).width > max) {
            out.push(c.trimEnd());
            c = '';
          }
          c += w;
          while (g.measureText(c.trimEnd()).width > max) {
            let i = c.length - 1;
            while (i > 1 && g.measureText(c.slice(0, i)).width > max) i--;
            out.push(c.slice(0, i));
            c = c.slice(i);
          }
        }
        out.push(c.trimEnd());
        return out;
      })
      .join('\n');
  }

  // ---- everybody's pages
  const withMine = p => {
    const have = new Set(p.traces.map(t => t.id)),
      taken = new Set(p.traces.map(t => t.slot));
    return [...p.traces, ...mine.all().filter(t => t.page === p.page && !have.has(t.id) && !taken.has(t.slot) && !net.here)];
  };
  async function turnTo(n) {
    try {
      const p = pages.get(n) ?? (await net.page(n));
      p.traces = p.traces.filter(t => {
        try {
          t.data = check(t.data);
          return true;
        } catch {
          return false;
        }
      });
      pages.set(p.page, p);
      at = p.page;
      last = Math.max(last, p.last ?? 1, ...(net.here ? [] : mine.all().map(t => t.page)));
      failed = false;
      redraw('others');
      state();
    } catch (e) {
      console.info('Traces are not reachable:', e.message);
      failed = true;
      at ||= 1;
      redraw('others');
      state();
      if (rect)
        tell(word('trAway'), () => {
          tell('');
          turnTo(n);
        });
    }
  }
  async function leave() {
    if (busy || !(D.s.length + D.x.length)) return;
    let data;
    try {
      data = check({ v: 1, s: D.s.map(q => [q[0], q[1], pack(q[2])]), x: D.x });
    } catch (e) {
      return tell(word(e.message === 'empty' ? 'trMore' : 'trFull'));
    }
    if (JSON.stringify(data).length > LIMIT.bytes) return tell(word('trFull'));
    busy = true;
    state();
    tell(word('trSending'));
    try {
      const page0 = D;
      const t = await net.leave(data, Math.round(performance.now() - started));
      t.data = data;
      mine.add({ id: t.id, page: t.page, slot: t.slot, data });
      if (!pages.has(t.page)) {
        const p = await net.page(t.page).catch(() => ({ page: t.page, last: t.page, traces: [] }));
        pages.set(t.page, p);
      }
      const p = pages.get(t.page);
      if (!p.traces.some(q => q.id === t.id)) p.traces.push(t);
      at = t.page;
      last = Math.max(last, t.page);
      past = [];
      D = { s: [], x: [] };
      draft.set(D);
      landing = calm ? null : { id: t.id, t: performance.now() };
      if (landing) land();
      changed();
      redraw('others');
      if (net.here) tell(word('trHere'), () => hand(page0), 'trHand');
      else tell(word(t.state === 'waiting' ? 'trWaiting' : 'trThanks'));
      started = 0;
    } catch (e) {
      console.info(e.message);
      tell(word(e.status === 429 ? 'trEnough' : e.status === 400 ? 'trRefused' : e.status === 423 ? 'trClosed' : 'trKept'), e.status ? null : leave);
    } finally {
      busy = false;
      state();
    }
  }
  /** The page as a picture: on a phone it can be passed on at once, on a computer it is saved. */
  async function hand(data) {
    const c = el('canvas', { width: PW, height: PH }),
      x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, PW, PH);
    x.lineCap = x.lineJoin = 'round';
    for (const q of data.s) stroke(x, q);
    for (const q of data.x) text(x, q);
    const file = new File([await new Promise(ok => c.toBlob(ok, 'image/png'))], 'quinnmeleon-trace.png', { type: 'image/png' });
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
    const a = el('a', { href: URL.createObjectURL(file), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // what was left is drawn again on the shared page, line after line
  function land() {
    if (!landing) return;
    if (performance.now() - landing.t > 1700) {
      landing = null;
      redraw('others');
      return;
    }
    redraw('others');
    requestAnimationFrame(land);
  }

  return {
    paint(x, w, h, side) {
      x.save();
      x.scale(w / PW, w / PW);
      x.lineCap = x.lineJoin = 'round';
      x.globalCompositeOperation = 'multiply';
      if (side === 'others') {
        const p = pages.get(at);
        if (p)
          for (const t of withMine(p))
            try {
              lay(x, t, landing?.id === t.id ? clamp((performance.now() - landing.t) / 1500, 0.01, 1) : 1);
            } catch (e) {
              console.info(e.message);
            }
      } else if (!D.s.length && !D.x.length && !now && !typing) {
        x.fillStyle = '#6b6b69';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        const zh = document.documentElement.lang.startsWith('zh'),
          L = ['Draw or write here.', '在这里画画，或者写字。'];
        (zh ? L.reverse() : L).forEach((t, i) => {
          x.font = `400 ${i ? 34 : 44}px Inst,Han,"PingFang SC","Microsoft YaHei",sans-serif`;
          x.fillText(t, PW / 2, PH * 0.45 + i * 66);
        });
      } else if (!rect) {
        for (const q of D.s) stroke(x, q);
        for (const q of D.x) text(x, q);
      }
      x.restore();
    },
    /** Called with the place of the open spread on the screen, or null while pages are turning. */
    place(r) {
      const key = r && [r.x, r.y, r.w, r.h, r.side].map(v => (typeof v === 'number' ? Math.round(v) : v)).join();
      if (key === (rect?.key ?? null)) return;
      const was = rect;
      rect = r && { ...r, key };
      root.hidden = !r || !r.side;
      if (r?.side) {
        const px = r.x + r.w,
          on = r.side !== 'others',
          k = Math.min(2, devicePixelRatio || 1);
        Object.assign(pad.style, { left: px + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', display: on ? '' : 'none' });
        if (pad.width !== Math.round(r.w * k)) {
          pad.width = Math.round(r.w * k);
          pad.height = Math.round(r.h * k);
        }
        root.dataset.side = r.side;
        root.style.setProperty('--l', r.x + 'px');
        root.style.setProperty('--r', px + 'px');
        root.style.setProperty('--t', r.y + 'px');
        root.style.setProperty('--w', r.w + 'px');
        root.style.setProperty('--h', r.h + 'px');
        paintPad();
        if (failed)
          tell(word('trAway'), () => {
            tell('');
            turnTo(at);
          });
      }
      if (!!was?.side !== !!rect?.side) {
        typing?.done();
        redraw('yours');
      }
    },
    near(yes) {
      if (yes && !asked) {
        asked = true;
        turnTo(0);
      }
    },
    leave() {
      typing?.done();
      clearTimeout(timer);
      draft.set({ s: D.s, x: D.x });
      root.remove();
      rect = null;
      landing = null;
    },
    get state() {
      return { D, at, last, pages, rect };
    },
  };
}
