// Web copies of the pictures in content/. Four widths, WebP, no metadata, kept in .cache so that only changed pictures are made again.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, copyFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT } from './content.mjs';

import { squirm } from './squirm.mjs';

const CACHE = path.join(ROOT, '.cache', 'media');
export const WIDTHS = [480, 760, 1080, 2200]; // 760 is what a phone gets
const Q = { 480: 74, 760: 62, 1080: 78, 2200: 80 };
const RECIPE = 'v3';

/** Up to three clearly different strong colours of a picture, dark enough to read on the grey ground. The name in the corner and the pointer borrow them. */
function lively(px) {
  const bins = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < px.length; i += 3) {
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]],
      hi = Math.max(r, g, b),
      d = hi - Math.min(r, g, b);
    if (d < 14) continue;
    const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4,
      w = (d / hi) ** 1.4 * (hi / 255) ** 0.6 * d,
      q = bins[Math.floor(h * 4) % 24];
    q[0] += r * w;
    q[1] += g * w;
    q[2] += b * w;
    q[3] += w;
  }
  const order = bins.map((q, i) => ({ i, q, w: q[3] + 0.5 * (bins[(i + 1) % 24][3] + bins[(i + 23) % 24][3]) })).sort((a, b) => b.w - a.w),
    out = [];
  for (const o of order) {
    if (o.q[3] < 1 || o.w < order[0].w * 0.06 || out.length > 2) break;
    if (
      out.every(p => {
        const d = Math.abs(p.i - o.i);
        return Math.min(d, 24 - d) > 3;
      })
    )
      out.push(o);
  }
  const deep = q => {
    let c = [q[0] / q[3], q[1] / q[3], q[2] / q[3]];
    const m = (c[0] + c[1] + c[2]) / 3;
    const hi = Math.max(...c),
      sat = (hi - Math.min(...c)) / hi,
      k = sat < 0.55 ? 1.9 : 1.25;
    c = c.map(v => Math.max(0, Math.min(255, m + (v - m) * k)));
    const lum = () => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
    while (lum() > 0.43) c = c.map(v => v * 0.95);
    while (lum() < 0.16) c = c.map(v => Math.min(255, v * 1.08 + 2));
    return hex(c.map(Math.round));
  };
  return out.length ? out.map(o => deep(o.q)) : ['#111111'];
}
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');

export async function derive(file, name, out) {
  const s = await stat(file),
    key = createHash('sha1')
      .update(RECIPE + (await readFile(file)))
      .digest('hex')
      .slice(0, 8);
  await mkdir(CACHE, { recursive: true });
  const card = path.join(CACHE, `${key}.json`);
  let info = existsSync(card) ? JSON.parse(await readFile(card, 'utf8')) : null;
  const made = w => existsSync(path.join(CACHE, `${key}-${w}.webp`));
  if (!info || !WIDTHS.every(w => made(Math.min(w, info.w)))) {
    const src = sharp(file, { limitInputPixels: false }).rotate(),
      meta = await sharp(file, { limitInputPixels: false }).metadata();
    const turned = (meta.orientation ?? 1) > 4,
      W = turned ? meta.height : meta.width,
      H = turned ? meta.width : meta.height;
    const widths = [...new Set(WIDTHS.map(w => Math.min(w, W)))];
    for (const w of widths.filter(w => !made(w)))
      await src
        .clone()
        .resize({ width: w, withoutEnlargement: true })
        .toColourspace('srgb')
        .webp({ quality: Q[WIDTHS.find(x => x >= w)] ?? 80, effort: 4, smartSubsample: true })
        .toFile(path.join(CACHE, `${key}-${w}.webp`));
    const px = await src.clone().resize(24, 24, { fit: 'fill' }).flatten({ background: '#fff' }).toColourspace('srgb').removeAlpha().raw().toBuffer();
    const avg = [0, 1, 2].map(k => {
      let a = 0;
      for (let i = k; i < px.length; i += 3) a += px[i];
      return Math.round(a / (px.length / 3));
    });
    info = { ...info, w: W, h: H, widths, tone: hex(avg), bytes: s.size };
    await writeFile(card, JSON.stringify(info));
  }
  if (info.palette !== 4) {
    const px = await sharp(path.join(CACHE, `${key}-${info.widths[0]}.webp`))
      .resize(96, 96, { fit: 'fill' })
      .flatten({ background: '#fff' })
      .removeAlpha()
      .raw()
      .toBuffer();
    info.colours = lively(px);
    info.lively = info.colours[0];
    info.palette = 4;
    await writeFile(card, JSON.stringify(info));
  }
  const dir = path.join(out, 'media', path.dirname(name));
  await mkdir(dir, { recursive: true });
  const files = info.widths.map(w => ({ w, url: `media/${name}-${w}-${key}.webp` }));
  await Promise.all(files.map(f => copyFile(path.join(CACHE, `${key}-${f.w}.webp`), path.join(out, f.url))));
  return { ...info, files };
}

/** The map of how the lines of a drawing can move (squirm.mjs), kept like the pictures. */
export async function bend(file) {
  const kept = path.join(
    CACHE,
    createHash('sha1')
      .update('bend1')
      .update(await readFile(file))
      .digest('hex')
      .slice(0, 12) + '-bend.webp',
  );
  if (!existsSync(kept)) {
    await mkdir(CACHE, { recursive: true });
    await writeFile(kept, await squirm(file));
  }
  return kept;
}

/** A smaller copy for phones of a picture that a script draws. Where the original is small already, it is the original. */
export async function little(file, share, quality = 72) {
  const b = await readFile(file),
    kept = path.join(CACHE, createHash('sha1').update(`little1 ${share} ${quality}`).update(b).digest('hex').slice(0, 12) + '-little.webp');
  if (!existsSync(kept)) {
    await mkdir(CACHE, { recursive: true });
    const { width } = await sharp(b).metadata(),
      small = await sharp(b)
        .resize({ width: Math.max(96, Math.round(width * share)), withoutEnlargement: true })
        .webp({ quality, alphaQuality: 80, effort: 5, smartSubsample: true })
        .toBuffer();
    await writeFile(kept, small.length < b.length ? small : b);
  }
  return kept;
}
