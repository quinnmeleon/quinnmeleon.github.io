// 画面、工具、规则面板、谱系。生态规则在 sim.js。
(function () {
'use strict';
const { World, phenotype, G, W, H, CW, CH, BS, BW, BH, YEAR, DIALS, ODD, WHEN, THEN, DOOM, BIOMES, AGES, clamp } = Life, $ = i => document.getElementById(i);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv = $('world'), cx = cv.getContext('2d'), river = $('tree'), rx = river.getContext('2d');
let world, speed = 1, tool = '', sel = 0, follow = false, hiSp = 0, cam = { x: W / 2, y: H / 2, z: 1 }, view = { w: 1, h: 1, d: 1 }, frame = 0, ready = false;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
let thing = null;
let rules = World.rules(store.get('alife-rules'));

const TOOLS = [['', '看'], ['hot', '加热'], ['cold', '降温'], ['wet', '弄湿'], ['dry', '晒干'], ['light', '照亮'], ['dark', '遮暗'], ['ditch', '挖沟'], ['fill', '填平']];
const DID = { hot: '你把一块地弄热了', cold: '你把一块地弄冷了', wet: '你把一块地弄湿了', dry: '你把一块地晒干了', light: '你照亮了一块地', dark: '你遮暗了一块地', ditch: '你挖了一条沟', fill: '你填平了沟' };
const SPEEDS = [[0, '停'], [1, '1 倍'], [4, '4 倍'], [16, '16 倍']];
const whenT = { hungry: '饿得快死', full: '吃撑了', old: '老了', bitten: '被咬', kin: '碰到同类', stranger: '碰到别的种', cold: '走到冷处', hot: '走到热处', dark: '走到暗处', light: '走到亮处', wet: '走到湿地', dry: '走到旱地', alone: '身边没有谁', crowded: '太挤', ridden: '背上趴着别人', ditch: '走到沟边' };
const thenT = { split: '裂成两只', grow: '变大', shrink: '变小', spikes: '长刺', legs: '多长腿', nolegs: '掉腿', eyes: '多长眼睛', skin: '换一张皮', jaw: '长大颚', plant: '拉出一棵植物', meat: '变得爱吃肉', grass: '变得爱吃草', copy: '变得像对方', fast: '疯跑', freeze: '僵住', root: '扎根变成植物', die: '有时会死' };
const oddT = { chimera: '吃谁像谁：咬死猎物的，身上长出猎物的样子', sprout: '尸体发芽：死过的地方长出新植物', cannibal: '同类相食：饿急了吃自己的种', swap: '碰一下就换：不同的种擦身而过，会换走一样东西', drift: '皮会流动：花纹一直变，颜色跟着光走', float: '沟挡不住：谁都能过沟' };
const dialT = { mut: '变异', split: '算新种的门槛', breed: '生得多快', life: '活多久', hunger: '饿得多快', grow: '植物长多快', hunt: '捕食冲动', climate: '气候多要命', season: '四季差别', crowd: '同类太多会病', rot: '尸体烂多快', pace: '走多快', doom: '灭绝来得多勤' };

/* ---------- 尺寸与镜头 ---------- */
function minZ() { return Math.max(view.w / W, view.h / H) * .52; } // 缩得更小看全貌
function fixCam() { cam.z = clamp(cam.z, minZ(), 15); const a = view.w / 2 / cam.z, b = view.h / 2 / cam.z; cam.x = a >= W / 2 ? W / 2 : clamp(cam.x, a, W - a); cam.y = b >= H / 2 ? H / 2 : clamp(cam.y, b, H - b); }
function resize() {
  const s = $('stage'); view = { w: s.clientWidth, h: s.clientHeight, d: [Math.min(1.5, devicePixelRatio || 1), 1, .8][quality] };
  cv.width = view.w * view.d; cv.height = view.h * view.d; river.width = river.clientWidth * view.d; river.height = river.clientHeight * view.d;
  plate = spare = job = null; fixCam(); if (ready) { drawRiver(); }
}
const toWorld = (px, py) => [(px - view.w / 2) / cam.z + cam.x, (py - view.h / 2) / cam.z + cam.y];

/* ---------- 画风时代：参数化调色，两个时代之间数年渐变 ---------- */
const AGE_STYLE = {
  primeval: { sat: .62, light: .95, pastel: 0, neon: 0, gloss: .18, ink: 1.25, rough: 1, dark: 0, round: 0, accent: '#8a6a42' },
  forest: { sat: .85, light: 1.0, pastel: .08, neon: 0, gloss: .4, ink: .9, rough: .4, dark: 0, round: .3, accent: '#5d7a52' },
  macaron: { sat: .95, light: 1.08, pastel: .75, neon: 0, gloss: .55, ink: .55, rough: .1, dark: 0, round: 1, accent: '#d98bb0' },
  modern: { sat: .8, light: 1.02, pastel: .12, neon: 0, gloss: .3, ink: .8, rough: .15, dark: 0, round: .2, accent: '#4a6a8a' },
  cyber: { sat: 1.5, light: .92, pastel: 0, neon: 1, gloss: .7, ink: .7, rough: .2, dark: .85, round: 0, accent: '#00d5ff' },
  glossy: { sat: 1.12, light: 1.05, pastel: .18, neon: .15, gloss: 1, ink: .6, rough: .05, dark: 0, round: .7, accent: '#3a9a8a' } };
let ageRev = 0, ageKey = '';
function applyAge() {
  if (!world || !world.age) return;
  const a = AGE_STYLE[world.age.from] || AGE_STYLE.primeval, b = AGE_STYLE[world.age.cur] || a, u = world.ageMix();
  const mix = {}; for (const k in b) if (k !== 'accent') mix[k] = a[k] + (b[k] - a[k]) * u;
  Body.setAge(mix);
  const key = world.age.cur + ':' + Math.round(u * 8);
  if (key !== ageKey) { ageKey = key; ageRev++; grounded = -999; // 渐变分档重绘，不每帧重算
    document.body.dataset.age = world.age.cur;
    document.documentElement.style.setProperty('--accent', u > .5 ? b.accent : a.accent);
    for (const s of world.species.values()) delete s.col;
    for (const p of world.plants) { p.cv = null; p.k = 0; }
  }
}
/* ---------- 地面：颜色跟着冷热、干湿、明暗、肥瘦走；旱处开裂，湿处洇开，冷处结霜，热处起砂 ---------- */
const mk = Body.canvas, GW = 1267, GH = 800, gnd = mk(GW, GH), gx = gnd.getContext('2d'), clim = mk(CW, CH), clx = clim.getContext('2d'), tmp = mk(GW, GH), tx = tmp.getContext('2d'), mask = mk(CW, CH), mx = mask.getContext('2d');
const layers = []; let grain = null;
function textures() {
  const r = Body.rng(77), L = () => { const c = mk(GW, GH), x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; return [c, x]; };
  { const [c, x] = L(), n = 34, m = 22, P = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([(i + (r() - .5) * .8) * GW / n, (j + (r() - .5) * .8) * GH / m]); // 裂纹
    const seg = (a, b, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); for (let k = 1; k < 5; k++) x.lineTo(a[0] + (b[0] - a[0]) * k / 5 + (r() - .5) * 7, a[1] + (b[1] - a[1]) * k / 5 + (r() - .5) * 7); x.lineTo(b[0], b[1]); x.stroke(); };
    x.strokeStyle = '#3a322c'; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P[j * (n + 1) + i]; if (r() < .82) seg(a, P[j * (n + 1) + i + 1], .4 + r() * 1.1); if (r() < .82) seg(a, P[(j + 1) * (n + 1) + i], .4 + r() * 1.1); if (r() < .3) seg(a, P[(j + 1) * (n + 1) + i + 1], .3 + r() * .4); }
    layers.push({ c, a: .5, f: i => clamp((.4 - world.M[i]) * 3.6) }); }
  { const [c, x] = L(); for (let i = 0; i < 130; i++) { const X = r() * GW, Y = r() * GH, R = 14 + r() * 60, n = 3 + r() * 4 | 0, p = r() * 6, q = r() * 6; for (let k = 0; k < 4; k++) { const f = 1 - k * .2; x.beginPath(); for (let a = 0; a <= 40; a++) { const t = a / 40 * 6.283, d = R * f * (.78 + .16 * Math.sin(t * n + p + k * .3) + .08 * Math.sin(t * (n + 3) + q)); x.lineTo(X + Math.cos(t) * d, Y + Math.sin(t) * d * .8); } x.closePath(); x.fillStyle = 'rgba(38,48,44,.075)'; x.fill(); x.strokeStyle = `rgba(30,40,38,${.34 - k * .06})`; x.lineWidth = .5; x.stroke(); } } // 洇开的一圈圈
    layers.push({ c, a: .75, f: i => clamp((world.M[i] - .52) * 3.2) }); }
  { const [c, x] = L(); x.strokeStyle = '#ffffff'; for (let i = 0; i < 1500; i++) { const X = r() * GW, Y = r() * GH, a = r() * 6.283, l = 4 + r() * 15; x.globalAlpha = .35 + r() * .6; x.lineWidth = .35 + r() * .6; x.beginPath(); for (let k = 0; k < 3; k++) { const b = a + k * 1.047; x.moveTo(X - Math.cos(b) * l * .5, Y - Math.sin(b) * l * .5); x.lineTo(X + Math.cos(b) * l * .5, Y + Math.sin(b) * l * .5); } x.stroke(); } // 霜
    layers.push({ c, a: .85, f: i => clamp((.36 - world.T[i]) * 3.6) }); }
  { const [c, x] = L(); for (let i = 0; i < 230; i++) { let X = r() * GW, Y = r() * GH; x.strokeStyle = '#6b3f35'; x.globalAlpha = .12 + r() * .3; x.lineWidth = .4 + r() * .7; for (let k = 0; k < 3; k++) { x.beginPath(); for (let u = 0; u < 9; u++) x.lineTo(X + u * 8, Y + k * 4 + Math.sin(u * .8 + i) * 2.4); x.stroke(); } } x.globalAlpha = 1; // 风吹出的砂纹
    layers.push({ c, a: .8, f: i => clamp((world.T[i] - .6) * 3.4) }); }
  const g = mk(512, 512), x = g.getContext('2d'); for (let i = 0; i < 5200; i++) { const X = r() * 512, Y = r() * 512, d = r(); x.fillStyle = d < .62 ? `rgba(30,28,32,${.05 + r() * .16})` : `rgba(255,255,255,${.1 + r() * .3})`; const e = .4 + r() * r() * 2; x.beginPath(); x.ellipse(X, Y, e * 1.4, e, r() * 3, 0, 7); x.fill(); } // 砂粒，放大也清楚
  x.strokeStyle = 'rgba(30,28,32,.12)'; x.lineWidth = .6; for (let i = 0; i < 90; i++) { const X = 20 + r() * 470, Y = 20 + r() * 470, a = r() * 6; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * 8, Y + Math.sin(a) * 8, X + Math.cos(a + .8) * 16, Y + Math.sin(a + .8) * 16); x.stroke(); }
  grain = g;
}
function ground() {
  const a = clx.createImageData(CW, CH), D = a.data;
  for (let i = 0; i < CW * CH; i++) { const c = Body.soil(world.T[i], world.M[i], world.Lt[i], clamp(world.N[i] - .5, -.4, .7)); D[i * 4] = c[0]; D[i * 4 + 1] = c[1]; D[i * 4 + 2] = c[2]; D[i * 4 + 3] = 255; }
  clx.putImageData(a, 0, 0); gx.globalAlpha = 1; gx.imageSmoothingQuality = 'high'; gx.drawImage(clim, 0, 0, GW, GH);
  for (const y of layers) { const e = mx.createImageData(CW, CH); let any = 0; for (let i = 0; i < CW * CH; i++) { const v = y.f(i); any = Math.max(any, v); e.data[i * 4 + 3] = v * 255; } if (any < .02) continue; mx.putImageData(e, 0, 0); tx.globalCompositeOperation = 'copy'; tx.drawImage(y.c, 0, 0); tx.globalCompositeOperation = 'destination-in'; tx.drawImage(mask, 0, 0, GW, GH); gx.globalAlpha = y.a; gx.drawImage(tmp, 0, 0); }
  gx.globalAlpha = 1; for (const k of world.craters || []) { const x = k.x * GW / W, y = k.y * GH / H, f = clamp(1 - (world.t - k.t) / (YEAR * 12)); if (f <= 0) continue; const R = 190, q = gx.createRadialGradient(x, y, 20, x, y, R); q.addColorStop(0, `rgba(24,20,24,${.62 * f})`); q.addColorStop(.7, `rgba(40,34,36,${.28 * f})`); q.addColorStop(1, 'rgba(40,34,36,0)'); gx.fillStyle = q; gx.beginPath(); gx.arc(x, y, R, 0, 7); gx.fill(); gx.strokeStyle = `rgba(20,18,20,${.5 * f})`; const r = Body.rng(k.t); for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = 40 + r() * 90, l = 12 + r() * 60; gx.lineWidth = .4 + r(); gx.beginPath(); gx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); gx.lineTo(x + Math.cos(a) * (d + l), y + Math.sin(a) * (d + l)); gx.stroke(); } }
}

/* ---------- 沟 ---------- */
const ditch = mk(W, H), hx = ditch.getContext('2d'); let ditchKey = '', ditched = false;
function drawDitch() {
  const key = world.block.reduce((h, v, i) => v ? (h * 31 + i) | 0 : h, 7) + ':' + world.seed; if (key === ditchKey) return; ditchKey = key; ditched = world.block.includes(1);
  hx.clearRect(0, 0, W, H); hx.lineCap = 'round'; const at = (x, y) => x >= 0 && y >= 0 && x < BW && y < BH && world.block[y * BW + x];
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (at(x, y)) {
    let s = y * BW + x + 1; const r = () => (s = s * 16807 % 2147483647) / 2147483647, px = (x + .5) * BS, py = (y + .5) * BS;
    hx.fillStyle = '#1b1b1c30'; hx.beginPath(); hx.arc(px, py, 13, 0, 7); hx.fill(); hx.strokeStyle = '#1b1b1c';
    for (let k = 0; k < 7; k++) { hx.globalAlpha = .25 + r() * .6; hx.lineWidth = .5 + r() * 1.3; const a = .9 + r() * .5, l = 7 + r() * 9, ox = (r() - .5) * 20, oy = (r() - .5) * 18; hx.beginPath(); hx.moveTo(px + ox - Math.cos(a) * l, py + oy - Math.sin(a) * l); hx.quadraticCurveTo(px + ox + r() * 5, py + oy, px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l); hx.stroke(); } hx.globalAlpha = 1;
  }
}

/* ---------- 动物的脊线 ---------- */
let budget = 0;
function pose(c) {
  const p = c.p, sz = world.size(c), step = p.L * sz / 7; let s = c.pts;
  const hxx = c.x + Math.cos(c.a) * p.L * sz * .3, hyy = c.y + Math.sin(c.a) * p.L * sz * .3;
  if (!s) { s = c.pts = new Float32Array(16); for (let i = 0; i < 8; i++) { s[i * 2] = hxx - Math.cos(c.a) * step * i; s[i * 2 + 1] = hyy - Math.sin(c.a) * step * i; } c.ph = c.id; }
  c.stiff = .3 + 3.2 * Math.max(0, p.w / p.L - .16); const mv = Math.hypot(hxx - s[0], hyy - s[1]); c.ph += Math.min(.6, mv * .22) + .012; s[0] = hxx; s[1] = hyy;
  for (let i = 1; i < 8; i++) { const j = i * 2; let ax = s[j - 2] - s[j], ay = s[j - 1] - s[j + 1];
    if (i > 1) { ax += (s[j - 4] - s[j - 2]) * c.stiff; ay += (s[j - 3] - s[j - 1]) * c.stiff; } // 不让它折太急
    const d = Math.hypot(ax, ay) || 1; s[j] = s[j - 2] - ax / d * step; s[j + 1] = s[j - 1] - ay / d * step; }
  return s;
}
const buf = new Float32Array(16);
function screen(c, wob) { const s = c.pts, z = cam.z; for (let i = 0; i < 8; i++) { let x = s[i * 2], y = s[i * 2 + 1]; if (wob && i) { const q = Math.min(7, i + 1) * 2, r = (i - 1) * 2, dx = s[q] - s[r], dy = s[q + 1] - s[r + 1], d = Math.hypot(dx, dy) || 1, w = Math.sin(c.ph * .9 - i * 1.1) * wob * i / 7; x -= dy / d * w; y += dx / d * w; } buf[i * 2] = (x - cam.x) * z + view.w / 2; buf[i * 2 + 1] = (y - cam.y) * z + view.h / 2; } return buf; }
function spriteOf(c) {
  const need = clamp(cam.z * view.d, 1.2, 9); // 高 zoom 渲染更精细
  if (!c.spr || c.sprRev !== c.rev || c.sprAge !== ageRev || c.spr.k < need * .7) { if (c.spr && budget <= 0) return c.spr; budget--; c.spr = Body.sprite(c.g, need); c.sprRev = c.rev; c.sprAge = ageRev; }
  return c.spr;
}

/* ---------- 一帧 ---------- */
let brushAt = null;
/* 地面、沟、植物、旧尸体变得慢，画在一张底片上。底片在后面分几帧慢慢换新，画面不顿 */
const PAD = 1.3; let plate = null, spare = null, job = null, lastJob = -99, grounded = -99, quality = 0;
const hide = (o, k, v) => Object.defineProperty(o, k, { value: v, enumerable: false, writable: true, configurable: true });
function layer(p, z, d) {
  const w = Math.ceil(view.w * PAD * d), h = Math.ceil(view.h * PAD * d); p = p || { cv: mk(1, 1) }; if (p.cv.width !== w || p.cv.height !== h) { p.cv.width = w; p.cv.height = h; } p.x = cam.x; p.y = cam.y; p.z = z; p.d = d; p.w = view.w * PAD; p.h = view.h * PAD; return p;
}
function plates(fast) {
  if (!job) {
    const far = !plate || Math.abs(plate.z / cam.z - 1) > .01 || Math.hypot(plate.x - cam.x, plate.y - cam.y) * cam.z > 30;
    if (!far && frame - lastJob < (speed > 4 ? 40 : 80) && !fast) return;
    if (frame - grounded > 200 || fast || !plate || world.epoch !== shownEpoch) { ground(); drawDitch(); grounded = frame; shownEpoch = world.epoch; }
    const L = layer(spare, cam.z, view.d), c = L.cv.getContext('2d'); spare = null; c.setTransform(L.d, 0, 0, L.d, 0, 0);
    const ox = L.w / 2 - L.x * L.z, oy = L.h / 2 - L.y * L.z; c.fillStyle = '#cbd3c1'; c.fillRect(0, 0, L.w, L.h); c.imageSmoothingQuality = 'high'; c.drawImage(gnd, ox, oy, W * L.z, H * L.z); c.imageSmoothingQuality = 'low'; { const p = c.createPattern(grain, 'repeat'), u = L.z * .55; p.setTransform(new DOMMatrix([u, 0, 0, u, ox % (512 * u), oy % (512 * u)])); c.fillStyle = p; c.fillRect(0, 0, L.w, L.h); } if (ditched) c.drawImage(ditch, ox, oy, W * L.z, H * L.z);
    job = { L, c, ox, oy, i: 0, list: world.plants.slice().sort((a, b) => a.max - b.max), dead: world.corpses.filter(q => q.age > 150) };
  }
  const { L, c, ox, oy, list, dead } = job, t0 = performance.now(), z = L.z, pk = clamp(Math.ceil(z * L.d), 1, 7), all = list.length + dead.length, max = plate ? 5 : 400;
  while (job.i < all && performance.now() - t0 < max) { for (let n = 0; n < 12 && job.i < all; n++) { const i = job.i++, p = i < list.length ? list[i] : dead[i - list.length], x = p.x * z + ox, y = p.y * z + oy, m = 95 * z; if (x < -m || y < -m || x > L.w + m || y > L.h + m) continue;
    if (i < list.length) { if (!p.cv || p.k < pk) { hide(p, 'cv', Body.plant(p, pk)); hide(p, 'k', pk); } const s = (.42 + .58 * Math.sqrt(clamp(p.e / p.max))) * z * p.cv.R; c.drawImage(p.cv, x - s, y - s, 2 * s, 2 * s); }
    else { const q = p.c; if (!q.pts) pose(q); if (!p.bare) p.bare = Body.sprite(p.g, clamp(z * L.d, 1, 3), true); const b = place(q, z, ox, oy); c.globalAlpha = clamp(p.e / p.e0 * 1.6); Body.draw(c, p.g, q.p, p.bare, b, z * p.size, q.ph, { bare: 1, far: 1 }); c.globalAlpha = 1; } } }
  if (job.i >= all) { spare = plate; plate = L; job = null; lastJob = frame; }
}
const flat = new Float32Array(16);
function place(c, z, ox, oy) { for (let i = 0; i < 16; i += 2) { flat[i] = c.pts[i] * z + ox; flat[i + 1] = c.pts[i + 1] * z + oy; } return flat; }
function render() {
  frame++; budget = 3; if (frame % 20 === 0) applyAge(); const { w, h, d } = view, z = cam.z;
  if (follow && sel) { const c = world.byId.get(sel); if (c) { cam.x += (c.x - cam.x) * .08; cam.y += (c.y - cam.y) * .08; fixCam(); } }
  plates(holding && tool);
  cx.setTransform(d, 0, 0, d, 0, 0); const ox = w / 2 - cam.x * z, oy = h / 2 - cam.y * z, on = (x, y, m) => { const X = x * z + ox, Y = y * z + oy; return X > -m && Y > -m && X < w + m && Y < h + m; };
  cx.imageSmoothingQuality = 'low';
  if (plate) { const k = z / plate.z, pw = plate.w * k, ph = plate.h * k, px = plate.x * z + ox - pw / 2, py = plate.y * z + oy - ph / 2; if (px > 0 || py > 0 || px + pw < w || py + ph < h) cx.drawImage(clim, ox, oy, W * z, H * z); if (k === 1) cx.drawImage(plate.cv, Math.round(px * d) / d, Math.round(py * d) / d, pw, ph); else cx.drawImage(plate.cv, px, py, pw, ph); }
  for (const q of world.corpses) { if (q.age > 260) continue; const c = q.c; if (!c.pts) pose(c); if (!on(q.x, q.y, 80 * z)) continue; cx.globalAlpha = 1 - q.age / 260; Body.draw(cx, q.g, c.p, spriteOf(c), screen(c, 0), z * q.size, c.ph, { far: c.p.L * z * d < 90 }); cx.globalAlpha = 1; }
  const paint = c => {
    if (!on(c.x, c.y, 90 * z)) return; pose(c); const sz = world.size(c), s = z * sz, b = screen(c, c.p.w * .16 * sz * (c.p.legs < 2 ? 2.4 : 1));
    if (hiSp && c.sp !== hiSp) cx.globalAlpha = .16;
    if (z > 1.6 && quality < 2) { cx.save(); cx.globalAlpha *= .13; cx.strokeStyle = '#111'; cx.lineWidth = c.p.w * .42 * s; cx.lineCap = cx.lineJoin = 'round'; cx.beginPath(); for (let i = 1; i < 7; i++) cx.lineTo(b[i * 2] + 2.4 * s, b[i * 2 + 1] + 3.4 * s); cx.stroke(); cx.restore(); }
    Body.draw(cx, c.g, c.p, spriteOf(c), b, s, c.ph, { eat: c.eating > world.t - 20, far: c.p.L * s * d < 90 }); cx.globalAlpha = 1;
    if (c.flash > world.t - 40 && c.flash <= world.t) { cx.strokeStyle = '#6a2ff0'; cx.lineWidth = 1.2; cx.globalAlpha = 1 - (world.t - c.flash) / 40; cx.beginPath(); cx.arc(c.x * z + ox, c.y * z + oy, 8 + (world.t - c.flash) * .5 + c.p.L * s * .4, 0, 7); cx.stroke(); cx.globalAlpha = 1; }
    if (c.id === sel) { cx.strokeStyle = '#6a2ff0'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(c.x * z + ox, c.y * z + oy, c.p.L * s * .66 + 8, 0, 7); cx.stroke(); }
  };
  const riders = []; for (const c of world.creatures) { if (c.dead) continue; c.host ? riders.push(c) : paint(c); }
  for (const c of riders) { const o = world.byId.get(c.host); if (o && o.pts) { c.a = Math.atan2(o.pts[1] - o.pts[7], o.pts[0] - o.pts[6]) + .5; c.x = o.pts[6]; c.y = o.pts[7]; } paint(c); }
  if (thing) { cx.strokeStyle = '#6a2ff0'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(thing.x * z + ox, thing.y * z + oy, thing.kind === 'land' ? 10 : (thing.kind === 'plant' ? Body.radius(thing.o.max) * (.42 + .58 * Math.sqrt(clamp(thing.o.e / thing.o.max))) : 24) * z + 6, 0, 7); cx.stroke(); }
  if (world.event && world.event.kind === 'meteor' && world.t - world.event.t < 130) { const E = world.event, u = (world.t - E.t) / 130, x = E.x * z + ox, y = E.y * z + oy; for (let i = 0; i < 4; i++) { cx.globalAlpha = (1 - u) * .7; cx.strokeStyle = '#161417'; cx.lineWidth = 9 * (1 - u) / (i + 1); cx.beginPath(); cx.arc(x, y, (60 + u * 520 - i * 34) * z > 0 ? (60 + u * 520 - i * 34) * z : 0, 0, 7); cx.stroke(); } cx.globalAlpha = 1; }
  for (const f of world.fx || []) { const u = (world.t - f.t) / (YEAR * 1.2); if (u < 0 || u > 1) continue; const x = f.x * z + ox, y = f.y * z + oy;
    cx.globalAlpha = (1 - u) * .5; cx.strokeStyle = f.kind === 'alien' ? '#6a2ff0' : '#4a4232'; cx.lineWidth = 2.5 * (1 - u) + .5;
    cx.beginPath(); cx.arc(x, y, (30 + u * 420) * z, 0, 7); cx.stroke();
    cx.globalAlpha = (1 - u) * .16; cx.fillStyle = f.kind === 'alien' ? '#6a2ff0' : '#7a8a5f'; cx.beginPath(); cx.arc(x, y, 130 * z * (1 - u * .5), 0, 7); cx.fill(); cx.globalAlpha = 1; }
  if (tool && brushAt) { cx.strokeStyle = '#1b1b1c'; cx.lineWidth = 1; cx.globalAlpha = .7; const R = tool === 'ditch' || tool === 'fill' ? 14 * z : 130 * z; cx.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, r = R + Math.sin(a * 7 + frame * .06) * Math.min(3, R * .1); cx.lineTo(brushAt.x + Math.cos(a) * r, brushAt.y + Math.sin(a) * r); } cx.stroke(); cx.globalAlpha = 1; }
}

/* ---------- 谱系：一条线是一个种 ---------- */
let lanes = [];
function drawRiver() {
  const w = river.clientWidth, h = river.clientHeight, d = view.d, hs = world.hist, end = Math.max(world.t, 1), x = t => 14 + (w - 28) * (t / Math.max(end, YEAR));
  rx.setTransform(d, 0, 0, d, 0, 0); rx.clearRect(0, 0, w, h);
  const all = [...world.species.values()].filter(s => s.peak >= 5).sort((a, b) => (b.n > 0) - (a.n > 0) || b.peak - a.peak).slice(0, 34), ids = new Set(all.map(s => s.id));
  const parent = s => { let q = world.species.get(s.par); while (q && !ids.has(q.id)) q = world.species.get(q.par); return q; };
  const kids = {}; all.sort((a, b) => a.born - b.born).forEach(s => { const p = parent(s); (kids[p ? p.id : 0] ||= []).push(s); });
  const order = []; (function walk(id) { (kids[id] || []).forEach((s, i) => { if (i % 2) { order.push(s); walk(s.id); } else { walk(s.id); order.push(s); } }); })(0);
  lanes = order.map((s, i) => ({ s, y: 12 + (h - 24) * (order.length < 2 ? .5 : i / (order.length - 1)) })); const Y = new Map(lanes.map(l => [l.s.id, l.y]));
  for (let y = 1; y * YEAR < end; y++) if (end / YEAR < 24 || y % Math.ceil(end / YEAR / 16) === 0) { rx.fillStyle = '#1b1b1c30'; rx.fillRect(x(y * YEAR), h - 5, 1, 5); }
  for (const l of world.log) if (l.kind === 'you' || l.kind === 'rule') { rx.fillStyle = l.kind === 'rule' ? '#6a2ff0' : '#1b1b1c'; rx.fillRect(x(l.t) - .5, 0, 1.2, 6); } else if (l.kind === 'doom') { rx.fillStyle = '#1b1b1c22'; rx.fillRect(x(l.t) - 1, 0, 2, h); }
  for (const { s, y } of lanes) {
    const p = parent(s), pts = []; const y0 = p ? Y.get(p.id) : y, x0 = x(s.born), bend = Math.min(40, (x(end) - x0) * .4 + 2);
    for (const [t, row] of hs) if (t >= s.born && (row[s.id] || t < (s.died || 1e12))) { const X = x(t), u = clamp((X - x0) / bend), e = u * u * (3 - 2 * u); pts.push([X, y0 + (y - y0) * e + Math.sin(X * .05 + s.id) * 1.2, Math.sqrt(row[s.id] || 0) * .62 + .3]); }
    if (!s.died && pts.length) pts.push([x(end), y + Math.sin(x(end) * .05 + s.id) * 1.2, Math.sqrt(s.n) * .62 + .3]); if (pts.length < 2) continue;
    rx.globalAlpha = hiSp && hiSp !== s.id ? .15 : s.n ? .92 : .5; rx.fillStyle = s.col ||= Body.color(s.ref); rx.beginPath(); pts.forEach(q => rx.lineTo(q[0], q[1] - q[2])); for (let i = pts.length - 1; i >= 0; i--) rx.lineTo(pts[i][0], pts[i][1] + pts[i][2]); rx.closePath(); rx.fill();
    rx.strokeStyle = '#1b1b1c'; for (const k of [-1, .35, 1]) { rx.lineWidth = k === .35 ? .4 : .7; rx.beginPath(); pts.forEach((q, i) => rx.lineTo(q[0], q[1] + k * q[2] + Math.sin(i * 1.9 + k * 4 + s.id) * .5)); rx.stroke(); } rx.globalAlpha = 1;
  }
}
const spCols = () => { for (const s of world.species.values()) if (s.col) Object.defineProperty(s, 'col', { value: s.col, enumerable: false, writable: true, configurable: true }); };

/* ---------- 文字 ---------- */
const when = t => `第 ${(t / YEAR | 0) + 1} 年${'春夏秋冬'[(t % YEAR) / YEAR * 4 | 0]}`;
let shownLog = 0, shownEpoch = -1, shownFlash = null;
const TIP = {
  starve: '最近饿死的虫比较多。食物不够了：选下面的“弄湿”或“照亮”涂在植物附近让它长快点，或者点“改规则”把“饿得多快”调低。',
  climate: '最近被气候熬死的虫比较多。这块地对它们太极端了：用加热/降温/弄湿/晒干把地调回温和一点，或者点地面看看哪里待着舒服。',
  eaten: '最近被吃掉的虫比较多。捕食者占上风了：可以“挖沟”把两边隔开，或者什么都不做，等猎物自己长出刺和壳。',
  doom: '灾难正在发生，死得多是正常的。活下来的会占满空地，长成新的样子，先看着就好。',
  rule: '最近有虫死于你定的规则。点“改规则”看看那条，太狠就关掉或改轻一点。',
  old: '最近多半是老死的，这是正常换代，不用管。'
};
let tipOff = '', tipUntil = 0;
$('tipX').onclick = () => { tipOff = $('tipText').dataset.k || ''; tipUntil = world.t + YEAR; $('tip').classList.remove('show'); };
function deathTip() {
  const counts = {}; let total = 0;
  for (const [t, w] of world.deathLog) if (t > world.t - 600) { counts[w] = (counts[w] || 0) + 1; total++; }
  const alive = world.creatures.filter(c => !c.dead).length;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const show = top && total >= Math.max(16, alive * .35) && top[1] / total >= .45 && TIP[top[0]] && !(tipOff === top[0] && world.t < tipUntil);
  $('tip').classList.toggle('show', !!show);
  if (show && $('tipText').dataset.k !== top[0]) { $('tipText').dataset.k = top[0]; $('tipText').textContent = TIP[top[0]]; }
}
function text() {
  deathTip();
  const n = world.creatures.filter(c => !c.dead).length, k = [...world.species.values()].filter(s => s.n >= 3).length;
  $('stat').textContent = `${when(world.t)} · ${world.age ? AGES[world.age.cur].name + '时代 · ' : ''}${world.era ? world.era.name : ''}，${n} 只活着，${k} 个种`;
  if (world.flash && world.flash !== shownFlash) { shownFlash = world.flash; grounded = -999; $('omen').hidden = false; $('omenT').textContent = world.flash.title; $('omenS').textContent = world.flash.sub; $('omen').classList.remove('go'); void $('omen').offsetWidth; $('omen').classList.add('go'); }
  const l = world.log[world.log.length - 1]; if (l && l !== shownLog) { shownLog = l; $('news').textContent = l.text; } if (!$('all').hidden && world.pages.length !== drawn) logs(); if (frame % 60 === 0) atlas();
}
let drawn = 0;
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); Body.small(e.target, e.target.gene, 1.35, e.target.gone); } }), { rootMargin: '300px' });
// 和上一页比，哪些地方变了
function change(p, q) {
  const o = [], a = p.m, b = q && q.m; if (!b) return `一开始有 ${p.k} 个种，都是又小又软的虫。`;
  const pc = (x, y) => (x - y) / Math.max(.05, y), s = pc(a.size, b.size), l = a.legs - b.legs;
  if (Math.abs(s) > .07) o.push(`个头平均${s > 0 ? '大' : '小'}了 ${Math.round(Math.abs(s) * 100)}%`);
  if (Math.abs(pc(a.slim, b.slim)) > .06) o.push(a.slim > b.slim ? '身子变细长' : '身子变宽');
  if (Math.abs(l) > .45) o.push(`腿平均${l > 0 ? '多' : '少'}了 ${Math.abs(l).toFixed(1)} 条`);
  if (Math.abs(a.eyes - b.eyes) > .035) o.push(a.eyes > b.eyes ? '眼睛变多' : '眼睛变少'); if (Math.abs(a.spikes - b.spikes) > .035) o.push(a.spikes > b.spikes ? '刺更长' : '刺在退化');
  if (Math.abs(a.jaw - b.jaw) > .035) o.push(a.jaw > b.jaw ? '颚变大' : '颚变小'); if (Math.abs(a.diet - b.diet) > .03) o.push(a.diet > b.diet ? '更爱吃肉' : '更爱吃植物');
  if (Math.abs(a.wing - b.wing) > .04) o.push(a.wing > b.wing ? '翅膀在长大' : '翅膀在退化'); for (const [k, t] of [['sh', '有壳的'], ['be', '四足的'], ['bl', '带触手的']]) if (Math.abs((a[k] || 0) - (b[k] || 0)) > .06) o.push(`${t}${a[k] > b[k] ? '多' : '少'}了，占 ${Math.round(a[k] * 100)}%`); if (Math.abs(a.social - b.social) > .05) o.push(a.social > b.social ? '更爱扎堆' : '更爱独来独往'); if (Math.abs(a.ride - b.ride) > .05) o.push(a.ride > b.ride ? '趴在别人背上的多了' : '趴在别人背上的少了');
  return o.length ? o.join('，') + '。' : '几乎没变。';
}
function logs() {
  const ch = $('chronicle');
  if (ch && world.chronicle) { const key = world.chronicle.length + ':' + (world.chronicle[world.chronicle.length - 1] || {}).t;
    if (ch.dataset.k !== key) { ch.dataset.k = key; ch.replaceChildren(...world.chronicle.slice().reverse().map(c => { const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = `${when(c.t)} · ${c.title}`; const p = document.createElement('p'); p.className = 'dim'; p.textContent = c.text; li.append(b, p); return li; })); } }
  const P = world.pages, box = $('logs'), had = new Map([...box.children].map(e => [+e.dataset.t, e])), end = $('all').scrollTop + $('all').clientHeight > $('all').scrollHeight - 60 && drawn; drawn = P.length;
  box.replaceChildren(...P.map((p, i) => { if (had.has(p.t)) return had.get(p.t);
    const li = document.createElement('li'); li.dataset.t = p.t; if (p.doom) li.className = 'doom'; const mkEl = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
    const h = mkEl('div', 'when'); h.append(mkEl('h3', '', p.doom || `第 ${p.g} 代`), mkEl('p', 'dim', `${when(p.t)}，${p.n} 只，${p.k} 个种`)); const row = mkEl('div', 'row');
    for (const q of p.tops) { const f = mkEl('button', 'fig'), c = mkEl('canvas'); c.gene = q.g; c.gone = !!p.doom; seen.observe(c); f.append(c, mkEl('span', 'dim', `${(world.species.get(q.sp) || q).name}${p.doom ? '' : ` ${q.n}`}`)); f.onclick = () => spec(q.sp, q); row.append(f); }
    const t = mkEl('div', 'what'); t.append(mkEl('p', '', p.doom ? p.text : change(p, P[i - 1]))); for (const e of p.ev) t.append(mkEl('p', e.kind === 'you' || e.kind === 'rule' ? 'mine' : e.kind === 'first' ? '' : 'dim', e.text)); li.append(h, row, t); return li; }));
  if (end) $('all').scrollTop = 1e9;
}
const lvl = (v, a) => a[Math.min(a.length - 1, v * a.length | 0)];
const TEMP = ['很冷', '偏冷', '不冷不热', '偏热', '很热'], WET = ['很旱', '偏旱', '不干不湿', '偏湿', '很湿'];
function describe(c) {
  const g = c.g, p = c.p, b = []; if (p.sh > .1) b.push('背着壳'); if (p.be > .1) b.push('有脖子，四条粗腿'); else if (p.bl > .1) b.push('一圈触手'); else b.push(p.legs ? `${p.legs * 2} 条细腿` : '没有腿，靠扭'); if (g[29] > .6) b.push('有翅膀'); if (g[9] > .5) b.push('带刺'); if (p.cell > .45) b.push('还是一个细胞团，靠鞭毛漂移'); if (p.glow > .3) b.push('会发光'); if (p.flat > .45) b.push('扁平贴地'); if (p.sym > .45) b.push('背上共生着植物'); if (p.neck > .3) b.push('长脖子');
  return [['吃', lvl(g[G.diet], ['只吃植物', '多半吃植物，也捡尸体', '什么都吃', '多半吃肉', '只吃肉'])], ['身体', b.join('，')], ['眼睛', lvl(g[G.eyes], ['看不见', '看得近', '看得不远', '看得远', '看得很远'])],
    ['性子', g[G.cling] > .6 ? (g[G.give] > .5 ? '爱趴在大动物背上，替它清理' : '爱趴在大动物背上吸它') : g[G.social] > .6 ? '群居，边吃边往同伴靠' : g[G.social] < .3 ? '独居，见到同类就躲' : '有时凑在一起，有时单走'], ['喜欢', `${lvl(g[G.tOpt], TEMP)}、${lvl(g[G.wOpt], WET)}`]];
}
function facts(el, rows) { el.replaceChildren(...rows.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; })); }
let chainFor = 0;
function card() {
  const c = world.byId.get(sel) || lastSel; if (!c) return; lastSel = c; const s = world.species.get(c.sp), alive = world.byId.has(c.id);
  $('cName').textContent = s ? s.name : ''; $('cState').textContent = alive ? c.state : '死了'; $('bFollow').hidden = !alive; $('bFollow').textContent = follow ? '不跟了' : '跟着它';
  facts($('cText'), [...describe(c), ['年纪', `第 ${c.gen} 代，活了 ${(c.age / YEAR).toFixed(1)} 年`], ['一生', `生过 ${c.kids} 只${c.kills ? `，咬死过 ${c.kills} 只` : ''}`], ['同种', s && s.n ? `还有 ${s.n} 只` : '一只不剩']]);
  Body.portrait($('face'), c.g, still ? 0 : frame * .06);
  const key = c.sp; if (chainFor !== key) { chainFor = key; const ch = []; let q = s && world.species.get(s.par); while (q && ch.length < 30) { ch.push(q); q = world.species.get(q.par); }
    $('chainT').hidden = !ch.length; $('chain').replaceChildren(...ch.map(q => { const b = document.createElement('button'), k = document.createElement('canvas'), t = document.createElement('span'); t.textContent = q.name; b.append(k, t); b.onclick = () => spec(q.id); requestAnimationFrame(() => Body.portrait(k, q.ref, 1)); return b; })); }
}
let lastSel = null;
function open(id) { document.body.classList.toggle('full', id === 'atlas' || id === 'all'); if (id !== 'thing') thing = null; for (const s of document.querySelectorAll('.sheet')) s.hidden = s.id !== id; if (id !== 'card') { sel = 0; follow = false; hiSp = 0; } if (id === 'all') { drawn = 0; $('logs').replaceChildren(); logs(); } }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { if (b.closest('#spec')) { $('spec').hidden = true; return; } open(''); drawRiver(); });

/* ---------- 图鉴：每个种一页，和谁变成了谁 ---------- */
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const yearOf = t => `第 ${(t / YEAR | 0) + 1} 年`;
const shown = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { shown.unobserve(e.target); Body.portrait(e.target, e.target.gene, 1); } }), { rootMargin: '200px' });
const face = g => { const c = el('canvas', 'pic'); c.gene = g; shown.observe(c); return c; };
// 从 a 到 b，身上最明显的几处变化
function differ(a, b, max = 3) {
  const p = phenotype(a), q = phenotype(b), o = [], add = (w, t) => o.push([w, t]), part = (x, y, m, yes, no) => { if (x > m !== y > m) add(3, y > m ? yes : no); }, way = (i, m, up, down) => { const d = b[i] - a[i]; if (Math.abs(d) > m) add(Math.abs(d) / m * .6, d > 0 ? up : down); };
  part(p.sh, q.sh, .1, '长出壳', '壳没了'); part(p.be, q.be, .1, '长出脖子和四条粗腿', '粗腿没了'); part(p.bl, q.bl, .1, '长出一圈触手', '触手没了'); part(a[29], b[29], .6, '长出翅膀', '翅膀没了');
  const m = Math.log(q.m / p.m), s = Math.log(q.L / q.w * p.w / p.L); if (Math.abs(m) > .22) add(Math.abs(m) * 2.6, m > 0 ? '个头变大' : '个头变小'); if (Math.abs(s) > .2) add(Math.abs(s) * 2.2, s > 0 ? '身子变细长' : '身子变粗短');
  if (p.legs !== q.legs && q.be < .1 && q.bl < .1) add(Math.abs(q.legs - p.legs) * .9, q.legs ? `腿从 ${p.legs * 2} 条变成 ${q.legs * 2} 条` : '腿没了');
  way(8, .13, '看得更远', '眼睛退化'); way(9, .13, '刺变长', '刺变短'); way(10, .13, '颚变大', '颚变小'); way(12, .12, '更爱吃肉', '更爱吃植物'); way(15, .16, '更爱扎堆', '更爱独处'); way(16, .1, '更喜欢热', '更喜欢冷'); way(17, .1, '更喜欢湿', '更喜欢旱');
  if (Math.round(a[28] * 7) !== Math.round(b[28] * 7)) add(1.1, '换了颜色');
  return o.length ? o.sort((x, y) => y[0] - x[0]).slice(0, max).map(x => x[1]).join('，') : '很多小地方各变了一点';
}
const upOf = s => s && s.par ? world.species.get(s.par) : undefined;
const linesOf = s => { const o = [s]; let q = s; while ((q = upOf(q)) && o.length < 60) o.unshift(q); return o; };
function intro(s) {
  const g = s.ref, p = phenotype(g), kind = p.bl > .1 ? '带触手的' : p.be > .1 ? '四足的' : p.sh > .1 ? '带壳的' : p.legs ? '' : '没有腿的', big = p.m > 2.4 ? '很大的' : p.m > 1.3 ? '大个' : p.m > .5 ? '中等个头的' : '小个';
  const from = upOf(s); return `${big}${kind}${p.be > .1 ? '兽' : '虫'}。${from ? `${yearOf(s.born)}从${from.name}里分出来。` : s.born < 5 ? '这个世界最早的几种之一。' : `${yearOf(s.born)}从土里的卵孵出来。`}`;
}
let specId = 0;
function spec(id, was) {
  const s = world.species.get(id) || (was && { id: 0, name: was.name, ref: was.g, par: 0, born: 5, n: 0, peak: was.n, total: was.n }); if (!s) return; specId = s.id;
  $('spec').hidden = false; $('spec').scrollTop = 0; $('pState').textContent = s.n ? `活着 ${s.n} 只` : s.died ? `${yearOf(s.died)}灭绝` : '已经没有了';
  $('pName').textContent = s.name; $('pGenus').textContent = genusName(s) ? `${genusName(s)} · ${morphList(s).length > 1 ? '变体 ' + morphList(s).join('、') : '暂无明显变体'}` : ''; $('pForm').hidden = true; $('pRe').hidden = !s.id; $('pText').textContent = intro(s); const c = $('pPic'); c.g = null; Body.portrait(c, s.ref, 1);
  const g = s.ref, live = world.creatures.filter(q => !q.dead && q.sp === s.id); facts($('pFacts'), [...describe({ g, p: phenotype(g) }), ['数量', `最多时 ${s.peak} 只，一共出生过 ${s.total} 只`]]);
  $('pSee').hidden = !live.length; $('pSee').onclick = () => { const q = live.find(q => world.byId.has(q.id)); if (!q) return; open('card'); sel = q.id; lastSel = q; follow = true; cam.z = Math.max(cam.z, 2.4); card(); };
  const L = linesOf(s); $('pLineT').hidden = $('pLine').hidden = L.length < 2;
  $('pLine').replaceChildren(...L.map((q, i) => { const b = el('button', 'step' + (q === s ? ' me' : '')), t = el('span'); t.append(el('b', '', q.name), el('span', 'dim', i ? differ(L[i - 1].ref, q.ref) : '最早的祖先')); b.append(face(q.ref), t); b.onclick = () => { if (q !== s) spec(q.id); }; return b; }));
  const kids = [...world.species.values()].filter(q => s.id && q.par === s.id && (q.peak >= 5 || q.n > 0)); $('pKidsT').hidden = !kids.length;
  $('pKids').replaceChildren(...kids.map(q => { const b = el('button', 'step'), t = el('span'); t.append(el('b', '', q.name), el('span', 'dim', `${differ(s.ref, q.ref)}。${q.n ? `活着 ${q.n} 只` : '已灭绝'}`)); b.append(face(q.ref), t); b.onclick = () => spec(q.id); return b; }));
  const ev = s.par ? world.log.filter(l => (l.kind === 'you' || l.kind === 'rule' || l.kind === 'doom') && l.t < s.born && l.t > s.born - YEAR) : []; $('pWhyT').hidden = !ev.length; $('pWhy').replaceChildren(...ev.slice(-4).map(l => el('p', l.kind === 'doom' ? '' : 'mine', l.text)));
}
$('pRe').onclick = () => { $('pForm').hidden = false; $('pNew').value = $('pName').textContent; $('pNew').focus(); $('pNew').select(); };
$('pForm').onsubmit = e => {
  e.preventDefault(); const s = world.species.get(specId), n = $('pNew').value.replace(/[<>&"'`]/g, '').trim().slice(0, 8); if (!s || !n) return;
  const old = s.name; s.name = n; for (const l of world.log) l.text = l.text.split(old).join(n); for (const p of world.pages) { for (const v of p.ev) v.text = v.text.split(old).join(n); if (p.text) p.text = p.text.split(old).join(n); }
  spec(s.id); atlasKey = ''; atlas(); if (!$('all').hidden) { drawn = 0; $('logs').replaceChildren(); logs(); } if (!$('card').hidden) { chainFor = 0; card(); }
};
$('bSpec').onclick = () => { if (lastSel) spec(lastSel.sp); };
/* 下载一张复古图鉴图版：高清 PNG，含完整物种图与分类信息 */
$('pDown').onclick = () => {
  const s = world.species.get(specId); if (!s) return;
  const cv = document.createElement('canvas'); cv.width = 1400; cv.height = 1050; const c = cv.getContext('2d');
  c.fillStyle = '#f4efe0'; c.fillRect(0, 0, 1400, 1050);
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(120,100,70,${Math.random() * .07})`; c.fillRect(Math.random() * 1400, Math.random() * 1050, 2, 2); }
  c.strokeStyle = '#5a4a32'; c.lineWidth = 3; c.strokeRect(36, 36, 1328, 978);
  c.lineWidth = 1; c.strokeRect(52, 52, 1296, 946);
  c.fillStyle = '#3a3226'; c.textAlign = 'center';
  c.font = '600 34px "Noto Serif SC", serif'; c.fillText('人 工 生 命 世 界 · 自 然 图 鉴', 700, 118);
  c.font = '24px "Noto Serif SC", serif'; c.fillStyle = '#6d5f45';
  c.fillText(`${world.seed.toString(36).toUpperCase()} 号世界 · ${BIOMES[world.biome] ? BIOMES[world.biome].name : ''} · ${world.age ? AGES[world.age.cur].name + '时代' : ''} · 第 ${Math.floor(world.t / YEAR) + 1} 年`, 700, 162);
  const pic = document.createElement('canvas'); pic.style.width = '1100px'; pic.style.height = '560px';
  Object.defineProperty(pic, 'clientWidth', { value: 1100 }); Object.defineProperty(pic, 'clientHeight', { value: 560 });
  Body.portrait(pic, s.ref, 1);
  c.drawImage(pic, 150, 190, 1100, 560);
  c.fillStyle = '#2c2619'; c.font = '600 76px "Noto Serif SC", serif'; c.fillText(s.name, 700, 845);
  c.font = '30px "Noto Serif SC", serif'; c.fillStyle = '#5a4a32';
  c.fillText(`${genusName(s)}${morphList(s).length > 1 ? ' · 变体 ' + morphList(s).join('、') : ''} · ${s.n ? '活着 ' + s.n + ' 只' : '已灭绝'} · 最多时 ${s.peak} 只`, 700, 900);
  c.font = '26px "Noto Serif SC", serif'; c.fillStyle = '#6d5f45';
  const rows = describe({ g: s.ref, p: phenotype(s.ref) }).map(r => r.join('：')).join('　');
  c.fillText(rows.slice(0, 46), 700, 950);
  c.save(); c.translate(1240, 920); c.rotate(-.12); c.strokeStyle = '#9a3f42'; c.lineWidth = 3;
  c.beginPath(); c.arc(0, 0, 52, 0, 7); c.stroke(); c.fillStyle = '#9a3f42'; c.font = '600 30px "Noto Serif SC", serif';
  c.fillText('图鉴', 0, -2); c.font = '20px serif'; c.fillText('No.' + s.id, 0, 28); c.restore();
  cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${s.name}-图鉴.png`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
};
let atlasKey = '', atlasTree = true, atlasAll = false, treeGenus = -1, treeScale = 0; // -1=按属总览，0=全部展开，>0=只看这个属；treeScale 0=适配全貌
const MORPH = ['黛蓝型', '苔绿型', '鸢紫型', '莓紫型', '朱赤型', '锈铜型', '沙蜡型', '灰霜型'];
const genusName = s => { const gn = world.genera && world.genera.get(s.genus); return gn ? gn.name : ''; };
const morphList = s => Object.entries(s.morphs || {}).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => MORPH[k]);
function atlas() {
  if ($('atlas').hidden) return; const every = [...world.species.values()].filter(s => s.n > 0 || s.peak >= 5), show = new Set();
  for (const s of every) if (atlasAll || (s.n > 0 && (s.peak >= 3))) for (const q of atlasTree ? linesOf(s) : [s]) show.add(q);
  const key = [atlasTree, atlasAll, ...[...show].map(s => s.id + (s.n ? '' : 'x'))].join(); for (const e of document.querySelectorAll('[data-n]')) { const s = world.species.get(+e.dataset.n); if (s && s.n) e.textContent = `活着 ${s.n} 只`; } if (key === atlasKey) return; atlasKey = key;
  $('aTree').setAttribute('aria-pressed', atlasTree); $('aList').setAttribute('aria-pressed', !atlasTree); $('aAll').checked = atlasAll; const live = every.filter(s => s.n > 0).length;
  const generaN = new Set(every.filter(s => s.n > 0).map(s => s.genus)).size;
  $('aSay').textContent = atlasTree ? `从左往右，左边变成了右边。${atlasAll ? '淡的已经灭绝。' : '这里是还活着的种和它们的祖先。'}点一个看它的介绍。` : `活着 ${generaN} 个属、${live} 个种${atlasAll ? `，灭绝 ${every.length - live} 种` : ''}。同属的种基因相近，点开属看底下的种和变体。`;
  const node = (s, note) => { const b = el('button', 'node' + (s.n ? '' : ' gone')), t = el('span'), n = el('span', 'dim', s.n ? `活着 ${s.n} 只` : `${yearOf(s.died || s.born)}灭绝`); if (s.n) n.dataset.n = s.id; t.append(el('b', '', s.name), n); if (note) t.append(el('span', 'dim', note)); b.append(face(s.ref), t); b.onclick = () => spec(s.id); return b; };
  const box = $('aBody'), keepX = box.scrollLeft; box.className = atlasTree ? 'tree' : 'list';
  $('treeBar').style.display = atlasTree ? '' : 'none';
  if (atlasTree && treeGenus === -1) { // 默认按属折叠：一页看全所有属，点箭头展开后代
    const byG = new Map(); for (const s of show) { if (!byG.has(s.genus)) byG.set(s.genus, []); byG.get(s.genus).push(s); }
    const groups = [...byG.entries()].map(([gid, list]) => ({ gid, list, alive: list.reduce((a, s) => a + s.n, 0), live: list.filter(s => s.n > 0).length })).sort((a, b) => (b.live > 0) - (a.live > 0) || b.alive - a.alive);
    $('aSay').textContent = `生命树按属折叠：${groups.length} 个属。点一个属，展开它的后代；也可以一键全部展开。`;
    box.replaceChildren(...groups.map(gr => { const rep0 = gr.list.find(s => s.n > 0) || gr.list[0];
      const b = el('button', 'genusCard'), t = el('span');
      t.append(el('b', '', genusName(rep0) || '未归属'), el('span', 'dim', ` ${gr.live} 个种活着 · 共 ${gr.alive} 只 · 一共 ${gr.list.length} 个种`));
      b.append(face(rep0.ref), t, el('span', 'arrow', '›'));
      b.onclick = () => { treeGenus = gr.gid; treeScale = 0; atlasKey = ''; atlas(); };
      return b; }));
    return;
  }
  if (atlasTree && treeGenus > 0) for (const s of [...show]) if (s.genus !== treeGenus) show.delete(s);
  if (!atlasTree) { box.style.height = ''; box.className = 'genera';
    const byG = new Map(); for (const s of show) { if (!byG.has(s.genus)) byG.set(s.genus, []); byG.get(s.genus).push(s); }
    const groups = [...byG.entries()].map(([gid, list]) => ({ gid, list: list.sort((a, b) => (b.n > 0) - (a.n > 0) || b.n - a.n), alive: list.reduce((a, s) => a + s.n, 0), live: list.filter(s => s.n > 0).length }))
      .sort((a, b) => (b.live > 0) - (a.live > 0) || b.alive - a.alive);
    box.replaceChildren(...groups.map(gr => {
      const det = el('details', 'genus'); if (gr.live && groups.indexOf(gr) < 6) det.open = true;
      const rep0 = gr.list.find(s => s.n > 0) || gr.list[0];
      const sum = el('summary'); sum.append(face(rep0.ref), el('b', '', genusName(rep0) || '未归属'), el('span', 'dim', ` ${gr.live} 个种活着 · 共 ${gr.alive} 只${gr.list.length > gr.live ? ` · 灭绝 ${gr.list.length - gr.live} 种` : ''}`));
      const inner = el('div', 'list');
      inner.replaceChildren(...gr.list.map(s => { const mo = morphList(s); return node(s, mo.length > 1 ? '变体：' + mo.join('、') : ''); }));
      det.append(sum, inner); return det;
    })); return; }
  // 每个种一格：同一列离祖先一样远，父母摆在孩子们中间
  const kids = new Map(), roots = [], pos = new Map(), CW2 = innerWidth < 640 ? 196 : 236, RH = 146; for (const s of [...show].sort((a, b) => a.born - b.born)) { const p = upOf(s); if (p && show.has(p)) kids.set(p, [...(kids.get(p) || []), s]); else roots.push(s); }
  let row = 0, deep = 0; const put = (s, d) => { deep = Math.max(deep, d); const k = kids.get(s); if (!k) { pos.set(s, [d, row++]); return; } k.forEach(q => put(q, d + 1)); pos.set(s, [d, (pos.get(k[0])[1] + pos.get(k[k.length - 1])[1]) / 2]); }; roots.forEach(s => put(s, 0));
  const w = (deep + 1) * CW2, h = row * RH, NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), wrap = el('div', 'canopy'), num = s => 1 + (kids.get(s) || []).reduce((a, q) => a + num(q), 0); svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('aria-hidden', 'true'); wrap.style.width = w + 'px'; wrap.style.height = h + 'px'; wrap.append(svg);
  for (const [p, list] of kids) for (const s of list) { const a = pos.get(p), b = pos.get(s), x0 = a[0] * CW2 + 104, y0 = a[1] * RH + 36, x1 = b[0] * CW2 - 2, y1 = b[1] * RH + 36, r = Body.rng(s.id * 31 + 5); for (let i = 0; i < 3; i++) { const e = document.createElementNS(NS, 'path'), j = () => (r() - .5) * 9; e.setAttribute('d', `M${x0} ${y0 + j() * .5}C${x0 + 50 + j()} ${y0 + j()} ${x1 - 62 + j()} ${y1 + j()} ${x1} ${y1 + j() * .3}`); e.setAttribute('stroke', i ? '#1b1b1c' : s.col ||= Body.color(s.ref)); e.setAttribute('stroke-width', i ? .5 + r() * .5 : Math.min(7, 1.6 + Math.sqrt(num(s)))); e.setAttribute('fill', 'none'); e.setAttribute('stroke-linecap', 'round'); e.setAttribute('opacity', s.n || num(s) > 1 ? 1 : .35); svg.append(e); } }
  for (const [s, [d, y]] of pos) { const p = upOf(s), b = node(s, p && show.has(p) ? differ(p.ref, s.ref, 2) : '最早的祖先'); b.style.left = d * CW2 + 'px'; b.style.top = y * RH + 'px'; b.style.width = CW2 - 30 + 'px'; wrap.append(b); }
  const fit = Math.min(1, (box.clientWidth - 8) / w, Math.max(.18, (box.clientHeight - 8) / Math.max(1, h)));
  const sc = treeScale || fit;
  const view2 = el('div', 'treeView'); view2.style.width = Math.ceil(w * sc) + 'px'; view2.style.height = Math.ceil(h * sc) + 'px';
  wrap.style.transform = `scale(${sc})`; wrap.style.transformOrigin = '0 0';
  view2.append(wrap); box.replaceChildren(view2);
  box.scrollLeft = treeScale ? keepX : 0; box.scrollTop = treeScale ? box.scrollTop : 0;
}
$('bAtlas').onclick = () => { if (!$('atlas').hidden) { open(''); return; } open('atlas'); atlasKey = ''; atlas(); };
$('aTree').onclick = () => { atlasTree = true; atlas(); };
$('tGenus').onclick = () => { treeGenus = -1; treeScale = 0; atlasKey = ''; atlas(); };
$('tAll').onclick = () => { treeGenus = 0; treeScale = 0; atlasKey = ''; atlas(); };
$('tFit').onclick = () => { treeScale = 0; atlasKey = ''; atlas(); };
$('tIn').onclick = () => { treeScale = Math.min(1.6, (treeScale || .3) * 1.35); atlasKey = ''; atlas(); };
$('tOut').onclick = () => { treeScale = Math.max(.08, (treeScale || .3) / 1.35); atlasKey = ''; atlas(); };
$('aBody').addEventListener('wheel', e => { if (!atlasTree || treeGenus === -1 || !e.ctrlKey) return; e.preventDefault(); treeScale = clamp((treeScale || .3) * Math.exp(-e.deltaY * .002), .08, 1.6); atlasKey = ''; atlas(); }, { passive: false });
{ let pinchD = 0; const pts = new Map();
  $('aBody').addEventListener('pointerdown', e => pts.set(e.pointerId, [e.clientX, e.clientY]));
  $('aBody').addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2 && atlasTree && treeGenus !== -1) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinchD) { treeScale = clamp((treeScale || .3) * d / pinchD, .08, 1.6); atlasKey = ''; atlas(); } pinchD = d; } });
  const up2 = e => { pts.delete(e.pointerId); if (pts.size < 2) pinchD = 0; };
  $('aBody').addEventListener('pointerup', up2); $('aBody').addEventListener('pointercancel', up2); } $('aList').onclick = () => { atlasTree = false; atlas(); }; $('aAll').onchange = e => { atlasAll = e.target.checked; atlas(); };

/* ---------- 规则面板 ---------- */
let ruleTimer = 0;
function changed(msg) { rules = world.rules; store.set('alife-rules', rules); clearTimeout(ruleTimer); ruleTimer = setTimeout(() => { world.say(msg, 0, 'rule'); text(); drawRiver(); }, 700); }
function panel() {
  const R = world.rules, opt = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('');
  $('lines').innerHTML = R.lines.map((l, i) => `<div class="say${l.on ? '' : ' off'}"><span>当</span><select id="w${i}" aria-label="什么时候">${opt(whenT, l.when)}</select><span>就</span><select id="t${i}" aria-label="会怎样">${opt(thenT, l.then)}</select><button id="x${i}" aria-label="删掉这条">删</button><span class="dim hit" id="n${i}"></span></div>`).join('');
  R.lines.forEach((l, i) => { const say = () => changed(`你定了一条：当${whenT[l.when]}，就${thenT[l.then]}`); $('w' + i).onchange = e => { l.when = e.target.value; l.hits = 0; say(); }; $('t' + i).onchange = e => { l.then = e.target.value; l.hits = 0; say(); }; $('x' + i).onclick = () => { R.lines.splice(i, 1); panel(); changed(`你取消了一条：当${whenT[l.when]}，就${thenT[l.then]}`); }; });
  $('bAdd').hidden = R.lines.length >= 8;
  $('odds').innerHTML = Object.entries(oddT).map(([k, t]) => `<label class="odd"><input type="checkbox" id="o-${k}"${R.odd[k] ? ' checked' : ''}><span>${t}</span></label>`).join('');
  for (const k in ODD) $('o-' + k).onchange = e => { R.odd[k] = e.target.checked ? 1 : 0; changed(`你${R.odd[k] ? '打开' : '关掉'}了“${oddT[k].split('：')[0]}”`); };
  $('dials').innerHTML = Object.entries(dialT).map(([k, t]) => `<div class="dial"><label for="d-${k}">${t}</label><input type="range" id="d-${k}" min="0" max="4" step="0.1" value="${R.d[k]}"><output id="v-${k}">${R.d[k]}×</output></div>`).join('');
  for (const k in DIALS) $('d-' + k).oninput = e => { R.d[k] = +e.target.value; $('v-' + k).textContent = R.d[k] + '×'; changed(`你把“${dialT[k]}”调到 ${R.d[k]} 倍`); };
}
const any = a => a[Math.random() * a.length | 0];
$('bAdd').onclick = () => { const l = { when: 'bitten', then: 'split', on: 1 }; if (world.rules.lines.some(q => q.when === 'bitten')) { l.when = any(WHEN); l.then = any(THEN); } world.rules.lines.push(l); panel(); changed(`你定了一条：当${whenT[l.when]}，就${thenT[l.then]}`); };
$('bDice').onclick = () => { const safe = THEN.filter(t => t !== 'die' && t !== 'root'), ws = WHEN.slice().sort(() => Math.random() - .5); world.rules.lines = [0, 1, 2].map(i => ({ when: ws[i], then: any(safe), on: 1 })); panel(); changed('你换了三条规则：' + world.rules.lines.map(l => `${whenT[l.when]}就${thenT[l.then]}`).join('，')); };
$('bReset').onclick = () => { world.rules = World.rules(); panel(); changed('你把规则恢复了原样'); };
// 点到的不是动物：植物、尸体、地面也要说得出是什么
const eats = (g, q) => Math.exp(-((q.chem - g[G.gut]) ** 2) / .17) * Math.min(1, 1.25 * (1 - g[G.diet]));
function look(x, y) {
  let o = 0, d = 9; for (const p of world.plants) { const q = Math.hypot(p.x - x, p.y - y), u = Body.radius(p.max) * (.42 + .58 * Math.sqrt(p.e / p.max)); if (q < u + 5 && q / u < d) { d = q / u; o = p; } }
  let c = 0, e = 30; for (const p of world.corpses) { const q = Math.hypot(p.x - x, p.y - y); if (q < e) { e = q; c = p; } }
  const next = c ? { kind: 'dead', o: c, x: c.x, y: c.y } : o ? { kind: 'plant', o, x: o.x, y: o.y } : { kind: 'land', x: clamp(x, 0, W - 1), y: clamp(y, 0, H - 1) };
  open('thing'); thing = next; tell();
}
function tell() {
  if (!thing) return; const c = world.cell(thing.x, thing.y), T = world.T[c], M = world.M[c], L = world.Lt[c], o = thing.o;
  const deg = v => lvl(v, ['很冷', '偏冷', '不冷不热', '偏热', '很热']), hum = v => lvl(v, ['很旱', '偏旱', '不干不湿', '偏湿', '很湿']), land = `这块地${deg(T)}，${hum(M)}，${lvl(L, ['很暗', '偏暗', '亮度中等', '偏亮', '很亮'])}。`;
  const cv = $('tPic'); cv.hidden = thing.kind !== 'plant'; let name, say;
  if (thing.kind === 'plant') {
    const alive = world.plants.includes(o); name = Body.plantName(o);
    const who = [...world.species.values()].filter(s => s.n > 1).map(s => [s, eats(s.ref, o)]).filter(q => q[1] > .45).sort((a, b) => b[1] - a[1]).slice(0, 3).map(q => q[0].name);
    const fit = Math.exp(-((T - o.t) ** 2 + (M - o.w) ** 2) / .05);
    say = !alive ? '这一棵已经枯了。' : `${o.e < .12 ? '被啃得只剩根了，过一阵会再长。' : o.e > o.max * .6 ? '长得很满，快要撒种子。' : '正在长。'}颜色就是它的味道，${who.length ? `现在${who.join('、')}吃得惯` : '现在没有谁吃得惯'}。它喜欢${deg(o.t)}、${hum(o.w)}的地方，${fit > .6 ? '这里很合适' : fit > .25 ? '这里还行' : '这里不合适，长得慢'}。`;
    if (cv.o !== o) { cv.o = o; const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; cv.width = w * d; cv.height = h * d; const k = h * d / (2.4 * Body.radius(o.max) + 6), im = Body.plant(o, k), q = cv.getContext('2d'); q.drawImage(im, (cv.width - im.width) / 2, (cv.height - im.height) / 2); }
    $('tLand').textContent = land;
  } else if (thing.kind === 'dead') {
    const s = world.species.get(o.sp), left = world.corpses.includes(o); name = `${s ? s.name : ''}的尸体`; say = left ? `还剩 ${Math.max(1, Math.round(o.e / o.e0 * 100))}%。爱吃肉的会来吃，剩下的烂进土里，让旁边的植物长得更快。` : '已经烂光，进到土里了。'; $('tLand').textContent = land;
  } else {
    const like = [...world.species.values()].filter(s => s.n > 1).map(s => [s, Math.abs(s.ref[G.tOpt] - T) + Math.abs(s.ref[G.wOpt] - M)]).sort((a, b) => a[1] - b[1]), near = like.filter(q => q[1] < .3).slice(0, 3).map(q => q[0].name), bad = like.filter(q => q[1] > .55).slice(-3).map(q => q[0].name);
    name = world.blocked(thing.x, thing.y) ? '一条沟' : '一块地'; say = world.blocked(thing.x, thing.y) ? '虫过不去，植物的种子能飘过去。' : land + (near.length ? `${near.join('、')}待着舒服。` : '') + (bad.length ? `${bad.join('、')}在这儿会难受，待久了会死。` : '') + `土${lvl(world.N[c] / 1.2, ['很瘦，植物长不快', '一般', '很肥，植物长得快'])}。`; $('tLand').textContent = '想改这块地，用下面的加热、降温、弄湿、晒干。';
  }
  $('tName').textContent = name; $('tText').textContent = say;
}
function hits() { if (!$('rules').hidden) world.rules.lines.forEach((l, i) => { const e = $('n' + i); if (e) e.textContent = l.hits ? `已经发生 ${l.hits} 次` : '还没发生过'; }); }
// 现成的例子
const TRY = [['被咬就裂成两只', '越咬越多', { lines: [['bitten', 'split']] }], ['饿了就扎根，变成植物', '虫和草的界线没了', { lines: [['hungry', 'root']] }], ['碰到别的种，就变得像对方', '最后可能都长成一个样', { lines: [['stranger', 'copy']] }], ['吃谁像谁', '肉食的虫会变成拼起来的怪物', { odd: ['chimera'] }]];
$('tries').replaceChildren(...TRY.map(([a, b, r]) => { const e = document.createElement('button'), s = document.createElement('span'); e.className = 'try'; e.textContent = a; s.className = 'dim'; s.textContent = b; e.append(s); e.onclick = () => { if (r.lines) for (const [w, t] of r.lines) if (!world.rules.lines.some(l => l.when === w && l.then === t)) { world.rules.lines.unshift({ when: w, then: t, on: 1 }); world.rules.lines.length = Math.min(8, world.rules.lines.length); } if (r.odd) for (const k of r.odd) world.rules.odd[k] = 1; panel(); changed(`你定了一条：${a}`); $('rules').scrollTop = 0; }; return e; }));
$('kinds').replaceChildren(...Object.entries(DOOM).map(([k, d]) => { const e = document.createElement('button'), n = document.createElement('span'); e.className = 'try'; e.textContent = d.name; n.className = 'dim'; n.textContent = d.note; e.append(n); e.onclick = () => { if (world.doom(k, k === 'meteor' ? cam.x : undefined, cam.y)) { if (!speed) { speed = 1; bar(); } if (innerWidth < 640) open(''); text(); } }; return e; }));
let goneN = -1;
function dooms() {
  const E = world.event; if (E && E !== shownDoom) { shownDoom = E; grounded = -999; $('omen').hidden = false; $('omenT').textContent = DOOM[E.kind].name; $('omenS').textContent = `第 ${world.dooms} 次灭绝`; $('omen').classList.remove('go'); void $('omen').offsetWidth; $('omen').classList.add('go'); }
  $('dNow').textContent = E ? `${DOOM[E.kind].name}正在发生，还有 ${Math.max(1, Math.ceil((E.dur - world.t + E.t) / YEAR * 12))} 个月。` : world.dooms ? `已经经历过 ${world.dooms} 次。` : '还没有经历过。'; for (const b of $('kinds').children) b.disabled = !!E;
  if ($('ends').hidden) return; const L = [...world.species.values()].filter(s => s.n === 0 && s.peak >= 4).sort((a, b) => b.died - a.died); if (L.length === goneN) return; goneN = L.length; $('goneT').textContent = L.length ? `灭绝名录，${L.length} 个种` : '灭绝名录是空的';
  $('gone').replaceChildren(...L.slice(0, 60).map(s => { const f = document.createElement('button'), c = document.createElement('canvas'), t = document.createElement('span'), y = document.createElement('span'); c.gene = s.ref; c.gone = true; seen.observe(c); t.textContent = s.name; y.textContent = `第 ${(s.born / YEAR | 0) + 1} 年到第 ${(s.died / YEAR | 0) + 1} 年`; y.className = 'dim'; t.append(y); f.className = 'fig'; f.onclick = () => spec(s.id); f.append(c, t); return f; }));
}
let shownDoom = null;
$('bEnds').onclick = () => { goneN = -1; open($('ends').hidden ? 'ends' : ''); dooms(); };
$('bHelp').onclick = () => open($('help').hidden ? 'help' : '');
document.querySelectorAll('#chNav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#chNav button').forEach(q => q.setAttribute('aria-pressed', String(q === b)));
  document.querySelectorAll('.chapter').forEach(c => c.classList.toggle('on', c.dataset.ch === b.dataset.ch));
});
$('bFold').onclick = () => { const f = $('help').classList.toggle('folded'); $('bFold').textContent = f ? '▸ 展开' : '▾ 收起'; $('bFold').setAttribute('aria-expanded', String(!f)); };
$('bRules').onclick = () => { if ($('rules').hidden) { panel(); open('rules'); } else open(''); };
$('bLog').onclick = () => open($('all').hidden ? 'all' : ''); $('bFollow').onclick = () => { follow = !follow; if (follow && cam.z < 2) cam.z = 2; card(); };

/* ---------- 工具和速度 ---------- */
/* 底部功能区收起 → 全屏看世界 */
function setZen(on) { document.body.classList.toggle('zen', on); $('zenBar').hidden = !on; requestAnimationFrame(resize); }
$('bZen').onclick = () => setZen(true);
$('bUnzen').onclick = () => setZen(false);
addEventListener('keydown', e => { if (e.key === 'f' && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) setZen(!document.body.classList.contains('zen')); });
function bar() { 
  $('tools').innerHTML = TOOLS.map(([k, t]) => `<button data-k="${k}" aria-pressed="${k === tool}">${t}</button>`).join(''); $('speeds').innerHTML = SPEEDS.map(([k, t]) => `<button data-s="${k}" aria-pressed="${k === speed}">${t}</button>`).join('');
  document.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { tool = tool === b.dataset.k ? '' : b.dataset.k; cv.classList.toggle('paint', !!tool); if (!tool) brushAt = null; bar(); }); document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { speed = +b.dataset.s; bar(); });
}
addEventListener('keydown', e => { if (/INPUT|SELECT|BUTTON/.test(e.target.tagName)) return; if (e.key === ' ') { e.preventDefault(); speed = speed ? 0 : 1; bar(); } if (e.key === 'Escape') { tool = ''; brushAt = null; cv.classList.remove('paint'); open(''); bar(); } });

/* ---------- 手 ---------- */
const ptr = new Map(); let moved = 0, painted = 0, pinch = 0, lastDid = {};
const at = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
function zoomAt(p, k) { const [a, b] = toWorld(p.x, p.y); cam.z = clamp(cam.z * k, minZ(), 15); cam.x = a - (p.x - view.w / 2) / cam.z; cam.y = b - (p.y - view.h / 2) / cam.z; fixCam(); }
function dab(p) { const [x, y] = toWorld(p.x, p.y); world.brush(tool, x, y, 130, .035); painted++; }
let holding = 0;
cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch {} const p = at(e); ptr.set(e.pointerId, p); moved = 0; if (ptr.size === 1 && tool) { brushAt = p; holding = 1; dab(p); } if (ptr.size === 2) { holding = 0; const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
cv.addEventListener('pointermove', e => { const p = at(e), o = ptr.get(e.pointerId); if (tool) brushAt = p; if (!o) return; const mx = p.x - o.x, my = p.y - o.y; moved += Math.abs(mx) + Math.abs(my);
  if (ptr.size === 2) { ptr.set(e.pointerId, p); const [a, b] = [...ptr.values()], q = Math.hypot(a.x - b.x, a.y - b.y); zoomAt({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, q / (pinch || q)); pinch = q; cam.x -= mx / 2 / cam.z; cam.y -= my / 2 / cam.z; fixCam(); return; }
  if (tool) { if (tool === 'ditch' || tool === 'fill') { const n = Math.ceil(Math.hypot(mx, my) / 5); for (let i = 1; i <= n; i++) dab({ x: o.x + mx * i / n, y: o.y + my * i / n }); } } else if (moved > 5) { follow = false; cam.x -= mx / cam.z; cam.y -= my / cam.z; fixCam(); }
  ptr.set(e.pointerId, p); });
const up = e => { if (!ptr.has(e.pointerId)) return; const p = at(e), was = ptr.size; ptr.delete(e.pointerId); holding = 0;
  if (tool && painted) { painted = 0; if (!(lastDid[tool] > world.t - 600)) world.say(DID[tool], 0, 'you'); lastDid[tool] = world.t; text(); if (e.pointerType !== 'mouse') brushAt = null; }
  else if (!tool && was === 1 && moved < 8 && e.type === 'pointerup') { const [x, y] = toWorld(p.x, p.y); let b = 0, bd = 26 / cam.z + 8; for (const c of world.creatures) if (!c.dead) { const s = c.pts; let q = 1e9; if (s) for (let i = 0; i < 16; i += 2) q = Math.min(q, Math.hypot(s[i] - x, s[i + 1] - y)); if (q < bd) { bd = q; b = c; } } if (!b) { look(x, y); drawRiver(); return; } if (b) { open('card'); sel = b.id; lastSel = b; hiSp = 0; follow = false; card(); } else if (!$('card').hidden) open(''); drawRiver(); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { if (!holding) brushAt = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(at(e), Math.exp(-e.deltaY * .0016)); }, { passive: false });
river.addEventListener('click', e => { const y = e.clientY - river.getBoundingClientRect().top; let b = 0, bd = 12; for (const l of lanes) { const d = Math.abs(l.y - y); if (d < bd) { bd = d; b = l.s; } } if (!b || hiSp === b.id) { hiSp = 0; drawRiver(); return; }
  const c = world.creatures.find(c => !c.dead && c.sp === b.id); open('card'); if (c) { sel = c.id; lastSel = c; } else { sel = 0; lastSel = { id: -1, sp: b.id, g: b.ref, p: phenotype(b.ref), gen: '？', age: 0, kids: 0, kills: 0 }; } hiSp = b.id; card(); if (!c) facts($('cText'), [...describe(lastSel), ['结局', `一共出现过 ${b.total} 只，已经灭绝`]]); drawRiver(); });

/* ---------- 新世界、存档 ---------- */
function start(w) { world = w; ageKey = ''; applyAge(); plate = job = null; grounded = -999; drawn = 0; sel = 0; lastSel = null; chainFor = 0; hiSp = 0; follow = false; shownLog = 0; shownDoom = w.event; ditchKey = ''; $('wname').textContent = `${w.seed.toString(36).toUpperCase()} 号世界 · ${BIOMES[w.biome] ? BIOMES[w.biome].name : ''}`; shownFlash = w.flash; shownEpoch = -1; $('news').textContent = '点虫、植物或地面，看它是什么。'; if (world.log.length) shownLog = world.log[world.log.length - 1]; open(''); cam = { x: W / 2, y: H / 2, z: Math.max(minZ(), 1.12) }; fixCam(); text(); drawRiver(); }
const snap = () => { spCols(); return JSON.parse(JSON.stringify(world.save())); };
// 现在这个世界一直自动记着，下次打开接着活
function keep() { if (!ready || window.__paused) return; store.set('alife-last2', snap()); }
const fresh = () => new World(Math.random() * 2 ** 31 | 0, rules);
let jump = 0;
$('bSkip').onclick = () => { // 快进 10 代，边算边记
  if (jump) { jump = 0; return; } const w = world, to = w.pages[w.pages.length - 1].g + 10, t0 = w.t; jump = 1; $('bSkip').textContent = '停下';
  const go = () => { if (!jump || world !== w || w.pages[w.pages.length - 1].g >= to || w.t - t0 > 15 * YEAR) { jump = 0; $('bSkip').textContent = '快进 10 代'; logs(); drawRiver(); $('all').scrollTop = 1e9; return; } const s = performance.now(); while (performance.now() - s < 40) w.step(); setTimeout(go, 0); }; go(); };
$('bFirst').onclick = () => { $('all').scrollTop = $('all').scrollTop > 40 ? 0 : 1e9; };
// 自己存的档放在 IndexedDB 里；id 0 是换世界时自动留下的那一个
let base = null;
const vault = (mode, f) => new Promise((ok, no) => {
  const go = () => { const tx = base.transaction('saves', mode), q = f(tx.objectStore('saves')); tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => no(tx.error); };
  if (base) { try { go(); } catch (e) { base = null; no(e); } return; }
  const r = indexedDB.open('alife', 1); r.onupgradeneeded = () => r.result.createObjectStore('saves', { keyPath: 'id' }); r.onerror = r.onblocked = () => no(r.error);
  r.onsuccess = () => { base = r.result; base.onclose = base.onversionchange = () => { if (base) base.close(); base = null; }; try { go(); } catch (e) { no(e); } };
});
const pack = (id, name) => ({ id, name, at: Date.now(), year: Math.floor(world.t / YEAR) + 1, alive: world.creatures.filter(c => !c.dead).length, world: snap() });
const title = () => `${world.seed.toString(36).toUpperCase()} 号世界`;
const told = t => { $('sNote').textContent = t; };
const NOPE = '这个浏览器不让网页存东西（无痕模式会这样）。请用“存成文件”。';
// 换到另一个世界之前，先把现在这个留下
async function swap(w) { const old = pack(0, title()); start(w); rules = world.rules; keep(); try { await vault('readwrite', t => t.put(old)); return true; } catch { return false; } }
$('bNew').onclick = async () => { const n = title(), ok = await swap(fresh()); $('news').textContent = ok ? `${n}收进“存档”了，随时能回去。` : '新世界开始了。'; };
$('bSaves').onclick = () => { if (!$('saves').hidden) { open(''); return; } open('saves'); told(''); $('sName').value = ''; $('sName').placeholder = title(); shelf(); };
$('sForm').onsubmit = async e => { e.preventDefault(); const o = pack(Date.now(), $('sName').value.trim().slice(0, 30) || title()); try { await vault('readwrite', t => t.put(o)); $('sName').value = ''; $('sName').blur(); told(`存好了：${o.name}`); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch { told(NOPE); } shelf(); };
const stamp = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${p(d.getHours())}:${p(d.getMinutes())}`; };
async function shelf() {
  let all = []; try { all = await vault('readonly', t => t.getAll()); } catch { told(NOPE); }
  all.sort((a, b) => (a.id === 0) - (b.id === 0) || b.at - a.at); $('sNone').hidden = all.length > 0;
  $('sList').replaceChildren(...all.map(o => {
    const li = document.createElement('li'), h = document.createElement('h3'), p = document.createElement('p'), btn = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => f(b); return b; };
    h.textContent = o.id === 0 ? `上一个：${o.name}` : o.name; p.className = 'dim'; p.textContent = `第 ${o.year} 年，${o.alive} 只活着。${stamp(o.at)}${o.id === 0 ? '自动留下' : '存的'}`;
    li.append(h, p, btn('读回来', () => enter(o.world, o.name)), btn('存成文件', () => toFile(o)), btn('删掉', b => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '真的删掉？'; setTimeout(() => { delete b.dataset.sure; b.textContent = '删掉'; }, 4000); return; } vault('readwrite', t => t.delete(o.id)).then(shelf, () => told(NOPE)); }));
    return li;
  }));
}
// 文件可能是别人给的：去掉能混进网页的符号，先空跑几步，坏的不让进
const clean = v => typeof v === 'string' ? v.replace(/[<>&"'`]/g, '').slice(0, 20000) : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => /^[\w-]{1,40}$/.test(k) && k !== '__proto__').map(([k, x]) => [k, clean(x)])) : v;
function sound(o) {
  const like = new World(1), num = Number.isFinite;
  for (const k of ['T0', 'M0', 'L0', 'dT', 'dM', 'dL', 'N']) if (!Array.isArray(o[k]) || o[k].length !== like[k].length || !o[k].every(num)) throw Error(k);
  if (o.block.length !== like.block.length || !num(o.t) || !num(o.seed) || o.creatures.length > 5000 || o.plants.length > 9000) throw Error('size');
  for (const c of [...o.creatures, ...o.plants]) if (!num(c.x) || !num(c.y)) throw Error('place');
  for (const c of o.creatures) if (!num(c.a) || !num(c.e) || !Array.isArray(c.g) || !c.g.every(num) || !o.species.some(s => s.id === c.sp)) throw Error('creature');
  const w = World.load(JSON.parse(JSON.stringify(o))); for (let i = 0; i < 20; i++) w.step(); w.save(); return World.load(o);
}
async function enter(o, name) { let w; try { w = sound(o); } catch { told('这份存档读不出来，可能不完整。现在的世界没有动。'); return false; } await swap(w); $('news').textContent = `回到${name}了。刚才那个世界也留在“存档”里。`; return true; }
async function toFile(o) {
  const f = new File([JSON.stringify({ life: 1, name: o.name, at: o.at, world: o.world })], `${o.name.replace(/[\\/:*?"<>|\s]+/g, '-')}-第${o.year}年.json`, { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); told('文件给你了。'); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  told(/MicroMessenger/i.test(navigator.userAgent) ? '微信里存不了文件，请点右上角，用浏览器打开再存。' : `文件在“下载”里：${f.name}`);
}
$('sFile').onclick = () => toFile(pack(0, title()));
$('sPick').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let o = null; try { if (f.size < 2e7) o = clean(JSON.parse(await f.text())); } catch {} if (!o || !o.world) { told('这不是这个世界的存档文件。'); return; } enter(o.world, String(o.name || '那个世界').slice(0, 30)); };
setInterval(keep, 60000); addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

/* ---------- 时钟：藏到后台也继续活 ---------- */
let last = 0, acc = 0, hidAt = Date.now();
// 跟不上就自动降清晰度，再不行就隔一帧画一次
let sum = 0, cnt = 0, odd = false; quality = store.get('alife-q') ?? (matchMedia('(pointer:coarse)').matches || innerWidth < 700 ? 1 : 0);
function slow(ms) { if (ms > 400) return; sum += ms; if (++cnt < 60) return; const a = sum / cnt; sum = cnt = 0; if (a > 23 && quality < 2) { quality++; store.set('alife-q', quality); resize(); } }
function loop(now) {
  requestAnimationFrame(loop); if (window.__paused || view.w < 40 || view.h < 40) { last = now; hidAt = Date.now(); return; } const raw = now - last, dt = Math.min(50, raw); last = now; hidAt = Date.now(); if (holding && tool && brushAt && tool !== 'ditch' && tool !== 'fill') dab(brushAt);
  acc += dt * .06 * speed; const t0 = performance.now(); while (acc >= 1) { world.step(); acc--; if (performance.now() - t0 > 9) { acc = 0; break; } }
  slow(raw); if (quality > 1 && (odd = !odd) && raw < 40) return;
  render(); if (frame % 30 === 0) { text(); tell(); hits(); dooms(); } if (frame % (world.t < YEAR ? 120 : 480) === 0) drawRiver(); if (!$('card').hidden && frame % 2 === 0) { if (lastSel && lastSel.id > 0) card(); else if (lastSel) Body.portrait($('face'), lastSel.g, still ? 0 : frame * .06); }
}
setInterval(() => { if (window.__paused || !document.hidden || !ready || !speed) return; const n = Date.now(), owe = Math.min(36000, (n - hidAt) * .06 * speed); hidAt = n; const t0 = performance.now(); for (let i = 0; i < owe && performance.now() - t0 < 1500; i++) world.step(); }, 1000);

bar(); addEventListener('resize', resize);
function go(d) {
  textures(); Body.load(k => $('load').textContent = `正在孵化 ${Math.round(k * 100)}%`).then(() => { resize(); let w = null; const old = store.get('alife-last2'); if (old) try { w = World.load(old); } catch {} start(w || fresh()); if (w) { rules = w.rules; $('news').textContent = '接着上次的世界。'; } ready = true; $('load').hidden = true; if (!store.get('alife-manual-seen')) { store.set('alife-manual-seen', 1); open('help'); } new ResizeObserver(resize).observe($('stage')); requestAnimationFrame(t => { last = t; loop(t); }); },
    src => $('load').textContent = `没载到 ${src}，刷新再试`);
}
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => { keep(); return { resume: 1 }; }); if (hot && hot.ready) hot.ready(go); else go(hot && hot.data);
window.__life = { open(o) { start(World.load(o)); resize(); },  get world() { return world; }, set speed(v) { speed = v; bar(); }, get cam() { return cam; }, get quality() { return quality; }, zoom(x, y, z) { cam.x = x; cam.y = y; cam.z = z; fixCam(); } };
})();
