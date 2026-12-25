// Which way each line of a drawing can move. For every place this finds the direction across the line that runs there and how clearly there is a line; the
// About page bends the drawing along that, so a feeler or a branch moves sideways and plain ground stays still. The straight edges of the pictures inside a
// drawing are found and held still. The answer is a small picture: red = across² in x, green = x·y, blue = across² in y, each from -1 (0) to 1 (255).
import sharp from 'sharp';

const WIDE = 480;

const blur = (a, w, h, r) => {
  const b = new Float32Array(a.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let x = -r; x <= r; x++) s += a[y * w + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        b[y * w + x] = s / (2 * r + 1);
        s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += b[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        a[y * w + x] = s / (2 * r + 1);
        s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
      }
    }
  }
  return a;
};

export async function squirm(file) {
  const { data, info } = await sharp(file)
      .resize({ width: WIDE })
      .flatten({ background: '#fff' })
      .toColourspace('srgb')
      .raw()
      .toBuffer({ resolveWithObject: true }),
    { width: w, height: h, channels: n } = info,
    size = w * h,
    X = new Float32Array(size),
    Y = new Float32Array(size),
    Z = new Float32Array(size),
    still = new Float32Array(size),
    gx = new Float32Array(size),
    gy = new Float32Array(size);
  // A border of a picture is an edge that keeps its place and its sign for a long way; the edges of drawn lines wander and cancel out. Where the border is
  // certain (2) its weaker parts (1) belong to it too.
  const half = Math.round(w * 0.07);
  const straight = (g, long, wide, at) => {
    const mark = new Uint8Array(long);
    for (let p = 1; p < wide - 1; p++) {
      let sum = 0,
        all = 0;
      const v = q => (q < 0 || q >= long ? 0 : g[at(p, q)]);
      mark.fill(0);
      for (let q = -half; q < long; q++) {
        const on = v(q + half),
          off = v(q - half - 1);
        sum += on - off;
        all += on * on - off * off;
        const m = Math.abs(sum) / (2 * half + 1),
          same = (m * m * (2 * half + 1)) / (all + 1e-9);
        if (q < half || q >= long - half || m < 0.13 || same < 0.58) continue;
        const k = same > 0.75 ? 2 : 1;
        for (let r = q - half; r <= q + half; r++) mark[r] = Math.max(mark[r], k);
      }
      for (let q = 0; q < long; q++) {
        if (!mark[q]) continue;
        let e = q,
          sure = false;
        for (; e < long && mark[e]; e++) sure ||= mark[e] === 2;
        if (sure) for (let r = q; r < e; r++) still[at(p, r)] = 1;
        q = e;
      }
    }
  };
  for (let c = 0; c < 3; c++) {
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x,
          v = (dx, dy) => data[(i + dx + dy * w) * n + c] / 255,
          a = (gx[i] = v(1, 0) - v(-1, 0) + 0.5 * (v(1, 1) - v(-1, 1) + v(1, -1) - v(-1, -1))),
          b = (gy[i] = v(0, 1) - v(0, -1) + 0.5 * (v(1, 1) - v(1, -1) + v(-1, 1) - v(-1, -1)));
        X[i] += a * a;
        Y[i] += a * b;
        Z[i] += b * b;
      }
    straight(gx, h, w, (x, y) => y * w + x);
    straight(gy, w, h, (y, x) => y * w + x);
  }
  const hold = blur(still, w, h, 3);
  for (const a of [X, Y, Z]) blur(a, w, h, 2);
  for (let i = 0; i < size; i++) {
    const sum = X[i] + Z[i],
      dif = Math.hypot(X[i] - Z[i], 2 * Y[i]),
      line = (dif / (sum + 1e-6)) ** 1.2 * (sum / (sum + 0.035)),
      big = (sum + dif) / 2,
      ux = Math.abs(Y[i]) > 1e-9 ? big - Z[i] : X[i] >= Z[i] ? 1 : 0,
      uy = Math.abs(Y[i]) > 1e-9 ? Y[i] : X[i] >= Z[i] ? 0 : 1,
      l = Math.hypot(ux, uy) || 1,
      x = i % w,
      y = (i / w) | 0,
      rim = Math.min(1, Math.min(x, y, w - 1 - x, h - 1 - y) / 7),
      k = Math.min(1, line * 1.5) * Math.max(0, 1 - hold[i] * 9) * rim;
    X[i] = (k * ux * ux) / (l * l);
    Y[i] = (k * ux * uy) / (l * l);
    Z[i] = (k * uy * uy) / (l * l);
  }
  for (const a of [X, Y, Z]) blur(a, w, h, 1);
  const out = Buffer.alloc(size * 3);
  for (let i = 0; i < size; i++) [X, Y, Z].forEach((a, c) => (out[i * 3 + c] = Math.round(Math.max(0, Math.min(255, 127.5 + a[i] * 127.5)))));
  return sharp(out, { raw: { width: w, height: h, channels: 3 } })
    .webp({ quality: 90, smartSubsample: true, effort: 5 })
    .toBuffer();
}
