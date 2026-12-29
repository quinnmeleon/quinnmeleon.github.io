// 把一组基因画成一只活物。所有零件按同一套颜色和线条画；Quinn 的画只当皮下的肌理，揉进颜色里。
(function () {
'use strict';
const { G, phenotype } = Life;
const img = { s: [] }, TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
const lerp = (a, b, t) => a + (b - a) * t, clamp = Life.clamp;
function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, s | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function load(tick) {
  let n = 0; return Promise.all(Array.from({ length: 10 }, (_, i) => new Promise((ok, no) => { const m = new Image(), src = `skins/s${i}.jpg`; m.onload = () => { img.s[i] = m; tick(++n / 10); ok(); }; m.onerror = () => no(src); m.src = src; })));
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

/* 颜色：每组 = 墨、暗、亮、点缀。基因在相邻两组之间滑动，所以后代的颜色是慢慢变的 */
const PAL = ['122b33 2c6a72 bcd3cc d8a24a', '15262a 3f7f6a d3dcc0 7a4fb0', '1e1a38 51418c c3b6dd 58c4b4', '2a1530 84407c e6c4d6 3a8f8a', '2c0f18 862f3c e0b9a8 efe0c0', '2f1d10 9c6430 e9cf9f 2f6d78', '332e28 9b8d79 ece4d3 9a3f42', '1b1f25 58636e d2d7d9 8261cf'].map(s => s.split(' ').map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16))));
function pal(g) { const x = g[G.hue] * 6.999, i = x | 0, t = x - i;
  const vivid = .55 + g[G.tint] * 1.15; // 警戒色 vs 保护色：色素基因决定鲜艳程度，个体差异明显
  return PAL[i].map((c, k) => tone(c.map((v, j) => Math.round(lerp(v, PAL[i + 1][k][j], t))), k === 3 ? vivid * 1.2 : vivid)); }
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`, blend = (a, b, t) => a.map((v, i) => lerp(v, b[i], t) | 0);
/* 画风时代参数（view 每帧把两个时代按渐变比例混好传进来）：饱和/明度/粉彩/霓虹/光泽/描边/粗粝 */
let AGE = { sat: .72, light: .96, pastel: 0, neon: 0, gloss: .25, ink: 1.15, rough: 1, dark: 0, round: 0 };
const setAge = a => { AGE = a; };
function tone(c, vivid = 1) { // vivid>1 警戒色更鲜艳，<1 保护色更灰
  const m = (c[0] + c[1] + c[2]) / 3, s = AGE.sat * vivid;
  let o = c.map(v => clamp((m + (v - m) * s) * AGE.light, 0, 255));
  if (AGE.pastel) o = o.map(v => lerp(v, 246, AGE.pastel * .45));
  if (AGE.neon) { const mx = Math.max(...o) || 1; o = o.map(v => clamp(v / mx * 235 * (0.55 + AGE.neon * .45), 0, 255)); }
  if (AGE.dark) o = o.map(v => lerp(v, v * .55 + 18, AGE.dark * .6));
  return o.map(v => v | 0);
}
const color = g => rgb(pal(g)[1]), wingOf = g => Math.max(0, g[G.tint] - .55) / .45;

/* 身体半宽，s 从头 0 到尾 1 */
function half(g, p, s) {
  const k = [.5 + g[2] * .3, .42 + g[3] * .5, .42 + g[4] * .55, .14 + g[5] * .4], x = s * 3, i = Math.min(2, x | 0), t = x - i, u = t * t * (3 - 2 * t);
  let v = lerp(k[i], k[i + 1], u);
  if (p.be) { const neck = Math.exp(-((s - .17) ** 2) / .003), tail = clamp((s - .66) / .14); v = lerp(v, (.95 - .5 * neck) * (1 - .8 * tail) + .05, p.be * .9); }
  if (p.bl) v = lerp(v, 1.15 * Math.sqrt(Math.max(0, 1 - ((s - .42) / .6) ** 2)) + .05, p.bl);
  const cap = Math.sqrt(Math.min(1, s * 10)) * Math.sqrt(Math.min(1, (1 - s) * 7));
  return Math.max(.35, p.w / 2 * v * cap * (1 + (p.flat || 0) * .8) * (1 + .05 * (1 - p.be) * (1 - p.bl) * sin(s * (10 + g[G.rings] * 22) * Math.PI)) * 1.2);
}
/* 皮：先铺自己的颜色，再把画的肌理揉进去 */
function skin(c, g, P, x, y, w, h, a = .6) {
  const m = img.s[Math.min(9, g[G.skin] * 10 | 0)], sw = Math.min(600, 110 + 160 * g[G.wid]), sh = Math.min(440, sw * h / w + 30), sx = g[G.u] * (640 - sw), sy = g[G.v] * (480 - sh);
  c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = a; c.drawImage(m, sx, sy, sw, sh, x, y, w, h); c.globalCompositeOperation = 'soft-light'; c.globalAlpha = a * .8; c.drawImage(m, sx, sy, sw, sh, x, y, w, h); c.restore();
}
function eye(c, x, y, r, P, g, look = Math.PI) {
  c.fillStyle = rgb(P[0]); c.beginPath(); c.arc(x, y, r * 1.18, 0, TAU); c.fill();
  const q = c.createRadialGradient(x, y, r * .1, x, y, r); q.addColorStop(0, rgb(blend(P[3], [255, 255, 255], .35))); q.addColorStop(.62, rgb(P[3])); q.addColorStop(1, rgb(blend(P[3], P[0], .65))); c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.fillStyle = '#0d0c0f'; c.beginPath(); const k = g[G.rings]; c.ellipse(x + cos(look) * r * .18, y, r * (k > .66 ? .6 : k > .33 ? .42 : .2), r * (k > .66 ? .22 : k > .33 ? .42 : .66), 0, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x - r * .3, y - r * .36, r * .17, 0, TAU); c.fill();
}
/* 一条拉直的身子，之后按脊线弯起来 */
function sprite(g, k, bare) {
  const p = phenotype(g), P = pal(g), hr = p.w * (.4 + .2 * g[2]) * (1 + .15 * p.be), pad = 4 + hr * 1.7 + g[9] * 5, hh = Math.max(p.w * .75, hr * 1.7) + 3 + g[9] * 6;
  const cv = canvas((p.L + pad * 2) * k, hh * 2 * k), c = cv.getContext('2d'); c.scale(k, k); c.translate(pad, hh); c.lineJoin = c.lineCap = 'round';
  const r = rng((g[G.u] * 1e6 + g[G.len] * 1e5) | 0), N = 40, H = Array.from({ length: N + 1 }, (_, i) => half(g, p, i / N)), at = s => H[Math.round(clamp(s) * N)];
  const path = (j, q = 1) => { c.beginPath(); for (let i = 0; i <= N; i++) c.lineTo(i / N * p.L + (r() - .5) * j, -H[i] * q + (r() - .5) * j); for (let i = N; i >= 0; i--) c.lineTo(i / N * p.L + (r() - .5) * j, H[i] * q + (r() - .5) * j); c.closePath(); };
  if (p.cell > .35 && !bare) { // 细胞/藻团：一个圆球，里面有核和叶绿体小点，尾巴是鞭毛
    const R = Math.max(p.w, p.L * .8) * .62, cv2 = canvas((R * 2 + pad * 2) * k, (R * 2 + 6) * k), c2 = cv2.getContext('2d');
    c2.scale(k, k); c2.translate(R + pad, R + 3);
    const q = c2.createRadialGradient(-R * .35, -R * .4, R * .1, 0, 0, R);
    q.addColorStop(0, rgb(blend(P[2], [255,255,255], .35), .95)); q.addColorStop(.55, rgb(P[1], .92)); q.addColorStop(1, rgb(blend(P[1], P[0], .55), .95));
    c2.fillStyle = q; c2.beginPath();
    for (let i = 0; i <= 36; i++) { const a = i / 36 * TAU, f = 1 + .05 * sin(a * 3 + g[G.u] * 9) + .03 * sin(a * 7); c2.lineTo(cos(a) * R * f, sin(a) * R * .92 * f); }
    c2.closePath(); c2.fill(); c2.strokeStyle = rgb(P[0], .75); c2.lineWidth = .7 * AGE.ink; c2.stroke();
    c2.save(); c2.clip();
    for (let i = 0; i < 14; i++) { const a = r() * TAU, d = r() * R * .78; c2.fillStyle = rgb(blend(P[3], [90, 160, 90], .45), .5 + r() * .4); c2.beginPath(); c2.ellipse(cos(a) * d, sin(a) * d * .9, R * (.08 + r() * .1), R * (.05 + r() * .06), a, 0, TAU); c2.fill(); }
    c2.fillStyle = rgb(P[0], .8); c2.beginPath(); c2.arc(R * .12, -R * .08, R * .3, 0, TAU); c2.fill();
    c2.fillStyle = rgb(P[3], .9); c2.beginPath(); c2.arc(R * .12, -R * .08, R * .16, 0, TAU); c2.fill();
    c2.fillStyle = 'rgba(255,255,255,.5)'; c2.beginPath(); c2.ellipse(-R * .38, -R * .45, R * .3, R * .13, -.6, 0, TAU); c2.fill();
    c2.restore();
    if (g[11] > .12) { c2.strokeStyle = rgb(P[0], .8); c2.lineWidth = Math.max(.6, R * .05); c2.lineCap = 'round'; for (let i = 0; i < 1 + (g[11] * 3 | 0); i++) { const a = 2.6 + i * .5; c2.beginPath(); c2.moveTo(cos(a) * R * .9, sin(a) * R * .85); c2.quadraticCurveTo(cos(a) * R * 1.5, sin(a) * R * 1.5 + R * .3, cos(a + .5) * R * 1.9, sin(a + .5) * R * 1.8); c2.stroke(); } }
    return { cv: cv2, k, pad: pad + R - p.L / 2, hh: R + 3, L: p.L, cell: 1 };
  }
  if (bare) { // 尸体：只剩一层壳和骨架的线
    c.strokeStyle = rgb(P[0]); c.lineWidth = .55; c.globalAlpha = .5; path(.3); c.stroke(); c.globalAlpha = .08; c.fillStyle = rgb(P[1]); c.fill(); c.globalAlpha = .4; c.beginPath(); c.moveTo(p.L * .04, 0); c.lineTo(p.L * .95, 0); for (let i = 2; i < 11; i++) { const s = i / 12, h = at(s) * .82, x = s * p.L; c.moveTo(x, -h); c.quadraticCurveTo(x - h * .6, 0, x, h); } c.stroke(); c.beginPath(); c.ellipse(-hr * .2, 0, hr * .8, hr * .7, 0, 0, TAU); c.stroke(); return { cv, k, pad, hh, L: p.L };
  }
  if (g[9] > .3) { const n = 4 + g[9] * 8 | 0; c.fillStyle = rgb(P[2]); c.strokeStyle = rgb(P[0], .8); c.lineWidth = .4;
    for (let i = 1; i <= n; i++) for (const q of [-1, 1]) { const s = .16 + .74 * i / (n + 1), h = at(s), x = s * p.L, l = (g[9] - .2) * (3 + p.w * .34) * sin(Math.PI * (.15 + .75 * i / n)), b = Math.min(2.4, p.L / n / 2.4); c.beginPath(); c.moveTo(x - b, q * h * .8); c.quadraticCurveTo(x, q * (h + l * .4), x + l * .7, q * (h + l)); c.quadraticCurveTo(x + b * 1.4, q * (h + l * .2), x + b, q * h * .8); c.fill(); c.stroke(); } }
  c.save(); path(0); c.clip();
  let q = c.createLinearGradient(0, 0, p.L, 0); q.addColorStop(0, rgb(blend(P[1], P[2], .25))); q.addColorStop(.35 + .3 * g[G.u], rgb(P[1])); q.addColorStop(1, rgb(blend(P[1], P[0], .55))); c.fillStyle = q; c.fillRect(-4, -hh, p.L + 8, hh * 2);
  // 花纹：横带、斑点、背线，三种之间慢慢换
  const t = g[G.v], nb = 4 + g[G.rings] * 9 | 0;
  if (t < .42) { c.fillStyle = rgb(P[2], .75 * (1 - t)); for (let i = 1; i < nb; i += 1) { const x = i / nb * p.L, w = p.L / nb * (.16 + .3 * g[G.u]); c.beginPath(); c.moveTo(x, -hh); c.quadraticCurveTo(x + p.w * .22, 0, x, hh); c.lineTo(x + w, hh); c.quadraticCurveTo(x + w + p.w * .22, 0, x + w, -hh); c.fill(); } }
  else if (t < .72) for (let i = 0; i < 5 + nb * 2; i++) { const s = .1 + .8 * r(), y = r() * at(s) * .85, e = p.w * (.05 + .1 * r()); for (const z of [-1, 1]) { c.fillStyle = rgb(P[2], .8); c.beginPath(); c.ellipse(s * p.L, z * y, e * 1.25, e, 0, 0, TAU); c.fill(); c.fillStyle = rgb(P[0], .65); c.beginPath(); c.arc(s * p.L, z * y, e * .45, 0, TAU); c.fill(); } }
  else { c.fillStyle = rgb(P[2], .85); c.beginPath(); for (let i = 0; i <= N; i++) c.lineTo(i / N * p.L, -H[i] * (.2 + .14 * sin(i * 1.1))); for (let i = N; i >= 0; i--) c.lineTo(i / N * p.L, H[i] * (.2 + .14 * sin(i * 1.1))); c.fill(); }
  for (const z of [-1, 1]) { c.save(); c.scale(1, z); skin(c, g, P, -2, -.4, p.L + 4, hh); c.restore(); }
  // 一节一节：暗缝边上带一条亮边
  if (p.bl < .4) { const rn = Math.round((5 + g[G.rings] * 9) * (1 - .6 * p.be)); for (let i = 1; i < rn; i++) { const x = i / rn * p.L, h = at(i / rn), b = h * .5; c.lineWidth = Math.min(1.1, p.w * .055); c.strokeStyle = rgb(P[0], .6); c.beginPath(); c.moveTo(x, -h); c.quadraticCurveTo(x + b, 0, x, h); c.stroke(); c.strokeStyle = rgb(P[2], .4); c.lineWidth *= .7; c.beginPath(); c.moveTo(x + 1.1, -h); c.quadraticCurveTo(x + b + 1.1, 0, x + 1.1, h); c.stroke(); } }
  else { c.strokeStyle = rgb(P[2], .5); c.lineWidth = .5; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.beginPath(); c.moveTo(p.L * .42, 0); c.quadraticCurveTo(p.L * .42 + cos(a + .2) * p.L * .3, sin(a + .2) * p.w * .35, p.L * .42 + cos(a) * p.L * .7, sin(a) * p.w * .8); c.stroke(); } c.fillStyle = rgb(P[3], .55); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; c.beginPath(); c.ellipse(p.L * .42 + cos(a) * p.w * .2, sin(a) * p.w * .2, p.w * .13, p.w * .08, a, 0, TAU); c.fill(); } }
  const m = p.w * .66; c.globalCompositeOperation = 'multiply'; q = c.createLinearGradient(0, -m, 0, m); q.addColorStop(0, '#6d6570'); q.addColorStop(.26, '#ffffff'); q.addColorStop(.58, '#f0ebee'); q.addColorStop(1, '#453d4b'); c.fillStyle = q; c.fillRect(-5, -hh, p.L + 10, hh * 2);
  c.globalCompositeOperation = 'screen'; q = c.createLinearGradient(0, -m * .75, 0, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, `rgba(255,255,255,${.12 + AGE.gloss * .45})`); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(p.L * .05, -m * .75, p.L * .85, m * .75); c.globalCompositeOperation = 'source-over'; c.restore();
  if (p.sym > .15) { // 共生植物：背上长一丛小叶/苔
    for (let i = 0; i < 4 + p.sym * 7; i++) { const s = .18 + .6 * r(), x = s * p.L, h = at(s), l = (3 + p.w * .3) * p.sym * (.6 + r() * .7);
      c.strokeStyle = rgb(blend(P[1], [70, 130, 80], .6), .9); c.lineWidth = Math.max(.5, p.w * .04); c.beginPath(); c.moveTo(x, -h * .4); c.quadraticCurveTo(x + l * .2, -h - l * .6, x + l * .45, -h - l); c.stroke();
      c.fillStyle = rgb(blend(P[2], [120, 180, 110], .55), .9); c.beginPath(); c.ellipse(x + l * .45, -h - l, l * .22, l * .11, -.7, 0, TAU); c.fill(); } }
  if (p.glow > .15) { // 发光点：沿身体两侧一排
    for (let i = 0; i < 3 + p.glow * 6; i++) { const s = .15 + .7 * i / (3 + p.glow * 6), x = s * p.L, h = at(s);
      for (const z of [-1, 1]) { const q = c.createRadialGradient(x, z * h * .72, 0, x, z * h * .72, p.w * .16); q.addColorStop(0, rgb(blend(P[3], [255,255,220], .5), .95)); q.addColorStop(1, rgb(P[3], 0)); c.fillStyle = q; c.beginPath(); c.arc(x, z * h * .72, p.w * .16, 0, TAU); c.fill(); } } }
  c.strokeStyle = rgb(P[0]); c.globalAlpha = .9; c.lineWidth = .7 * AGE.ink; path(.12 * AGE.rough + .04); c.stroke(); c.globalAlpha = .35; c.lineWidth = .35; path(.7); c.stroke(); c.globalAlpha = 1;
  if (g[8] > .72) for (let i = 0; i < 3 + (g[8] - .72) * 12; i++) { const s = .24 + i * .1; if (s > .85) break; for (const z of [-1, 1]) eye(c, s * p.L, z * at(s) * .48, Math.max(.8, p.w * .055), P, g); }
  if (p.bl < .55) head(c, g, p, P, hr);
  else for (const z of [-1, 1]) if (g[8] > .16) eye(c, p.L * .1, z * p.w * .2, p.w * (.05 + .07 * g[8]), P, g);
  return { cv, k, pad, hh, L: p.L };
}
/* 头长在身上：同一张皮、同一条轮廓线。五种头形由基因定 */
function head(c, g, p, P, R) {
  const type = g[G.skin] * 5 | 0, x0 = p.L * .035 - R * .25;
  const shape = () => { c.beginPath();
    if (type === 0) c.ellipse(x0, 0, R * 1.05, R * .92, 0, 0, TAU);                                                     // 圆
    else if (type === 1) { c.moveTo(x0 + R * .9, -R * .5); c.bezierCurveTo(x0 + R * .2, -R * .5, x0 + R * .3, -R * 1.5, x0 - R * .25, -R * 1.5); c.bezierCurveTo(x0 - R * .9, -R * 1.45, x0 - R * .75, -R * .5, x0 - R * .8, 0); c.bezierCurveTo(x0 - R * .75, R * .5, x0 - R * .9, R * 1.45, x0 - R * .25, R * 1.5); c.bezierCurveTo(x0 + R * .3, R * 1.5, x0 + R * .2, R * .5, x0 + R * .9, R * .5); c.closePath(); } // 双髻
    else if (type === 2) { c.moveTo(x0 + R, -R * .7); c.bezierCurveTo(x0 + R * .1, -R * 1.05, x0 - R * .5, -R * .7, x0 - R * 1.55, -R * .22); c.quadraticCurveTo(x0 - R * 1.8, 0, x0 - R * 1.55, R * .22); c.bezierCurveTo(x0 - R * .5, R * .7, x0 + R * .1, R * 1.05, x0 + R, R * .7); c.closePath(); } // 长吻
    else if (type === 3) { c.moveTo(x0 + R, -R * .8); c.bezierCurveTo(x0 + R * .4, -R * 1.15, x0 - R * .3, -R * 1.1, x0 - R * .9, -R * .55); c.quadraticCurveTo(x0 - R * .75, 0, x0 - R * .9, R * .55); c.bezierCurveTo(x0 - R * .3, R * 1.1, x0 + R * .4, R * 1.15, x0 + R, R * .8); c.closePath(); } // 钝
    else { for (let i = 0; i <= 44; i++) { const a = i / 44 * TAU, f = 1 + (cos(a) > -.35 ? .16 * Math.abs(sin(a * 6)) + .22 : 0); c.lineTo(x0 + cos(a) * R * f, sin(a) * R * f * 1.05); } c.closePath(); } }; // 褶边
  c.save(); shape(); c.clip(); let q = c.createRadialGradient(x0 - R * .25, -R * .3, R * .1, x0, 0, R * 1.7); q.addColorStop(0, rgb(blend(P[2], P[1], .25))); q.addColorStop(.5, rgb(P[1])); q.addColorStop(1, rgb(blend(P[1], P[0], .7))); c.fillStyle = q; c.fillRect(x0 - R * 2, -R * 2, R * 4, R * 4);
  for (const z of [-1, 1]) { c.save(); c.scale(1, z); skin(c, g, P, x0 - R * 1.8, -.3, R * 3.4, R * 1.7, .5); c.restore(); }
  c.strokeStyle = rgb(P[0], .5); c.lineWidth = R * .07; c.beginPath(); c.moveTo(x0 + R, 0); c.lineTo(x0 - R * .1, 0); for (const z of [-1, 1]) { c.moveTo(x0 - R * .1, 0); c.quadraticCurveTo(x0 - R * .4, z * R * .2, x0 - R * .55, z * R * .75); c.moveTo(x0 + R * .55, z * R * .15); c.quadraticCurveTo(x0 + R * .2, z * R * .55, x0 + R * .45, z * R); } c.stroke();
  if (type === 4) { c.strokeStyle = rgb(P[2], .5); c.lineWidth = R * .05; c.beginPath(); for (let i = -8; i <= 8; i++) { const a = i * .22; c.moveTo(x0 + cos(a) * R * .7, sin(a) * R * .7); c.lineTo(x0 + cos(a) * R * 1.3, sin(a) * R * 1.35); } c.stroke(); }
  c.restore(); c.strokeStyle = rgb(P[0]); c.lineWidth = .7; shape(); c.stroke();
  if (g[8] > .16) { const e = R * (.17 + .25 * g[8]), y = R * (type === 1 ? 1.14 : type === 2 ? .52 : .62), x = x0 - R * (type === 1 ? .28 : .22); for (const z of [-1, 1]) eye(c, x, z * y, e, P, g); }
}
/* 翅膀和壳各是一张小图，活动时单独贴上去 */
function wing(g, k) {
  const p = phenotype(g), P = pal(g), a = wingOf(g), l = 8 + p.L * (.3 + .4 * a), w = l * (.34 + .28 * g[G.u]), cv = canvas((l + 4) * k, (w * 2 + 4) * k), c = cv.getContext('2d'); c.scale(k, k); c.translate(2, w + 2); c.lineCap = 'round';
  const s = () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .2, -w * .9, l * .8, -w * 1.05, l, -w * .35); c.bezierCurveTo(l * 1.02, w * .25, l * .6, w * .75, l * .28, w * .6); c.quadraticCurveTo(l * .1, w * .4, 0, 0); };
  c.save(); s(); c.clip(); const q = c.createLinearGradient(0, 0, l, 0); q.addColorStop(0, rgb(P[1], .85)); q.addColorStop(.55, rgb(P[2], .62)); q.addColorStop(1, rgb(P[1], .8)); c.fillStyle = q; c.fillRect(0, -w * 1.2, l * 1.1, w * 2.4); skin(c, g, P, 0, -w, l, w * 2, .5);
  c.fillStyle = rgb(P[0], .55); c.beginPath(); c.arc(l * .68, -w * .2, w * .26, 0, TAU); c.fill(); c.fillStyle = rgb(P[3], .9); c.beginPath(); c.arc(l * .68, -w * .2, w * .16, 0, TAU); c.fill();
  c.strokeStyle = rgb(P[0], .45); c.lineWidth = .35; c.beginPath(); for (let i = 0; i < 7; i++) { c.moveTo(0, 0); c.quadraticCurveTo(l * .45, -w * (.9 - i * .22), l * 1.02, -w * (.75 - i * .26)); } c.stroke(); c.restore(); c.strokeStyle = rgb(P[0], .8); c.lineWidth = .5; s(); c.stroke();
  return { cv, k, w: w + 2, l };
}
function shell(g, k) {
  const p = phenotype(g), P = pal(g), R = p.w * (.55 + .5 * p.sh), cv = canvas((R * 2.4) * k, (R * 2.4) * k), c = cv.getContext('2d'); c.scale(k, k); c.translate(R * 1.2, R * 1.2); c.lineCap = 'round'; const spiral = g[G.rings] < .55;
  const s = () => { c.beginPath(); for (let i = 0; i <= 50; i++) { const a = i / 50 * TAU, f = spiral ? 1 : 1 + .06 * Math.abs(cos(a * 4)); c.lineTo(cos(a) * R * 1.08 * f, sin(a) * R * f); } c.closePath(); };
  c.save(); s(); c.clip(); const q = c.createRadialGradient(-R * .3, -R * .35, 0, 0, 0, R * 1.2); q.addColorStop(0, rgb(P[2])); q.addColorStop(.55, rgb(blend(P[2], P[1], .6))); q.addColorStop(1, rgb(blend(P[1], P[0], .6))); c.fillStyle = q; c.fillRect(-R * 1.3, -R * 1.3, R * 2.6, R * 2.6);
  if (spiral) { let px, py; for (let i = 0; i < 120; i++) { const a = i * .165, f = Math.exp(-i * .021) * R * 1.05, x = cos(a) * f, y = sin(a) * f; if (i) { c.strokeStyle = rgb(P[0], .75); c.lineWidth = f * .1; c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); if (i % 2 === 0) { c.strokeStyle = rgb(P[0], .28); c.lineWidth = f * .045; c.beginPath(); c.moveTo(x, y); c.lineTo(x * .5, y * .5); c.stroke(); } } px = x; py = y; } }
  else { c.strokeStyle = rgb(P[0], .7); c.lineWidth = R * .05; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; c.beginPath(); c.moveTo(cos(a) * R * .42, sin(a) * R * .42); c.lineTo(cos(a) * R * 1.2, sin(a) * R * 1.2); const b = a + TAU / 6; c.moveTo(cos(a) * R * .42, sin(a) * R * .42); c.lineTo(cos(b) * R * .42, sin(b) * R * .42); c.stroke(); } c.lineWidth = R * .02; for (let j = 1; j < 4; j++) { c.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU + .3; c.lineTo(cos(a) * R * (.42 + j * .16), sin(a) * R * (.42 + j * .16)); } c.stroke(); } }
  skin(c, g, P, -R * 1.2, -R * 1.2, R * 2.4, R * 2.4, .45); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(-R * .32, -R * .46, R * .4, R * .15, -.5, 0, TAU); c.fill(); c.restore(); c.strokeStyle = rgb(P[0]); c.lineWidth = .8; s(); c.stroke();
  return { cv, R };
}
/* 画一只：pts 是 8 个脊点（头在 0），ph 是走路的相位 */
const X = new Float32Array(13), Y = new Float32Array(13);
function parts(sp, g) { if (sp.g === g) return sp; sp.g = g; const P = pal(g), p = phenotype(g); sp.ink = rgb(blend(P[0], P[1], .15)); sp.limb = rgb(blend(P[1], P[2], .25)); sp.soft = rgb(P[1], .75); sp.wing = wingOf(g) > .02 ? wing(g, sp.k) : null; sp.shell = p.sh > .02 ? shell(g, sp.k) : null; return sp; }
function draw(c, g, p, sp, pts, z, ph, o) {
  const n = 7, bare = o && o.bare, eat = o && o.eat, far = o && o.far, M = far ? 6 : 12; if (!bare) parts(sp, g);
  for (let i = 0; i <= M; i++) { const s = i / M * n, a = Math.min(n - 1, s | 0), t = s - a, p0 = Math.max(0, a - 1) * 2, p1 = a * 2, p2 = (a + 1) * 2, p3 = Math.min(n, a + 2) * 2, t2 = t * t, t3 = t2 * t;
    for (let q = 0; q < 2; q++) { const A = pts[p0 + q], B = pts[p1 + q], C = pts[p2 + q], E = pts[p3 + q]; (q ? Y : X)[i] = .5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - E) * t2 + (3 * B - A - 3 * C + E) * t3); } }
  const T = c.getTransform(), base = T.a, ex = T.e, ey = T.f, ang = i => Math.atan2(Y[i + 1] - Y[i], X[i + 1] - X[i]), a0 = Math.atan2(Y[0] - Y[1], X[0] - X[1]);
  const stamp = (cv, x, y, a, sx, sy, ox, oy) => { const ca = cos(a) * base, sa = sin(a) * base; c.setTransform(ca * sx, sa * sx, -sa * sy, ca * sy, x * base + ex, y * base + ey); c.drawImage(cv, ox, oy, cv.width / sp.k * z, cv.height / sp.k * z); c.setTransform(base, 0, 0, base, ex, ey); };
  if (!bare) {
    c.lineCap = c.lineJoin = 'round';
    if (p.bl) { // 触手
      const m = 5 + p.bl * 7 | 0, R = p.w * .5 * z, e = Math.round(M * .5), a = ang(Math.min(M - 1, e)), l = (6 + p.L * .55) * z * p.bl; c.strokeStyle = sp.soft; c.lineWidth = Math.max(.6, p.w * .06 * z); c.beginPath();
      for (let i = 0; i < m; i++) { const b = a + (i / (m - 1) - .5) * 3.6, x = X[e] + cos(b) * R * .8, y = Y[e] + sin(b) * R * .8, w = sin(ph * .7 + i * 1.3) * .5, k = l * (.7 + .3 * sin(i * 2.4)); c.moveTo(x, y); c.bezierCurveTo(x + cos(b + w) * k * .35, y + sin(b + w) * k * .35, x + cos(b - w) * k * .7, y + sin(b - w) * k * .7, x + cos(b + w * .4) * k, y + sin(b + w * .4) * k); } c.stroke(); }
    c.strokeStyle = sp.ink; c.lineWidth = Math.max(.5, (.4 + p.w * .014) * z); c.beginPath();
    if (g[11] > .35 && !p.bl) { const e = M, a = ang(M - 1), l = (g[11] - .25) * p.L * .8 * z, m = 1 + (g[11] * 2.4 | 0); for (let i = 0; i < m; i++) { const b = a + (i - (m - 1) / 2) * .45, w = sin(ph * .5 + i * 1.7) * .5, k = l * (1 - i * .22); c.moveTo(X[e], Y[e]); c.bezierCurveTo(X[e] + cos(b) * k * .4, Y[e] + sin(b) * k * .4, X[e] + cos(b + w) * k * .7, Y[e] + sin(b + w) * k * .7, X[e] + cos(b - w) * k, Y[e] + sin(b - w) * k); } }
    const l = (3 + p.w * .32 + g[7] * (5 + p.L * .15)) * z * (1 - .15 * p.be), thick = p.be ? p.w * .17 * p.be * z : 0, limb = () => { for (let k = 0; k < p.legs; k++) { const s = p.legs === 1 ? .35 : p.be ? .28 + .34 * k : .2 + .56 * k / (p.legs - 1), i = Math.min(M - 1, s * M | 0), a = ang(i), h = half(g, p, s) * z * .72;
      for (let q = -1; q < 2; q += 2) { const w = sin(ph + k * (p.be ? Math.PI : 2.1) + (q > 0 ? Math.PI : 0)), b = a + q * (1.57 + (k / Math.max(1, p.legs - 1) - .5) * -.8) + w * .32, x = X[i] + cos(a + q * 1.57) * h, y = Y[i] + sin(a + q * 1.57) * h, kx = x + cos(b) * l * .55, ky = y + sin(b) * l * .55, d = b + q * .75 + w * .2, tx = kx + cos(d) * l * .6, ty = ky + sin(d) * l * .6; c.moveTo(x, y); c.lineTo(kx, ky); if (far) c.lineTo(tx, ty); else c.quadraticCurveTo(kx + cos(b) * l * .3, ky + sin(b) * l * .3, tx, ty);
        if (!far) for (const u of thick ? [-.6, 0, .6] : [-.45, .35]) { c.moveTo(tx, ty); c.lineTo(tx + cos(d + u) * l * .16, ty + sin(d + u) * l * .16); } } } };
    if (!thick) limb();
    if (g[8] > .4 && !p.be && !p.bl) { const j = g[8] * p.w * z, hx = X[0] + cos(a0) * p.w * .3 * z, hy = Y[0] + sin(a0) * p.w * .3 * z; for (let q = -1; q < 2; q += 2) { const w = sin(ph * .4 + q) * .2; c.moveTo(hx, hy); c.quadraticCurveTo(hx + cos(a0 + q * .8) * j * .7, hy + sin(a0 + q * .8) * j * .7, hx + cos(a0 + q * .5 + w) * j * 1.25, hy + sin(a0 + q * .5 + w) * j * 1.25); } }
    c.stroke();
    if (thick) { c.beginPath(); limb(); c.lineWidth = Math.max(1, thick + 1.3 * z); c.stroke(); c.strokeStyle = sp.limb; c.lineWidth = Math.max(.6, thick); c.stroke(); }
    if (g[10] > .35) { const R = p.w * (.4 + .2 * g[2]) * z, hx = X[0] + cos(a0) * R * .7, hy = Y[0] + sin(a0) * R * .7, j = (g[10] - .15) * (3 + p.w * .55) * z, op = .3 + (eat ? .4 * Math.abs(sin(ph * 3)) : 0); c.fillStyle = sp.ink; c.beginPath(); for (let q = -1; q < 2; q += 2) { const b = a0 + q * (.55 + op); c.moveTo(hx + cos(a0 + q * 1.4) * R * .5, hy + sin(a0 + q * 1.4) * R * .5); c.quadraticCurveTo(hx + cos(b) * j * 1.1, hy + sin(b) * j * 1.1, hx + cos(a0 + q * .1) * j * 1.35, hy + sin(a0 + q * .1) * j * 1.35); c.quadraticCurveTo(hx + cos(b) * j * .7, hy + sin(b) * j * .7, hx + cos(a0 + q * .7) * R * .3, hy + sin(a0 + q * .7) * R * .3); } c.fill(); }
    if (sp.wing) { const i = Math.max(1, M * .28 | 0), a = ang(i), f = .35 + .3 * sin(ph * 1.6), W = sp.wing; for (let q = -1; q < 2; q += 2) { stamp(W.cv, X[i], Y[i], a + q * (.75 + f), 1, q, -2 * z, -W.w * z); } }
  }
  const S = sp.cv, k = sp.k, seg = sp.L * k / M, h = sp.hh * 2 * z, end = sp.pad * k / seg;
  for (let i = M - 1; i >= 0; i--) { const dx = X[i + 1] - X[i], dy = Y[i + 1] - Y[i], d = Math.hypot(dx, dy) || .01, pre = i ? .4 : end, post = i === M - 1 ? end : .4, ca = dx / d * base, sa = dy / d * base; c.setTransform(ca, sa, -sa, ca, X[i] * base + ex, Y[i] * base + ey); c.drawImage(S, sp.pad * k + (i - pre) * seg, 0, (1 + pre + post) * seg, S.height, -pre * d, -h / 2, (1 + pre + post) * d, h); }
  c.setTransform(base, 0, 0, base, ex, ey);
  if (!bare && sp.shell) { const i = Math.round(M * .5), R = sp.shell.R * 1.2 * z; stamp(sp.shell.cv, X[i], Y[i], ang(Math.min(M - 1, i)), 1, 1, -R, -R); }
}
function portrait(cv, g, ph) {
  const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== (w * d | 0)) { cv.width = w * d; cv.height = h * d; }
  const c = cv.getContext('2d'), p = phenotype(g), z = Math.min((w - 28) / (p.L * 1.5 + 18), (h - 24) / (p.w * 3.4 + 14), w > 150 ? 6.5 : 2.2); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
  if (cv.g !== g) { cv.g = g; cv.sp = sprite(g, Math.min(9, z * d)); }
  const pts = new Float32Array(16); for (let i = 0; i < 8; i++) { pts[i * 2] = w / 2 - p.L * z * (.5 - i / 7); pts[i * 2 + 1] = h / 2 + sin(i * .8 - ph * .6) * Math.min(h * .05, p.L * z * .045); } draw(c, g, p, cv.sp, pts, z, ph);
}
/* 日志里的小像：同一把尺子，能看出谁大谁小 */
function small(cv, g, z, gone) {
  const d = Math.min(2, devicePixelRatio || 1), p = phenotype(g), w = Math.max(92, p.L * z * 1.45 + 34), h = 118; z = Math.min(z, (h - 22) / (p.w * 3.2 + 12)); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = w * d; cv.height = h * d;
  const c = cv.getContext('2d'); c.scale(d, d); const pts = new Float32Array(16); for (let i = 0; i < 8; i++) { pts[i * 2] = w / 2 - p.L * z * (.5 - i / 7); pts[i * 2 + 1] = h / 2 + sin(i * .8) * Math.min(5, p.L * z * .05); } draw(c, g, p, sprite(g, z * d, gone), pts, z, 1, { bare: gone });
}

/* ---------- 植物：五种长法，大小差很多；颜色 = 味道 ---------- */
const LEAF = ['86a653', '3f9c82', '4d84a3', '8f6190', 'c8644a'].map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)));
const leafC = v => { const x = clamp(v, 0, .999) * 4, i = x | 0; const c = blend(LEAF[i], LEAF[i + 1], x - i);
  const m = (c[0] + c[1] + c[2]) / 3; // 植物整体低饱和、色调统一，和生物拉开
  return tone(c.map(q => m + (q - m) * .42).map((q, j) => lerp(q, [118, 138, 104][j], .38)), .8); };
const radius = max => 7 + 33 * Math.pow(max, .8);
function leaf(c, l, w) { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .25, -w, l * .7, -w * .8, l, 0); c.bezierCurveTo(l * .7, w * .8, l * .25, w, 0, 0); }
function plant(q, k) {
  const R = radius(q.max), S = R * 1.15 + 3, cv = canvas(S * 2 * k, S * 2 * k), c = cv.getContext('2d'); c.scale(k, k); c.translate(S, S); c.lineCap = c.lineJoin = 'round';
  const r = rng(q.seed), base = leafC(q.chem), ink = blend(base, [30, 34, 62], .62), glow = blend(leafC(clamp(q.chem + .22)), [246, 236, 196], .5), pale = blend(base, [246, 240, 212], .62), deep = blend(base, [28, 46, 72], .42), a0 = r() * TAU, type = Math.min(8, q.form * 9 | 0);
  const soft = c.createRadialGradient(R * .05, R * .09, 0, R * .05, R * .09, R); soft.addColorStop(0, 'rgba(34,40,62,.24)'); soft.addColorStop(.6, 'rgba(34,40,62,.12)'); soft.addColorStop(1, 'rgba(34,40,62,0)'); c.fillStyle = soft; c.fillRect(-S, -S, S * 2, S * 2);
  const ball = (x, y, e, a, b) => { const g = c.createRadialGradient(x - e * .35, y - e * .4, e * .05, x, y, e); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.beginPath(); c.arc(x, y, e, 0, TAU); c.fill(); };
  if (type === 0) { // 蕨：每根叶尖都卷起来，小叶越往尖越小
    const n = 4 + (r() * 3 | 0) + (R > 26), m = 11 + Math.min(9, R / 5 | 0); for (let i = 0; i < n; i++) {
      const z = i % 2 ? 1 : -1, L = R * (.94 - (i % 3) * .12); let x = 0, y = 0, a = a0 + i / n * TAU; const sp = []; for (let j = 0; j <= m + 12; j++) { const st = j <= m ? L * .78 / m : L * .034; x += cos(a) * st; y += sin(a) * st; a += j <= m ? z * .035 : z * .42; sp.push([x, y, a]); }
      for (let j = m; j > 0; j--) { const [px, py, b] = sp[j], u = j / m, l = L * .3 * Math.pow(sin(Math.PI * (.16 + .8 * u)), .7) * (1 - u * .35); for (const s of [-1, 1]) { c.save(); c.translate(px, py); c.rotate(b + s * (1.15 - u * .3)); const g = c.createLinearGradient(0, 0, l, 0); g.addColorStop(0, rgb(deep)); g.addColorStop(.5, rgb(base)); g.addColorStop(1, rgb(glow)); c.fillStyle = g; leaf(c, l, l * .3); c.fill(); c.restore(); } }
      c.strokeStyle = rgb(ink, .9); c.beginPath(); for (const [px, py] of sp) c.lineTo(px, py); c.lineWidth = .5 + R * .016; c.stroke(); const e = sp[sp.length - 1]; ball(e[0], e[1], .7 + R * .028, rgb(pale), rgb(glow)); } }
  else if (type === 1) { // 地衣：贝壳一样的裂片，一圈压一圈
    const lay = 2 + (R > 18) + (R > 40); for (let j = 0; j < lay; j++) { const f = 1 - j * (.8 / lay), n = 8 - j; for (let i = 0; i < n; i++) { const l = R * f * (.84 + r() * .14), h = l * .46; c.save(); c.rotate(a0 + j * .5 + i / n * TAU + (r() - .5) * .16); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .3, -h * .5, l * .55, -h * 1.05, l * .86, -h * .7); const w = 4; for (let t = 0; t < w; t++) { const p = -.7 + 1.4 * (t + 1) / w, o = -.7 + 1.4 * (t + .5) / w; c.quadraticCurveTo(l * (1.09 - .16 * o * o), h * o, l * (.95 - .1 * p * p), h * p); } c.bezierCurveTo(l * .55, h * 1.05, l * .3, h * .5, 0, 0);
      const g = c.createRadialGradient(0, 0, l * .1, 0, 0, l * 1.05); g.addColorStop(0, rgb(ink)); g.addColorStop(.45, rgb(blend(deep, base, .35 + j * .2))); g.addColorStop(.82, rgb(base)); g.addColorStop(1, rgb(glow)); c.fillStyle = g; c.fill(); c.strokeStyle = rgb(pale, .85); c.lineWidth = .35 + R * .008; c.stroke(); c.strokeStyle = rgb(pale, .28); c.lineWidth = .3; c.beginPath(); for (let v = -2; v <= 2; v++) { c.moveTo(l * .3, h * v * .06); c.quadraticCurveTo(l * .6, h * v * .22, l * .88, h * v * .3); } c.stroke(); c.restore(); } }
    for (let i = 0; i < 5; i++) { const d = i ? R * .13 : 0, a = a0 + i * 1.57; ball(cos(a) * d, sin(a) * d, R * .065, rgb(pale), rgb(glow)); } }
  else if (type === 2) { // 伞花：几把半透明的小伞，伞骨尽头一颗露
    const n = R < 14 ? 3 : R < 30 ? 5 : 8, put = []; for (let i = 0; i < n; i++) { const a = a0 + i * 2.4, d = i ? R * (.3 + .34 * Math.sqrt(i / n)) : R * .05, e = R * (i ? .25 + .1 * r() : .42); put.push([cos(a) * d, sin(a) * d, e, a]); } put.reverse(); for (const [x, y, , a] of put) { c.strokeStyle = rgb(ink, .8); c.lineWidth = .45 + R * .012; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(cos(a + .5) * R * .25, sin(a + .5) * R * .25, x, y); c.stroke(); }
    for (const [x, y, e, a] of put) { const m = 9 + (e / 3 | 0); c.beginPath(); for (let j = 0; j < m; j++) { const b = a + j / m * TAU, b2 = a + (j + 1) / m * TAU, bm = (b + b2) / 2; if (!j) c.moveTo(x + cos(b) * e, y + sin(b) * e); c.quadraticCurveTo(x + cos(bm) * e * .8, y + sin(bm) * e * .8, x + cos(b2) * e, y + sin(b2) * e); }
      const g = c.createRadialGradient(x, y, 0, x, y, e); g.addColorStop(0, rgb(deep, .95)); g.addColorStop(.4, rgb(base, .85)); g.addColorStop(1, rgb(glow, .62)); c.fillStyle = g; c.fill(); c.strokeStyle = rgb(pale, .75); c.lineWidth = .3 + e * .012; c.beginPath(); for (let j = 0; j < m; j++) { const b = a + j / m * TAU; c.moveTo(x + cos(b) * e * .16, y + sin(b) * e * .16); c.lineTo(x + cos(b) * e, y + sin(b) * e); } c.stroke(); for (let j = 0; j < m; j++) { const b = a + j / m * TAU; ball(x + cos(b) * e, y + sin(b) * e, .45 + e * .075, '#fff', rgb(glow)); } ball(x, y, e * .15, rgb(pale), rgb(glow)); } }
  else if (type === 3) { // 叶莲：按黄金角一片片往里收，边上一道亮
    const n = 13 + Math.min(20, R * .6 | 0); for (let i = 0; i < n; i++) { const u = i / (n - 1), l = R * (1 - u * .8), h = l * (.25 + u * .16); c.save(); c.rotate(a0 + i * 2.39996); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .28, -h * .75, l * .66, -h * 1.35, l, 0); c.bezierCurveTo(l * .66, h * 1.35, l * .28, h * .75, 0, 0); const g = c.createLinearGradient(0, 0, l, 0), mid = blend(deep, base, .3 + u * .7); g.addColorStop(0, rgb(ink)); g.addColorStop(.42, rgb(mid)); g.addColorStop(.86, rgb(blend(mid, glow, .55))); g.addColorStop(1, rgb(glow)); c.fillStyle = g; c.fill(); c.strokeStyle = rgb(pale, .7); c.lineWidth = .3 + R * .008; c.stroke(); c.strokeStyle = rgb(pale, .35); c.lineWidth = .3; c.beginPath(); c.moveTo(l * .3, 0); c.lineTo(l * .9, 0); c.stroke(); c.restore(); } ball(0, 0, R * .07, '#fff', rgb(glow)); }
  else if (type === 4) { // 珊瑚：分叉的枝，枝头一颗颗小球
    const branch = (x, y, a, l, w2, d) => { const ex = x + cos(a) * l, ey = y + sin(a) * l;
      c.strokeStyle = rgb(blend(deep, base, d * .3), .95); c.lineWidth = Math.max(.6, w2); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + cos(a + .3) * l * .5, y + sin(a + .3) * l * .5, ex, ey); c.stroke();
      ball(ex, ey, Math.max(.8, w2 * .75), rgb(pale), rgb(glow));
      if (d < 3) for (const s of [-1, 1]) if (r() < .85) branch(ex, ey, a + s * (.35 + r() * .45), l * (.62 + r() * .2), w2 * .68, d + 1); };
    for (let i = 0; i < 5; i++) branch(0, 0, a0 + i / 5 * TAU, R * .42, R * .09, 0); }
  else if (type === 5) { // 水草：长长的飘带，波浪形
    for (let i = 0; i < 7; i++) { const a = a0 + i / 7 * TAU, l = R * (.85 + r() * .3), w2 = R * .07;
      c.save(); c.rotate(a); const g = c.createLinearGradient(0, 0, l, 0); g.addColorStop(0, rgb(deep)); g.addColorStop(1, rgb(glow, .8)); c.fillStyle = g;
      c.beginPath(); c.moveTo(0, -w2); for (let j = 1; j <= 8; j++) c.lineTo(l * j / 8, -w2 + sin(j * 1.4 + i) * R * .06); for (let j = 8; j >= 0; j--) c.lineTo(l * j / 8, w2 + sin(j * 1.4 + i) * R * .06); c.closePath(); c.fill(); c.restore(); } }
  else if (type === 6) { // 菌类：一簇伞盖，伞下有褶
    const put = []; for (let i = 0; i < 6; i++) { const a = a0 + i * 2.4, d = i ? R * .45 * Math.sqrt(i / 6) : 0; put.push([cos(a) * d, sin(a) * d * .9, R * (i ? .3 : .44)]); }
    put.sort((a, b) => a[1] - b[1]);
    for (const [x, y, e] of put) { c.strokeStyle = rgb(pale, .95); c.lineWidth = e * .34; c.beginPath(); c.moveTo(x, y + e * .5); c.lineTo(x, y - e * .15); c.stroke();
      const g = c.createRadialGradient(x - e * .3, y - e * .5, e * .1, x, y, e); g.addColorStop(0, rgb(pale)); g.addColorStop(.6, rgb(base)); g.addColorStop(1, rgb(deep));
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y - e * .18, e, e * .62, 0, Math.PI, TAU); c.quadraticCurveTo(x, y + e * .22, x - e, y - e * .18); c.fill();
      c.strokeStyle = rgb(ink, .4); c.lineWidth = .4; for (let j = -3; j <= 3; j++) { c.beginPath(); c.moveTo(x, y - e * .1); c.lineTo(x + j * e * .28, y + e * .08 - Math.abs(j) * e * .05); c.stroke(); }
      ball(x - e * .3, y - e * .55, e * .13, '#fff', rgb(glow)); } }
  else if (type === 7) { // 肉质：厚厚的瓣，一层层叠，边上有小刺
    for (let lay = 0; lay < 3; lay++) { const n = 8 - lay * 2, l = R * (1 - lay * .28), h = l * .34;
      for (let i = 0; i < n; i++) { c.save(); c.rotate(a0 + lay * .4 + i / n * TAU);
        const g = c.createLinearGradient(0, 0, l, 0); g.addColorStop(0, rgb(deep)); g.addColorStop(.7, rgb(base)); g.addColorStop(1, rgb(glow));
        c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .3, -h, l * .8, -h * .8, l, 0); c.bezierCurveTo(l * .8, h * .8, l * .3, h, 0, 0); c.fill();
        c.strokeStyle = rgb(pale, .8); c.lineWidth = .4; c.stroke(); c.restore(); } }
    ball(0, 0, R * .1, rgb(pale), rgb(glow)); }
  else { // 苔：一丛圆垫子，上面伸出细柄和小孢子
    const n = 6 + Math.min(12, R * .25 | 0), put = []; for (let i = 0; i < n; i++) { const a = a0 + i * 2.4, d = R * .62 * Math.sqrt(i / n); put.push([cos(a) * d, sin(a) * d * .92, R * (.33 - .15 * i / n + r() * .05)]); } put.sort((a, b) => a[1] - b[1]);
    for (const [x, y, e] of put) { ball(x, y, e, rgb(blend(base, glow, .55)), rgb(deep)); c.fillStyle = rgb(pale, .5); for (let j = 0; j < 9 + e; j++) { const b = j * 2.4, f = e * .8 * Math.sqrt((j + .5) / (9 + e)); c.beginPath(); c.arc(x + cos(b) * f - e * .06, y + sin(b) * f - e * .08, .25 + e * .035, 0, TAU); c.fill(); } }
    for (const [x, y, e] of put) for (let j = 0; j < 2; j++) { const a = -1.57 + (r() - .5) * 2.2, l = e * (.9 + r() * .7), px = x + cos(a) * l, py = y + sin(a) * l; c.strokeStyle = rgb(ink, .75); c.lineWidth = .3 + R * .006; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - l * .6, px, py); c.stroke(); ball(px, py, .5 + e * .1, '#fff', rgb(glow)); } }
  cv.R = S; return cv;
}
const PLANT = ['蕨', '地衣', '伞花', '叶莲', '珊瑚', '水草', '菌', '肉质', '苔'], TASTE = ['青', '碧', '蓝', '紫', '赤'];
const plantName = q => TASTE[Math.min(4, q.chem * 5 | 0)] + PLANT[Math.min(8, q.form * 9 | 0)];
// 地的颜色：湿的是苔绿，旱的是骨头和赭石，热的带铁锈，冷的发青白
function soil(t, m, l, n) {
  const c = [203, 214, 194], to = (q, k) => { for (let i = 0; i < 3; i++) c[i] += (q[i] - c[i]) * k; }; t -= .5;
  to([84, 134, 112], clamp((m - .5) * 1.7, 0, .8)); to([224, 208, 160], clamp((.46 - m) * 1.7, 0, .6)); to([212, 156, 106], clamp(t * 1.2, 0, .42)); to([198, 226, 224], clamp(-t * 1.7, 0, .65)); to([138, 158, 92], clamp(n * .8, 0, .4));
  const v = .62 + .4 * Math.min(1, .12 + l); return tone(c.map(q => q * v), .75);
}
window.Body = { soil, load, sprite, draw, portrait, small, plant, plantName, radius, color, canvas, rng, setAge, pal };
})();
