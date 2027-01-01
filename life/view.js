// 画面、工具、规则面板、谱系。生态规则在 sim.js，画法在 body.js，英文在 lang.js。
(function () {
'use strict';
const { World, phenotype, kindOf, KIND, G, W, H, CW, CH, BS, BW, BH, YEAR, ERAS, LANDS, MINOR, DIALS, ODD, WHEN, THEN, DOOM, clamp } = Life, { T } = Lang, $ = i => document.getElementById(i);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv = $('world'); let cx = cv.getContext('2d'); const river = $('tree'), rx = river.getContext('2d');
let world, speed = 1, tool = '', sel = 0, follow = false, hiSp = 0, cam = { x: W / 2, y: H / 2, z: 1 }, view = { w: 1, h: 1, d: 1 }, frame = 0, ready = false;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
let thing = null, rules = World.rules(store.get('alife-rules'));

const TOOLS = [['', '看'], ['hot', '加热'], ['cold', '降温'], ['wet', '弄湿'], ['dry', '晒干'], ['light', '照亮'], ['dark', '遮暗'], ['ditch', '挖沟'], ['fill', '填平']];
const DID = { hot: '你把一块地弄热了', cold: '你把一块地弄冷了', wet: '你把一块地弄湿了', dry: '你把一块地晒干了', light: '你照亮了一块地', dark: '你遮暗了一块地', ditch: '你挖了一条沟', fill: '你填平了沟' };
const SPEEDS = [[0, '停'], [1, '1 倍'], [4, '4 倍'], [16, '16 倍']];
const whenT = { hungry: '饿得快死', full: '吃撑了', old: '老了', bitten: '被咬', kin: '碰到同类', stranger: '碰到别的种', cold: '走到冷处', hot: '走到热处', dark: '走到暗处', light: '走到亮处', wet: '走到湿地', dry: '走到旱地', alone: '身边没有谁', crowded: '太挤', ridden: '背上趴着别人', ditch: '走到沟边' };
const thenT = { split: '裂成两只', grow: '变大', shrink: '变小', spikes: '长刺', legs: '多长腿', nolegs: '掉腿', eyes: '多长眼睛', skin: '换一张皮', jaw: '长大颚', plant: '拉出一棵植物', meat: '变得爱吃肉', grass: '变得爱吃草', copy: '变得像对方', fast: '疯跑', freeze: '僵住', root: '扎根变成植物', die: '有时会死' };
const oddT = { chimera: '吃谁像谁：咬死猎物的，身上长出猎物的样子', sprout: '尸体发芽：死过的地方长出新植物', cannibal: '同类相食：饿急了吃自己的种', swap: '碰一下就换：不同的种擦身而过，会换走一样东西', drift: '皮会流动：花纹一直变，颜色跟着光走', float: '沟挡不住：谁都能过沟' };
const dialT = { mut: '变异', split: '算新种的门槛', breed: '生得多快', life: '活多久', hunger: '饿得多快', grow: '植物长多快', hunt: '捕食冲动', climate: '气候多要命', season: '四季差别', crowd: '同类太多会病', rot: '尸体烂多快', pace: '走多快', doom: '大事来得多勤' };
const nm = s => s ? Lang.name(s.name) : '', styleAt = t => Body.style(world.era(Math.max(0, t))), join = a => a.join(Lang.en ? ', ' : '、');

/* ---------- 尺寸与镜头。电脑上缩到最小能看到整个世界，世界外面是雾；手机缩到最小是上下铺满，左右滑 ---------- */
const MAXZ = 14;
const coverZ = () => Math.max(view.w / W, view.h / H);
function minZ() { return view.w < 700 || view.w < view.h ? coverZ() : Math.min(view.w / W, view.h / H); }
function fixCam() { cam.z = clamp(cam.z, minZ(), MAXZ); const a = view.w / 2 / cam.z, b = view.h / 2 / cam.z; cam.x = a * 2 > W ? W / 2 : clamp(cam.x, a, W - a); cam.y = b * 2 > H ? H / 2 : clamp(cam.y, b, H - b); }
function resize() {
  const s = $('stage'); view = { w: s.clientWidth, h: s.clientHeight, d: [Math.min(2, devicePixelRatio || 1), Math.min(1.25, devicePixelRatio || 1), 1][quality] };
  if ((devicePixelRatio || 1) > 2 && view.w < 700) view.d = [2, 1.5, 1][quality];
  cv.width = view.w * view.d; cv.height = view.h * view.d; river.width = river.clientWidth * view.d; river.height = river.clientHeight * view.d;
  plate = spare = job = null; fixCam(); if (ready) { drawRiver(); }
}
const toWorld = (px, py) => [(px - view.w / 2) / cam.z + cam.x, (py - view.h / 2) / cam.z + cam.y];

/* ---------- 地面：颜色跟着冷热、干湿、明暗、肥瘦走；旱处开裂，湿处洇开，冷处结霜，热处起砂。时代换了，地也换 ---------- */
const mk = Body.canvas, GW = 1500, GH = 950, GS = GW / W, gnd = mk(GW, GH), gx = gnd.getContext('2d'), clim = mk(CW, CH), clx = clim.getContext('2d'), tmp = mk(GW, GH), tx = tmp.getContext('2d'), mask = mk(CW, CH), mx = mask.getContext('2d');
const layers = []; let grain = null;
function textures() {
  const r = Body.rng(77), L = () => { const c = mk(GW, GH), x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; return [c, x]; };
  { const [c, x] = L(), n = 30, m = 19, P = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([(i + (r() - .5) * .8) * GW / n, (j + (r() - .5) * .8) * GH / m]); // 裂纹
    const seg = (a, b, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); for (let k = 1; k < 5; k++) x.lineTo(a[0] + (b[0] - a[0]) * k / 5 + (r() - .5) * 7, a[1] + (b[1] - a[1]) * k / 5 + (r() - .5) * 7); x.lineTo(b[0], b[1]); x.stroke(); };
    x.strokeStyle = '#6d6254'; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P[j * (n + 1) + i]; if (r() < .8) seg(a, P[j * (n + 1) + i + 1], .3 + r() * .8); if (r() < .8) seg(a, P[(j + 1) * (n + 1) + i], .3 + r() * .8); if (r() < .3) seg(a, P[(j + 1) * (n + 1) + i + 1], .25 + r() * .3); }
    layers.push({ c, a: .34, f: i => clamp((.4 - world.M[i]) * 3.6) }); }
  { const [c, x] = L(); for (let i = 0; i < 150; i++) { const X = r() * GW, Y = r() * GH, R = 14 + r() * 60, n = 3 + r() * 4 | 0, p = r() * 6, q = r() * 6; for (let k = 0; k < 4; k++) { const f = 1 - k * .2; x.beginPath(); for (let a = 0; a <= 40; a++) { const t = a / 40 * 6.283, d = R * f * (.78 + .16 * Math.sin(t * n + p + k * .3) + .08 * Math.sin(t * (n + 3) + q)); x.lineTo(X + Math.cos(t) * d, Y + Math.sin(t) * d * .8); } x.closePath(); x.fillStyle = 'rgba(70,132,138,.06)'; x.fill(); x.strokeStyle = `rgba(74,124,132,${.26 - k * .05})`; x.lineWidth = .5; x.stroke(); } } // 洇开的一圈圈
    layers.push({ c, a: .7, f: i => clamp((world.M[i] - .52) * 3.2) }); }
  { const [c, x] = L(); x.strokeStyle = '#ffffff'; for (let i = 0; i < 1700; i++) { const X = r() * GW, Y = r() * GH, a = r() * 6.283, l = 4 + r() * 13; x.globalAlpha = .35 + r() * .6; x.lineWidth = .35 + r() * .6; x.beginPath(); for (let k = 0; k < 3; k++) { const b = a + k * 1.047; x.moveTo(X - Math.cos(b) * l * .5, Y - Math.sin(b) * l * .5); x.lineTo(X + Math.cos(b) * l * .5, Y + Math.sin(b) * l * .5); } x.stroke(); } // 霜
    layers.push({ c, a: .85, f: i => clamp((.4 - world.T[i]) * 3.6) }); }
  { const [c, x] = L(); for (let i = 0; i < 230; i++) { let X = r() * GW, Y = r() * GH; x.strokeStyle = '#8f7360'; x.globalAlpha = .12 + r() * .3; x.lineWidth = .4 + r() * .6; for (let k = 0; k < 3; k++) { x.beginPath(); for (let u = 0; u < 9; u++) x.lineTo(X + u * 8, Y + k * 4 + Math.sin(u * .8 + i) * 2.4); x.stroke(); } } x.globalAlpha = 1; // 风吹出的砂纹
    layers.push({ c, a: .7, f: i => clamp((world.T[i] - .6) * 3.4) }); }
  { const [c, x] = L(); for (let i = 0; i < 90; i++) { const X = r() * GW, Y = r() * GH, R = 40 + r() * 130, q = x.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, `rgba(255,255,255,${.12 + r() * .24})`); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(X - R, Y - R, R * 2, R * 2); } // 一团团白雾
    layers.push({ c, a: .75, all: S => 1 - S.gdark * .85 }); }
  { const [c, x] = L(), cols = ['#58e6dc', '#ff6fd0', '#a58cff', '#ffc861']; for (let i = 0; i < 150; i++) { let X = Math.round(r() * GW / 14) * 14, Y = Math.round(r() * GH / 14) * 14, a = (r() * 8 | 0) * .7854; x.strokeStyle = x.fillStyle = cols[r() * 4 | 0]; x.globalAlpha = .28 + r() * .4; x.lineWidth = .7; x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 5 + r() * 7; k++) { const l = 10 + r() * 34; X += Math.cos(a) * l; Y += Math.sin(a) * l; x.lineTo(X, Y); a += (r() < .5 ? -1 : 1) * .7854 * (r() < .7); } x.stroke(); x.beginPath(); x.arc(X, Y, 2.2, 0, 7); x.fill(); } // 赛博：地里的脉
    layers.push({ c, a: .75, all: S => S.own[3] }); }
  { const [c, x] = L(); for (let i = 0; i < 120; i++) { const X = r() * GW, Y = r() * GH, R = 5 + r() * 26; x.fillStyle = ['#f6c4d2', '#cfe6c4', '#fbe6b4', '#cdd4f2', '#c6eae4'][r() * 5 | 0]; x.globalAlpha = .16 + r() * .28; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); x.globalAlpha *= .8; x.fillStyle = '#fff'; x.beginPath(); x.arc(X - R * .2, Y - R * .2, R * .6, 0, 7); x.fill(); } // 马卡龙：糖霜一样的圆点
    layers.push({ c, a: .9, all: S => S.own[2] }); }
  { const [c, x] = L(); for (let i = 0; i < 70; i++) { const X = r() * GW, Y = r() * GH, R = 40 + r() * 120, h = r() * 360, p = r() * 6; for (let k = 0; k < 9; k++) { const f = 1 - k * .095; x.beginPath(); for (let a = 0; a <= 50; a++) { const t = a / 50 * 6.283, d = R * f * (.8 + .16 * Math.sin(t * 2 + p + k * .16) + .08 * Math.sin(t * 5 + p * 2)); x.lineTo(X + Math.cos(t) * d * 1.5, Y + Math.sin(t) * d * .72); } x.closePath(); x.strokeStyle = `hsla(${h + k * 38},72%,66%,.4)`; x.lineWidth = 2.6; x.stroke(); } } // 油彩：水面上的油花
    layers.push({ c, a: .85, all: S => S.own[4] }); }
  // 后来的六个时代：用到才画，用完就扔，省内存
  const late = (i, a, f) => layers.push({ a, all: S => S.own[i], make() { const q = L(); f(q[1], Body.rng(900 + i)); return q[0]; } }), blot = (x, r, X, Y, R, n = 3, k = .16) => { const p = r() * 6, q = r() * 6; x.beginPath(); for (let a = 0; a <= 60; a++) { const t = a / 60 * 6.283, d = R * (.8 + k * Math.sin(t * n + p) + k * .6 * Math.sin(t * (n * 2 + 1) + q)); x.lineTo(X + Math.cos(t) * d, Y + Math.sin(t) * d * .8); } x.closePath(); };
  late(5, .95, (x, r) => { for (let i = 0; i < 60; i++) { const X = r() * GW, Y = r() * GH, R = 50 + r() * 150, q = x.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, `rgba(60,170,190,${.1 + r() * .16})`); q.addColorStop(1, 'rgba(40,120,160,0)'); x.fillStyle = q; x.fillRect(X - R, Y - R, R * 2, R * 2); }   // 深海：水光的网，飘着会亮的点
    x.strokeStyle = '#8ae6e4'; for (let i = 0; i < 300; i++) { let X = r() * GW, Y = r() * GH, a = r() * 6.283, v = (r() - .5) * .5; x.globalAlpha = .05 + r() * .16; x.lineWidth = .5 + r() * 1.6; x.beginPath(); x.moveTo(X, Y); for (let k = 0, n = 6 + r() * 12; k < n; k++) { a += v * .5 + Math.sin(k * 1.1 + i) * .34; X += Math.cos(a) * 9; Y += Math.sin(a) * 7; x.lineTo(X, Y); } x.stroke(); } x.globalAlpha = 1;
    for (let i = 0; i < 520; i++) { const X = r() * GW, Y = r() * GH, e = .6 + r() * r() * 2.6, c = ['120,255,230', '120,200,255', '220,160,255', '255,220,140'][r() * 4 | 0], q = x.createRadialGradient(X, Y, 0, X, Y, e * 5); q.addColorStop(0, `rgba(${c},.55)`); q.addColorStop(.2, `rgba(${c},.25)`); q.addColorStop(1, `rgba(${c},0)`); x.fillStyle = q; x.fillRect(X - e * 5, Y - e * 5, e * 10, e * 10); } });
  late(6, .9, (x, r) => { for (let i = 0; i < 46; i++) { const X = r() * GW, Y = r() * GH, R = 40 + r() * 130; for (let k = 0; k < 5; k++) { x.fillStyle = `rgba(52,58,62,${.018 + r() * .022})`; blot(x, r, X + (r() - .5) * R * .3, Y + (r() - .5) * R * .3, R * (1 - k * .15), 3 + (r() * 3 | 0), .2); x.fill(); } x.strokeStyle = 'rgba(52,58,62,.12)'; x.lineWidth = .6; blot(x, r, X, Y, R, 4, .2); x.stroke(); }   // 水墨：晕开的墨、飞白、几点朱红
    for (let i = 0; i < 36; i++) { let X = r() * GW, Y = r() * GH, a = r() * 6.283, v = (r() - .5) * .1; const n = 26 + r() * 40 | 0, w = 3 + r() * 9; for (let h = 0; h < 14; h++) { const o = (h / 13 - .5) * w; if (r() < .25) continue; let px = X - Math.sin(a) * o, py = Y + Math.cos(a) * o, b = a; x.strokeStyle = `rgba(34,38,42,${.05 + r() * .16})`; x.lineWidth = .3 + r() * .8; x.beginPath(); x.moveTo(px, py); const e = n * (.6 + r() * .4); for (let k = 0; k < e; k++) { b += v; px += Math.cos(b) * 5; py += Math.sin(b) * 5; x.lineTo(px, py); } x.stroke(); } }
    for (let i = 0; i < 260; i++) { x.fillStyle = i % 9 ? `rgba(34,38,42,${.1 + r() * .3})` : 'rgba(186,58,40,.5)'; x.beginPath(); x.ellipse(r() * GW, r() * GH, .5 + r() * r() * 4, .4 + r() * r() * 3, r() * 3, 0, 7); x.fill(); } });
  late(7, .85, (x, r) => { for (let i = 0; i < 70; i++) { const X = r() * GW, Y = r() * GH, R = 30 + r() * 110, q = x.createRadialGradient(X, Y, R * .2, X, Y, R); q.addColorStop(0, `rgba(150,196,206,${.12 + r() * .2})`); q.addColorStop(1, 'rgba(190,220,222,0)'); x.fillStyle = q; x.fillRect(X - R, Y - R, R * 2, R * 2); }   // 青瓷：冰裂的釉，底下是青花的卷草
    const curl = (X, Y, a, l, z, d) => { let px = X, py = Y, b = a; x.lineWidth = Math.max(.6, l * .035); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 34; k++) { b += z * (.03 + k * k * .00042); px += Math.cos(b) * l / 20; py += Math.sin(b) * l / 20; x.lineTo(px, py); if (d && k % 8 === 5) { x.stroke(); curl(px, py, b - z * .9, l * .42, -z, 0); for (const s of [-1, 1]) { x.save(); x.translate(px, py); x.rotate(b + s * 1.1); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * .06, -l * .05, l * .15, -l * .05, l * .2, 0); x.bezierCurveTo(l * .15, l * .05, l * .06, l * .05, 0, 0); x.globalAlpha *= .6; x.fill(); x.restore(); } x.lineWidth = Math.max(.6, l * .035); x.beginPath(); x.moveTo(px, py); } } x.stroke(); };
    x.strokeStyle = x.fillStyle = '#3f6cb4'; x.globalAlpha = .26; for (let i = 0; i < 44; i++) curl(r() * GW, r() * GH, r() * 6.283, 60 + r() * 80, r() < .5 ? 1 : -1, 1); x.globalAlpha = 1;
    const n = 26, m = 17, P = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([(i + (r() - .5) * .95) * GW / n, (j + (r() - .5) * .95) * GH / m]); x.strokeStyle = 'rgba(92,120,134,.4)'; const seg = (a, b) => { x.lineWidth = .3 + r() * .6; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo((a[0] + b[0]) / 2 + (r() - .5) * 12, (a[1] + b[1]) / 2 + (r() - .5) * 12, b[0], b[1]); x.stroke(); }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P[j * (n + 1) + i], b = P[j * (n + 1) + i + 1], c = P[(j + 1) * (n + 1) + i], d = P[(j + 1) * (n + 1) + i + 1]; seg(a, b); seg(a, c); if (r() < .6) seg(a, d); if (r() < .3) seg([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2]); } });
  late(8, .9, (x, r) => { const grow = (X, Y, a, l, w) => { const n = 7; x.lineWidth = w; x.beginPath(); x.moveTo(X, Y); const t = []; for (let k = 0; k < n; k++) { a += (r() - .5) * .7; X += Math.cos(a) * l / n; Y += Math.sin(a) * l / n; x.lineTo(X, Y); if (r() < .4) t.push([X, Y, a + (r() < .5 ? -1 : 1) * (.5 + r() * .6)]); } x.stroke(); if (l > 16) for (const q of t) grow(q[0], q[1], q[2], l * .62, w * .66); x.fillRect(X - w, Y - w, w * 2, w * 2); };   // 菌境：菌丝的网，一圈圈的菌环，飘着孢子
    for (let i = 0; i < 44; i++) { const X = r() * GW, Y = r() * GH, c = ['#f2d9c2', '#e8b694', '#cfc0e0'][r() * 3 | 0]; x.strokeStyle = x.fillStyle = c; x.globalAlpha = .2 + r() * .22; for (let k = 0, n = 4 + r() * 4; k < n; k++) grow(X, Y, r() * 6.283, 50 + r() * 80, 1.3); }
    for (let i = 0; i < 26; i++) { const X = r() * GW, Y = r() * GH, R = 20 + r() * 56; for (let k = 0; k < 4; k++) { x.globalAlpha = .1 + .07 * k; x.strokeStyle = ['#ffc79a', '#f4a58c', '#e6d2f0'][k % 3]; x.lineWidth = 2.4 - k * .5; blot(x, r, X, Y, R * (1 - k * .18), 5, .05); x.stroke(); } }
    for (let i = 0; i < 700; i++) { x.globalAlpha = .2 + r() * .5; x.fillStyle = ['#ffd9a8', '#ff9f7a', '#f7eee0'][r() * 3 | 0]; x.beginPath(); x.arc(r() * GW, r() * GH, .5 + r() * r() * 2.2, 0, 7); x.fill(); } });
  late(9, .85, (x, r) => { for (let i = 0; i < 38; i++) { const y0 = r() * GH, h = 20 + r() * 50, p = r() * 6, A = 16 + r() * 34; for (let k = 0; k < 7; k++) { x.strokeStyle = `rgba(${k % 2 ? '255,226,150' : '150,78,20'},${.07 + r() * .09})`; x.lineWidth = 1 + r() * 7; x.beginPath(); for (let X = -10; X <= GW + 10; X += 18) x.lineTo(X, y0 + k * h / 7 + Math.sin(X * .006 + p + k * .09) * A + Math.sin(X * .017 + p * 2) * A * .3); x.stroke(); } }   // 琥珀：一层层树脂，封着气泡和碎叶
    for (let i = 0; i < 240; i++) { const X = r() * GW, Y = r() * GH, e = 1 + r() * r() * 11; x.strokeStyle = 'rgba(120,58,14,.35)'; x.lineWidth = .6; x.fillStyle = 'rgba(255,240,190,.2)'; x.beginPath(); x.arc(X, Y, e, 0, 7); x.fill(); x.stroke(); x.fillStyle = 'rgba(255,255,240,.6)'; x.beginPath(); x.arc(X - e * .35, Y - e * .35, e * .2, 0, 7); x.fill(); }
    for (let i = 0; i < 130; i++) { x.save(); x.translate(r() * GW, r() * GH); x.rotate(r() * 6.283); const l = 4 + r() * 12; x.fillStyle = `rgba(96,46,14,${.14 + r() * .24})`; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(0, -l * .5, l, 0); x.quadraticCurveTo(0, l * .5, -l, 0); x.fill(); x.strokeStyle = 'rgba(255,220,150,.3)'; x.lineWidth = .4; x.beginPath(); x.moveTo(-l, 0); x.lineTo(l, 0); x.stroke(); x.restore(); } });
  late(10, .95, (x, r) => { for (let i = 0; i < 9; i++) { const y0 = (i + r()) * GH / 9, p = r() * 6, A = 40 + r() * 60, c = [['90,255,190', '120,160,255'], ['150,255,170', '200,120,255'], ['90,220,255', '255,130,200']][i % 3], H2 = 70 + r() * 90; for (let X = 0; X < GW; X += 3) { const y = y0 + Math.sin(X * .0052 + p) * A + Math.sin(X * .014 + p * 2) * A * .3, h = H2 * (.55 + .45 * Math.sin(X * .03 + p * 3) * Math.sin(X * .011)), q = x.createLinearGradient(0, y - h, 0, y + 12); q.addColorStop(0, `rgba(${c[1]},0)`); q.addColorStop(.6, `rgba(${c[1]},.12)`); q.addColorStop(.94, `rgba(${c[0]},.34)`); q.addColorStop(1, `rgba(${c[0]},0)`); x.fillStyle = q; x.fillRect(X, y - h, 3.4, h + 12); } }   // 极光：映在冰上的光幕和星
    x.strokeStyle = 'rgba(220,240,255,.16)'; for (let i = 0; i < 60; i++) { let X = r() * GW, Y = r() * GH, a = r() * 6.283; x.lineWidth = .4 + r() * .8; x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 7; k++) { a += (r() - .5) * .9; X += Math.cos(a) * 26; Y += Math.sin(a) * 26; x.lineTo(X, Y); } x.stroke(); } for (let i = 0; i < 620; i++) { x.fillStyle = `rgba(240,250,255,${.25 + r() * .6})`; const e = .4 + r() * r() * 1.7; x.beginPath(); x.arc(r() * GW, r() * GH, e, 0, 7); x.fill(); } });
  const g = mk(512, 512), x = g.getContext('2d'); for (let i = 0; i < 4600; i++) { const X = r() * 512, Y = r() * 512, d = r(); x.fillStyle = d < .5 ? `rgba(70,74,78,${.03 + r() * .1})` : `rgba(255,255,255,${.14 + r() * .36})`; const e = .4 + r() * r() * 2; x.beginPath(); x.ellipse(X, Y, e * 1.4, e, r() * 3, 0, 7); x.fill(); } // 砂粒，放大也清楚
  x.strokeStyle = 'rgba(80,84,88,.1)'; x.lineWidth = .6; for (let i = 0; i < 90; i++) { const X = 20 + r() * 470, Y = 20 + r() * 470, a = r() * 6; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * 8, Y + Math.sin(a) * 8, X + Math.cos(a + .8) * 16, Y + Math.sin(a + .8) * 16); x.stroke(); }
  grain = g;
}
let look = null, gjob = -1;
// 一次只画一层，免得一帧里顿一下。n = 0 是底色
function groundStep(n) {
  if (n === 0) {
    look = Body.style(world.era()); const a = clx.createImageData(CW, CH), D = a.data, tone = world.char.tone || 0;
    for (let i = 0; i < CW * CH; i++) { const c = Body.soil(world.T[i], world.M[i], world.Lt[i], clamp(world.N[i] - .5, -.4, .7), look, tone); D[i * 4] = c[0]; D[i * 4 + 1] = c[1]; D[i * 4 + 2] = c[2]; D[i * 4 + 3] = 255; }
    clx.putImageData(a, 0, 0); gx.globalAlpha = 1; gx.imageSmoothingQuality = 'high'; gx.drawImage(clim, 0, 0, GW, GH); return true;
  }
  const y = layers[n - 1];
  if (y) { if (y.all) { const k = y.all(look); if (k <= .02 && y.make && y.c) { y.c.width = 1; y.c = null; } if (k > .02) { if (!y.c) y.c = y.make(); gx.globalAlpha = y.a * k; gx.drawImage(y.c, 0, 0); gx.globalAlpha = 1; } return true; }
    const e = mx.createImageData(CW, CH); let any = 0; for (let i = 0; i < CW * CH; i++) { const v = y.f(i); any = Math.max(any, v); e.data[i * 4 + 3] = v * 255; } if (any < .02) return true; mx.putImageData(e, 0, 0); tx.globalCompositeOperation = 'copy'; tx.drawImage(y.c, 0, 0); tx.globalCompositeOperation = 'destination-in'; tx.drawImage(mask, 0, 0, GW, GH); gx.globalAlpha = y.a; gx.drawImage(tmp, 0, 0); gx.globalAlpha = 1; return true; }
  for (const k of world.craters || []) { const x = k.x * GS, y = k.y * GS, f = clamp(1 - (world.t - k.t) / (YEAR * 16)); if (f <= 0) continue; const R = k.al ? 90 : 170, q = gx.createRadialGradient(x, y, 12, x, y, R); q.addColorStop(0, k.al ? `rgba(66,44,104,${.55 * f})` : `rgba(92,82,78,${.6 * f})`); q.addColorStop(.7, k.al ? `rgba(120,96,170,${.24 * f})` : `rgba(130,120,112,${.26 * f})`); q.addColorStop(1, 'rgba(120,110,120,0)'); gx.fillStyle = q; gx.beginPath(); gx.arc(x, y, R, 0, 7); gx.fill(); const r = Body.rng(k.t); gx.strokeStyle = k.al ? `rgba(150,240,220,${.7 * f})` : `rgba(70,60,58,${.45 * f})`; if (k.al) for (let j = 1; j < 5; j++) { gx.lineWidth = 1.2; gx.beginPath(); for (let i = 0; i <= 6; i++) gx.lineTo(x + Math.cos(i * 1.047 + j * .2) * j * 18, y + Math.sin(i * 1.047 + j * .2) * j * 18); gx.stroke(); } else for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = 36 + r() * 80, l = 10 + r() * 52; gx.lineWidth = .4 + r(); gx.beginPath(); gx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); gx.lineTo(x + Math.cos(a) * (d + l), y + Math.sin(a) * (d + l)); gx.stroke(); } }
  return false;
}
const ground = () => { let n = 0; while (groundStep(n)) n++; };

/* ---------- 沟：两岸和一道阴影 ---------- */
const DS = .5, ditch = mk(W * DS, H * DS), hx = ditch.getContext('2d'); let ditchKey = '', ditched = false;
function drawDitch() {
  const key = world.block.reduce((h, v, i) => v ? (h * 31 + i) | 0 : h, 7) + ':' + world.seed; if (key === ditchKey) return; ditchKey = key; ditched = world.block.includes(1);
  hx.setTransform(DS, 0, 0, DS, 0, 0); hx.clearRect(0, 0, W, H); if (!ditched) return; hx.lineCap = 'round'; const each = f => { for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (world.block[y * BW + x]) { let s = y * BW + x + 1; f((x + .5) * BS, (y + .5) * BS, () => (s = s * 16807 % 2147483647) / 2147483647); } };
  // 相邻的格子连成一条弯弯的缝，不是一颗颗珠子
  const J = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5, k = Math.sin(x * 269.5 + y * 183.3) * 43758.5; return [(x + .5) * BS + (h - Math.floor(h) - .5) * 11, (y + .5) * BS + (k - Math.floor(k) - .5) * 11]; }, on = (x, y) => x >= 0 && y >= 0 && x < BW && y < BH && world.block[y * BW + x];
  const web = new Path2D(); for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (on(x, y)) { const p = J(x, y); web.moveTo(p[0], p[1]); web.lineTo(p[0] + .1, p[1]); for (const [i, j] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (on(x + i, y + j)) { const q = J(x + i, y + j); web.moveTo(p[0], p[1]); web.quadraticCurveTo((p[0] + q[0]) / 2 + (p[1] - q[1]) * .14, (p[1] + q[1]) / 2 + (q[0] - p[0]) * .14, q[0], q[1]); } }
  hx.lineJoin = 'round'; for (const [col, w, d] of [['rgba(255,252,240,.55)', 33, -1], ['#cfd6cb', 27, 0], ['#9db0ad', 22, .6], ['#6f8c93', 17, 1.4], ['#4d6c7a', 14, 2]]) { hx.save(); hx.translate(d, d); hx.strokeStyle = col; hx.lineWidth = w; hx.stroke(web); hx.restore(); }
  hx.strokeStyle = '#2f3838'; hx.globalAlpha = .4; hx.lineWidth = .8; hx.beginPath(); each((x, y, r) => { for (let k = 0; k < 4; k++) { const a = r() * 6, l = 4 + r() * 6, ox = (r() - .5) * 18, oy = (r() - .5) * 18; hx.moveTo(x + ox, y + oy); hx.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); } }); hx.stroke(); hx.globalAlpha = 1;
}

/* ---------- 动物的脊线 ---------- */
let budget = 0;
function pose(c) {
  const p = c.p, sz = world.size(c), step = p.L * sz / 7; let s = c.pts; if (s && frame - c.seen > 6) s = null;
  const hxx = c.x + Math.cos(c.a) * p.L * sz * .3, hyy = c.y + Math.sin(c.a) * p.L * sz * .3;
  if (!s) { s = c.pts = c.pts || new Float32Array(16); for (let i = 0; i < 8; i++) { s[i * 2] = hxx - Math.cos(c.a) * step * i; s[i * 2 + 1] = hyy - Math.sin(c.a) * step * i; } if (c.ph < 1) c.ph = c.id % 60; }
  c.seen = frame; c.stiff = .3 + 3.2 * Math.max(0, Math.min(1, p.w / p.L) - .16); const mv = Math.hypot(hxx - s[0], hyy - s[1]); c.ph += Math.min(.6, mv * .22) + (p.st < 2 ? .035 : .012); s[0] = hxx; s[1] = hyy;
  for (let i = 1; i < 8; i++) { const j = i * 2; let ax = s[j - 2] - s[j], ay = s[j - 1] - s[j + 1];
    if (i > 1) { ax += (s[j - 4] - s[j - 2]) * c.stiff; ay += (s[j - 3] - s[j - 1]) * c.stiff; } // 不让它折太急
    const d = Math.hypot(ax, ay) || 1; s[j] = s[j - 2] - ax / d * step; s[j + 1] = s[j - 1] - ay / d * step; }
  return s;
}
const buf = new Float32Array(16);
function screen(c, wob) { const s = c.pts, z = cam.z; for (let i = 0; i < 8; i++) { let x = s[i * 2], y = s[i * 2 + 1]; if (wob && i) { const q = Math.min(7, i + 1) * 2, r = (i - 1) * 2, dx = s[q] - s[r], dy = s[q + 1] - s[r + 1], d = Math.hypot(dx, dy) || 1, w = Math.sin(c.ph * .9 - i * 1.1) * wob * i / 7; x -= dy / d * w; y += dx / d * w; } buf[i * 2] = (x - cam.x) * z + view.w / 2; buf[i * 2 + 1] = (y - cam.y) * z + view.h / 2; } return buf; }
// 出生时是哪个时代，就一直是那个时代的画法；所以一代一代慢慢换
const lookOf = c => c.look || (c.look = styleAt(world.t - c.age));
function spriteOf(c) {
  const need = Math.min(clamp(cam.z * view.d, 1.2, 9), Math.max(1.2, 1700 / c.p.L)); c.used = frame;
  if (!c.spr || c.sprRev !== c.rev || c.spr.k < need * .62) { if (c.spr && budget <= 0) return c.spr; budget--; c.spr = Body.sprite(c.g, need, false, lookOf(c)); c.sprRev = c.rev; }
  return c.spr;
}
function tinyOf(c) { const need = clamp(cam.z * view.d, .4, 1.6); if (!c.tiny || c.tinyRev !== c.rev || c.tiny.k < need * .7) { if (budget <= -14) return c.tiny; budget--; c.tiny = Body.tiny(c.g, need * 1.15, lookOf(c)); c.tinyRev = c.rev; } return c.tiny; }
// 人挑了时代：活着的也陆陆续续换上新样子，不用等下一代
function freshen() { const P = world.eras[world.eras.length - 1]; if (!P || frame % 2 || !world.creatures.length || world.t < P.t + YEAR * .25) return; if (P.b < 0 && world.t > P.t + YEAR * 1.5) return; const S = styleAt(world.t); for (let i = 0; i < 6; i++) { const c = world.creatures[(frame * 3 + i * 53) % world.creatures.length]; if (c && !c.dead && lookOf(c).key !== S.key) { c.look = S; c.spr = c.tiny = null; return; } } }
// 很久没看到的大图扔掉，手机内存才够
function sweep() { for (const c of world.creatures) { if (c.spr && frame - c.used > 240) c.spr = null; if (c.tiny && frame - (c.usedT || 0) > 900) c.tiny = null; } for (const p of world.corpses) if (p.bare && frame - (p.used || 0) > 900) p.bare = null; }

// 右边（手机是下面）开着面板时，把看的东西挪到露出来的那一块
function aside() { return $('card').hidden && $('thing').hidden ? [0, 0] : innerWidth < 640 ? [0, view.h * .35 / cam.z] : [Math.min(192, view.w * .3) / cam.z, 0]; }
let slide = null;
function reveal(x, y) { const [bx, by] = aside(), px = (x - cam.x) * cam.z + view.w / 2, py = (y - cam.y) * cam.z + view.h / 2; slide = (by ? py > view.h * .27 : px > view.w - 400) ? { x: by ? cam.x : x + bx, y: by ? y + by : cam.y, n: 40 } : null; }
/* ---------- 一帧 ---------- */
let brushAt = null;
/* 地面、沟、植物、旧尸体变得慢，画在一张底片上。底片在后面分几帧慢慢换新，画面不顿 */
let PAD = 1.3, plate = null, spare = null, job = null, lastJob = -99, grounded = -999, quality = 0;
function layer(p, z, d) {
  const w = Math.ceil(view.w * PAD * d), h = Math.ceil(view.h * PAD * d); p = p || { cv: mk(1, 1) }; if (p.cv.width !== w || p.cv.height !== h) { p.cv.width = w; p.cv.height = h; } p.x = cam.x; p.y = cam.y; p.z = z; p.d = d; p.w = view.w * PAD; p.h = view.h * PAD; return p;
}
// 地上的绒点、小芽：位置跟着世界编号走，长不长看这块地湿不湿、亮不亮
let fuzz = [], fuzzFor = null;
function fuzzOf() { if (fuzzFor === world.seed) return fuzz; fuzzFor = world.seed; const r = Body.rng(world.seed ^ 991); fuzz = []; for (let i = 0; i < 560; i++) { const x = r() * W, y = r() * H, ch = r(); for (let k = 0, n = 2 + r() * 7; k < n; k++) { const a = r() * 6.283, d = 95 * Math.sqrt(r()), X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d; if (X > 4 && Y > 4 && X < W - 4 && Y < H - 4) fuzz.push([X, Y, r() * 4 | 0, clamp(ch + (r() - .5) * .2, 0, .99), 7 + r() * r() * 19, r() * .42, world.cell(X, Y)]); } } return fuzz; }
// 世界外面：把地面照镜子一样接出去，再慢慢淡进雾里
function beyond(c, w, h, ox, oy, z) { const gw = W * z, gh = H * z; c.drawImage(gnd, ox, oy, gw, gh); const X = ox > .5 || ox + gw < w - .5, Y = oy > .5 || oy + gh < h - .5; for (const i of X ? [-1, 0, 1] : [0]) for (const j of Y ? [-1, 0, 1] : [0]) { if (!i && !j) continue; c.save(); c.translate(ox + (i ? (i > 0 ? 2 * gw : 0) : 0), oy + (j ? (j > 0 ? 2 * gh : 0) : 0)); c.scale(i ? -1 : 1, j ? -1 : 1); c.drawImage(gnd, 0, 0, gw, gh); c.restore(); } }
function haze(c, w, h, ox, oy, z) { const gw = W * z, gh = H * z, q = Body.soil(.5, .58, .72, .1, look, world.char.tone || 0).map(v => Math.round(v + (look.gdark > .4 ? -6 : 8))), col = a => `rgba(${q},${a})`, one = (x0, y0, x1, y1, X, Y, A, B) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, col(0)); g.addColorStop(.35, col(.3)); g.addColorStop(1, col(.84)); c.fillStyle = g; c.fillRect(X, Y, A, B); }, e = 60 * z;
  if (ox > 1) one(ox + e, 0, Math.min(0, ox - 200 * z), 0, 0, 0, ox + e, h); if (ox + gw < w - 1) one(ox + gw - e, 0, Math.max(w, ox + gw + 200 * z), 0, ox + gw - e, 0, w, h); if (oy > 1) one(0, oy + e, 0, Math.min(0, oy - 200 * z), 0, 0, w, oy + e); if (oy + gh < h - 1) one(0, oy + gh - e, 0, Math.max(h, oy + gh + 200 * z), 0, oy + gh - e, w, h); }
// 对面那边的植物接到外面来，这样世界不像被刀切断，也看不出是照镜子
function mirrored(list, L, ox, oy) { const z = L.z, l = -ox / z, t = -oy / z, r = (L.w - ox) / z, b = (L.h - oy) / z, o = []; if (l > -1 && t > -1 && r < W + 1 && b < H + 1) return list; for (const p of list) { o.push(p); const xs = [p.x], ys = [p.y]; if (p.x - W > l - 60) xs.push(p.x - W); if (p.x + W < r + 60) xs.push(p.x + W); if (p.y - H > t - 60) ys.push(p.y - H); if (p.y + H < b + 60) ys.push(p.y + H); for (const x of xs) for (const y of ys) if (x !== p.x || y !== p.y) o.push({ ...p, x, y, form: p.form }); } return o; }
function plates(fast) {
  if (!job) {
    const far = !plate || Math.abs(plate.z / cam.z - 1) > .01 || Math.hypot(plate.x - cam.x, plate.y - cam.y) * cam.z > 30;
    if (gjob >= 0) { gjob = groundStep(gjob) ? gjob + 1 : -1; if (gjob >= 0) return; grounded = frame; drawDitch(); }
    else if (!plate || grounded < 0) { ground(); drawDitch(); grounded = frame; }
    else if (frame - grounded > (fast ? 24 : 260)) { gjob = 0; return; }
    if (!far && frame - lastJob < (speed > 4 ? 45 : 90) && !fast) return;
    const L = layer(spare, cam.z, view.d), c = L.cv.getContext('2d'); spare = null; c.setTransform(L.d, 0, 0, L.d, 0, 0);
    const ox = L.w / 2 - L.x * L.z, oy = L.h / 2 - L.y * L.z; c.fillStyle = '#dbe6df'; c.fillRect(0, 0, L.w, L.h); c.imageSmoothingQuality = 'high'; beyond(c, L.w, L.h, ox, oy, L.z); c.imageSmoothingQuality = 'low'; { const p = c.createPattern(grain, 'repeat'), u = Math.max(.35, L.z * .55); p.setTransform(new DOMMatrix([u, 0, 0, u, ox % (512 * u), oy % (512 * u)])); c.globalAlpha = 1 - look.gdark * .6; c.fillStyle = p; c.fillRect(0, 0, L.w, L.h); c.globalAlpha = 1; } if (ditched) c.drawImage(ditch, ox, oy, W * L.z, H * L.z);
    job = { L, c, ox, oy, i: 0, S: look, fz: fuzzOf(), list: mirrored(world.plants, L, ox, oy).slice().sort((a, b) => a.max - b.max), dead: world.corpses.filter(q => q.age > 150) };
  }
  const { L, c, ox, oy, list, dead, fz, S } = job, t0 = performance.now(), z = L.z, nf = fz.length, all = nf + list.length * 2 + dead.length, max = plate ? 4 : 600;
  while (job.i < all && performance.now() - t0 < max) { for (let n = 0; n < 12 && job.i < all; n++) { let i = job.i++;
    if (i < nf) { const q = fz[i], x = q[0] * z + ox, y = q[1] * z + oy; if (x < -20 || y < -20 || x > L.w + 20 || y > L.h + 20) continue; const f = clamp((world.M[q[6]] * .9 + world.Lt[q[6]] * .4 + world.N[q[6]] * .2 - .62 - q[5]) * 4); if (f < .1) continue; const s = q[4] * z * (.6 + .4 * f); c.globalAlpha = .5 + .3 * f; c.drawImage(Body.sprout(q[2], q[3], S), x - s, y - s, 2 * s, 2 * s); c.globalAlpha = 1; continue; }
    i -= nf; const pl = i < list.length * 2, p = pl ? list[i % list.length] : dead[i - list.length * 2], x = p.x * z + ox, y = p.y * z + oy, m = 110 * z; if (x < -m || y < -m || x > L.w + m || y > L.h + m) continue;
    if (pl) { const R = Body.radius(p.max) * (.42 + .58 * Math.sqrt(clamp(p.e / p.max))), a = p.seed % 628 / 100;
      if (i < list.length) { for (let k = 0; k < 4; k++) { const b = a + k * 1.7, d = R * (1 + .32 * (p.seed >> k & 3)) * z, s = (5 + 2.6 * (p.seed >> k + 3 & 3)) * z; c.globalAlpha = .8; c.drawImage(Body.sprout((p.seed + k) % 4, clamp(p.chem + (k - 1.5) * .06, 0, .99), S), x + Math.cos(b) * d - s, y + Math.sin(b) * d - s, 2 * s, 2 * s); } c.globalAlpha = 1; continue; }
      const s = (R * 1.15 + 3) * z, im = Body.flora(p, s * L.d, S).cv, up = Body.formOf(p) === 9; if (up) c.drawImage(im, x - s, y - s, 2 * s, 2 * s); else { const ca = Math.cos(a) * L.d, sa = Math.sin(a) * L.d; c.setTransform(ca, sa, -sa, ca, x * L.d, y * L.d); c.drawImage(im, -s, -s, 2 * s, 2 * s); c.setTransform(L.d, 0, 0, L.d, 0, 0); } }
    else { const q = p.c; if (!q.pts) pose(q); if (!p.bare) p.bare = Body.sprite(p.g, clamp(z * L.d, 1, 3), true, lookOf(q)); p.used = frame; const b = place(q, z, ox, oy); c.globalAlpha = clamp(p.e / p.e0 * 1.6); Body.draw(c, p.g, q.p, p.bare, b, z * p.size, q.ph, { bare: 1, far: 1 }); c.globalAlpha = 1; } } }
  if (job.i >= all) { haze(c, L.w, L.h, ox, oy, z); spare = plate; plate = L; job = null; lastJob = frame; }
}
const flat = new Float32Array(16);
function place(c, z, ox, oy) { for (let i = 0; i < 16; i += 2) { flat[i] = c.pts[i] * z + ox; flat[i + 1] = c.pts[i + 1] * z + oy; } return flat; }
let rush = 0;
function render() {
  frame++; budget = rush || 4; freshen(); const { w, h, d } = view, z = cam.z; if (frame % 240 === 0) sweep();
  if (follow && sel) { const c = world.byId.get(sel); if (c) { const [bx, by] = aside(); cam.x += (c.x + bx - cam.x) * .08; cam.y += (c.y + by - cam.y) * .08; fixCam(); } }
  if (slide) { cam.x += (slide.x - cam.x) * .14; cam.y += (slide.y - cam.y) * .14; fixCam(); if (!--slide.n) slide = null; } if (plate && plate.w * z / plate.z < w * .62) { spare = plate; plate = job = null; } /* 一下子缩很小：旧底图只够盖中间一块，直接补一张完整的 */ plates(holding && tool); if (!plate) { while (!plate) plates(); }
  cx.setTransform(d, 0, 0, d, 0, 0); const ox = w / 2 - cam.x * z, oy = h / 2 - cam.y * z, on = (x, y, m) => { const X = x * z + ox, Y = y * z + oy; return X > -m && Y > -m && X < w + m && Y < h + m; };
  cx.imageSmoothingQuality = 'low';
  { const k = z / plate.z, pw = plate.w * k, ph = plate.h * k, px = plate.x * z + ox - pw / 2, py = plate.y * z + oy - ph / 2; if (px > 0 || py > 0 || px + pw < w || py + ph < h) beyond(cx, w, h, ox, oy, z); if (k === 1) cx.drawImage(plate.cv, Math.round(px * d) / d, Math.round(py * d) / d, pw, ph); else cx.drawImage(plate.cv, px, py, pw, ph); }
  const cut = [38, 52, 66][quality] / d;
  for (const q of world.corpses) { if (q.age > 260) continue; const c = q.c; if (!on(q.x, q.y, 80 * z) || c.p.L * z < cut) continue; if (!c.pts) pose(c); cx.globalAlpha = 1 - q.age / 260; Body.draw(cx, q.g, c.p, spriteOf(c), screen(c, 0), z * q.size, c.ph, { far: c.p.L * z * d < 90 }); cx.globalAlpha = 1; }
  const paint = c => {
    if (!on(c.x, c.y, Math.max(100, c.p.L * 1.2) * z)) return; const sz = world.size(c), s = z * sz, small = c.p.L * s < cut; if (hiSp && c.sp !== hiSp) cx.globalAlpha = .16;
    if (small) { const t = tinyOf(c); c.usedT = frame; if (t) { if (speed) c.ph += .03 + c.v * .2; const R = t.R * s, up = c.p.up, ca = (up ? Math.cos(c.a) < 0 ? 1 : -1 : -Math.cos(c.a)) * d, sa = up ? 0 : -Math.sin(c.a) * d, i = Math.sin(c.ph * 2) > 0 ? 1 : 0; cx.setTransform(ca, sa, -sa, up ? d : ca, (c.x * z + ox) * d, (c.y * z + oy) * d); cx.drawImage(t.cv, i * t.s, 0, t.s, t.s, -R, -R, 2 * R, 2 * R); cx.setTransform(d, 0, 0, d, 0, 0); } }
    else { pose(c); const b = screen(c, c.p.w * .16 * sz * (c.p.st === 1 ? 1.6 : c.p.legs < 2 ? 2.4 : 1));
      if (z > 1.3 && quality < 2 && !c.p.up) { cx.globalAlpha *= .12; cx.fillStyle = '#23303a'; cx.strokeStyle = '#23303a'; cx.beginPath(); if (c.spr && c.spr.disc) { cx.arc((b[4] + b[8]) / 2 + 3 * s, (b[5] + b[9]) / 2 + 4 * s, c.p.L * .42 * s, 0, 7); cx.fill(); } else { cx.lineWidth = c.p.w * .5 * s; cx.lineCap = cx.lineJoin = 'round'; for (let i = 1; i < 7; i++) cx.lineTo(b[i * 2] + 2.4 * s, b[i * 2 + 1] + 3.4 * s); cx.stroke(); } cx.globalAlpha = hiSp && c.sp !== hiSp ? .16 : 1; }
      Body.draw(cx, c.g, c.p, spriteOf(c), b, s, c.ph, { eat: c.eating > world.t - 20, far: c.p.L * s * d < 90 }); }
    cx.globalAlpha = 1;
    if (c.flash > world.t - 40 && c.flash <= world.t) { cx.strokeStyle = '#7a3fb8'; cx.lineWidth = 1.2; cx.globalAlpha = 1 - (world.t - c.flash) / 40; cx.beginPath(); cx.arc(c.x * z + ox, c.y * z + oy, 8 + (world.t - c.flash) * .5 + c.p.L * s * .4, 0, 7); cx.stroke(); cx.globalAlpha = 1; }
    if (c.id === sel) { cx.strokeStyle = '#7a3fb8'; cx.lineWidth = 1.5; cx.setLineDash([5, 4]); cx.beginPath(); cx.arc(c.x * z + ox, c.y * z + oy, c.p.L * s * .72 + 9, 0, 7); cx.stroke(); cx.setLineDash([]); }
  };
  const riders = [], mid = [], tall = []; for (const c of world.creatures) { if (c.dead) continue; c.host ? riders.push(c) : c.p.up ? tall.push(c) : c.p.gi > .3 ? paint(c) : mid.push(c); } for (const c of mid) paint(c);   // 巨兽在最下面，站着的最后画，近的挡远的
  for (const c of riders) { const o = world.byId.get(c.host); if (o && o.pts && frame - o.seen < 3) { c.a = Math.atan2(o.pts[1] - o.pts[7], o.pts[0] - o.pts[6]) + .5; c.x = o.pts[6]; c.y = o.pts[7]; c.ca = 9.5; } paint(c); }
  tall.sort((a, b) => a.y - b.y).forEach(paint);
  if (thing) { cx.strokeStyle = '#7a3fb8'; cx.lineWidth = 1.5; cx.setLineDash([5, 4]); cx.beginPath(); cx.arc(thing.x * z + ox, thing.y * z + oy, thing.kind === 'land' ? 10 : (thing.kind === 'plant' ? Body.radius(thing.o.max) * (.42 + .58 * Math.sqrt(clamp(thing.o.e / thing.o.max))) : 24) * z + 6, 0, 7); cx.stroke(); cx.setLineDash([]); }
  weather(ox, oy, z, w, h);
  if (tool && brushAt) { cx.strokeStyle = look.gdark > .5 ? '#f3ecd9' : '#372c1b'; cx.lineWidth = 1; cx.globalAlpha = .7; const R = tool === 'ditch' || tool === 'fill' ? 14 * z : 130 * z; cx.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, r = R + Math.sin(a * 7 + frame * .06) * Math.min(3, R * .1); cx.lineTo(brushAt.x + Math.cos(a) * r, brushAt.y + Math.sin(a) * r); } cx.stroke(); cx.globalAlpha = 1; }
}
/* 大事小事看得见：一层淡淡的天色，加几十个飘着的点 */
const SKY = { ice: ['225,238,250', .3], drought: ['236,190,120', .2], ash: ['88,80,84', .42], plague: ['150,164,70', .17], flood: ['92,160,180', .24], storm: ['170,120,220', .15], alien: ['130,230,205', .12], tide: ['120,180,110', .1], meteor: ['150,110,96', .2], invade: ['0,0,0', 0], rift: ['120,100,90', .08], fog: ['240,245,244', .36], rain: ['120,160,176', .16], warm: ['250,206,140', .1], cool: ['210,226,244', .15], bloom: ['255,214,226', .1] };
function weather(ox, oy, z, w, h) {
  const E = world.event || world.minor; if (!E) return; const k = E.kind, u = clamp((world.t - E.t) / E.dur), f = Math.min(1, .15 + u * 14, (1 - u) * 5), s = SKY[k], n = quality > 1 ? 24 : 60, t = still ? 0 : frame, X = E.x * z + ox, Y = E.y * z + oy;
  if (s && s[1]) { cx.fillStyle = `rgba(${s[0]},${s[1] * f})`; cx.fillRect(0, 0, w, h); }
  const drop = (vx, vy, g) => { for (let i = 0; i < n; i++) { const a = i * 97.3, x = ((a * 13.7 + t * vx * (1 + i % 3 * .3)) % w + w) % w, y = ((a * 7.1 + t * vy * (1 + i % 4 * .25)) % h + h) % h; g(x, y, i); } };
  cx.globalAlpha = f;
  if (k === 'ice' || k === 'cool') { cx.fillStyle = '#ffffff'; cx.beginPath(); drop(.4, .9, (x, y, i) => { const r = 1 + i % 3 * .8; cx.moveTo(x + r, y); cx.arc(x + Math.sin(t * .02 + i) * 8, y, r, 0, 7); }); cx.fill(); }
  else if (k === 'ash') { cx.fillStyle = 'rgba(52,46,50,.6)'; drop(.25, .5, (x, y, i) => cx.fillRect(x, y, 2 + i % 3, 1.5 + i % 2)); }
  else if (k === 'flood' || k === 'rain') { cx.strokeStyle = 'rgba(240,250,252,.6)'; cx.lineWidth = 1; cx.beginPath(); drop(-2, 9, (x, y) => { cx.moveTo(x, y); cx.lineTo(x - 3, y + 13); }); cx.stroke(); }
  else if (k === 'bloom') { drop(.5, .45, (x, y, i) => { cx.fillStyle = ['#f4c3cf', '#fff4e2', '#d9c8ef'][i % 3]; cx.beginPath(); cx.ellipse(x, y, 3.4, 1.8, t * .02 + i, 0, 7); cx.fill(); }); }
  else if (k === 'storm') { cx.lineWidth = 1.2; drop(.3, -.4, (x, y, i) => { cx.strokeStyle = `hsla(${(i * 47 + t) % 360},80%,70%,.8)`; cx.beginPath(); cx.arc(x, y, 3 + 2 * Math.sin(t * .05 + i), 0, 7); cx.stroke(); }); }
  else if (k === 'plague') { cx.fillStyle = 'rgba(110,120,40,.75)'; for (const c of world.creatures) if (c.sick > world.t - 200 && !c.dead) for (let i = 0; i < 3; i++) { cx.beginPath(); cx.arc(c.x * z + ox + Math.sin(t * .05 + i * 2 + c.id) * 14 * z, c.y * z + oy - (t * .3 + i * 9 + c.id) % 26 * z, 1.8, 0, 7); cx.fill(); } }
  else if (k === 'fire' && E.R) { const m = quality > 1 ? 80 : 200; for (let i = 0; i < m; i++) { const a = i / m * 6.283, r = (E.R - (i * 37 % 60)) * z, x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r, q = 5 + 5 * Math.sin(t * .2 + i * 1.7); cx.fillStyle = ['rgba(240,120,40,.75)', 'rgba(250,200,90,.8)', 'rgba(120,70,60,.4)'][i % 3]; const e = Math.max(2, q) * z, v = 3.4 * z, k = Math.sin(t * .13 + i) * v; cx.beginPath(); cx.moveTo(x + k, y - e * 1.9); cx.quadraticCurveTo(x + v * 1.5, y - e * .4, x, y + v * .6); cx.quadraticCurveTo(x - v * 1.5, y - e * .4, x + k, y - e * 1.9); cx.fill(); } }
  const age = world.t - E.t;
  if ((k === 'meteor' || k === 'alien') && age < 170) { const v = age / 170; for (let i = 0; i < 4; i++) { cx.globalAlpha = (1 - v) * .7; cx.strokeStyle = k === 'alien' ? '#66d8bd' : '#6d4c3c'; cx.lineWidth = 9 * (1 - v) / (i + 1); cx.beginPath(); cx.arc(X, Y, Math.max(0, (60 + v * 560 - i * 34) * z), 0, 7); cx.stroke(); } }
  if (k === 'alien') { const g = cx.createRadialGradient(X, Y, 0, X, Y, 190 * z); g.addColorStop(0, 'rgba(190,255,235,.55)'); g.addColorStop(1, 'rgba(120,220,210,0)'); cx.globalAlpha = f * (.6 + .25 * Math.sin(t * .05)); cx.fillStyle = g; cx.beginPath(); cx.arc(X, Y, 190 * z, 0, 7); cx.fill(); }
  cx.globalAlpha = 1;
}

/* ---------- 截图：在看不见的画布上单画一张世界，没有任何按钮和字 ---------- */
function shoot(w, h, at2) {
  const old = { cx, view, cam, plate, spare, job, quality, PAD, sel, thing, tool, hiSp, follow, slide, frame, gjob }, out = mk(w, h);
  try { cx = out.getContext('2d'); view = { w, h, d: 1 }; const z = at2 ? at2.z : Math.min(w / W, h / H); cam = at2 ? { ...at2 } : { x: W / 2, y: H / 2, z }; plate = spare = job = null; PAD = 1; quality = 0; sel = hiSp = 0; thing = null; tool = ''; follow = false; slide = null; gjob = -1; rush = 1e6; render(); const p = plate; if (p) p.cv.width = 1; }
  finally { const g = grounded; rush = 0; ({ cx, view, cam, plate, spare, job, quality, PAD, sel, thing, tool, hiSp, follow, slide } = old); gjob = -1; grounded = g; if (job) job = null; }
  return out;
}
const toBlob = (c, q = .94) => new Promise(ok => c.toBlob(b => { c.width = 1; ok(b); }, 'image/jpeg', q)), coarse = matchMedia('(pointer:coarse)').matches;
const SHOTS = { whole: ['整个世界', '横的，适合电脑壁纸', () => { const w = coarse ? 2880 : 3840, h = w * 9 / 16; return [w, h, { x: W / 2, y: H / 2, z: h / H }]; }], phone: ['手机壁纸', '竖的，截画面正中间那一条', () => { const w = 1320, h = 2868, z = h / H; return [w, h, { x: clamp(cam.x, w / 2 / z, W - w / 2 / z), y: H / 2, z }]; }], now: ['现在这一块', '和你眼前看到的一样大小和位置', () => { const k = Math.min(coarse ? 2 : 3, 3000 / view.w); return [Math.round(view.w * k), Math.round(view.h * k), { x: cam.x, y: cam.y, z: cam.z * k }]; }] };
const shotName = (t, e) => `${title()}-${T(`第${yr(t)}年-${ERAS[e]}`, `year-${yr(t)}-${ERAS_EN(e)}`)}.jpg`.replace(/[\\/:*?"<>|\s,·]+/g, '-'), ERAS_EN = e => Lang.EN[ERAS[e]] || '';
let shotUrl = '';
function shots() {
  $('shotKinds').replaceChildren(...Object.entries(SHOTS).map(([k, [a, b, f]]) => tryBtn(a, b, async () => {
    $('shotNote').textContent = T('正在画。', 'Painting it.'); await new Promise(ok => setTimeout(ok, 40)); let b; try { b = await toBlob(shoot(...f())); } catch { b = null; } if (!b) { $('shotNote').textContent = T('这台设备画不下这么大的图，换一种试试。', 'This device cannot paint a picture that large. Try another kind.'); return; }
    if (shotUrl) URL.revokeObjectURL(shotUrl); shotUrl = URL.createObjectURL(b); $('shotPic').src = shotUrl; $('shotPic').hidden = false; give(new File([b], shotName(world.t, world.lead2()), { type: 'image/jpeg' }), t => { $('shotNote').textContent = t; });
  })));
}
$('bShot').onclick = () => { if (!$('shot').hidden) { open(''); return; } open('shot'); $('shotNote').textContent = ''; $('shotPic').hidden = true; shots(); };

/* ---------- 世界全貌：日志最上面一张现在的全景，下面是每十年、每换一个时代自动留的一张 ---------- */
let abase = null, lastPic = null;
const album = (mode, f) => new Promise((ok, no) => {
  const go = () => { const t = abase.transaction('pics', mode), q = f(t.objectStore('pics')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }; if (abase) { try { go(); } catch (e) { abase = null; no(e); } return; }
  const r = indexedDB.open('alife-album', 1); r.onupgradeneeded = () => r.result.createObjectStore('pics', { keyPath: 'id' }).createIndex('seed', 'seed'); r.onerror = r.onblocked = () => no(r.error); r.onsuccess = () => { abase = r.result; abase.onclose = abase.onversionchange = () => { if (abase) abase.close(); abase = null; }; try { go(); } catch (e) { no(e); } };
});
const key10 = () => `${world.seed}:${world.lead2()}:${(world.t / YEAR / 10) | 0}`;
let snapping = false;
// 每十年一张、每个时代一张；一次只画一张，手正按着的时候不画
async function remember() {
  const k = key10(); if (snapping || lastPic === k || holding || ptr.size || jump || document.hidden || !ready) return; const e = world.era(); if (e.k > .2 && e.k < .8) return; snapping = true; const was = lastPic; lastPic = k; const o = { id: k, seed: world.seed, t: world.t, e: world.lead2(), n: world.count() };
  try { if (was === null && await album('readonly', t => t.getKey ? t.getKey(k) : t.get(k))) return; if (world.seed !== o.seed) return; o.pic = await toBlob(shoot(1440, 912), .88); if (!o.pic) return; await album('readwrite', t => t.put(o));
    const all = await album('readonly', t => t.getAllKeys()); if (all.length > 150) { const mine = all.filter(q => String(q).startsWith(world.seed + ':')), others = all.filter(q => !mine.includes(q)), out = (others.length ? others : mine).slice(0, all.length - 150); await album('readwrite', t => { for (const q of out) t.delete(q); }); } if (!$('all').hidden) pano(); } catch {} finally { snapping = false; }
}
let picUrls = [], big = null;
const showBig = (src, o) => { big = o; $('panoBig').src = src; $('panoSay').textContent = `${yearOf(o.t)} · ${T(`${ERAS[o.e]}时代`, `${T(ERAS[o.e])} age`)} · ${alive(o.n)}`; $('panoNow').hidden = !!o.now; for (const b of $('panoRow').children) b.setAttribute('aria-pressed', String(b.dataset.id === o.id)); };
const panoNow = () => { const c = shoot(1440, 912), o = { id: '', now: 1, t: world.t, e: world.lead2(), n: world.count() }; c.toBlob(b => { c.width = 1; if (!b) return; const u = URL.createObjectURL(b); picUrls.push(u); o.pic = b; showBig(u, o); }, 'image/jpeg', .9); };
async function pano(first) {
  const seed = world.seed; if (first) { for (const u of picUrls) URL.revokeObjectURL(u); picUrls = []; $('panoRow').replaceChildren(); $('panoNote').textContent = ''; panoNow(); } let L = []; try { L = await album('readonly', t => t.index('seed').getAll(seed)); } catch {} if (world.seed !== seed) return; L = L.filter(o => o.pic instanceof Blob).sort((a, b) => a.t - b.t); const had = new Map([...$('panoRow').children].map(b => [b.dataset.id, b]));
  $('panoHint').textContent = L.length ? T('每十年、每换一个时代，自动留一张。点一张看大图。', 'One is kept every ten years and at every new age. Tap one to see it large.') : T('以后每十年、每换一个时代，会自动留一张在这里。', 'From now on one is kept here every ten years and at every new age.');
  $('panoRow').replaceChildren(...L.map(o => { if (had.has(o.id)) return had.get(o.id); const b = el('button', 'pan'), i = el('img'), u = URL.createObjectURL(o.pic); picUrls.push(u); i.src = u; i.alt = ''; b.dataset.id = o.id; b.append(i, el('span', 'dim', `${yearOf(o.t)} · ${T(ERAS[o.e])}`)); b.onclick = () => showBig(u, o); return b; }));
}
$('panoNow').onclick = panoNow;
$('panoGet').onclick = async () => { if (!big) return; $('panoNote').textContent = ''; const b = big.now ? await toBlob(shoot(coarse ? 2880 : 3840, coarse ? 1824 : 2432)) : big.pic; if (b) give(new File([b], shotName(big.now ? world.t : big.t, big.now ? world.lead2() : big.e), { type: 'image/jpeg' }), t => { $('panoNote').textContent = t; }); };
$('panoGo').onclick = () => { open(''); whole(true); };

/* ---------- 看全貌、挑时代 ---------- */
let back = null;
function whole(on) { const z = minZ(), is = cam.z < z * 1.03; if (is && !on) { const b = back || { ...busy(world), z: 1.2 }; cam.x = b.x; cam.y = b.y; cam.z = Math.max(z * 1.3, b.z); } else if (!is) { back = { ...cam }; cam.z = z; cam.x = W / 2; cam.y = H / 2; } follow = false; slide = null; fixCam(); }
$('bFit').onclick = () => whole();
const swatch = (c, i) => { const S = Body.style({ a: i, b: i, k: 0 }), d = Math.min(2, devicePixelRatio || 1), w = 150, h = 84, x = c.getContext('2d'), r = Body.rng(50 + i); c.width = w * d; c.height = h * d; x.scale(d, d); const q = x.createLinearGradient(0, 0, w, h); q.addColorStop(0, `rgb(${Body.soil(.4, .7, .7, .1, S, .4).map(Math.round)})`); q.addColorStop(1, `rgb(${Body.soil(.62, .45, .8, .1, S, .6).map(Math.round)})`); x.fillStyle = q; x.fillRect(0, 0, w, h);
  for (const y of layers) { if (!y.all) continue; const k = y.all(S); if (k > .02) { const own = !y.c, t = y.c || y.make(); x.globalAlpha = y.a * k; x.drawImage(t, 300, 200, 450, 252, 0, 0, w, h); x.globalAlpha = 1; if (own) t.width = 1; } }
  for (let j = 0; j < 7; j++) { const e = 11 + r() * 15, X = r() * w, Y = r() * h; x.drawImage(Body.flora({ chem: r(), form: 0, k: [0, 3, 4, 5, 8, 11, 2][j], max: 1, seed: j }, e * d, S).cv, X - e, Y - e, e * 2, e * 2); }
  const g = Float32Array.from(Life.GENES, () => .3 + r() * .4); for (let j = 32; j < g.length; j++) g[j] = .05; g[G.cx] = .95; g[G.plan] = .2; g[G.hue] = r(); g[G.tint] = .8; g[G.eyes] = .6; const kind = ['bead', 'frill', 'petal', 'crown', 'fly', 'lure', 'rise', 'rise', 'crown', 'shell', 'heads'][i]; if (kind) g[G[kind]] = .85; if (i === 7 || i === 10) g[G.crown] = .8; Body.small2(x, g, S, 30, 6, w - 60, h - 12, d); };
function ages() {
  const box = $('ages'), held = world.held(), cur2 = world.lead2(); if (!box.children.length || box.dataset.l !== String(Lang.en)) { box.dataset.l = String(Lang.en); let i = 0; box.replaceChildren(...ERAS.map((n, k) => { const b = el('button', 'age'), c = el('canvas'); b.append(c, el('span', '', T(n))); b.onclick = () => { world.setEra(k); if (!speed) { speed = 1; bar(); } grounded = Math.min(grounded, frame - 240); ages(); text(); }; return b; })); const go = () => { const b = box.children[i]; if (!b || $('era').hidden) { if (i < ERAS.length) box.replaceChildren(); return; } swatch(b.firstChild, i++); setTimeout(go, 0); }; setTimeout(go, 30); }
  [...box.children].forEach((b, k) => b.setAttribute('aria-pressed', String(held === k))); $('ageAuto').setAttribute('aria-pressed', String(held < 0)); $('ageNow').textContent = held < 0 ? T(`现在是${ERAS[cur2]}时代，时代自己在走。`, `This is the ${T(ERAS[cur2])} age. Ages are turning by themselves.`) : T(`你选了${ERAS[held]}时代，会一直停在这里。`, `You chose the ${T(ERAS[held])} age. The world will stay in it.`);
}
$('ageAuto').onclick = () => { if (world.held() >= 0) world.setEra(-1); ages(); text(); };
$('bEra').onclick = () => { if (!$('era').hidden) { open(''); return; } open('era'); ages(); };

/* ---------- 谱系：一条线是一个种 ---------- */
let lanes = [];
function drawRiver() {
  const w = river.clientWidth, h = river.clientHeight, d = view.d, hs = world.hist, end = Math.max(world.t, 1), x = t => 14 + (w - 28) * (t / Math.max(end, YEAR)); if (!w || !h) return;
  rx.setTransform(d, 0, 0, d, 0, 0); rx.clearRect(0, 0, w, h);
  const all = [...world.species.values()].filter(s => s.peak >= 5).sort((a, b) => (b.n > 0) - (a.n > 0) || b.peak - a.peak).slice(0, h < 80 ? 20 : 34), ids = new Set(all.map(s => s.id));
  const parent = s => { let q = world.species.get(s.par); while (q && !ids.has(q.id)) q = world.species.get(q.par); return q; };
  const kids = {}; all.sort((a, b) => a.born - b.born).forEach(s => { const p = parent(s); (kids[p ? p.id : 0] ||= []).push(s); });
  const order = []; (function walk(id) { (kids[id] || []).forEach((s, i) => { if (i % 2) { order.push(s); walk(s.id); } else { walk(s.id); order.push(s); } }); })(0);
  lanes = order.map((s, i) => ({ s, y: 12 + (h - 24) * (order.length < 2 ? .5 : i / (order.length - 1)) })); const Y = new Map(lanes.map(l => [l.s.id, l.y]));
  for (let y = 1; y * YEAR < end; y++) if (end / YEAR < 24 || y % Math.ceil(end / YEAR / 16) === 0) { rx.fillStyle = '#8d754966'; rx.fillRect(x(y * YEAR), h - 5, 1, 5); }
  for (const l of world.log) if (l.kind === 'you' || l.kind === 'rule') { rx.fillStyle = l.kind === 'rule' ? '#7a3fb8' : '#372c1b'; rx.fillRect(x(l.t) - .5, 0, 1.2, 6); } else if (l.kind === 'doom') { rx.fillStyle = '#8d754933'; rx.fillRect(x(l.t) - 1, 0, 2, h); }
  for (const { s, y } of lanes) {
    const p = parent(s), pts = []; const y0 = p ? Y.get(p.id) : y, x0 = x(s.born), bend = Math.min(40, (x(end) - x0) * .4 + 2);
    for (const [t, row] of hs) if (t >= s.born && (row[s.id] || t < (s.died || 1e12))) { const X = x(t), u = clamp((X - x0) / bend), e = u * u * (3 - 2 * u); pts.push([X, y0 + (y - y0) * e + Math.sin(X * .05 + s.id) * 1.2, Math.sqrt(row[s.id] || 0) * .5 + .3]); }
    if (!s.died && pts.length) pts.push([x(end), y + Math.sin(x(end) * .05 + s.id) * 1.2, Math.sqrt(s.n) * .5 + .3]); if (pts.length < 2) continue;
    rx.globalAlpha = hiSp && hiSp !== s.id ? .15 : s.n ? .92 : .5; rx.fillStyle = colOf(s); rx.beginPath(); pts.forEach(q => rx.lineTo(q[0], q[1] - q[2])); for (let i = pts.length - 1; i >= 0; i--) rx.lineTo(pts[i][0], pts[i][1] + pts[i][2]); rx.closePath(); rx.fill();
    rx.strokeStyle = '#4b3c26'; for (const k of [-1, 1]) { rx.lineWidth = .6; rx.beginPath(); pts.forEach((q, i) => rx.lineTo(q[0], q[1] + k * q[2] + Math.sin(i * 1.9 + k * 4 + s.id) * .5)); rx.stroke(); } rx.globalAlpha = 1;
  }
}
const cols = new WeakMap(), colOf = s => { let c = cols.get(s); if (!c) cols.set(s, c = Body.color(s.ref, styleAt(s.born))); return c; };

/* ---------- 文字 ---------- */
const yr = t => (t / YEAR | 0) + 1, when = t => { const q = (t % YEAR) / YEAR * 4 | 0; return T(`第 ${yr(t)} 年${'春夏秋冬'[q]}`, `Year ${yr(t)}, ${['spring', 'summer', 'autumn', 'winter'][q]}`); }, yearOf = t => T(`第 ${yr(t)} 年`, `Year ${yr(t)}`);
const alive = n => T(`活着 ${n} 只`, `${n} alive`), eraName = t => { const e = world.era(t), i = e.k > .5 ? e.b : e.a; return T(ERAS[i]); };
const news = t => { $('news').textContent = t; $('news').title = t; };
let shownLog = 0;
const TIP = {
  starve: ['最近饿死的比较多，食物不够了。用“弄湿”或“照亮”涂在植物旁边，让它们长快点；或者点“改规则”，把“饿得多快”调低。', 'Many are starving. Paint “Wetter” or “Lighter” near the plants so they grow faster, or open Rules and lower “How fast they hunger”.'],
  climate: ['最近被气候熬死的比较多，这块地太极端了。用加热、降温、弄湿、晒干把它调温和一点；点地面能看谁待着舒服。', 'The climate is killing many. Soften the land with Warmer, Cooler, Wetter or Drier. Tap the ground to see who feels at home there.'],
  eaten: ['最近被吃掉的比较多，吃肉的占了上风。可以挖一条沟把两边隔开，也可以不管，等猎物自己长出刺和壳。', 'Hunters have the upper hand. Dig a ditch to keep the two sides apart, or leave it and wait for the prey to grow spikes and shells.'],
  doom: ['大事正在发生，死得多是正常的。活下来的会占满空地，长成新样子，先看着就好。', 'A great event is under way, so many deaths are normal. The survivors will fill the empty land and take new shapes. Just watch.'],
  rule: ['最近有不少死于你定的规则。点“改规则”看看是哪条，太狠就删掉。', 'Your laws are killing many. Open Rules and delete the one that is too harsh.'] };
let tipOff = '', tipUntil = 0;
$('tipX').onclick = () => { tipOff = $('tipText').dataset.k || ''; tipUntil = world.t + YEAR * 2; $('tip').classList.remove('show'); };
function deathTip() {
  const counts = {}; let total = 0; for (const [t, w] of world.deathLog) if (t > world.t - 600) { counts[w] = (counts[w] || 0) + 1; total++; }
  const n = world.count(), top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0], show = top && total >= Math.max(20, n * .4) && top[1] / total >= .5 && TIP[top[0]] && !(tipOff === top[0] && world.t < tipUntil), was = $('tip').classList.contains('show');
  if (show && $('tipText').dataset.k !== top[0] + Lang.en) { $('tipText').dataset.k = top[0] + Lang.en; } if (show) $('tipText').textContent = T(...TIP[top[0]]); if (show) $('tipText').dataset.k = top[0];
  if (!!show !== was) $('tip').classList.toggle('show', !!show);
}
function text() {
  deathTip(); const S = [...world.species.values()].filter(s => s.n >= 3), k = S.length, fam = new Set(S.map(s => s.fam)).size, n = world.count(), narrow = innerWidth < 640;
  $('wname').textContent = title(); $('stat').textContent = narrow ? `${yearOf(world.t)} · ${eraName()} · ${T(`${n} 只 ${fam} 类`, `${n} alive`)}` : T(`${when(world.t)} · ${eraName()}时代 · 活着 ${n} 只，${fam} 大类 ${k} 小种`, `${when(world.t)} · ${eraName()} age · ${n} alive, ${fam} families, ${k} species`);
  const l = world.log[world.log.length - 1]; if (l && l !== shownLog) { shownLog = l; news(Lang.log(l.text, l.kind)); } if (!$('all').hidden && world.pages.length !== drawn) logs(); if (frame % 60 === 0) atlas();
}
let drawn = 0;
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); Body.small(e.target, e.target.gene, 1.6, e.target.gone, e.target.look); } }), { rootMargin: '300px' });
// 和上一页比，哪些地方变了
const MORE = { petal: ['花脸的', 'flower-faced'], stalk: ['眼睛长在杆上的', 'stalk-eyed'], sail: ['背帆的', 'sail-backed'], garden: ['背着林子的', 'garden-bearing'], bead: ['串珠身子的', 'bead-bodied'], lure: ['提灯的', 'lantern-bearing'], frill: ['长鳃的', 'gilled'] }, FORM = { shield: ['盾甲', 'shieldbacks'], star: ['多臂的', 'many-armed'], coil: ['住螺壳的', 'coil-shelled'] };
function change(p, q) {
  const o = [], a = p.m, b = q && q.m; if (!b || !a) return T(`一开始有 ${p.k} 种。`, `It began with ${p.k} species.`) + (a && a.st && a.st[0] > .9 ? T('全是单细胞，晒着太阳。', ' All of them single cells, basking in the sun.') : '');
  const pc = (x, y) => (x - y) / Math.max(.05, y), s = pc(a.size, b.size), l = a.legs - b.legs, add = (z, e) => o.push(T(z, e)), pct = v => Math.round(v * 100) + '%';
  if (a.st && b.st) [['单细胞', 'single cells'], ['软体', 'soft bodies'], ['虫', 'crawlers'], ['怪东西', 'oddities']].forEach((n, i) => { if (Math.abs(a.st[i] - b.st[i]) > .09) add(`${n[0]}${a.st[i] > b.st[i] ? '多' : '少'}了，占 ${pct(a.st[i])}`, `${a.st[i] > b.st[i] ? 'more' : 'fewer'} ${n[1]} (${pct(a.st[i])})`); });
  if (Math.abs(s) > .1) add(`个头平均${s > 0 ? '大' : '小'}了 ${pct(Math.abs(s))}`, `on average ${pct(Math.abs(s))} ${s > 0 ? 'larger' : 'smaller'}`);
  if (Math.abs(l) > .6) add(`腿平均${l > 0 ? '多' : '少'}了 ${Math.abs(l).toFixed(1)} 条`, `${Math.abs(l).toFixed(1)} ${l > 0 ? 'more' : 'fewer'} legs on average`);
  if (Math.abs(a.eyes - b.eyes) > .05) a.eyes > b.eyes ? add('眼睛变好', 'better eyes') : add('眼睛变差', 'weaker eyes'); if (Math.abs(a.spikes - b.spikes) > .05) a.spikes > b.spikes ? add('刺更长', 'longer spikes') : add('刺在退化', 'spikes fading');
  if (Math.abs(a.diet - b.diet) > .05) a.diet > b.diet ? add('更爱吃肉', 'keener on meat') : add('更爱吃植物', 'keener on plants');
  const parts = [['sh', '有壳的', 'shelled'], ['be', '四足的', 'four-legged'], ['bl', '带触手的', 'tentacled'], ['wing', '有翅膀的', 'winged']].map(([k, z, e]) => [a[k] || 0, b[k] || 0, z, e]); for (const k in MORE) if (a.x && b.x) parts.push([a.x[k], b.x[k], ...MORE[k]]); if (a.late) for (const [k, z, e] of [['gi', '巨兽', 'giants'], ['up', '站起来的', 'upright ones'], ['horn', '长角的', 'horned ones'], ['hd', '多头的', 'many-headed ones']]) parts.push([a.late[k], b.late ? b.late[k] : 0, z, e]); for (const k in FORM) if (a.body && b.body) parts.push([a.body[k], b.body[k], ...FORM[k]]);
  for (const [x, y, z, e] of parts) if (Math.abs(x - y) > .07) add(`${z}${x > y ? '多' : '少'}了，占 ${pct(x)}`, `${x > y ? 'more' : 'fewer'} ${e} (${pct(x)})`);
  if (Math.abs(a.social - b.social) > .06) a.social > b.social ? add('更爱扎堆', 'more sociable') : add('更爱独来独往', 'more solitary');
  if (!o.length) return T('几乎没变。', 'Hardly any change.'); const t = o.slice(0, 6).join(T('，', ', ')); return Lang.en ? t[0].toUpperCase() + t.slice(1) + '.' : t + '。';
}
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
function logs() {
  const P = world.pages, box = $('logs'), had = new Map([...box.children].map(e => [+e.dataset.t, e])), end = $('all').scrollTop > 40 && $('all').scrollTop + $('all').clientHeight > $('all').scrollHeight - 60 && drawn; drawn = P.length;
  box.replaceChildren(...P.map((p, i) => { if (had.has(p.t)) return had.get(p.t);
    const li = el('li', p.doom ? 'doom' : ''); li.dataset.t = p.t;
    const h = el('div', 'when'); h.append(el('h3', '', p.doom ? (([, i, d] = /^第 (\d+) 次灭绝：(.+)$/.exec(p.doom) || []) => d ? T(p.doom, `Great event ${i}: ${T(d)}`) : T(p.doom))() : T(`第 ${p.g} 代`, `Generation ${p.g}`)), el('p', 'dim', T(`${when(p.t)}，${p.n} 只，${p.k} 种`, `${when(p.t)}. ${p.n} alive, ${p.k} species`))); const row = el('div', 'row');
    for (const q of p.tops) { const f = el('button', 'fig'), c = el('canvas'); c.gene = q.g; c.gone = !!p.doom; c.look = styleAt(p.t); seen.observe(c); f.append(c, el('span', 'dim', `${nm(world.species.get(q.sp) || q)}${p.doom ? '' : ` ${q.n}`}`)); f.onclick = () => spec(q.sp, q, p.t); row.append(f); }
    const t = el('div', 'what'); t.append(el('p', '', p.doom ? Lang.log(p.text, 'doom') : change(p, P.slice(0, i).reverse().find(q => q.m)))); for (const e of p.ev) t.append(el('p', e.kind === 'you' || e.kind === 'rule' ? 'mine' : e.kind === 'first' ? '' : 'dim', Lang.log(e.text, e.kind))); li.append(h, row, t); return li; }));
  if (end) $('all').scrollTop = 1e9;
}
const lvl = (v, a) => a[clamp(v * a.length | 0, 0, a.length - 1)], L2 = (v, z, e) => lvl(v, Lang.en ? e : z);
const temp = v => L2(v, ['很冷', '偏冷', '不冷不热', '偏热', '很热'], ['very cold', 'cool', 'mild', 'warm', 'very hot']), damp = v => L2(v, ['很旱', '偏旱', '不干不湿', '偏湿', '很湿'], ['very dry', 'rather dry', 'neither wet nor dry', 'damp', 'very wet']), lum = v => L2(v, ['很暗', '偏暗', '亮度中等', '偏亮', '很亮'], ['very dark', 'dim', 'of middling light', 'bright', 'very bright']);
const BODY = { ball: ['一颗圆圆的细胞', 'one round cell'], chain: ['细胞连成一串', 'cells joined in a chain'], spore: ['长满小杆的细胞', 'a cell covered in tiny rods'], blob: ['没有固定形状的细胞', 'a cell with no fixed shape'], leaf: ['一张带褶的软毯', 'a soft pleated mat'], frond: ['一根会动的软羽毛', 'a soft moving feather'], disc: ['一个圆盘，中间有旋臂', 'a disc with curling arms'], bell: ['一口软铃，拖着须', 'a soft bell trailing threads'], shield: ['一面分节的盾', 'a jointed shield'], star: ['没有头尾，只有几条胳膊', 'no head or tail, only arms'], coil: ['缩在螺壳里', 'curled in a spiral shell'], stand: ['直直站着，穿一件拖地的袍子，戴着面具', 'standing upright in a trailing robe and a mask'] };
function describe(c) {
  const g = c.g, p = c.p, x = p.x, b = [], add = (z, e) => b.push(T(z, e)); if (BODY[p.body]) add(...BODY[p.body]); if (p.gi > .25) add('大得像一座会走的小山', 'as big as a walking hill'); if (p.hd) add(`${p.hd + 1} 个脑袋`, `${p.hd + 1} heads`); if (x.horn > .15) add('一头的角', 'a head full of horns'); if (p.sh > .1) add('背着壳', 'carries a shell'); if (p.be > .1) add('有脖子，四条粗腿', 'a neck and four thick legs'); else if (p.bl > .1) add('一圈触手', 'a ring of tentacles'); else if (p.st > 1 && p.legs) add(`${p.legs * 2} 条细腿`, `${p.legs * 2} thin legs`); else if (p.body === 'worm') add('没有腿，靠扭', 'no legs, it wriggles');
  if (x.fly > .1) add('有翅膀', 'wings'); if (x.petal > .1) add('脸会张开成花', 'a face that opens like a flower'); if (x.stalk > .1) add('眼睛长在杆上', 'eyes on stalks'); if (x.sail > .1) add('背上一面帆', 'a sail on its back'); if (x.garden > .1) add('背上长着林子', 'a small forest on its back'); if (x.bead > .1) add('身子像一串珠子', 'a body like a string of beads'); if (x.lure > .1) add('头上挑着灯', 'a lamp on its head'); if (x.frill > .1) add('两排羽毛鳃', 'two rows of feathered gills'); if (p.st > 1 && g[9] > .5) add('带刺', 'spikes');
  const D = L2(g[G.diet], ['只吃植物', '多半吃植物，也捡尸体', '什么都吃', '多半吃肉', '只吃肉'], ['plants only', 'mostly plants, and carrion', 'anything', 'mostly meat', 'meat only']);
  return [[T('吃', 'Eats'), p.sun > .3 ? T(`靠晒太阳，也吃一点：${D}`, `sunlight, plus a little: ${D}`) : D], [T('身体', 'Body'), join(b)], [T('眼睛', 'Sight'), p.st === 0 ? T('没有眼睛，只分得清明暗', 'no eyes, only light and dark') : L2(g[G.eyes], ['看不见', '看得近', '看得不远', '看得远', '看得很远'], ['blind', 'short', 'fair', 'far', 'very far'])],
    [T('性子', 'Manner'), g[G.cling] > .6 && p.st > 1 ? (g[G.give] > .5 ? T('爱趴在大个子背上，替它清理', 'rides on larger backs and cleans them') : T('爱趴在大个子背上吸它', 'rides on larger backs and feeds on them')) : g[G.social] > .6 ? T('群居，边吃边往同伴靠', 'keeps close to its group') : g[G.social] < .3 ? T('独居，见到同类就躲', 'solitary, avoids its own kind') : T('有时凑在一起，有时单走', 'sometimes together, sometimes alone')], [T('喜欢', 'Likes'), `${temp(g[G.tOpt])}${T('、', ', ')}${damp(g[G.wOpt])}`]];
}
function facts(box, rows) { box.replaceChildren(...rows.flatMap(([a, b]) => [el('dt', '', a), el('dd', '', b)])); }
const kindName = g => T(KIND[kindOf(g)]), famOf = s => world.species.get(s.fam);
const place2 = s => { const f = famOf(s); return f && f !== s ? T(`${kindName(s.ref)}，属于“${nm(f)}”一类`, `${kindName(s.ref)}, of the ${nm(f)} family`) : kindName(s.ref); };
let chainFor = 0, lastSel = null;
function card() {
  const c = world.byId.get(sel) || lastSel; if (!c) return; lastSel = c; const s = world.species.get(c.sp), on = world.byId.has(c.id);
  $('cName').textContent = nm(s); $('cKind').textContent = s ? place2(s) : ''; $('cState').textContent = T(on ? c.state : '死了'); $('bFollow').hidden = !on; $('bFollow').textContent = T(follow ? '不跟了' : '跟着它');
  facts($('cText'), [...describe(c), [T('年纪', 'Age'), T(`第 ${c.gen} 代，活了 ${(c.age / YEAR).toFixed(1)} 年`, `generation ${c.gen}, ${(c.age / YEAR).toFixed(1)} years old`)], [T('一生', 'Life'), T(`生过 ${c.kids} 只${c.kills ? `，咬死过 ${c.kills} 只` : ''}`, `${c.kids} young${c.kills ? `, ${c.kills} kills` : ''}`)], [T('同种', 'Kin'), s && s.n ? T(`还有 ${s.n} 只`, `${s.n} alive`) : T('一只不剩', 'none left')]]);
  Body.portrait($('face'), c.g, still ? 0 : frame * .06, lookOf(c));
  if (chainFor !== c.sp) { chainFor = c.sp; const ch = []; let q = s && world.species.get(s.par); while (q && ch.length < 30) { ch.push(q); q = world.species.get(q.par); }
    $('chainT').hidden = !ch.length; $('chain').replaceChildren(...ch.map(q => { const b = el('button'), k = el('canvas'); b.append(k, el('span', '', nm(q))); b.onclick = () => spec(q.id); requestAnimationFrame(() => Body.portrait(k, q.ref, 1, styleAt(q.born))); return b; })); }
}
function open(id) { document.body.classList.toggle('full', id === 'atlas' || id === 'all'); if (id !== 'thing') thing = null; for (const s of document.querySelectorAll('.sheet')) s.hidden = s.id !== id; if (id !== 'card') { sel = 0; follow = false; hiSp = 0; } if (id === 'all') { drawn = 0; $('logs').replaceChildren(); logs(); pano(true); $('all').scrollTop = 0; } if (id === 'help') evo(); for (const [b, s] of [['bRules', 'rules'], ['bLog', 'all'], ['bAtlas', 'atlas'], ['bEnds', 'ends'], ['bSaves', 'saves'], ['bHelp', 'help'], ['bEra', 'era'], ['bShot', 'shot']]) $(b).setAttribute('aria-pressed', String(id === s)); }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { if (b.closest('#spec')) { $('spec').hidden = true; return; } if (b.closest('#help')) store.set('alife-manual-seen', 5); open(''); drawRiver(); });

/* ---------- 图鉴：先分大类，大类底下才是小种 ---------- */
const shown = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { shown.unobserve(e.target); Body.portrait(e.target, e.target.gene, 1, e.target.look); } }), { rootMargin: '200px' });
const face = s => { const c = el('canvas', 'pic'); c.gene = s.ref; c.look = styleAt(s.born); shown.observe(c); return c; };
// 从 a 到 b，身上最明显的几处变化
function differ(a, b, max = 3) {
  const p = phenotype(a), q = phenotype(b), o = [], add = (w, z, e) => o.push([w, T(z, e)]), part = (x, y, m, z, e) => { if (x > m !== y > m) y > m ? add(3, '长出' + z, 'grew ' + e) : add(3, z + '没了', 'lost its ' + e); }, way = (i, m, u, U, d, D) => { const v = b[i] - a[i]; if (Math.abs(v) > m) v > 0 ? add(Math.abs(v) / m * .6, u, U) : add(Math.abs(v) / m * .6, d, D); };
  if (p.st !== q.st && p.st < 2) add(6, ...[['', ''], ['细胞抱成了软体', 'cells joined into a soft body'], ['有了头和尾', 'got a head and tail'], ['长成了怪东西', 'became an oddity']][q.st]); if (p.body !== q.body && BODY[q.body]) add(5, `变成${BODY[q.body][0]}`, `became ${BODY[q.body][1]}`);
  if (p.st > 1 && q.st > 1) { part(p.gi, q.gi, .25, '巨大的身子', 'giant body'); part(p.hd, q.hd, .5, '另外的脑袋', 'extra heads'); part(p.x.horn, q.x.horn, .15, '角', 'horns'); part(p.sh, q.sh, .1, '壳', 'shell'); part(p.be, q.be, .1, '四条粗腿', 'thick legs'); part(p.bl, q.bl, .1, '触手', 'tentacles'); part(p.x.fly, q.x.fly, .1, '翅膀', 'wings'); part(p.x.petal, q.x.petal, .1, '花瓣脸', 'petal face'); part(p.x.stalk, q.x.stalk, .1, '眼柄', 'eye stalks'); part(p.x.sail, q.x.sail, .1, '背帆', 'back sail'); part(p.x.garden, q.x.garden, .1, '背上的林子', 'back garden'); part(p.x.bead, q.x.bead, .1, '珠子身', 'beaded body'); part(p.x.lure, q.x.lure, .1, '头灯', 'head lamp'); part(p.x.frill, q.x.frill, .1, '羽毛鳃', 'feathered gills'); }
  const m = Math.log(q.m / p.m), s = Math.log(q.L / q.w * p.w / p.L); if (Math.abs(m) > .22) m > 0 ? add(m * 2.6, '个头变大', 'larger') : add(-m * 2.6, '个头变小', 'smaller'); if (Math.abs(s) > .2 && p.st > 1) s > 0 ? add(s * 2.2, '身子变细长', 'slimmer') : add(-s * 2.2, '身子变粗短', 'stouter');
  if (p.legs !== q.legs && q.st > 1 && p.st > 1 && q.be < .1 && q.bl < .1) q.legs ? add(Math.abs(q.legs - p.legs) * .9, `腿从 ${p.legs * 2} 条变成 ${q.legs * 2} 条`, `legs from ${p.legs * 2} to ${q.legs * 2}`) : add(2, '腿没了', 'lost its legs');
  if (q.st > 0) way(8, .13, '看得更远', 'sees farther', '眼睛退化', 'weaker eyes'); if (q.st > 1) { way(9, .13, '刺变长', 'longer spikes', '刺变短', 'shorter spikes'); way(10, .13, '颚变大', 'bigger jaws', '颚变小', 'smaller jaws'); } way(12, .12, '更爱吃肉', 'keener on meat', '更爱吃植物', 'keener on plants'); way(15, .16, '更爱扎堆', 'more sociable', '更爱独处', 'more solitary'); way(16, .1, '更喜欢热', 'likes it warmer', '更喜欢冷', 'likes it cooler'); way(17, .1, '更喜欢湿', 'likes it wetter', '更喜欢旱', 'likes it drier');
  return o.length ? o.sort((x, y) => y[0] - x[0]).slice(0, max).map(x => x[1]).join(T('，', ', ')) : T('很多小地方各变了一点', 'many small changes');
}
const upOf = s => s && s.par ? world.species.get(s.par) : undefined;
const linesOf = s => { const o = [s]; let q = s; while ((q = upOf(q)) && o.length < 60) o.unshift(q); return o; };
function intro(s) {
  const p = phenotype(s.ref), big = p.gi > .25 ? ['巨大', 'Gigantic'] : p.m > 2.4 ? ['很大', 'Very large'] : p.m > 1.3 ? ['大个子', 'Large'] : p.m > .5 ? ['中等个头', 'Middling in size'] : ['小个子', 'Small'], from = upOf(s);
  return T(`${big[0]}，${place2(s)}。`, `${big[1]}. ${place2(s)}. `) + (from ? T(`${yearOf(s.born)}从${nm(from)}里分出来。`, `Split from ${nm(from)} in ${yearOf(s.born).toLowerCase()}.`) : s.born < 5 ? T('这个世界最早的几种之一。', 'One of the first species of this world.') : s.al ? T(`${yearOf(s.born)}从天上来的。`, `Came from the sky in ${yearOf(s.born).toLowerCase()}.`) : T(`${yearOf(s.born)}从别处搬来的。`, `Came from elsewhere in ${yearOf(s.born).toLowerCase()}.`));
}
let specId = 0, specNow = null;
const kinBtn = q => { const b = el('button', q.n ? '' : 'gone'); b.append(face(q), el('span', '', nm(q))); b.onclick = () => spec(q.id); return b; };
function spec(id, was, t) {
  const s = world.species.get(id) || (was && { id: 0, name: was.name, ref: was.g, par: 0, fam: 0, born: t || 5, n: 0, peak: was.n, total: was.n, lost: 1 }); if (!s) return; specId = s.id; specNow = s;
  $('spec').hidden = false; $('spec').scrollTop = 0; $('pState').textContent = s.n ? alive(s.n) : s.died ? T(`${yearOf(s.died)}灭绝`, `Extinct since ${yearOf(s.died).toLowerCase()}`) : T('已经没有了', 'No longer here'); $('pNote').textContent = '';
  $('pName').textContent = nm(s); $('pForm').hidden = true; $('pRe').hidden = !s.id; $('pText').textContent = s.lost ? kindName(s.ref) : intro(s); const c = $('pPic'); Body.portrait(c, s.ref, 1, styleAt(s.born));
  const g = s.ref, live = world.creatures.filter(q => !q.dead && q.sp === s.id); facts($('pFacts'), [...describe({ g, p: phenotype(g) }), [T('数量', 'Numbers'), T(`最多时 ${s.peak} 只，一共出生过 ${s.total} 只`, `${s.peak} at most, ${s.total} ever born`)]]);
  $('pSee').hidden = !live.length; $('pSee').onclick = () => { const q = live.find(q => world.byId.has(q.id)); if (!q) return; open('card'); sel = q.id; lastSel = q; follow = true; cam.z = Math.max(cam.z, 2.4); card(); };
  const kin = s.id ? [...world.species.values()].filter(q => q.fam === s.fam && q !== s && (q.n > 0 || q.peak >= 5)).sort((a, b) => b.n - a.n) : []; $('pKinT').hidden = $('pKin').hidden = !kin.length; $('pKin').replaceChildren(...kin.slice(0, 24).map(kinBtn));
  const L = linesOf(s); $('pLineT').hidden = $('pLine').hidden = L.length < 2;
  $('pLine').replaceChildren(...L.map((q, i) => { const b = el('button', 'step' + (q === s ? ' me' : '')), t = el('span'); t.append(el('b', '', nm(q)), el('span', 'dim', i ? differ(L[i - 1].ref, q.ref) : T('最早的祖先', 'The first ancestor'))); b.append(face(q), t); b.onclick = () => { if (q !== s) spec(q.id); }; return b; }));
  const kids = [...world.species.values()].filter(q => s.id && q.par === s.id && (q.peak >= 5 || q.n > 0)); $('pKidsT').hidden = !kids.length;
  $('pKids').replaceChildren(...kids.map(q => { const b = el('button', 'step'), t = el('span'); t.append(el('b', '', nm(q)), el('span', 'dim', `${differ(s.ref, q.ref)}${T('。', '. ')}${q.n ? alive(q.n) : T('已灭绝', 'Extinct')}`)); b.append(face(q), t); b.onclick = () => spec(q.id); return b; }));
  const ev = s.par ? world.log.filter(l => (l.kind === 'you' || l.kind === 'rule' || l.kind === 'doom') && l.t < s.born && l.t > s.born - YEAR) : []; $('pWhyT').hidden = !ev.length; $('pWhy').replaceChildren(...ev.slice(-4).map(l => el('p', l.kind === 'doom' ? '' : 'mine', Lang.log(l.text, l.kind))));
}
$('pShot').onclick = async () => {
  const s = specNow; if (!s) return; try { await document.fonts.load('64px "Life Old"'); } catch {} const lines = [nm(s), s.lost ? kindName(s.ref) : place2(s), `${title()} · ${s.died ? T(`${yearOf(s.born)}到${yearOf(s.died)}`, `Years ${yr(s.born)} to ${yr(s.died)}`) : T(`${yearOf(s.born)}起`, `Since ${yearOf(s.born).toLowerCase()}`)}`]; lines.font = getComputedStyle(document.body).fontFamily;
  const im = Body.photo(s.ref, styleAt(s.born), lines), b = await new Promise(ok => im.toBlob(ok, 'image/png')); im.width = 1; const n = `${nm(s).replace(/\s+/g, '-')}.png`; give(new File([b], n, { type: 'image/png' }), t => { $('pNote').textContent = t; });
};
$('pRe').onclick = () => { $('pForm').hidden = false; $('pNew').value = $('pName').textContent; $('pNew').focus(); $('pNew').select(); };
$('pForm').onsubmit = e => {
  e.preventDefault(); const s = world.species.get(specId), n = $('pNew').value.replace(/[<>&"'`（）：，。“”]/g, '').trim().slice(0, 24); if (!s || !n || n === nm(s)) { $('pForm').hidden = true; return; } if ([...world.species.values()].some(q => q !== s && (q.name === n || nm(q) === n))) { $('pNote').textContent = T('这个名字已经有了，换一个。', 'That name is taken. Try another.'); return; }
  const old = s.name; s.name = n; const others = [...world.species.values()].map(q => q.name).filter(q => q !== n && q.length > old.length && q.includes(old)).sort((a, b) => b.length - a.length), fix = t => { if (!t || !t.includes(old)) return t; others.forEach((q, i) => { t = t.split(q).join(`\u0001${i}\u0002`); }); t = t.split(old).join(n); return t.replace(/\u0001(\d+)\u0002/g, (_, i) => others[i]); };   // “大锈瓮”里也有“锈瓮”，先护住再换
  for (const l of world.log) l.text = fix(l.text); for (const p of world.pages) { for (const v of p.ev) v.text = fix(v.text); if (p.text) p.text = fix(p.text); for (const q of p.tops) if (q.name === old) q.name = n; } for (const q of world.species.values()) if (q.famName === old) q.famName2 = n;
  spec(s.id); atlasKey = ''; atlas(); if (!$('all').hidden) { drawn = 0; $('logs').replaceChildren(); logs(); } if (!$('card').hidden) { chainFor = 0; card(); }
};
$('bSpec').onclick = () => { if (lastSel) spec(lastSel.sp); };
let atlasKey = '', atlasTree = true, atlasAll = false, openAll = false, opened = new Set(), shut = new Set(), tv = { x: 0, y: 0, z: 1, w: 1, h: 1, fresh: true };
/* 大类：一类里的小种都归到最早那种名下；类和类之间按祖先连起来 */
function families() {
  const F = new Map(), S = world.species; for (const s of S.values()) { if (!(s.n > 0 || s.peak >= 5 || s.id === s.fam)) continue; const id = S.has(s.fam) ? s.fam : s.id; let f = F.get(id); if (!f) F.set(id, f = { id, head: S.get(id), list: [], n: 0, peak: 0, kids: [] }); f.list.push(s); f.n += s.n; f.peak = Math.max(f.peak, s.peak); }
  for (const f of F.values()) { let q = upOf(f.head); while (q && (!F.has(q.fam) || q.fam === f.id)) q = upOf(q); f.up = q ? F.get(q.fam) : null; f.list.sort((a, b) => b.n - a.n || b.peak - a.peak); f.top = f.list[0].n || !f.head ? f.list[0] : f.head; }
  const keep = new Set(); for (const f of F.values()) if (f.n > 2 || (atlasAll && f.peak >= 5)) for (let q = f, i = 0; q && i < 200 && !keep.has(q); q = q.up, i++) keep.add(q);
  for (const f of keep) if (f.up && keep.has(f.up)) f.up.kids.push(f); for (const f of keep) f.kids.sort((a, b) => a.head.born - b.head.born); return [...keep].sort((a, b) => a.head.born - b.head.born);
}
const small2 = f => f.list.filter(s => atlasAll ? s.n > 0 || s.peak >= 5 : s.n > 0);
function atlas() {
  if ($('atlas').hidden) return; const F = families(), key = [atlasTree, atlasAll, openAll, Lang.en, ...opened, '|', ...shut, ...F.map(f => `${f.id}:${small2(f).length}${f.n ? '' : 'x'}`)].join(); for (const e of document.querySelectorAll('[data-n]')) { const f = F.find(f => f.id === +e.dataset.n); if (f && f.n) e.textContent = alive(f.n); } if (key === atlasKey) return; atlasKey = key;
  $('aTree').setAttribute('aria-pressed', atlasTree); $('aList').setAttribute('aria-pressed', !atlasTree); $('aAll').checked = atlasAll; document.querySelector('#aTop .tr').hidden = !atlasTree; const live = F.filter(f => f.n > 0).length, sp = [...world.species.values()].filter(s => s.n > 2).length;
  $('aSay').textContent = T(`活着 ${live} 大类、${sp} 小种。`, `${live} families and ${sp} species alive. `) + (atlasTree ? T('左边变成了右边。点 ＋ 往下展开一层；拖着走，滚轮或双指放大缩小。', 'The left became the right. Tap + to open one level; drag to move, scroll or pinch to zoom.') : T('同一类放在一起，点一个看介绍。', 'Families are kept together. Tap one to read about it.'));
  const box = $('aBody'), oldTop = box.scrollTop; box.className = atlasTree ? 'tree' : 'list';
  if (!atlasTree) { box.replaceChildren(...F.filter(f => f.n > 0 || atlasAll).sort((a, b) => b.n - a.n).map(f => { const c = el('section'), h = el('h3', '', nm(f.head)), k = el('div', 'kin'); h.append(el('span', 'dim', `${T('　', '  ')}${kindName(f.top.ref)}${T('，', ', ')}${f.n ? alive(f.n) : T('已灭绝', 'extinct')}`)); k.append(...small2(f).slice(0, 40).map(kinBtn)); c.append(h, k); return c; })); box.scrollTop = oldTop; return; }
  const CW2 = 246, isOpen = (f, d) => openAll ? !shut.has(f.id) : opened.has(f.id) || (d < 1 && !shut.has(f.id)), nodes = [], links = [], roots = F.filter(f => !f.up); let y = 14, deep = 0;
  const put = (f, d) => { deep = Math.max(deep, d); const chips = openAll ? small2(f).filter(s => s !== f.top) : [], hgt = 92 + Math.ceil(chips.length / 3) * 76, o = isOpen(f, d), y0 = y; let mid; if (o && f.kids.length) { const ys = f.kids.map(k => put(k, d + 1)); mid = Math.max(y0 + 46, (ys[0] + ys[ys.length - 1]) / 2); y = Math.max(y, mid - 46 + hgt); } else { mid = y + 46; y += hgt; } nodes.push({ f, d, y: mid - 46, chips, o }); if (o) for (const k of f.kids) links.push([f, k]); return mid; }; roots.forEach(f => put(f, 0));
  const at = new Map(nodes.map(n => [n.f, n])), count = f => f.kids.reduce((a, k) => a + 1 + count(k), 0), w = (deep + 1) * CW2 + 20, h = y + 10, NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), wrap = el('div', 'canopy'); svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('aria-hidden', 'true'); wrap.style.width = w + 'px'; wrap.style.height = h + 'px'; wrap.append(svg);
  for (const [a, b] of links) { const p = at.get(a), q = at.get(b), x0 = p.d * CW2 + 218, y0 = p.y + 34, x1 = q.d * CW2 + 14, y1 = q.y + 34, r = Body.rng(b.id * 31 + 5); for (let i = 0; i < 3; i++) { const e = document.createElementNS(NS, 'path'), j = () => (r() - .5) * 6; e.setAttribute('d', `M${x0} ${y0 + j() * .4}C${x0 + 26} ${y0 + j()} ${x1 - 26} ${y1 + j()} ${x1} ${y1 + j() * .3}`); e.setAttribute('stroke', i ? '#5a4728' : colOf(b.head)); e.setAttribute('stroke-width', i ? .5 + r() * .5 : Math.min(7, 2 + Math.sqrt(count(b)))); e.setAttribute('fill', 'none'); e.setAttribute('stroke-linecap', 'round'); e.setAttribute('opacity', b.n || count(b) ? 1 : .35); svg.append(e); } }
  for (const { f, d, y, chips, o } of nodes) { const c = el('div', 'node' + (f.n ? '' : ' gone')), a = el('button', 'pb'), b = el('button', 'txt'), s = f.top, n = el('span', 'dim', f.n ? alive(f.n) : T(`${yearOf(f.head.died || s.died || s.born)}灭绝`, 'extinct')); if (f.n) n.dataset.n = f.id; a.append(face(s)); a.setAttribute('aria-label', nm(f.head)); b.append(el('b', '', nm(f.head)), el('span', 'dim', kindName(s.ref)), n); a.onclick = b.onclick = () => spec(s.id); c.append(a, b); c.style.cssText = `left:${d * CW2 + 14}px;top:${y}px;width:204px`;
    if (f.kids.length) { const m = el('button', 'more', o ? '−' : '+'); m.setAttribute('aria-label', o ? T('收起') : T('展开')); m.title = T(`后代 ${count(f)} 类`, `${count(f)} descendant families`); m.onclick = () => { if (o) { opened.delete(f.id); shut.add(f.id); } else { opened.add(f.id); shut.delete(f.id); } atlas(); }; c.append(m); }
    if (chips.length) { const k = el('div', 'kin'); k.append(...chips.map(kinBtn)); c.append(k); } wrap.append(c); }
  tv.w = w; tv.h = h; tv.nodes = nodes; box.replaceChildren(wrap); if (tv.fresh) { tv.fresh = false; tv.z = clamp(Math.min(box.clientWidth / w, box.clientHeight / h), innerWidth < 640 ? .62 : .8, 1); tv.x = 0; tv.y = h * tv.z < box.clientHeight ? (box.clientHeight - h * tv.z) / 2 : 0; } treeAt();
}
function treeAt() { const box = $('aBody'), w = box.clientWidth, h = box.clientHeight, a = tv.w * tv.z, b = tv.h * tv.z; tv.x = a < w ? clamp(tv.x, 0, w - a) : clamp(tv.x, w - a - 60, 60); tv.y = b < h ? clamp(tv.y, 0, h - b) : clamp(tv.y, h - b - 60, 60); const c = box.firstChild; if (c && atlasTree) c.style.transform = `translate(${tv.x}px,${tv.y}px) scale(${tv.z})`; }
function treeZoom(k, px, py) { const box = $('aBody'), z = clamp(tv.z * k, .06, 2.4); px ??= box.clientWidth / 2; py ??= box.clientHeight / 2; tv.x = px - (px - tv.x) * z / tv.z; tv.y = py - (py - tv.y) * z / tv.z; tv.z = z; treeAt(); }
function treeFit() { const box = $('aBody'); tv.z = clamp(Math.min(box.clientWidth / tv.w, box.clientHeight / tv.h), .06, 1); tv.x = (box.clientWidth - tv.w * tv.z) / 2; tv.y = (box.clientHeight - tv.h * tv.z) / 2; treeAt(); }
{ const box = $('aBody'), P = new Map(); let gone = 0, gap = 0; const pt = e => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  box.addEventListener('wheel', e => { if (!atlasTree) return; e.preventDefault(); const p = pt(e); treeZoom(Math.exp(-e.deltaY * .0016), p.x, p.y); }, { passive: false });
  box.addEventListener('pointerdown', e => { if (!atlasTree) return; if (!P.size) gone = 0; P.set(e.pointerId, pt(e)); if (P.size === 2) { const [a, b] = [...P.values()]; gap = Math.hypot(a.x - b.x, a.y - b.y); } });
  addEventListener('pointermove', e => { const o = P.get(e.pointerId); if (!o) return; const p = pt(e), dx = p.x - o.x, dy = p.y - o.y; gone += Math.abs(dx) + Math.abs(dy); P.set(e.pointerId, p); if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a.x - b.x, a.y - b.y); tv.x += dx / 2; tv.y += dy / 2; treeZoom(g / (gap || g), (a.x + b.x) / 2, (a.y + b.y) / 2); gap = g; } else { tv.x += dx; tv.y += dy; treeAt(); } });
  const off = e => { P.delete(e.pointerId); gap = 0; }; addEventListener('pointerup', off); addEventListener('pointercancel', off); box.addEventListener('click', e => { if (atlasTree && gone > 8) { e.stopPropagation(); e.preventDefault(); } }, true); }
$('bAtlas').onclick = () => { if (!$('atlas').hidden) { open(''); return; } open('atlas'); atlasKey = ''; tv.fresh = true; atlas(); };
$('aTree').onclick = () => { atlasTree = true; atlas(); }; $('aList').onclick = () => { atlasTree = false; atlas(); }; $('aAll').onchange = e => { atlasAll = e.target.checked; atlas(); };
$('aFit').onclick = treeFit; $('aIn').onclick = () => treeZoom(1.35); $('aOut').onclick = () => treeZoom(1 / 1.35); $('aOpen').onclick = () => { openAll = true; shut.clear(); opened.clear(); atlas(); treeFit(); }; $('aShut').onclick = () => { openAll = false; opened.clear(); shut.clear(); for (const f of families()) shut.add(f.id); atlas(); treeFit(); };

/* ---------- 规则面板 ---------- */
let ruleTimer = 0;
function changed(msg) { rules = world.rules; store.set('alife-rules', rules); clearTimeout(ruleTimer); ruleTimer = setTimeout(() => { world.say(msg, 0, 'rule'); text(); drawRiver(); }, 700); }
const pick = (o, v, id, label) => { const s = el('select'); s.id = id; s.setAttribute('aria-label', label); for (const [k, t] of Object.entries(o)) { const q = el('option', '', T(t)); q.value = k; q.selected = k === v; s.append(q); } return s; };
function panel() {
  const R = world.rules;
  $('lines').replaceChildren(...R.lines.map((l, i) => { const d = el('div', 'say'), w = pick(whenT, l.when, 'w' + i, T('什么时候', 'When')), t = pick(thenT, l.then, 't' + i, T('会怎样', 'What happens')), x = el('button', '', T('删', '✕')), n = el('span', 'dim hit'), say = () => changed(`你定了一条：当${whenT[l.when]}，就${thenT[l.then]}`); n.id = 'n' + i; x.setAttribute('aria-label', T('删掉这条', 'Delete this law')); d.append(el('span', '', T('当', 'When')), w, el('span', '', T('就', 'then')), t, x, n);
    w.onchange = e => { l.when = e.target.value; l.hits = 0; say(); }; t.onchange = e => { l.then = e.target.value; l.hits = 0; say(); }; x.onclick = () => { R.lines.splice(i, 1); panel(); changed(`你取消了一条：当${whenT[l.when]}，就${thenT[l.then]}`); }; return d; }));
  $('bAdd').hidden = R.lines.length >= 8;
  $('odds').replaceChildren(...Object.entries(oddT).map(([k, t]) => { const l = el('label', 'odd'), c = el('input'); c.type = 'checkbox'; c.id = 'o-' + k; c.checked = !!R.odd[k]; c.onchange = () => { R.odd[k] = c.checked ? 1 : 0; changed(`你${R.odd[k] ? '打开' : '关掉'}了“${t.split('：')[0]}”`); }; l.append(c, el('span', '', T(t))); return l; }));
  $('dials').replaceChildren(...Object.entries(dialT).map(([k, t]) => { const d = el('div', 'dial'), l = el('label', '', T(t)), r = el('input'), o = el('output', '', R.d[k] + '×'); l.htmlFor = r.id = 'd-' + k; r.type = 'range'; r.min = 0; r.max = 4; r.step = .1; r.value = R.d[k]; r.oninput = () => { R.d[k] = +r.value; o.textContent = R.d[k] + '×'; changed(`你把“${t}”调到 ${R.d[k]} 倍`); }; d.append(l, r, o); return d; }));
}
const any = a => a[Math.random() * a.length | 0];
$('bAdd').onclick = () => { const l = { when: 'bitten', then: 'split', on: 1 }; if (world.rules.lines.some(q => q.when === 'bitten')) { l.when = any(WHEN); l.then = any(THEN); } world.rules.lines.push(l); panel(); changed(`你定了一条：当${whenT[l.when]}，就${thenT[l.then]}`); };
$('bDice').onclick = () => { const safe = THEN.filter(t => t !== 'die' && t !== 'root'), ws = WHEN.slice().sort(() => Math.random() - .5); world.rules.lines = [0, 1, 2].map(i => ({ when: ws[i], then: any(safe), on: 1 })); panel(); changed('你换了三条规则：' + world.rules.lines.map(l => `${whenT[l.when]}就${thenT[l.then]}`).join('，')); };
$('bReset').onclick = () => { world.rules = World.rules(); panel(); changed('你把规则恢复了原样'); };
// 点到的不是动物：植物、尸体、地面也要说得出是什么
const eats = (g, q) => Math.exp(-((q.chem - g[G.gut]) ** 2) / .24) * Math.min(1, 1.25 * (1 - g[G.diet]));
function lookAt(x, y) {
  let o = 0, d = 9; for (const p of world.plants) { const q = Math.hypot(p.x - x, p.y - y), u = Body.radius(p.max) * (.42 + .58 * Math.sqrt(p.e / p.max)); if (q < u + 5 && q / u < d) { d = q / u; o = p; } }
  let c = 0, e = 30; for (const p of world.corpses) { const q = Math.hypot(p.x - x, p.y - y); if (q < e) { e = q; c = p; } }
  const next = c ? { kind: 'dead', o: c, x: c.x, y: c.y } : o ? { kind: 'plant', o, x: o.x, y: o.y } : { kind: 'land', x: clamp(x, 0, W - 1), y: clamp(y, 0, H - 1) };
  open('thing'); thing = next; tell(); reveal(thing.x, thing.y);
}
function tell() {
  if (!thing) return; const c = world.cell(thing.x, thing.y), Te = world.T[c], M = world.M[c], L = world.Lt[c], o = thing.o, land = T(`这块地${temp(Te)}，${damp(M)}，${lum(L)}。`, `This ground is ${temp(Te)}, ${damp(M)} and ${lum(L)}. `);
  const pic = $('tPic'); pic.hidden = thing.kind !== 'plant'; let name, say; const S = [...world.species.values()].filter(s => s.n > 1);
  if (thing.kind === 'plant') {
    const on = world.plants.includes(o); name = Body.plantName(o, Lang.en); const who = S.map(s => [s, eats(s.ref, o)]).filter(q => q[1] > .45 && phenotype(q[0].ref).sun < .3).sort((a, b) => b[1] - a[1]).slice(0, 3).map(q => nm(q[0])), fit = Math.exp(-((Te - o.t) ** 2 + (M - o.w) ** 2) / .05);
    say = !on ? T('这一棵已经枯了。', 'This one has withered.') : (o.e < .12 ? T('被啃得只剩根了，过一阵会再长。', 'Eaten down to the root. It will grow back in time.') : o.e > o.max * .6 ? T('长得很满，快要撒种子。', 'Fully grown and about to seed.') : T('正在长。', 'Still growing.')) + T('颜色就是它的味道，', ' Its colour is its taste: ') + (who.length ? T(`现在${join(who)}吃得惯。`, `${join(who)} can stomach it.`) : T('现在没有谁吃得惯。', 'nobody here can stomach it now.')) + T(`它喜欢${temp(o.t)}、${damp(o.w)}的地方，`, ` It likes places that are ${temp(o.t)} and ${damp(o.w)}; `) + (fit > .6 ? T('这里很合适。', 'this one suits it well.') : fit > .25 ? T('这里还行。', 'this one will do.') : T('这里不合适，长得慢。', 'this one does not suit it, so it grows slowly.'));
    if (pic.o !== o || pic.look !== look) { pic.o = o; pic.look = look; const d = Math.min(2, devicePixelRatio || 1), w = pic.clientWidth, h = pic.clientHeight; pic.width = w * d; pic.height = h * d; const im = Body.flora(o, h * d * .5, look).cv, q = pic.getContext('2d'); q.drawImage(im, (pic.width - pic.height) / 2, 0, pic.height, pic.height); }
    $('tLand').textContent = land;
  } else if (thing.kind === 'dead') {
    const s = world.species.get(o.sp), left = world.corpses.includes(o); name = T(`${nm(s)}的尸体`, `Remains of ${nm(s)}`); say = left ? T(`还剩 ${Math.max(1, Math.round(o.e / o.e0 * 100))}%。爱吃肉的会来吃，剩下的烂进土里，让旁边的植物长得更快。`, `${Math.max(1, Math.round(o.e / o.e0 * 100))}% left. Meat-eaters will come for it; the rest rots into the soil and feeds the plants nearby.`) : T('已经烂光，进到土里了。', 'Rotted away and gone into the soil.'); $('tLand').textContent = land;
  } else {
    const like = S.map(s => [s, Math.abs(s.ref[G.tOpt] - Te) + Math.abs(s.ref[G.wOpt] - M)]).sort((a, b) => a[1] - b[1]), near = like.filter(q => q[1] < .3).slice(0, 3).map(q => nm(q[0])), bad = like.filter(q => q[1] > .55).slice(-3).map(q => nm(q[0])), cutOff = world.blocked(thing.x, thing.y);
    name = cutOff ? T('一条沟', 'A ditch') : T('一块地', 'A patch of ground'); say = cutOff ? T('活物过不去，植物的种子能飘过去。', 'Creatures cannot cross. Seeds can drift over.') : land + (near.length ? T(`${join(near)}待着舒服。`, `${join(near)} feel at home here. `) : '') + (bad.length ? T(`${join(bad)}在这儿难受，待久了会死。`, `${join(bad)} suffer here and would die in time. `) : '') + T('土', 'The soil is ') + L2(world.N[c] / 1.2, ['很瘦，植物长不快。', '一般。', '很肥，植物长得快。'], ['poor, so plants grow slowly.', 'ordinary.', 'rich, so plants grow fast.']); $('tLand').textContent = T('想改这块地，用下面的加热、降温、弄湿、晒干。', 'To change it, use Warmer, Cooler, Wetter or Drier below.');
  }
  $('tName').textContent = name; $('tText').textContent = say;
}
function hits() { if (!$('rules').hidden) world.rules.lines.forEach((l, i) => { const e = $('n' + i); if (e) e.textContent = l.hits ? T(`已经发生 ${l.hits} 次`, `Has happened ${l.hits} times`) : T('还没发生过', 'Has not happened yet'); }); }
// 现成的例子
const TRY = [['被咬就裂成两只', '越咬越多', { lines: [['bitten', 'split']] }], ['饿了就扎根，变成植物', '虫和草的界线没了', { lines: [['hungry', 'root']] }], ['碰到别的种，就变得像对方', '最后可能都长成一个样', { lines: [['stranger', 'copy']] }], ['吃谁像谁', '吃肉的会变成拼起来的怪物', { odd: ['chimera'] }]];
const tryBtn = (a, b, f) => { const e = el('button', 'try', T(a)); e.append(el('span', 'dim', T(b))); e.onclick = f; return e; };
let goneN = -1, shownDoom = null, shownMinor = null, shownEra = '';
function shelves() {
  $('tries').replaceChildren(...TRY.map(([a, b, r]) => tryBtn(a, b, () => { if (r.lines) for (const [w, t] of r.lines) if (!world.rules.lines.some(l => l.when === w && l.then === t)) { world.rules.lines.unshift({ when: w, then: t, on: 1 }); world.rules.lines.length = Math.min(8, world.rules.lines.length); } if (r.odd) for (const k of r.odd) world.rules.odd[k] = 1; panel(); changed(`你定了一条：${a}`); $('rules').scrollTop = 0; })));
  $('kinds').replaceChildren(...Object.entries(DOOM).map(([k, d]) => tryBtn(d.name, d.note, () => { const p = k === 'meteor' || k === 'alien' ? [cam.x, cam.y] : []; if (world.doom(k, ...p)) { if (!speed) { speed = 1; bar(); } if (innerWidth < 640) open(''); dooms(); text(); } })));
}
function omen(name, note, minor) { const o = $('omen'); o.hidden = false; $('omenT').textContent = name; $('omenS').textContent = note; o.classList.toggle('minor', !!minor); o.classList.remove('go'); void o.offsetWidth; o.classList.add('go'); }
function dooms() {
  const E = world.event, N = world.minor; if (E && E !== shownDoom) { shownDoom = E; grounded = Math.min(grounded, frame - 240); const l = Lang.log(`${DOOM[E.kind].name}：${E.note || DOOM[E.kind].note}`, 'doom'), i = l.search(/[:：]/); omen(T(DOOM[E.kind].name), l.slice(i + 1).trim()); } if (N && N !== shownMinor) { shownMinor = N; const l = world.log.filter(l => l.kind === 'small').pop(); if (l && MINOR[N.kind]) omen(T(MINOR[N.kind].name), Lang.log(l.text, 'small'), 1); }
  { const e = world.era(), i = e.k > .5 ? e.b : e.a, k = world.seed + ':' + i; if (shownEra !== k) { if (shownEra.startsWith(world.seed + ':')) omen(T(`${ERAS[i]}时代`, `The ${T(ERAS[i])} age`), T('世界慢慢换了样子', 'The look of the world is turning')); shownEra = k; } }
  if ($('ends').hidden) return; $('dNow').textContent = E ? T(`${DOOM[E.kind].name}正在发生，还有 ${Math.max(1, Math.ceil((E.dur - world.t + E.t) / YEAR * 12))} 个月。`, `${T(DOOM[E.kind].name)} is under way, with ${Math.max(1, Math.ceil((E.dur - world.t + E.t) / YEAR * 12))} months to go.`) : world.dooms ? T(`这个世界经历过 ${world.dooms} 次大事。`, `This world has been through ${world.dooms} great event${world.dooms > 1 ? 's' : ''}.`) : T('这个世界还没经历过大事。', 'This world has not been through any great event yet.'); for (const b of $('kinds').children) b.disabled = !!E;
  const L = [...world.species.values()].filter(s => s.n === 0 && s.peak >= 5).sort((a, b) => b.died - a.died); if (L.length === goneN) return; goneN = L.length; $('goneT').textContent = L.length ? T(`已经灭绝的 ${L.length} 种`, `${L.length} extinct species`) : T('还没有谁灭绝', 'Nobody has gone extinct yet');
  $('gone').replaceChildren(...L.slice(0, 60).map(s => { const f = el('button', 'fig'), c = el('canvas'), t = el('span', '', nm(s)); c.gene = s.ref; c.gone = true; c.look = styleAt(s.born); seen.observe(c); t.append(el('span', 'dim', T(`第 ${yr(s.born)} 年到第 ${yr(s.died)} 年`, `Years ${yr(s.born)} to ${yr(s.died)}`))); f.onclick = () => spec(s.id); f.append(c, t); return f; }));
}
$('bEnds').onclick = () => { goneN = -1; open($('ends').hidden ? 'ends' : ''); dooms(); };
$('bHelp').onclick = () => { open($('help').hidden ? 'help' : ''); if (!$('help').hidden) fold(false); };
document.querySelectorAll('#chNav button').forEach(b => b.onclick = () => { document.querySelectorAll('#chNav button').forEach(q => q.setAttribute('aria-pressed', String(q === b))); document.querySelectorAll('.chapter').forEach(c => c.classList.toggle('on', c.dataset.ch === b.dataset.ch)); $('help').scrollTop = 0; });
function fold(f) { $('help').classList.toggle('folded', f); $('bFold').textContent = f ? '▸ ' + T('展开') : '▾ ' + T('收起'); $('bFold').setAttribute('aria-expanded', String(!f)); }
$('bFold').onclick = () => { const f = !$('help').classList.contains('folded'); fold(f); if (f) store.set('alife-manual-seen', 5); };
/* 手册开头：从一个细胞到怪东西 */
function evo() {
  const mkG = (s, o) => { const r = Body.rng(s), g = Float32Array.from(Life.GENES, () => .3 + r() * .4); for (let i = 32; i < g.length; i++) if (i !== 35 && i !== 36) g[i] = .05; for (const k in o) g[G[k]] = o[k]; return g; };
  const four = [['单细胞', mkG(3, { cx: .12, plan: .1, hue: .16, wid: .2, tint: .7 })], ['软体', mkG(5, { cx: .4, plan: .6, len: .7, hue: .1, tint: .8 })], ['虫', mkG(9, { cx: .57, plan: .5, hue: .8, legs: .5, tint: .8, eyes: .6 })], ['怪东西', mkG(27, { cx: .92, plan: .2, fly: .8, petal: .85, bead: .8, hue: .55, tint: .9, len: .6 })], ['站起来的', mkG(31, { cx: .95, plan: .2, rise: .8, crown: .85, hue: .8, tint: .8, len: .7, eyes: .5, v: .3, skin: .2 })]];
  if (!$('evo').children.length) $('evo').append(...four.map(() => { const d = el('div'); d.append(el('canvas'), el('span')); return d; })); $('evo').setAttribute('data-live', ''); four.forEach(([t, g], i) => { const d = $('evo').children[i]; d.lastChild.textContent = T(t); requestAnimationFrame(() => Body.portrait(d.firstChild, g, 1, Body.style({ a: i > 2 ? 4 : 0, b: i > 2 ? 4 : 0, k: 0 }))); });
}
$('bRules').onclick = () => { if ($('rules').hidden) { panel(); open('rules'); } else open(''); };
$('bLog').onclick = () => open($('all').hidden ? 'all' : ''); $('bFollow').onclick = () => { follow = !follow; if (follow && cam.z < 2) cam.z = 2; card(); };

/* ---------- 工具、速度、收起、全屏 ---------- */
function bar() {
  $('tools').replaceChildren(...TOOLS.map(([k, t]) => { const b = el('button', '', T(t)); b.dataset.k = k; b.setAttribute('aria-pressed', String(k === tool)); b.onclick = () => { tool = tool === k ? '' : k; cv.classList.toggle('paint', !!tool); if (!tool) brushAt = null; bar(); }; return b; }));
  $('speeds').replaceChildren(...SPEEDS.map(([k, t]) => { const b = el('button', '', T(t)); b.dataset.s = k; b.setAttribute('aria-pressed', String(k === speed)); b.onclick = () => { speed = k; bar(); }; return b; }));
}
const mode = (c, on) => { document.body.classList.toggle(c, on); resize(); };
$('bLow').onclick = () => mode('low', true); $('fBar').onclick = () => { mode('low', false); };
$('bWide').onclick = () => { mode('wide', true); const f = document.documentElement.requestFullscreen; if (f && !matchMedia('(pointer:coarse)').matches) f.call(document.documentElement).catch(() => {}); };
$('fExit').onclick = () => { mode('wide', false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('wide')) mode('wide', false); });
addEventListener('keydown', e => { if (/INPUT|SELECT|BUTTON|TEXTAREA/.test(e.target.tagName)) return; if (e.key === ' ') { e.preventDefault(); speed = speed ? 0 : 1; bar(); } if (e.key === '0') whole(); if (e.key === 'Escape') { tool = ''; brushAt = null; cv.classList.remove('paint'); open(''); bar(); if (document.body.classList.contains('wide')) $('fExit').click(); } });
function tongue() { const b = $('lang'), z = el(Lang.en ? 'span' : 'b', '', '中'), e = el(Lang.en ? 'b' : 'span', '', 'EN'); b.replaceChildren(z, ' / ', e); b.setAttribute('aria-label', Lang.en ? '切换到中文' : 'Switch to English'); b.lang = Lang.en ? 'zh' : 'en'; $('bSkip').textContent = T(jump ? '停下' : '快进 10 代'); }
$('lang').onclick = () => { const id = ([...document.querySelectorAll('.sheet')].find(s => !s.hidden) || {}).id || ''; Lang.set(Lang.en ? 'zh' : 'en'); words(); if (id && id !== 'card' && id !== 'thing') { open(id === 'spec' ? '' : id); if (id === 'rules') panel(); if (id === 'saves') shelf(); if (id === 'era') ages(); if (id === 'shot') shots(); if (id === 'atlas') { atlasKey = ''; atlas(); } goneN = -1; dooms(); } else open(''); };
function words() { tongue(); bar(); shelves(); fold($('help').classList.contains('folded')); chainFor = 0; shownLog = 0; $('spec').hidden = true; $('omen').classList.remove('go'); if (world) text(); }

/* ---------- 手 ---------- */
const ptr = new Map(); let moved = 0, painted = 0, pinch = 0, lastDid = {};
const at = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
function zoomAt(p, k) { const [a, b] = toWorld(p.x, p.y); cam.z = clamp(cam.z * k, minZ(), MAXZ); cam.x = a - (p.x - view.w / 2) / cam.z; cam.y = b - (p.y - view.h / 2) / cam.z; fixCam(); }
function dab(p) { const [x, y] = toWorld(p.x, p.y); world.brush(tool, x, y, 130, .035); painted++; }
let holding = 0;
cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch {} const p = at(e); ptr.set(e.pointerId, p); if (ptr.size === 1) moved = 0; slide = null; if (ptr.size === 1 && tool) { brushAt = p; holding = 1; dab(p); } if (ptr.size === 2) { moved = 99; holding = 0; const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
cv.addEventListener('pointermove', e => { const p = at(e), o = ptr.get(e.pointerId); if (tool) brushAt = p; if (!o) return; const mx = p.x - o.x, my = p.y - o.y; moved += Math.abs(mx) + Math.abs(my);
  if (ptr.size === 2) { ptr.set(e.pointerId, p); const [a, b] = [...ptr.values()], q = Math.hypot(a.x - b.x, a.y - b.y); zoomAt({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, q / (pinch || q)); pinch = q; cam.x -= mx / 2 / cam.z; cam.y -= my / 2 / cam.z; fixCam(); return; }
  if (tool) { if (tool === 'ditch' || tool === 'fill') { const n = Math.ceil(Math.hypot(mx, my) / 5); for (let i = 1; i <= n; i++) dab({ x: o.x + mx * i / n, y: o.y + my * i / n }); } } else if (moved > 5) { follow = false; cam.x -= mx / cam.z; cam.y -= my / cam.z; fixCam(); }
  ptr.set(e.pointerId, p); });
const up = e => { if (!ptr.has(e.pointerId)) return; const p = at(e), was = ptr.size; ptr.delete(e.pointerId); holding = 0;
  if (tool && painted) { painted = 0; if (!(lastDid[tool] > world.t - 600)) world.say(DID[tool], 0, 'you'); lastDid[tool] = world.t; text(); if (e.pointerType !== 'mouse') brushAt = null; }
  else if (!tool && was === 1 && moved < 8 && e.type === 'pointerup') { const [x, y] = toWorld(p.x, p.y); let b = 0, bd = 22 / cam.z + 6; for (const c of world.creatures) if (!c.dead) { const s = c.pts; let q = Math.hypot(c.x - x, c.y - y) - c.p.w * .3; if (c.p.up) { const k = world.size(c), v = c.y + c.p.L * .3 * k; q = Math.max(0, Math.abs(x - c.x) - c.p.w * .35 * k) + Math.max(0, y - v, v - c.p.L * k - y); } if (s && frame - c.seen < 3) for (let i = 0; i < 16; i += 2) q = Math.min(q, Math.hypot(s[i] - x, s[i + 1] - y)); if (q < bd) { bd = q; b = c; } } if (!b) { lookAt(x, y); drawRiver(); return; } open('card'); sel = b.id; lastSel = b; hiSp = 0; follow = false; card(); reveal(b.x, b.y); drawRiver(); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { if (!holding) brushAt = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(at(e), Math.exp(-e.deltaY * .0016)); }, { passive: false });
river.addEventListener('click', e => { const y = e.clientY - river.getBoundingClientRect().top; let b = 0, bd = 12; for (const l of lanes) { const d = Math.abs(l.y - y); if (d < bd) { bd = d; b = l.s; } } if (!b || hiSp === b.id) { hiSp = 0; drawRiver(); return; }
  const c = world.creatures.find(c => !c.dead && c.sp === b.id); if (c) { open('card'); sel = c.id; lastSel = c; card(); } else { open(''); spec(b.id); } hiSp = b.id; drawRiver(); });

/* ---------- 新世界、存档 ---------- */
// 开场先看最热闹的地方
function busy(w) { let b = { x: W / 2, y: H / 2 }, bs = -1; for (let i = 0; i < 60; i++) { const c = w.creatures[i * 7919 % w.creatures.length]; if (!c || c.dead) continue; let s = 0; const kinds = new Set(); for (const q of w.creatures) if (!q.dead && Math.abs(q.x - c.x) < 420 && Math.abs(q.y - c.y) < 260) { s++; kinds.add(q.fam || q.sp); } let g = 0; for (const p of w.plants) if (Math.abs(p.x - c.x) < 420 && Math.abs(p.y - c.y) < 260) g++; s = Math.min(s, 60) + Math.min(g, 60) + kinds.size * 22; if (s > bs) { bs = s; b = { x: c.x, y: c.y }; } } return b; }
function start(w) { world = w; lastPic = null; back = null; plate = job = null; gjob = -1; grounded = -999; drawn = 0; sel = 0; lastSel = null; chainFor = 0; hiSp = 0; follow = false; shownLog = 0; shownDoom = w.event; shownMinor = w.minor; shownEra = ''; ditchKey = ''; opened = new Set(); shut = new Set(); openAll = false; tv.fresh = true; if (world.log.length) shownLog = world.log[world.log.length - 1]; open(''); const m = busy(w); cam = { x: m.x, y: m.y, z: minZ() < coverZ() && w.t > YEAR * 3 ? minZ() : Math.max(minZ(), (innerWidth < 640 ? 1 : 1.2) * (w.t < YEAR * 3 ? 1.35 : 1)) }; fixCam(); text(); drawRiver(); news(T('点活物、植物或地面，看它是什么。', 'Tap a creature, a plant or the ground to see what it is.')); }
const landT = () => world.char && world.char.land && LANDS[world.char.land] ? T(LANDS[world.char.land].name) : '';
const snap = () => JSON.parse(JSON.stringify(world.save()));
// 现在这个世界一直自动记着，下次打开接着活。读不懂的旧存档先另外收好，不盖掉
let full = false;
function keep() { if (!ready || window.__paused) return; const ok = store.set('alife-last2', snap()); if (!ok && !full) { full = true; vault('readwrite', t => t.put(pack(1, title()))).then(() => { full = false; }, () => news(T('这台设备存不下了。请到“存档”里存成文件。', 'This device is out of room. Please save to a file under Saves.'))); } }
const fresh = () => new World(Math.random() * 2 ** 31 | 0, rules);
let jump = 0;
$('bSkip').onclick = () => { // 快进 10 代，边算边记
  if (jump) { jump = 0; return; } const w = world, to = w.pages[w.pages.length - 1].g + 10, t0 = w.t; jump = 1; tongue();
  const go = () => { if (!jump || world !== w || w.pages[w.pages.length - 1].g >= to || w.t - t0 > 15 * YEAR) { jump = 0; tongue(); logs(); drawRiver(); $('all').scrollTop = 1e9; return; } const s = performance.now(); while (performance.now() - s < 30) w.step(); setTimeout(go, 0); }; go(); };
$('bFirst').onclick = () => { $('all').scrollTop = $('all').scrollTop > 40 ? 0 : 1e9; };
// 自己存的档放在 IndexedDB 里；id 0 是换世界时自动留下的，1 是网页小仓库放不下时的自动存档，2 是读不出来的旧存档原样
let base = null;
const vault = (mode, f) => new Promise((ok, no) => {
  const go = () => { const tx = base.transaction('saves', mode), q = f(tx.objectStore('saves')); tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => no(tx.error); };
  if (base) { try { go(); } catch (e) { base = null; no(e); } return; }
  const r = indexedDB.open('alife', 1); r.onupgradeneeded = () => r.result.createObjectStore('saves', { keyPath: 'id' }); r.onerror = r.onblocked = () => no(r.error);
  r.onsuccess = () => { base = r.result; base.onclose = base.onversionchange = () => { if (base) base.close(); base = null; }; try { go(); } catch (e) { no(e); } };
});
const pack = (id, name) => ({ id, name, at: Date.now(), year: yr(world.t), alive: world.count(), world: snap() });
const code = () => world.seed.toString(36).toUpperCase(), title = () => T(`${code()} 号世界`, `World ${code()}`) + (landT() ? T('·', ', ') + landT() : '');
const told = t => { $('sNote').textContent = t; }, savedName = n => { const m = /^([0-9A-Z]+) 号世界(?:·(.+))?$/.exec(n), e = /^World ([0-9A-Z]+)(?:, (.+))?$/.exec(n); if (m && Lang.en) return `World ${m[1]}${m[2] ? ', ' + T(m[2]) : ''}`; if (e && !Lang.en) { const l = e[2] && Object.values(LANDS).find(q => Lang.EN[q.name] === e[2]); return `${e[1]} 号世界${l ? '·' + l.name : ''}`; } return n; };
const nope = () => T('这个浏览器不让网页存东西（无痕模式会这样）。请用“存成文件”。', 'This browser does not let pages keep anything (private windows do this). Please save to a file instead.');
// 换到另一个世界之前，先把现在这个留下
async function swap(w) { const old = pack(0, title()); start(w); rules = world.rules; keep(); try { await vault('readwrite', t => t.put(old)); return true; } catch { return false; } }
$('bNew').onclick = async () => { const n = title(), ok = await swap(fresh()); news(ok ? T(`新的世界是${landT()}。${n}收进“存档”了，随时能回去。`, `The new world is: ${landT()}. ${n} is under Saves whenever you want it.`) : T(`新的世界是${landT()}。`, `The new world is: ${landT()}.`)); omen(title(), T('一开始只有几种单细胞', 'At first there are only a few single cells'), 1); };
$('bSaves').onclick = () => { if (!$('saves').hidden) { open(''); return; } open('saves'); told(''); $('sName').value = ''; shelf(); };
$('sForm').onsubmit = async e => { e.preventDefault(); const o = pack(Date.now(), $('sName').value.trim().slice(0, 30) || title()); try { await vault('readwrite', t => t.put(o)); $('sName').value = ''; $('sName').blur(); told(T(`存好了：${o.name}`, `Saved: ${o.name}`)); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch { told(nope()); } shelf(); };
const stamp = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return T(`${d.getMonth() + 1} 月 ${d.getDate()} 日 ${p(d.getHours())}:${p(d.getMinutes())}`, d.toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })); };
async function shelf() {
  $('sName').placeholder = title(); let all = []; try { all = await vault('readonly', t => t.getAll()); } catch { told(nope()); }
  all.sort((a, b) => (a.id < 9) - (b.id < 9) || b.at - a.at); $('sNone').hidden = all.length > 0;
  $('sList').replaceChildren(...all.map(o => {
    const li = el('li'), btn = (t, f) => { const b = el('button', '', t); b.onclick = () => f(b); return b; }, raw = o.id === 2, n = savedName(o.name);
    li.append(el('h3', '', o.id === 0 ? T(`上一个：${n}`, `The one before: ${n}`) : raw ? T('读不出来的旧世界，原样留着', 'An old world that could not be read, kept as it was') : n), el('p', 'dim', raw ? stamp(o.at) : T(`第 ${o.year} 年，${o.alive} 只活着。${stamp(o.at)}${o.id < 9 ? '自动留下' : '存的'}`, `Year ${o.year}, ${o.alive} alive. ${o.id < 9 ? 'Kept automatically' : 'Saved'} ${stamp(o.at)}`)),
      btn(T('读回来', 'Open'), () => enter(o.world, n)), btn(T('存成文件', 'Save as file'), () => toFile(o)), btn(T('删掉', 'Delete'), b => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = T('真的删掉？', 'Really delete?'); setTimeout(() => { delete b.dataset.sure; b.textContent = T('删掉', 'Delete'); }, 4000); return; } vault('readwrite', t => t.delete(o.id)).then(shelf, () => told(nope())); }));
    return li;
  }));
}
// 文件可能是别人给的：去掉能混进网页的符号，先空跑几步，坏的不让进
const clean = v => typeof v === 'string' ? v.replace(/[<>&"'`]/g, '').slice(0, 20000) : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => /^[\w-]{1,40}$/.test(k) && k !== '__proto__').map(([k, x]) => [k, clean(x)])) : v;
function sound(o) {
  const num = Number.isFinite, now = o.v >= 3, cells = now ? CW * CH : 48 * 30, grid = now ? BW * BH : 95 * 60;
  for (const k of ['T0', 'M0', 'L0', 'dT', 'dM', 'dL', 'N', ...(now ? ['T1', 'M1', 'L1'] : [])]) if (!Array.isArray(o[k]) || o[k].length !== cells || !o[k].every(num)) throw Error(k);
  if (typeof o.block !== 'string' || o.block.length !== grid || !num(o.t) || !num(o.seed) || o.creatures.length > 5000 || o.plants.length > 9000) throw Error('size');
  for (const c of [...o.creatures, ...o.plants]) if (!num(c.x) || !num(c.y)) throw Error('place');
  for (const c of o.creatures) if (!num(c.a) || !num(c.e) || !Array.isArray(c.g) || !c.g.every(num) || !o.species.some(s => s.id === c.sp)) throw Error('creature');
  const w = World.load(JSON.parse(JSON.stringify(o))); for (let i = 0; i < 20; i++) w.step(); w.save(); return World.load(o);
}
async function enter(o, name) { let w; try { w = sound(o); } catch { told(T('这份存档读不出来，可能不完整。现在的世界没有动。', 'This save cannot be read; it may be incomplete. Your present world is untouched.')); return false; } await swap(w); news(T(`回到${name}了。刚才那个世界也留在“存档”里。`, `Back in ${name}. The world you just left is under Saves.`)); return true; }
async function give(f, say) {
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); say(T('给你了。', 'Done.')); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = el('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  say(/MicroMessenger/i.test(navigator.userAgent) ? T('微信里存不了文件，请点右上角，用浏览器打开再存。', 'WeChat cannot save files. Open this page in a browser from the menu at the top right.') : T(`在“下载”里：${f.name}`, `In your downloads: ${f.name}`));
}
const toFile = o => give(new File([JSON.stringify({ life: 1, name: o.name, at: o.at, world: o.world })], `${savedName(o.name).replace(/[\\/:*?"<>|\s,]+/g, '-')}${T(`-第${o.year || ''}年`, `-year-${o.year || ''}`)}.json`, { type: 'application/json' }), told);
$('sFile').onclick = () => toFile(pack(0, title()));
$('sPick').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let o = null; try { if (f.size < 2e7) o = clean(JSON.parse(await f.text())); } catch {} if (o && !o.world && Array.isArray(o.creatures)) o = { world: o }; if (!o || !o.world) { told(T('这不是这个世界的存档文件。', 'This is not a save file from this place.')); return; } enter(o.world, savedName(String(o.name || T('那个世界', 'that world')).slice(0, 40))); };
setInterval(keep, 60000); addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

/* ---------- 时钟：藏到后台也继续活 ---------- */
let last = 0, acc = 0, hidAt = Date.now();
// 跟不上就自动降清晰度，再不行就隔一帧画一次
let sum = 0, cnt = 0, odd = false; { const q = matchMedia('(pointer:coarse)').matches || innerWidth < 700 ? 1 : 0; quality = Math.max(q, (+store.get('alife-q') || 0) - 1); }   // 每次打开先试高一档
let bad = 0;
function slow(ms) { if (ms > 400 || frame < 300) return; sum += ms; if (++cnt < 60) return; const a = sum / cnt; sum = cnt = 0; bad = a > 23 ? bad + 1 : 0; if (bad > 2 && quality < 2) { bad = 0; quality++; store.set('alife-q', quality); resize(); } }
function loop(now) {
  requestAnimationFrame(loop); if (window.__paused || view.w < 40 || view.h < 40) { last = now; hidAt = Date.now(); return; } const raw = now - last, dt = Math.min(50, raw); last = now; hidAt = Date.now(); if (holding && tool && brushAt && tool !== 'ditch' && tool !== 'fill') dab(brushAt);
  acc += dt * .06 * speed; const t0 = performance.now(); while (acc >= 1) { world.step(); acc--; if (performance.now() - t0 > 8) { acc = 0; break; } }
  slow(raw); if (quality > 1 && (odd = !odd) && raw < 40) return;
  if (!(document.body.classList.contains('full') && frame % 4)) render(); else frame++; if (frame % 90 === 0) $('bFit').setAttribute('aria-pressed', String(cam.z < minZ() * 1.03)); if (frame % 150 === 149 && speed) remember(); if (frame % 30 === 0) { text(); tell(); hits(); dooms(); } if (frame % (world.t < YEAR ? 120 : 480) === 0) drawRiver(); if (!$('card').hidden && frame % 3 === 0) { if (lastSel && lastSel.id > 0 && frame % 15 === 0) card(); else if (lastSel) Body.portrait($('face'), lastSel.g, still ? 0 : frame * .06, lookOf(lastSel)); }
}
setInterval(() => { if (window.__paused || !document.hidden || !ready || !speed) return; const n = Date.now(), owe = Math.min(36000, (n - hidAt) * .06 * speed); hidAt = n; const t0 = performance.now(); for (let i = 0; i < owe && performance.now() - t0 < 1500; i++) world.step(); }, 1000);

Lang.page(); addEventListener('resize', resize);
async function go(d) {
  const say = t => { $('load').textContent = t; }; say(T('正在孵化')); textures();
  try { await Body.load(k => say(`${T('正在孵化')} ${Math.round(k * 100)}%`)); } catch (src) { say(T(`没载到 ${src}，刷新再试`, `Could not load ${src}. Please refresh.`)); return; }
  resize(); let w = null, lost = false; const old = store.get('alife-last2'); if (old) try { w = World.load(JSON.parse(JSON.stringify(old))); w.step(); } catch { w = null; lost = true; }
  if (lost) try { await vault('readwrite', t => t.put({ id: 2, name: 'old', at: Date.now(), world: old })); } catch { lost = 2; }
  if (!old) try { const b = await vault('readonly', t => t.get(1)); if (b && b.world) w = World.load(b.world); } catch {}
  words(); start(w || fresh()); if (w) { rules = w.rules; news(T('接着上次的世界。', 'Carrying on where you left off.')); }
  if (lost) news(lost === 2 ? T('上次的世界读不出来，也没能另外收好。先别关页面，联系 Quinn。', 'Your last world could not be read, nor set aside. Please keep this page open and tell Quinn.') : T('上次的世界读不出来，原样收进了“存档”。先给你一个新的。', 'Your last world could not be read. It is kept as it was under Saves, and here is a new one.'));
  if (lost !== 2) ready = true; $('load').hidden = true; if (!(store.get('alife-manual-seen') >= 5)) { fold(false); open('help'); } new ResizeObserver(resize).observe($('stage')); drawRiver(); requestAnimationFrame(t => { last = t; loop(t); });
}
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => { keep(); return { resume: 1 }; }); if (hot && hot.ready) hot.ready(go); else go(hot && hot.data);
window.__life = { shoot, open(o) { start(World.load(o)); resize(); }, show: open, get world() { return world; }, set speed(v) { speed = v; bar(); }, get cam() { return cam; }, get quality() { return quality; }, set quality(v) { quality = v; resize(); }, zoom(x, y, z) { cam.x = x; cam.y = y; cam.z = z; fixCam(); } };
})();
