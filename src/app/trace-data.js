// What a visitor's trace is made of, and how it is drawn. The backend checks traces with the same file.
// A trace is { v:1, s:[[colour, width, points], ...], x:[[colour, size, x, y, text], ...] } on a page of 1000 × 1408 units.
// Points are whole numbers, stored as differences in printable characters, so a drawing takes a few kilobytes at most.
export const PW = 1000,
  PH = 1408,
  SLOTS = 10;
export const INKS = ['#161616', '#8d2a22', '#1f4f86', '#2f6b45', '#a8741a', '#6a3a78']; // add new inks at the end; the order is part of every stored trace
export const NIBS = [3.2, 7, 16],
  SIZES = [32, 46, 68];
export const LIMIT = { bytes: 40000, strokes: 500, points: 9000, texts: 8, letters: 140, allLetters: 420 };

export function pack(pts) {
  let o = '',
    px = 0,
    py = 0;
  const put = n => {
    n = n < 0 ? ~(n << 1) : n << 1;
    while (n >= 32) {
      o += String.fromCharCode((32 | (n & 31)) + 63);
      n >>= 5;
    }
    o += String.fromCharCode(n + 63);
  };
  for (const [x, y] of pts) {
    const a = Math.round(x),
      b = Math.round(y);
    put(a - px);
    put(b - py);
    px = a;
    py = b;
  }
  return o;
}
export function unpack(s) {
  const out = [];
  let i = 0,
    x = 0,
    y = 0;
  const get = () => {
    let r = 0,
      k = 0,
      b;
    do {
      if (i >= s.length || k > 25) throw Error('cut short');
      b = s.charCodeAt(i++) - 63;
      if (b < 0 || b > 63) throw Error('not a drawing');
      r |= (b & 31) << k;
      k += 5;
    } while (b >= 32);
    return r & 1 ? ~(r >> 1) : r >> 1;
  };
  while (i < s.length) {
    x += get();
    y += get();
    out.push([x, y]);
  }
  return out;
}

/** Returns the trace if everything in it is allowed, otherwise throws. Nothing but numbers and plain text ever gets through. */
export function check(d) {
  if (!d || d.v !== 1 || !Array.isArray(d.s) || !Array.isArray(d.x)) throw Error('shape');
  if (d.s.length > LIMIT.strokes || d.x.length > LIMIT.texts || !(d.s.length + d.x.length)) throw Error('amount');
  let n = 0,
    ink = 0,
    l = 0;
  const int = (v, m) => Number.isInteger(v) && v >= 0 && v < m;
  const s = d.s.map(q => {
    if (!Array.isArray(q) || q.length !== 3 || !int(q[0], INKS.length) || !int(q[1], NIBS.length) || typeof q[2] !== 'string') throw Error('stroke');
    const p = unpack(q[2]);
    n += p.length;
    if (!p.length || n > LIMIT.points) throw Error('points');
    for (let i = 0; i < p.length; i++) {
      if (p[i][0] < -30 || p[i][0] > PW + 30 || p[i][1] < -30 || p[i][1] > PH + 30) throw Error('outside');
      if (i) ink += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    }
    return [q[0], q[1], q[2]];
  });
  const x = d.x.map(q => {
    if (
      !Array.isArray(q) ||
      q.length !== 5 ||
      !int(q[0], INKS.length) ||
      !int(q[1], SIZES.length) ||
      !int(q[2], PW) ||
      !int(q[3], PH) ||
      typeof q[4] !== 'string'
    )
      throw Error('text');
    const t = q[4]
      .normalize('NFC')
      .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    l += [...t].length;
    if (!t || [...t].length > LIMIT.letters + 20 || l > LIMIT.allLetters + 60) throw Error('text');
    return [q[0], q[1], q[2], q[3], t];
  });
  if (!x.length && ink < 24) throw Error('empty');
  return { v: 1, s, x };
}
/** Drops points that a pencil line does not need. */
export function thin(p, tol = 1.1) {
  if (p.length < 3) return p;
  const keep = new Uint8Array(p.length);
  keep[0] = keep[p.length - 1] = 1;
  const todo = [[0, p.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop(),
      [ax, ay] = p[a],
      dx = p[b][0] - ax,
      dy = p[b][1] - ay,
      l = Math.hypot(dx, dy) || 1;
    let m = 0,
      k = 0;
    for (let i = a + 1; i < b; i++) {
      const d = l < 0.5 ? Math.hypot(p[i][0] - ax, p[i][1] - ay) : Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / l;
      if (d > m) {
        m = d;
        k = i;
      }
    }
    if (m > tol) {
      keep[k] = 1;
      todo.push([a, k], [k, b]);
    }
  }
  return p.filter((_, i) => keep[i]);
}

const FONT = 'Inst,Han,"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif',
  lines = t => t.split('\n');
export const textBox = (g, q) => {
  g.font = `400 ${SIZES[q[1]]}px ${FONT}`;
  const L = lines(q[4]);
  return [q[2], q[3], Math.max(...L.map(l => g.measureText(l).width)), L.length * SIZES[q[1]] * 1.25];
};
export function box(g, s, x) {
  let a = 1e9,
    b = 1e9,
    c = -1e9,
    d = -1e9;
  for (const q of s)
    for (const [u, v] of q[2]) {
      const w = NIBS[q[1]] / 2;
      a = Math.min(a, u - w);
      b = Math.min(b, v - w);
      c = Math.max(c, u + w);
      d = Math.max(d, v + w);
    }
  for (const q of x) {
    const [u, v, w, h] = textBox(g, q);
    a = Math.min(a, u);
    b = Math.min(b, v);
    c = Math.max(c, u + w);
    d = Math.max(d, v + h);
  }
  return [a, b, c - a, d - b];
}
/** One stroke, up to `part` of its length. */
export function stroke(g, q, least = 0, part = 1) {
  const p = q[2],
    n = Math.max(1, Math.ceil(p.length * part));
  g.strokeStyle = g.fillStyle = INKS[q[0]];
  const w = (g.lineWidth = Math.max(NIBS[q[1]], least));
  g.beginPath();
  if (p.length < 2) {
    g.arc(p[0][0], p[0][1], w / 2, 0, 7);
    g.fill();
    return;
  }
  g.moveTo(...p[0]);
  for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  g.lineTo(...p[n - 1]);
  g.stroke();
}
export function text(g, q) {
  g.fillStyle = INKS[q[0]];
  g.font = `400 ${SIZES[q[1]]}px ${FONT}`;
  g.textBaseline = 'top';
  lines(q[4]).forEach((l, i) => g.fillText(l, q[2], q[3] + i * SIZES[q[1]] * 1.25 + SIZES[q[1]] * 0.1));
}
export const open = d => ({ s: d.s.map(q => [q[0], q[1], unpack(q[2])]), x: d.x });

// Three ways to share out a page. A page is full after ten traces; the next one starts a new page.
const PLAN = [
  [
    [50, 60, 420, 300],
    [520, 50, 430, 380],
    [60, 400, 300, 330],
    [400, 470, 250, 260],
    [690, 470, 260, 340],
    [50, 770, 440, 260],
    [530, 850, 420, 240],
    [60, 1070, 270, 280],
    [370, 1120, 300, 240],
    [710, 1130, 240, 230],
  ],
  [
    [60, 50, 300, 380],
    [400, 60, 550, 260],
    [400, 360, 260, 300],
    [700, 360, 250, 350],
    [50, 470, 310, 250],
    [60, 760, 520, 280],
    [620, 750, 330, 330],
    [50, 1080, 250, 270],
    [340, 1080, 300, 280],
    [680, 1120, 270, 240],
  ],
  [
    [50, 60, 270, 280],
    [360, 50, 280, 300],
    [680, 70, 270, 250],
    [50, 380, 550, 340],
    [640, 370, 310, 310],
    [60, 760, 280, 320],
    [380, 750, 570, 280],
    [380, 1060, 270, 290],
    [60, 1120, 280, 240],
    [680, 1070, 270, 290],
  ],
];
const seed = id => {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return () => {
    h = (h * 1103515245 + 12345) & 0x7fffffff;
    return h / 0x7fffffff;
  };
};
/** Where a trace lies on its shared page: [x, y, scale, turn, box]. */
export function lie(g, t) {
  const [sx, sy, sw, sh] = PLAN[(t.page - 1) % PLAN.length][t.slot % SLOTS],
    d = (t.open ??= open(t.data)),
    b = (t.box ??= box(g, d.s, d.x)),
    r = seed(t.id),
    z = Math.min(sw / Math.max(b[2], 1), sh / Math.max(b[3], 1), 0.66),
    fx = (sw - b[2] * z) * (0.2 + r() * 0.6),
    fy = (sh - b[3] * z) * (0.2 + r() * 0.6);
  return [sx + fx, sy + fy, z, (r() - 0.5) * 0.09, b];
}
/** Draws a trace on its shared page. The context is already in page units. `part` below 1 draws only the beginning of every line. */
export function lay(g, t, part = 1) {
  const [x, y, z, turn, b] = lie(g, t),
    d = t.open;
  g.save();
  g.translate(x + (b[2] * z) / 2, y + (b[3] * z) / 2);
  g.rotate(turn);
  g.scale(z, z);
  g.translate(-b[0] - b[2] / 2, -b[1] - b[3] / 2);
  g.lineCap = g.lineJoin = 'round';
  const all = d.s.length;
  d.s.forEach((q, i) => {
    const p = part >= 1 ? 1 : Math.min(1, part * all - i);
    if (p > 0) stroke(g, q, 1.9 / z, p);
  });
  if (part >= 0.9) for (const q of d.x) text(g, q);
  g.restore();
}
