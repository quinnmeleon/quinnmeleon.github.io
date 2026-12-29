// 生态规则。不碰画面，可以单独在 Node 里快进。
(function (root) {
'use strict';
const W = 1900, H = 1200, CS = 40, CW = Math.ceil(W / CS), CH = H / CS;   // 气候格
const BS = 20, BW = W / BS, BH = H / BS;                                    // 沟的格子
const YEAR = 5400, HASH = 100, HW = W / HASH, HH = H / HASH;
const G = {}; // 基因名 -> 位置
const GENES = ['len','wid','w1','w2','w3','w4','legs','legLen','eyes','spikes','jaw','tail','diet','hunt','fear','social',
  'tOpt','wOpt','speed','brood','life','gut','cling','give','tol','skin','u','v','hue','tint','wander','rings','shell','beast','bloom'];   // 后三个一开始都接近 0，要几代才长得出来
GENES.forEach((n, i) => G[n] = i);
// 判断“是不是同一种”时各基因的分量：身体和食性重，花纹轻
const WEIGHT = GENES.map(n => ({len:1.6,wid:1.4,legs:1.5,diet:2,jaw:1.2,skin:1.5,spikes:1.2,gut:1.2,u:.4,v:.4,hue:.5,tint:.4,wander:.4,rings:.4,give:.5,tol:.5}[n] || .8));
const WSUM = WEIGHT.reduce((a, b) => a + b, 0);
const ROOT = .09;   // 吃不到的根：植物被啃光还能再长
const SPLIT = .175;   // 新种门槛高：分化积累到明显程度才算新种，轻微差异只是变体
const GENUS_D = .26; // 属的门槛：比这个还近的种归同一个属
// 人可以改的规则。滑杆是倍数，1 是默认
const DIALS = { mut: 1, grow: 1, hunger: 1, climate: 1, hunt: 1, breed: 1, life: 1, split: 1, rot: 1, crowd: 1, season: 1, pace: 1, doom: 1 };
const ODD = { chimera: 0, sprout: 0, cannibal: 0, swap: 0, drift: 0, float: 0 };
// 自己拼的句子：当 WHEN，就 THEN
const WHEN = ['hungry', 'full', 'old', 'bitten', 'kin', 'stranger', 'cold', 'hot', 'dark', 'light', 'wet', 'dry', 'alone', 'crowded', 'ridden', 'ditch'];
const THEN = ['split', 'grow', 'shrink', 'spikes', 'legs', 'nolegs', 'eyes', 'skin', 'jaw', 'plant', 'meat', 'grass', 'copy', 'fast', 'freeze', 'root', 'die'];
// 灭绝：整个世界的冷热、干湿、明暗一起偏掉一年左右
const DOOM = {
  ice: { name: '冰期', T: -.44, M: -.05, L: -.08, note: '整片地冷下去' }, drought: { name: '大旱', T: .16, M: -.46, L: .1, note: '植物先枯，吃它的跟着饿' },
  ash: { name: '火山灰', T: -.14, M: 0, L: -.62, note: '天黑了，植物不长' }, plague: { name: '瘟疫', T: 0, M: 0, L: 0, note: '专找数量最多的种' },
  meteor: { name: '陨石', T: -.1, M: 0, L: -.4, note: '砸中的地方什么都不剩' } };
// 初始地貌：每个种子先抽一种地貌，冷热干湿的底子、植物长在哪、祖先适应什么，全都不一样
const BIOMES = {
  desert: { name: '沙漠绿洲', desc: '大片旱地，只有几处绿洲能活东西', T: .22, M: -.3, L: .14, plants: 11, oasis: 3 },
  forest: { name: '密林', desc: '又湿又暗，植物挤成一片', T: .02, M: .24, L: -.2, plants: 22 },
  wetland: { name: '湿地', desc: '水洼连着水洼，旱季也不会全干', T: .06, M: .34, L: -.04, plants: 19, pools: 6 },
  grass: { name: '草原', desc: '亮、风大，植物矮而密', T: .1, M: -.06, L: .18, plants: 20 },
  tundra: { name: '寒原', desc: '冷、亮、长得慢，活下来的都耐冻', T: -.3, M: -.02, L: .1, plants: 13 },
  isles: { name: '湖岛', desc: '几座湿润的岛被旱地隔开，各岛各演化', T: .04, M: -.12, L: .06, plants: 16, isles: 5 },
  mixed: { name: '杂地', desc: '冷热干湿都有，哪里都能试试', T: 0, M: 0, L: 0, plants: 17 } };
// 大小事件（Quinn 校准：慢而重）：small 每 5-10 年一次可感知变化，big 每 10-20 年一次翻天覆地
const EVENTS = {
  rain: { name: '雨季来了', size: 'small', omen: '云层压得很低，空气里全是水汽' },
  dryyear: { name: '旱年', size: 'small', omen: '风里带上了土腥味，叶子开始卷边' },
  bloom: { name: '植物大爆发', size: 'small', omen: '土里到处是鼓起来的芽' },
  river: { name: '河流改道', size: 'small', omen: '远处传来水声，地下的水在找新路' },
  lake: { name: '新湖形成', size: 'small', omen: '低处的水越积越多' },
  lakeDry: { name: '湖干了', size: 'small', omen: '湖边的水线一天天往里退' },
  forestUp: { name: '林子扩张', size: 'small', omen: '林子边上冒出一圈新苗' },
  drift: { name: '气候漂移', size: 'small', omen: '今年的风和往年不太一样' },
  heat: { name: '热浪', size: 'small', omen: '太阳白得晃眼' },
  coldSnap: { name: '寒潮', size: 'small', omen: '夜里开始结霜了' },
  flood: { name: '洪水', size: 'big', omen: '河水涨得不对劲' },
  invasion: { name: '物种入侵', size: 'big', omen: '边界外有陌生的气味飘进来' },
  alien: { name: '天外来客', size: 'big', omen: '夜里有一颗星星越落越低' },
  volcano: { name: '火山醒了', size: 'big', omen: '地面在轻轻发抖' },
  quake: { name: '地裂', size: 'big', omen: '地下传来闷响' } };
// 画风时代：世界的外观随年代演变，前期慢、后期快；顺序每个种子不同（史前必为开局，赛博/现代偏后）
const AGES = {
  primeval: { name: '史前', desc: '粗粝的岩画与化石感，颜色像土和骨头' },
  forest: { name: '森系', desc: '苔藓、雾气和柔光，整个世界湿润安静' },
  macaron: { name: '马卡龙', desc: '粉彩、圆润、像糖霜一样甜' },
  modern: { name: '现代图鉴', desc: '干净克制，像一本印刷精美的自然图鉴' },
  cyber: { name: '赛博朋克', desc: '霓虹、网格与故障感，夜里发光' },
  glossy: { name: '油光水滑', desc: '高光、湿润、像刚从水里捞出来' } };
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const CAUSE = { starve: '饿死', climate: '被气候熬死', eaten: '被吃掉', old: '老死', doom: '死于灾难', rule: '死于你定的规则', root: '扎根变成植物' };
function causeText(deaths) {
  if (!deaths) return '';
  const rows = Object.entries(deaths).filter(([k]) => CAUSE[k]).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((a, r) => a + r[1], 0);
  if (!total) return '';
  const top = rows.slice(0, 2).map(([k, v]) => `${CAUSE[k]} ${Math.round(v / total * 100)}%`);
  return `（死因多半是${top.join('、')}）`;
}

function distance(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += WEIGHT[i] * d * d; }
  return Math.sqrt(s / WSUM);
}

const on = v => v < .3 ? 0 : (v - .3) / .7;   // 0.3 以下看不出来
function phenotype(g) {
  const sh = on(g[32] || 0), be = on(g[33] || 0), bl = on(g[34] || 0);
  // 形态复杂度：开局祖先只是细胞，结构基因积累几十年才长出附肢、眼、颚、翅、触手
  const cx = clamp((g[6] + g[8] + g[9] + g[10] + g[29] + (g[32]||0) + (g[33]||0) + (g[34]||0)) / 3.2);
  const cell = clamp(1.25 - cx * 1.9 - g[0] * .35 - g[6] * .45);           // 细胞/藻团感
  const glow = on(g[29] * .55 + g[31] * .45);                  // 发光（翅色素+环纹）
  const flat = on(g[1] * .7 + (1 - g[0]) * .45 - .18);         // 扁平贴地
  const sym = on(g[23] * .65 + (1 - g[12]) * .4 - .12);        // 植物共生（乐于给予+吃素）
  const neck = be * on(g[0]);                                  // 长颈
  const L = (20 + 62 * g[0] ** 1.35) * (1 - .4 * bl) * (1 + .12 * be), w = (5.5 + g[1] * (4 + L * .24)) * (1 + .45 * bl + .15 * sh);
  const legs = bl > .45 ? 0 : be > .12 ? 2 : Math.round(g[6] * 6.4);
  const m = L * w / 480;
  const q = m ** .75;
  const speed = (.28 + .95 * g[18]) * (1 + .1 * Math.min(legs, 4) * (.4 + g[7])) * (1 - .3 * g[9]) * (1 + .35 * be) * (1 - .4 * sh) * (1 - .25 * bl) * (.7 + L / 105);
  return { L, w, legs, sh, be, bl, cx, cell, glow, flat, sym, neck, m, q, speed, cap: 34 + 62 * m, sense: 60 + 190 * g[8], life: 4200 + 11000 * g[20],
    upkeep: m ** .62 * (.0105 + .010 * g[18] * g[18] + .003 * g[8] + .003 * g[9] + .0025 * g[10] + .0006 * legs + .0022 * be + .0012 * sh - .0032 * bl) + .003 * g[20] + .0035,
    power: m * (.35 + 1.5 * g[10]) * (1 + .5 * be), armor: 1 + 1.6 * g[9] + 2.4 * sh + .5 * bl };
}

const SKINWORD = ['蛾','谷','疯','雾','骨','炭','树','绒','影','瘢'];
// 名字 = 颜色 + 最显眼的一样东西：锈瓮是锈色带壳的，苔梳是绿色多腿的。活着的种之间尽量不共用一个字
const TINT = ['潭黛蓝湖靛', '苔萍藓竹艾', '鸢茄堇葡桔', '紫藕莓苋梅', '朱赤椒枣柿', '锈姜铜栗茶', '沙蜡麻米纸', '灰铅烟铁霜'];
const PART = { shell: '瓮钵盔瓦碗', beast: '蹄鬃犊獠角', bloom: '伞帘铃裙灯', wing: '扇帆翎蝶', many: '梳耙帚篦', none: '舌绳肠带', spike: '刺芒针棘', eyes: '珠盏瞳镜', blind: '芋薯茧', jaw: '钳锯剪斧', tail: '鞭穗须', big: '墩缸鼓', small: '籽豆粒芽', thin: '杆藤线', glow: '灯萤燐', flat: '盘碟饼', sym: '苔藻蕨', cell: '珠泡藻', other: '皮团梭囊袋' };
function traits(g) {
  const p = phenotype(g), t = [];
  if (p.sh > .1) t.push('shell'); if (p.be > .1) t.push('beast'); if (p.bl > .1) t.push('bloom'); if (g[29] > .6) t.push('wing');
  if (g[9] > .6) t.push('spike'); if (g[10] > .68) t.push('jaw'); if (p.legs >= 5) t.push('many'); if (!p.legs && p.bl < .1) t.push('none');
  if (p.cell > .45) t.push('cell'); if (p.glow > .25) t.push('glow'); if (p.flat > .4) t.push('flat'); if (p.sym > .4) t.push('sym'); if (p.m > 2.4) t.push('big'); if (g[8] > .75) t.push('eyes'); if (g[11] > .72) t.push('tail'); if (p.m < .5) t.push('small'); if (g[8] < .2) t.push('blind'); if (p.L / p.w > 4.4) t.push('thin');
  return t.concat('other');
}
function nameOf(g, par, all, seed) {
  const names = new Set(all.map(s => s.name)), busy = new Set(all.filter(s => s.n > 0).flatMap(s => [...s.name])), old = par ? traits(par) : [], T = traits(g);
  let k = seed | 0; const from = str => { const n = (k = Math.imul(k ^ 0x5bd1e995, 0x27d4eb2d) >>> 0) % str.length; return [...str.slice(n) + str.slice(0, n)]; };
  const own = T.filter(t => t !== 'other' && !old.includes(t)), order = [...own, ...T.filter(t => !own.includes(t))], A = from(TINT[Math.round(g[28] * 7)]), B = order.flatMap(t => from(PART[t]));
  for (const free of [2, 1, 0]) for (const b of B) for (const a of A) if (!names.has(a + b) && !busy.has(a) + !busy.has(b) >= free) return a + b;
  for (const b of B) for (const c of B) for (const a of A) if (b !== c && !names.has(a + b + c)) return a + b + c;
  return A[0] + B[0] + all.length;
}

class World {
  constructor(seed, rules) {
    this.rules = World.rules(rules);
    this.seed = seed >>> 0; this.rs = this.seed || 1;
    this.t = 0; this.nid = 1; this.nsp = 1;
    this.creatures = []; this.plants = []; this.corpses = []; this.species = new Map(); this.byId = new Map();
    this.bank = []; this.log = []; this.firsts = {}; this.hist = []; this.histStep = 300; this.deathLog = [];
    this.block = new Uint8Array(BW * BH);
    this.recent = [];
    const n = CW * CH, F = () => new Float32Array(n);
    this.T0 = F(); this.M0 = F(); this.L0 = F(); this.dT = F(); this.dM = F(); this.dL = F();
    this.T = F(); this.M = F(); this.Lt = F(); this.N = F().fill(.7);
    // 世界性格：每个种子先抽一副脾气——偏冷还是偏热、偏旱还是偏湿、亮还是暗，
    // 植物的味道往哪边偏、祖先更爱吃肉还是更爱扎堆。不同玩家的世界从第一天就不一样。
    const bias = a => (this.r() + this.r() - 1) * a;
    this.char = { T: bias(.2), M: bias(.2), L: bias(.16), chem: this.r(), diet: bias(.22), hunt: bias(.25), social: bias(.3), size: bias(.18), mut: .8 + this.r() * .55, doom: .7 + this.r() * .8 };
    const bk = Object.keys(BIOMES), roll = this.r();
    this.biome = roll < .13 ? 'desert' : roll < .3 ? 'forest' : roll < .44 ? 'wetland' : roll < .62 ? 'grass' : roll < .74 ? 'tundra' : roll < .88 ? 'isles' : 'mixed';
    const B = BIOMES[this.biome];
    this.noise(this.T0, .5 + this.char.T + B.T, .52); this.noise(this.M0, .5 + this.char.M + B.M, .6); this.noise(this.L0, .62 + this.char.L + B.L, .45);
    this.spots = [];   // 绿洲 / 水洼 / 岛：保底的活命处，也是植物和祖先的落点
    const blob = (arr, x, y, rad, amt) => { for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const d = Math.hypot((i + .5) * CS - x, (j + .5) * CS - y) / rad; if (d < 1) arr[j * CW + i] = clamp(arr[j * CW + i] + amt * (1 - d * d), .04, .97); } };
    const nSpot = B.oasis || B.pools || B.isles || 0;
    for (let i = 0; i < nSpot; i++) {
      const x = W * (.12 + .76 * this.r()), y = H * (.12 + .76 * this.r()), rad = 190 + this.r() * 170;
      this.spots.push({ x, y, rad });
      blob(this.M0, x, y, rad, this.biome === 'desert' ? .62 : .45); blob(this.T0, x, y, rad, this.biome === 'desert' ? -.16 : -.05);
      if (this.biome === 'isles') blob(this.L0, x, y, rad, -.06);
    }
    if (this.biome === 'forest') { for (let i = 0; i < 5; i++) blob(this.L0, W * this.r(), H * this.r(), 260 + this.r() * 220, -.22); }
    if (this.biome === 'grass') { for (let i = 0; i < 4; i++) blob(this.M0, W * this.r(), H * this.r(), 300, -.12); }
    this.climate(1);
    // 植物成片长：先撒十几丛，每丛是同一种的亲戚
    for (let i = 0; i < B.plants; i++) {
      let x = W * (.05 + .9 * this.r()), y = H * (.05 + .9 * this.r());
      if (this.spots.length && this.r() < .82) { const sp = this.spots[this.r() * this.spots.length | 0], a = this.r() * 6.283, d = this.r() * sp.rad * .72; x = clamp(sp.x + Math.cos(a) * d, 20, W - 20); y = clamp(sp.y + Math.sin(a) * d, 20, H - 20); }
      else for (let k = 0; k < 6; k++) { const X = W * (.05 + .9 * this.r()), Y = H * (.05 + .9 * this.r()); if (this.M[this.cell(X, Y)] > this.M[this.cell(x, y)]) { x = X; y = Y; } }
      this.addPlant(x, y, null, .4); const mom = this.plants[this.plants.length - 1]; mom.chem = (this.char.chem + i * .37 + this.r() * .1) % 1;
      for (let k = 0, n = 3 + this.r() * 9; k < n; k++) { const a = this.r() * 6.283, d = 40 + this.r() * 150, X = clamp(x + Math.cos(a) * d, 20, W - 20), Y = clamp(y + Math.sin(a) * d, 20, H - 20); if (this.room(X, Y, .5)) this.addPlant(X, Y, mom, .3); }
    }
    for (const p of this.plants) { p.e = p.max * (.4 + .6 * this.r()); p.age = this.r() * 20000 | 0; }
    for (let s = 0; s < 7; s++) {
      const g = Float32Array.from(GENES, () => this.r());
      g[G.legs] = this.r(); g[G.diet] = s === 6 ? .74 : clamp(this.r() * .4 + this.char.diet); g[G.hunt] = s === 6 ? .8 : clamp(this.r() * .6 + this.char.hunt);
      g[G.social] = clamp(g[G.social] + this.char.social); g[G.len] = clamp(g[G.len] + this.char.size);
      g[G.jaw] = s === 6 ? .7 : this.r() * .6; g[G.len] = s === 6 ? .5 + this.r() * .3 : this.r() * .75; g[G.speed] = .2 + this.r() * .6;
      if (s === 5) { g[G.len] = .05; g[G.wid] = .5; g[G.cling] = .9; }
      g[G.skin] = (s + this.r()) / 7; g[G.hue] = (s + this.r() * .8) / 7;
      // 第一代：只是一个细胞/藻团——圆、软、没有腿眼颚，靠漂移和吃植物活着；结构要几十年才慢慢长出来
      g[G.len] = .04 + this.r() * .14; g[G.wid] = .35 + this.r() * .4; g[G.legs] = this.r() * .12; g[G.spikes] = this.r() * .08; g[G.jaw] = this.r() * .1; g[G.tail] = this.r() * .35; g[G.tint] = this.r() * .25; g[G.eyes] = this.r() * .15; g[G.shell] = this.r() * .05; g[G.beast] = this.r() * .05; g[G.bloom] = this.r() * .08; g[G.diet] = s === 6 ? .3 : this.r() * .25; g[G.hunt] *= .3; g[G.speed] = .1 + this.r() * .25;
      g[G.gut] = (s + this.r()) / 7; g[G.social] = s % 2 ? .75 + this.r() * .25 : this.r() * .25; g[G.give] = this.r(); g[G.cling] = this.r(); g[G.tol] = .25 + this.r() * .7; g[G.rings] = this.r();
      let x = W * (.12 + .76 * this.r()), y = H * (.12 + .76 * this.r());
      if (this.spots.length) { const sp = this.spots[s % this.spots.length]; x = clamp(sp.x + this.gauss() * 90, 30, W - 30); y = clamp(sp.y + this.gauss() * 90, 30, H - 30); }
      else if (this.plants.length) { const q = this.plants[this.r() * this.plants.length | 0]; x = clamp(q.x + this.gauss() * 110, 30, W - 30); y = clamp(q.y + this.gauss() * 110, 30, H - 30); }
      if (this.biome === 'desert') { g[G.tol] = .55 + this.r() * .4; g[G.speed] = .35 + this.r() * .5; g[G.diet] *= .6; }
      if (this.biome === 'tundra') { g[G.len] = clamp(g[G.len] + .18); }
      if (this.biome === 'forest') { g[G.eyes] = clamp(g[G.eyes] + .2); }
      const c = this.cell(x, y);
      g[G.tOpt] = this.T[c]; g[G.wOpt] = this.M[c];
      const k = s === 6 ? 5 : 14;
      for (let i = 0; i < k; i++) {
        const c = this.addCreature(this.mutate(g, .4), x + this.gauss() * 70, y + this.gauss() * 70, null);
        c.age = this.r() * 2500; c.e = c.p.cap * .6;
      }
    }
    this.event = null; this.dooms = 0; this.craters = []; this.next = YEAR * (12 + 10 * this.r() * this.r()) * this.char.doom;
    this.chronicle = [{ t: 0, title: `开局：${B.name}`, text: B.desc }]; this.era = { name: B.name + '纪', since: 0, n: 1 };
    this.genera = new Map(); this.ngen = 1;
    { // 画风时代计划：史前开局，其余顺序随机但赛博/现代偏后；时长前期长、后期短
      const rest = ['forest', 'macaron', 'modern', 'cyber', 'glossy'].sort(() => this.r() - .5);
      const late = rest.filter(k => k === 'cyber' || k === 'modern'), early = rest.filter(k => k !== 'cyber' && k !== 'modern');
      const plan = ['primeval', ...early, ...(this.r() < .5 ? late : late.reverse())];
      const durs = [26, 18, 13, 10, 8, 6].map(d => d * (.8 + this.r() * .5));
      this.age = { cur: 'primeval', from: 'primeval', since: 0, until: YEAR * durs[0], n: 1, plan, durs, i: 0 };
    }
    this.nextEvent = YEAR * (3 + 5 * this.r()); this.nextBig = YEAR * (9 + 9 * this.r()); this.omenFor = null; this.fx = []; this.flash = null; this.epoch = 0; this.evCount = 0;
    this.say(`这个世界开局是${B.name}：${B.desc}`, 0, 'era');
    this.pages = []; this.sample(); this.page(1);
  }
  static rules(o) {
    o = o || {};
    const lines = (o.lines || []).filter(l => l && WHEN.includes(l.when) && THEN.includes(l.then)).slice(0, 8).map(l => ({ when: l.when, then: l.then, on: l.on !== 0 && l.on !== false ? 1 : 0 }));
    const pick = (d, src, a, b) => Object.fromEntries(Object.keys(d).map(k => [k, src && isFinite(src[k]) ? clamp(+src[k], a, b) : d[k]]));
    return { d: pick(DIALS, o.d, 0, 4), odd: pick(ODD, o.odd, 0, 1), lines };
  }
  r() { // mulberry32，存档时只要存一个数
    let t = this.rs = this.rs + 0x6D2B79F5 | 0;
    t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  gauss() { return (this.r() + this.r() + this.r() + this.r() - 2) * 1.0; }
  noise(out, mid, amp) {
    const oct = [[4, 3, 1], [8, 5, .45]], gr = oct.map(([a, b]) => Array.from({ length: (a + 1) * (b + 1) }, () => this.r() - .5));
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      let s = 0;
      oct.forEach(([a, b, k], o) => {
        const fx = x / CW * a, fy = y / CH * b, ix = fx | 0, iy = fy | 0;
        let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const q = (i, j) => gr[o][j * (a + 1) + i];
        s += k * ((q(ix, iy) * (1 - u) + q(ix + 1, iy) * u) * (1 - v) + (q(ix, iy + 1) * (1 - u) + q(ix + 1, iy + 1) * u) * v);
      });
      out[y * CW + x] = clamp(mid + s * amp * 1.5, .05, .95);
    }
  }
  cell(x, y) { return clamp(y / CS | 0, 0, CH - 1) * CW + clamp(x / CS | 0, 0, CW - 1); }
  climate(k) {
    const s = Math.sin(this.t / YEAR * 6.2832) * this.rules.d.season, f = Math.pow(1 - 1 / 34000, k);
    let eT = 0, eM = 0, eL = 0; const E = this.event;
    if (E) { const u = clamp((this.t - E.t) / E.dur), e = .85 * Math.min(1, u * 5, (1 - u) * 4), d = DOOM[E.kind]; eT = d.T * e; eM = d.M * e; eL = d.L * e; }
    for (let i = 0; i < this.T.length; i++) {
      this.dT[i] *= f; this.dM[i] *= f; this.dL[i] *= f;
      this.T[i] = clamp(this.T0[i] + this.dT[i] + .13 * s + eT);
      this.M[i] = clamp(this.M0[i] + this.dM[i] - .05 * s + eM);
      this.Lt[i] = clamp(this.L0[i] + this.dL[i] + .13 * s + eL);
      this.N[i] += (.55 - this.N[i]) * .00025 * k;
    }
  }
  // 人只能动环境
  brush(kind, x, y, rad, amt) {
    const arr = { hot: this.dT, cold: this.dT, wet: this.dM, dry: this.dM, light: this.dL, dark: this.dL }[kind];
    const sg = kind === 'cold' || kind === 'dry' || kind === 'dark' ? -1 : 1;
    if (kind === 'ditch' || kind === 'fill') {
      const bx = x / BS | 0, by = y / BS | 0, k = kind === 'ditch' ? 0 : 1;
      for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) {
        const X = bx + i, Y = by + j; if (X >= 0 && Y >= 0 && X < BW && Y < BH) this.block[Y * BW + X] = kind === 'ditch' ? 1 : 0;
      }
      return;
    }
    for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
      const d = Math.hypot((i + .5) * CS - x, (j + .5) * CS - y) / rad;
      if (d < 1) { const c = j * CW + i; arr[c] = clamp(arr[c] + sg * amt * (1 - d * d), -.8, .8); }
    }
    this.climate(0);
  }
  say(text, sp, kind) { this.log.push({ t: this.t, text, sp: sp || 0, kind: kind || '' }); if (this.log.length > 400) this.log.splice(1, 1); }

  addPlant(x, y, par, e) {
    const c = this.cell(x, y), r = () => this.r();
    const mu = (v, s) => clamp(v + (r() - .5) * s);
    this.plants.push({ id: this.nid++, x, y, e, age: 0, t: par ? mu(par.t, .12) : mu(this.T[c], .3), w: par ? mu(par.w, .12) : mu(this.M[c], .3),
      chem: par ? mu(par.chem, .1) : r(), form: par ? mu(par.form, .12) : r(), max: par && r() > .14 ? clamp(par.max * Math.exp((r() - .47) * .8), .25, 2.8) : .25 + 2.5 * r() ** 2.6, seed: r() * 1e9 | 0 });
  }
  room(x, y, max) { let ok = true; for (const q of this.plants) if (Math.hypot(q.x - x, q.y - y) < 12 + 24 * (Math.sqrt(max) + Math.sqrt(q.max)) * .8) { ok = false; break; } return ok; }
  mutate(g, k = 1) {
    k *= this.rules.d.mut * (this.char ? this.char.mut : 1) * .85;   // 演化整体放慢：多数变化停留在变体层
    const o = Float32Array.from(g);
    const grow = clamp(this.t / (YEAR * 40));   // 复杂度解锁拉长到几十年：结构基因的向上漂移随年代慢慢打开
    for (let i = 0; i < o.length; i++) {
      const q = this.r();
      if (q < .012 * k) o[i] += this.gauss() * (i > 31 ? .1 : .34); else if (q < .45 && k) o[i] += this.gauss() * .05 * k;
      if ([6, 8, 9, 10, 11, 29, 32, 33, 34].includes(i) && q < .5) o[i] += .006 * k * (0.25 + grow);
      if (o[i] < 0) o[i] = -o[i]; if (o[i] > 1) o[i] = 2 - o[i]; o[i] = clamp(o[i], 0, .9999);
    }
    return o;
  }
  addCreature(g, x, y, par) {
    const c = { id: this.nid++, g, p: phenotype(g), x: clamp(x, 8, W - 8), y: clamp(y, 8, H - 8), a: this.r() * 6.283, v: 0, e: 10, age: 0,
      gen: par ? par.gen + 1 : 1, sp: 0, state: '刚出来', tx: 0, ty: 0, want: 0, prey: 0, mate: 0, host: 0, riders: 0, hurt: 0, kids: 0, kills: 0, rest: 0, crowd: 0 };
    c.sp = this.classify(g, par ? par.sp : 0);
    const s = this.species.get(c.sp); s.n++; s.total++;
    { const mk = Math.min(7, g[28] * 8 | 0); (s.morphs ||= {})[mk] = (s.morphs[mk] || 0) + 1; } // 变体：同种内的颜色型
    if (s.n > s.peak) s.peak = s.n;
    if (!s.told && s.n >= 5 && s.par) { s.told = 1; const p = this.species.get(s.par); this.say(`${s.name}从${p ? p.name : '别处'}里分了出来`, s.id, 'new'); }
    this.creatures.push(c); this.byId.set(c.id, c);
    if (par) for (const [k, i, t] of [['sh', 32, '背上长出了壳'], ['be', 33, '有了脖子和粗腿，开始像兽'], ['bl', 34, '身子散开，长成一圈触手']]) if (!this.firsts[k] && c.p[k] > .12) { this.firsts[k] = 1; this.say(`第 ${c.gen} 代，第一次有东西${t}（${s.name}）`, c.sp, 'first'); }
    for (const [k, v, t] of [['glow', c.p.glow, '开始发光'], ['flat', c.p.flat, '摊成扁平的一片贴着地'], ['sym', c.p.sym, '背上长出了共生的植物'], ['legs', g[6], '长出了真正的腿']]) if (par && !this.firsts[k] && v > .45) { this.firsts[k] = 1; this.say(`第 ${c.gen} 代，第一次有东西${t}（${s.name}）`, c.sp, 'first'); }
    if (par && !this.firsts.wing && g[29] > .62) { this.firsts.wing = 1; this.say(`第 ${c.gen} 代，第一次有东西长出翅膀（${s.name}）`, c.sp, 'first'); }
    this.bank.push(g); if (this.bank.length > 60) this.bank.splice(this.r() * 60 | 0, 1);
    return c;
  }
  classify(g, parSp) {
    const p = parSp && this.species.get(parSp);
    const lim = SPLIT * this.rules.d.split;
    if (p && distance(g, p.ref) < lim) return parSp;
    let best = 0, bd = lim * .8;
    for (const s of this.species.values()) if (s.n > 0) { const d = distance(g, s.ref); if (d < bd) { bd = d; best = s.id; } }
    if (best) return best;
    const id = this.nsp++;
    const name = nameOf(g, p && p.ref, [...this.species.values()], this.seed + id * 7919);
    const s = { id, name, ref: Float32Array.from(g), par: parSp, born: this.t, died: 0, n: 0, peak: 0, total: 0, told: parSp ? 0 : 1, morphs: {} };
    s.genus = this.genusOf(s, p);
    this.species.set(id, s);
    return id;
  }
  // 分类学：属（基因相近的一群种）→ 种 → 变体（同种内的颜色型）。同属共享词根
  genusOf(s, par) {
    if (!this.genera) { this.genera = new Map(); this.ngen = 1; }
    let best = 0, bd = GENUS_D;
    for (const gn of this.genera.values()) { const d = distance(s.ref, gn.ref); if (d < bd) { bd = d; best = gn.id; } }
    if (!best && par && par.genus && this.genera.has(par.genus) && distance(s.ref, this.genera.get(par.genus).ref) < GENUS_D * 1.25) best = par.genus;
    if (!best) {
      best = this.ngen++;
      const root = [...s.name][0] || '虫';
      let gname = root + '属', k = 2;
      const taken = new Set([...this.genera.values()].map(x => x.name));
      while (taken.has(gname)) gname = root + '属' + '二三四五六七八九'[k++ - 2];
      this.genera.set(best, { id: best, name: gname, ref: Float32Array.from(s.ref), born: this.t });
    }
    return best;
  }
  ensureTaxonomy() { // 旧存档迁移：给已有物种补属与变体
    if (!this.genera) { this.genera = new Map(); this.ngen = 1; }
    for (const s of [...this.species.values()].sort((a, b) => a.born - b.born)) {
      if (!s.morphs) s.morphs = {};
      if (!s.genus || !this.genera.has(s.genus)) s.genus = this.genusOf(s, this.species.get(s.par));
    }
  }
  blocked(x, y) { const X = x / BS | 0, Y = y / BS | 0; return X < 0 || Y < 0 || X >= BW || Y >= BH || this.block[Y * BW + X] === 1; }

  hash() {
    const n = HW * HH, mk = () => Array.from({ length: n }, () => []);
    const put = (h, o) => h[clamp(o.y / HASH | 0, 0, HH - 1) * HW + clamp(o.x / HASH | 0, 0, HW - 1)].push(o);
    this.hc = mk(); this.hp = mk(); this.hd = mk();
    for (const c of this.creatures) put(this.hc, c);
    for (const p of this.plants) put(this.hp, p);
    for (const d of this.corpses) put(this.hd, d);
  }
  near(h, x, y, R, fn) {
    const x0 = Math.max(0, (x - R) / HASH | 0), x1 = Math.min(HW - 1, (x + R) / HASH | 0), y0 = Math.max(0, (y - R) / HASH | 0), y1 = Math.min(HH - 1, (y + R) / HASH | 0);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (const o of h[j * HW + i]) {
      const d = Math.hypot(o.x - x, o.y - y); if (d < R) fn(o, d);
    }
  }
  size(c) { return .4 + .6 * Math.min(1, c.age / 900); }

  think(c) {
    const g = c.g, p = c.p, cell = this.cell(c.x, c.y), R = p.sense * (.45 + .55 * this.Lt[cell]) + 20;
    const mine = p.power * this.size(c);
    let sx = 0, sy = 0, best = 0, tx = 0, ty = 0, kind = '', target = 0, fx = 0, fy = 0, scare = 0, kx = 0, ky = 0, kin = 0, mate = 0, md = 90, crowd = 0;
    const hungry = clamp(1.25 - c.e / p.cap);
    if (g[12] < .85) this.near(this.hp, c.x, c.y, R, (q, d) => {
      const eff = Math.exp(-((q.chem - g[21]) ** 2) / .17) * Math.min(1, 1.25 * (1 - g[12])), kc = this.cell(q.x, q.y), hard = Math.max(0, Math.abs(this.T[kc] - g[16]) - .13) + Math.max(0, Math.abs(this.M[kc] - g[17]) - .16), s = Math.min(.9, Math.max(0, q.e - ROOT)) * eff / (d + 25) * hungry * 9 / (1 + 9 * hard * this.rules.d.climate);
      if (s > best) { best = s; tx = q.x; ty = q.y; kind = 'plant'; target = q; }
    });
    if (g[12] > .25) this.near(this.hd, c.x, c.y, R, (q, d) => {
      const s = Math.min(q.e, 20) * g[12] / (d + 25) * hungry * .8;
      if (s > best) { best = s; tx = q.x; ty = q.y; kind = 'corpse'; target = q; }
    });
    this.near(this.hc, c.x, c.y, R, (o, d) => {
      if (o === c || o.host === c.id || c.host === o.id) return;
      const gap = (p.w + o.p.w) * .55 + 5; if (d < gap && !o.host) { const k = (gap - d) / (d + .5); sx += (c.x - o.x) * k; sy += (c.y - o.y) * k; }
      if (o.sp === c.sp && !(this.rules.odd.cannibal && hungry > .7 && g[12] > .3)) {
        kin++; kx += o.x; ky += o.y; if (d < 70) crowd++;
        if (d < md && o.age > 700) { md = d; mate = o.id; }
        return;
      }
      const os = this.size(o), theirs = o.p.power * os, def = o.p.m * os * o.p.armor * (1 + .16 * Math.min(6, o.crowd) * o.g[15]);
      if (g[12] > .35 && hungry > .45 && !o.host && mine > def * .42) {
        const s = Math.min(o.p.m * os * 26, 40) * g[12] * (.3 + g[13]) / (d + 25) * hungry * .62 * this.rules.d.hunt;
        if (s > best) { best = s; tx = o.x; ty = o.y; kind = 'prey'; target = o; }
      }
      if (o.g[12] > .35 && theirs > p.m * this.size(c) * p.armor * .42 && d < R * .7) { const k = g[14] * (1 - d / R) ; fx += (c.x - o.x) / (d + 1) * k; fy += (c.y - o.y) / (d + 1) * k; scare += k; }
      if (g[22] > .6 && !c.host && o.p.m * os > p.m * 1.9 && !o.riders && hungry < .9) {
        const s = g[22] * 6 / (d + 25); if (s > best) { best = s; tx = o.x; ty = o.y; kind = 'cling'; target = o; }
      }
    });
    c.crowd = crowd; c.mate = mate;
    { const q = Math.hypot(sx, sy); if (q > 0) { const k = Math.min(2.2, q) / q, nx = clamp(c.x + sx * k, 10, W - 10), ny = clamp(c.y + sy * k, 10, H - 10); if (!this.blocked(nx, ny)) { c.x = nx; c.y = ny; } } }
    let ang = c.a + this.gauss() * (.3 + g[30] * 1.1), sp = .45, st = '闲走';
    if (kind) {
      ang = Math.atan2(ty - c.y, tx - c.x); sp = kind === 'prey' ? 1.5 : .85;
      st = { plant: '找吃的', corpse: '去吃尸体', prey: '追', cling: '想趴到别人身上' }[kind];
      // 群居的边吃边往同伴靠；独居的避开同类
      if (kin && kind === 'plant') { const kd = Math.hypot(kx / kin - c.x, ky / kin - c.y); if (g[15] > .6 && kd > 70) { const b = Math.atan2(ky / kin - c.y, kx / kin - c.x), k = .55 * g[15]; ang = Math.atan2(Math.sin(ang) * (1 - k) + Math.sin(b) * k, Math.cos(ang) * (1 - k) + Math.cos(b) * k); st = '跟着群吃'; } }
      if (c.stuck > 0) { ang += c.side; c.stuck--; }
    } else {
      // 没有目标：离开不舒服的气候，社会性高的往同类靠
      let bx = 0, by = 0; const here = Math.abs(this.T[cell] - g[16]) + Math.abs(this.M[cell] - g[17]);
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = this.cell(c.x + i * 70, c.y + j * 70), q = here - Math.abs(this.T[k] - g[16]) - Math.abs(this.M[k] - g[17]); bx += i * q; by += j * q; }
      if (here > .3 && Math.hypot(bx, by) > .02) { ang = Math.atan2(by, bx) + this.gauss() * .5; sp = .7; st = '换个地方'; }
      else if (kin && g[15] < .3 && Math.hypot(kx / kin - c.x, ky / kin - c.y) < 160) { ang = Math.atan2(c.y - ky / kin, c.x - kx / kin) + this.gauss() * .4; sp = .6; st = '躲开同类'; }
      else if (kin && g[15] > .5 && crowd < 9) { ang = Math.atan2(ky / kin - c.y, kx / kin - c.x) + this.gauss() * .6; st = '跟着同类'; }
      else if (hungry < .32) { sp = .12; st = '歇着'; }
    }
    if (scare > .22) { ang = Math.atan2(fy, fx); sp = 1.4; st = '逃'; kind = ''; target = 0; }
    else if (!kind && g[15] > .45) { // 季节迁徙：群居的跟着季节往暖湿处挪，半年后又挪回来
      const ph = this.t / YEAR * 6.2832, mx = Math.cos(this.migA || 0) * Math.sin(ph), my = Math.sin(this.migA || 0) * Math.sin(ph);
      if (Math.hypot(mx, my) > .45) { const b = Math.atan2(my, mx), k = .4 * g[15]; ang = Math.atan2(Math.sin(ang) * (1 - k) + Math.sin(b) * k, Math.cos(ang) * (1 - k) + Math.cos(b) * k); sp = Math.max(sp, .62); st = '跟着季节走'; }
    }
    c.want = ang; c.go = sp; c.state = st; c.kind = kind; c.target = target;
  }

  // 改一只活着的动物的身体。基因真的变了，会传给后代
  alter(c, g) {
    const r = c.e / c.p.cap; c.g = g; c.p = phenotype(g); c.e = r * c.p.cap; c.rev = (c.rev || 0) + 1;
    const n = this.classify(g, c.sp);
    if (n !== c.sp) {
      const a = this.species.get(c.sp), b = this.species.get(n); a.n--; if (a.n === 0) { a.died = this.t; if (a.peak >= 8) this.say(`${a.name}全都变成了别的东西`, a.id, 'end'); }
      b.n++; b.total++; if (b.n > b.peak) b.peak = b.n; c.sp = n;
      if (!b.told && b.n >= 5) { b.told = 1; this.say(`${a.name}变着变着，变成了${b.name}`, b.id, 'new'); }
    }
  }
  absorb(c, o) {
    // 吃谁像谁：随机拿走对方几样东西
    const g = Float32Array.from(c.g);
    for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 25, 26, 27, 28]) if (this.r() < .3) g[i] = o.g[i];
    this.alter(c, g);
    if (!this.firsts.chimera) { this.firsts.chimera = 1; this.say(`${this.species.get(c.sp).name}吃完，身上长出了猎物的样子`, c.sp, 'sym'); }
  }
  speak(c) {
    const cell = this.cell(c.x, c.y), t = this.t;
    for (const l of this.rules.lines) {
      if (!l.on) continue;
      const w = l.when, g = c.g;
      let yes = 0;
      if (w === 'hungry') yes = c.e < c.p.cap * .25; else if (w === 'full') yes = c.e > c.p.cap * .8; else if (w === 'old') yes = c.age > c.p.life * .7 * this.rules.d.life;
      else if (w === 'bitten') yes = c.hurt > .3; else if (w === 'kin') yes = c.crowd > 0; else if (w === 'crowded') yes = c.crowd > 4;
      else if (w === 'cold') yes = this.T[cell] < .32; else if (w === 'hot') yes = this.T[cell] > .68; else if (w === 'dark') yes = this.Lt[cell] < .4; else if (w === 'light') yes = this.Lt[cell] > .8;
      else if (w === 'wet') yes = this.M[cell] > .68; else if (w === 'dry') yes = this.M[cell] < .32; else if (w === 'ridden') yes = c.riders > 0;
      else if (w === 'ditch') { for (let a = 0; a < 6; a++) if (this.blocked(c.x + Math.cos(a) * 45, c.y + Math.sin(a) * 45)) yes = 1; }
      else { let kin = 0, other = 0; this.near(this.hc, c.x, c.y, 80, o => { if (o !== c && !o.dead) o.sp === c.sp ? kin++ : (other = o); }); yes = w === 'alone' ? !kin && !other : !!other; c.other = other; }
      if (!yes || this.r() > .35) continue;
      let did = 1; const mark = () => { l.hits = (l.hits || 0) + 1; c.flash = t; };
      const h = l.then, shift = (i, d) => { const v = clamp(g[i] + d, 0, .9999); if (Math.abs(v - g[i]) > .004) { const n = Float32Array.from(g); n[i] = v; this.alter(c, n); } else did = 0; };
      if (h === 'grow') shift(0, .05); else if (h === 'shrink') shift(0, -.05); else if (h === 'spikes') shift(9, .08); else if (h === 'legs') shift(6, .08); else if (h === 'nolegs') shift(6, -.1);
      else if (h === 'eyes') shift(8, .08); else if (h === 'jaw') shift(10, .08); else if (h === 'meat') shift(12, .07); else if (h === 'grass') shift(12, -.07);
      else if (h === 'skin') { const n = Float32Array.from(g); n[25] = Math.min(.9999, this.r()); n[26] = this.r(); n[27] = this.r(); this.alter(c, n); }
      else if (h === 'fast') c.boost = t + 90; else if (h === 'freeze') c.still = t + 150;
      else if (h === 'copy') { did = 0; let o = 0; this.near(this.hc, c.x, c.y, 110, q => { if (q !== c && !q.dead && q.sp !== c.sp) o = q; }); if (o) { did = 1; const n = Float32Array.from(g); for (const i of [0, 1, 2, 3, 4, 5, 6, 9, 11, 25, 26, 27]) n[i] += (o.g[i] - n[i]) * .25; this.alter(c, n); } }
      else if (h === 'split') { did = 0; if (this.creatures.length < 320 && !(c.cut > t) && c.e > c.p.cap * .08) { did = 1; c.cut = t + 700; const b = this.addCreature(this.mutate(g), c.x + this.gauss() * 20, c.y + this.gauss() * 20, c); b.e = c.e = c.e / 2; b.cut = t + 700; } }
      else if (h === 'plant') { did = 0; if (this.plants.length < 260 && !(c.sow > t)) { did = 1; c.sow = t + 260; this.addPlant(clamp(c.x, 12, W - 12), clamp(c.y, 12, H - 12), null, .2); } }
      else if (h === 'root') { for (let i = 0; i < 3; i++) this.addPlant(clamp(c.x + this.gauss() * 25, 12, W - 12), clamp(c.y + this.gauss() * 25, 12, H - 12), null, .3); mark(); this.kill(c, 'root'); return; }
      else if (h === 'die') { if (this.r() < .25) { mark(); this.kill(c, 'rule'); return; } did = 0; }
      if (did) mark();
    }
  }
  kill(c, why, by) {
    if (c.dead) return; c.dead = 1; this.byId.delete(c.id);
    const s = this.species.get(c.sp); s.n--;
    (s.deaths ||= {})[why] = (s.deaths[why] || 0) + 1;
    this.deathLog.push([this.t, why]); if (this.deathLog.length > 600) this.deathLog.splice(0, 200);
    if (s.n === 0) { s.died = this.t; if (s.peak >= 8 || !s.par) this.say(`最后一只${s.name}死了${causeText(s.deaths)}`, s.id, 'end'); }
    const d = { id: c.id, x: c.x, y: c.y, a: c.a, g: c.g, sp: c.sp, size: this.size(c), e: c.p.m * 34 * this.size(c) + Math.max(0, c.e) * .5, age: 0, c };
    d.e0 = d.e; this.corpses.push(d);
  }

  step() {
    const t = ++this.t, D = this.rules.d, O = this.rules.odd;
    if (t % 30 === 0) this.climate(30);
    if (t % 6 === 1 || !this.hc) this.hash();
    // 植物
    for (let i = t % 8; i < this.plants.length; i += 8) {
      const p = this.plants[i], c = this.cell(p.x, p.y); p.age += 8;
      const fit = Math.exp(-((this.T[c] - p.t) ** 2 + (this.M[c] - p.w) ** 2) / .05) * (.15 + 1.1 * this.Lt[c]) * (.25 + this.N[c]) * (.25 + .9 * this.M[c]);
      const grow = .042 * D.grow * fit * (p.e + .12) * (1 - p.e / p.max);
      p.e += grow - .0005 * (1 - Math.min(1, fit * 2.2)) - (p.age > 26000 ? .002 : 0);
      this.N[c] = Math.max(.05, this.N[c] - grow * .02);
      if (p.e > p.max * .55 && this.plants.length < 210 && this.r() < .016 * fit * D.grow) {
        const a = this.r() * 6.283, d = 26 + this.r() * (this.r() < .1 ? 420 : 60 + 60 * p.max), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (x > 10 && y > 10 && x < W - 10 && y < H - 10) { if (this.room(x, y, p.max * .8)) { this.addPlant(x, y, p, .06); p.e -= .06; } }
      }
    }
    if (this.event) { const E = this.event; if (t - E.t > E.dur) this.endDoom();
      else if (E.kind === 'plague' && t % 20 === 0) { let top = 0; for (const s of this.species.values()) if (!top || s.n > top.n) top = s; for (const c of this.creatures) if (!c.dead && c.sp === top.id && this.r() < .02 + .012 * Math.min(6, c.crowd)) { c.sick = t; if (this.r() < .45) this.kill(c, 'doom'); } }
    } else if (D.doom && t > this.next && t > YEAR * 2 && this.r() < .002 * D.doom) this.doom(Object.keys(DOOM)[this.r() * 5 | 0]);
    if (t % 30 === 0) this.worldEvents();
    if (t % 40 === 0) {
      this.plants = this.plants.filter(p => p.e > .015);
      if (this.plants.length < 30) this.addPlant(this.r() * W, this.r() * H, null, .2);
      if (this.creatures.length < 12 && this.bank.length && this.r() < .12) {
        const g = this.bank[this.r() * this.bank.length | 0], x = W * (.1 + .8 * this.r()), y = H * (.1 + .8 * this.r());
        for (let i = 0; i < 4; i++) { const c = this.addCreature(this.mutate(g), x + this.gauss() * 40, y + this.gauss() * 40, null); c.gen = this.pages.length ? this.pages[this.pages.length - 1].g : 1; c.e = c.p.cap * .6; }
        if (!(this.lastBank > t - YEAR)) { this.say('快死光的时候，埋在土里的卵醒了几颗', 0, 'egg'); this.lastBank = t; }
      }
    }
    for (const d of this.corpses) { d.age++; const k = d.e0 * .00022 * D.rot; d.e -= k; const c = this.cell(d.x, d.y); this.N[c] = Math.min(1.3, this.N[c] + k * .02);
      if (O.sprout && d.age === 500) for (let i = 0; i < 2 + d.c.p.m; i++) this.addPlant(clamp(d.x + this.gauss() * d.c.p.L * .5, 12, W - 12), clamp(d.y + this.gauss() * d.c.p.L * .5, 12, H - 12), null, .25);
    }
    if (t % 10 === 0) this.corpses = this.corpses.filter(d => d.e > .3);
    // 动物
    const list = this.creatures;
    for (let i = 0, n = list.length; i < n; i++) {
      const c = list[i]; if (c.dead) continue;
      const g = c.g, p = c.p; c.age++;
      if (c.hurt > 0) c.hurt -= .02;
      const cell = this.cell(c.x, c.y), sz = this.size(c);
      const dt = Math.max(0, Math.abs(this.T[cell] - g[16]) - .13), dw = Math.max(0, Math.abs(this.M[cell] - g[17]) - .16);
      let stress = (dt * dt * .24 + dw * dw * .16) * p.q * D.climate;
      let cost = D.hunger * p.upkeep * (.5 + .5 * sz) * (.55 + .6 * (c.go || .4)) * (1 - .25 * g[12]) + (c.crowd > 1 + 8 * g[15] ? (c.crowd - 1 - 8 * g[15]) * .0022 * p.q * D.crowd : 0) + Math.max(0, this.species.get(c.sp).n / list.length - .3) * .016 * D.crowd * p.q;
      const host = c.host && this.byId.get(c.host);
      if (c.host && !host) { c.host = 0; }
      if (host) {
        // 趴着的一方：give 低是寄生，高是互利（替宿主挡气候、清理拥挤带来的病）
        const take = .017 * p.q; c.e += take * 1.15; host.e -= take * (1.25 - 1.3 * g[23]); host.helped = g[23]; host.helpT = t;
        cost *= .45; c.x = host.x; c.y = host.y; c.a = host.a; c.state = g[23] > .5 ? '趴在别人背上，帮它清理' : '趴在别人背上，吸它';
        if (this.r() < (1 - host.g[24]) * .0009 || c.e > p.cap * .9) { c.host = 0; host.riders = 0; c.noCling = t + 900; c.x += 12; }
      } else {
        if ((t + c.id) % 6 === 0) this.think(c);
        // 走
        let da = (c.want || 0) - c.a; da = Math.atan2(Math.sin(da), Math.cos(da));
        c.a += clamp(da, -1, 1) * (.09 - .0004 * p.L);
        const tgt = p.speed * D.pace * (c.boost > t ? 1.9 : 1) * (c.still > t ? 0 : 1) * (c.go || .4) * (.7 + .3 * sz) * (c.kind && c.target && Math.hypot(c.target.x - c.x, c.target.y - c.y) < 9 + p.w * .4 + (c.kind === 'plant' ? 14 * Math.sqrt(c.target.max) : 0) ? .08 : 1);
        c.v += (tgt - c.v) * .06;
        const nx = c.x + Math.cos(c.a) * c.v, ny = c.y + Math.sin(c.a) * c.v;
        if ((this.blocked(nx, ny) && !O.float) || nx < 14 || ny < 14 || nx > W - 14 || ny > H - 14) {
          c.v *= .3; c.stuck = 14; c.side = c.side && this.r() < .97 ? c.side : (this.r() < .5 ? -1.9 : 1.9); c.a += c.side * .06;
          if (nx < 14 || ny < 14 || nx > W - 14 || ny > H - 14) { c.want = Math.atan2(H / 2 - c.y, W / 2 - c.x) + this.gauss() * .8; c.a += clamp(Math.atan2(Math.sin(c.want - c.a), Math.cos(c.want - c.a)), -.12, .12); }
          if (this.blocked(c.x, c.y)) { c.x += Math.cos(c.a) * 1.2; c.y += Math.sin(c.a) * 1.2; c.x = clamp(c.x, 10, W - 10); c.y = clamp(c.y, 10, H - 10); }
        } else { c.x = nx; c.y = ny; }
        // 吃
        const o = c.target;
        if (o && c.kind) {
          const d = Math.hypot(o.x - c.x, o.y - c.y);
          if (c.kind === 'plant' && d < 13 + p.w * .5 + 16 * Math.sqrt(o.max) && o.e > ROOT) {
            const eff = Math.exp(-((o.chem - g[21]) ** 2) / .17) * Math.min(1, 1.25 * (1 - g[12])), b = Math.min(o.e - ROOT, .0042 * (.4 + p.q) * sz); o.e -= b; c.e += b * eff * 74; c.state = '吃'; c.eating = t;
          } else if (c.kind === 'corpse' && d < 14 + p.w * .5 && o.e > 0) {
            const b = Math.min(o.e, .13 * p.q * (.4 + g[10])); o.e -= b; c.e += b * g[12] * .95; c.state = '吃尸体'; c.eating = t;
          } else if (c.kind === 'prey' && !o.dead && d < 12 + p.w * .5 + o.p.w * .4) {
            const b = .2 * p.power * sz / o.p.armor; o.e -= b * 1.1; o.hurt = 1; c.e += b * g[12] * .8; c.eating = t; c.state = '咬';
            if (o.g[9] > .5) c.e -= .02 * o.g[9];
            if (o.e <= 0) {
              if (O.chimera) this.absorb(c, o);
              this.kill(o, 'eaten', c); c.kills++; const a = this.species.get(c.sp), b2 = this.species.get(o.sp);
              if (!this.firsts.kill) { this.firsts.kill = 1; this.say(`第一次捕食：${a.name}咬死了一只${b2.name}`, c.sp, 'kill'); }
            }
          } else if (c.kind === 'cling' && !o.dead && !o.riders && d < 14 + o.p.w * .5 && !(c.noCling > t) && this.r() < .02 + .2 * o.g[24]) {
            c.host = o.id; o.riders = 1; const a = this.species.get(c.sp), b2 = this.species.get(o.sp), good = g[23] > .5, key = good ? 'mutual' : 'para';
            if (!this.firsts[key]) { this.firsts[key] = 1; this.say(good ? `${a.name}趴上${b2.name}的背，互相有好处` : `${a.name}开始寄生在${b2.name}身上`, c.sp, 'sym'); }
          }
        }
      }
      if (c.helpT > t - 5) { stress *= 1 - .75 * c.helped; cost *= 1 - .2 * c.helped; } else if (c.riders) c.riders = 0;
      c.e -= cost + stress; c.stress = stress / p.q;
      if (c.e > p.cap) c.e = p.cap;
      if (c.e <= 0) { this.kill(c, stress > cost ? 'climate' : 'starve'); continue; }
      if (this.rules.lines.length && (t + c.id) % 30 === 0) { this.speak(c); if (c.dead) continue; }
      if (c.age > p.life * D.life && this.r() < .0012) { this.kill(c, 'old'); continue; }
      if (O.swap && c.other !== 0 && (t + c.id) % 120 === 0) {
        let o = 0; this.near(this.hc, c.x, c.y, 30 + p.w, q => { if (q !== c && !q.dead && q.sp !== c.sp) o = q; });
        if (o) { const a = Float32Array.from(c.g), b = Float32Array.from(o.g), i = this.r() * 12 | 0; a[i] = o.g[i]; b[i] = c.g[i]; this.alter(c, a); this.alter(o, b); }
      }
      if (O.drift && (t + c.id) % 200 === 0) { const a = Float32Array.from(c.g); a[26] = (a[26] + .06) % 1; a[27] = (a[27] + .04) % 1; a[28] = this.Lt[cell] * .99; a[29] = Math.min(.95, a[29] + .05); this.alter(c, a); }
      // 生
      if (D.breed && c.age > 900 && c.rest < t && c.e > p.cap * .68 && this.creatures.length < 340) {
        const n = 1 + Math.round((1 - g[19]) * 2), give = c.e * (.34 + .18 * g[19]) / n; c.rest = t + (500 + 500 * g[19]) / D.breed; c.e *= .52;
        const m = c.mate && this.byId.get(c.mate);
        for (let k = 0; k < n; k++) {
          let ng = c.g;
          if (m && m.sp === c.sp) { ng = Float32Array.from(c.g, (v, q) => this.r() < .5 ? v : m.g[q]); }
          const b = this.addCreature(this.mutate(ng, m ? 1 : 1.35), c.x - Math.cos(c.a) * p.L * .4 + this.gauss() * 14, c.y - Math.sin(c.a) * p.L * .4 + this.gauss() * 14, c);
          b.e = Math.min(give, b.p.cap * .8); c.kids++;
        }
      }
    }
    if (t % 10 === 0) this.creatures = this.creatures.filter(c => !c.dead);
    if (t % this.histStep === 0) this.sample();
    if (t % 60 === 0 && this.creatures.length > 5) { const g = this.creatures.map(c => c.gen).sort((a, b) => a - b), m = g[g.length >> 1]; if (m > this.pages[this.pages.length - 1].g) this.page(m); }
  }
  blob(arr, x, y, rad, amt) { for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const d = Math.hypot((i + .5) * CS - x, (j + .5) * CS - y) / rad; if (d < 1) arr[j * CW + i] = clamp(arr[j * CW + i] + amt * (1 - d * d), .04, .97); } this.epoch++; }
  chronicleAdd(title, text) { this.chronicle.push({ t: this.t, title, text }); if (this.chronicle.length > 120) this.chronicle.splice(1, 1); }
  newEra(why) {
    const top = [...this.species.values()].filter(s => s.n > 0).sort((a, b) => b.n - a.n)[0];
    this.era = { name: (top ? top.name : BIOMES[this.biome].name) + '纪', since: this.t, n: (this.era ? this.era.n : 0) + 1 };
    this.chronicleAdd(`进入${this.era.name}`, why); this.say(`世界进入${this.era.name}：${why}`, 0, 'era');
  }
  ageMix() { return this.age ? clamp((this.t - this.age.since) / (YEAR * 6)) : 1; } // 画风渐变拉长到数年，不突兀
  worldEvents() {
    const t = this.t, D = this.rules.d;
    if (this.age && t >= this.age.until) { // 画风换代：前期慢、后期快
      const A = this.age; A.from = A.cur; A.i++;
      if (A.i < A.plan.length) { A.cur = A.plan[A.i]; A.until = t + YEAR * A.durs[A.i]; }
      else { const pool = Object.keys(AGES).filter(k => k !== A.cur); A.cur = pool[this.r() * pool.length | 0]; A.until = t + YEAR * (3 + this.r() * 3); }
      A.since = t; A.n++; this.epoch++;
      const E = AGES[A.cur];
      this.chronicleAdd(`画风进入${E.name}时代`, E.desc + '。世界的外观会在接下来几年里慢慢变成这样');
      this.say(`世界的外观开始变成${E.name}的样子：${E.desc}`, 0, 'era');
      this.flash = { title: E.name + '时代', sub: E.desc, t };
    }
    if (this.migA === undefined) this.migA = this.r() * 6.283;
    // 征兆：大事件前约一季
    const soon = Math.min(this.nextBig, D.doom ? this.next : 1e18);
    if (!this.omenFor && t > soon - YEAR * .28 && t < soon && t > YEAR) { this.omenFor = soon; const kinds = Object.values(EVENTS).filter(e => e.size === 'big'); this.say(`征兆：${kinds[this.r() * kinds.length | 0].omen}，要出大事了`, 0, 'omen'); }
    if (t >= this.nextEvent) { this.nextEvent = t + YEAR * (5 + 5 * (this.r() + this.r()) / 2) / Math.max(.3, D.doom); this.fireEvent('small'); }
    if (t >= this.nextBig) { this.nextBig = t + YEAR * (10 + 10 * (this.r() * .6 + this.r() * .4)) / Math.max(.3, D.doom); this.omenFor = null; if (!this.event) this.fireEvent('big'); }
    if (this.fx.length) this.fx = this.fx.filter(f => t - f.t < YEAR * 1.5);
  }
  fireEvent(size) {
    const t = this.t, alive = this.creatures.filter(c => !c.dead).length;
    let pool = Object.keys(EVENTS).filter(k => EVENTS[k].size === size);
    if (size === 'big') { // 外星稀有且不早于第 6 年；种群太小时不来入侵/外星，免得直接清零
      pool = pool.filter(k => (k !== 'alien' || (t > YEAR * 6 && this.r() < .5)) && (alive > 35 || (k !== 'invasion' && k !== 'alien')));
    }
    const kind = pool[this.r() * pool.length | 0], E = EVENTS[kind];
    const x = W * (.15 + .7 * this.r()), y = H * (.15 + .7 * this.r());
    let text = '';
    const seedPlants = (n, cx, cy, rad, chem) => { for (let i = 0; i < n && this.plants.length < 240; i++) { const a = this.r() * 6.283, d = this.r() * rad, X = clamp(cx + Math.cos(a) * d, 15, W - 15), Y = clamp(cy + Math.sin(a) * d, 15, H - 15); if (this.room(X, Y, .6)) { this.addPlant(X, Y, null, .3); const p = this.plants[this.plants.length - 1]; if (chem !== undefined) p.chem = clamp(chem + (this.r() - .5) * .15); } } };
    if (kind === 'rain') { for (let i = 0; i < this.M0.length; i++) this.M0[i] = clamp(this.M0[i] + .07, .04, .97); this.epoch++; text = '整片地湿了一截，植物疯长，怕湿的种要难受了'; }
    else if (kind === 'dryyear') { for (let i = 0; i < this.M0.length; i++) this.M0[i] = clamp(this.M0[i] - .07, .04, .97); this.epoch++; text = '地一年比一年干，湿地缩了，耐旱的占便宜'; }
    else if (kind === 'bloom') { seedPlants(26, x, y, 520); this.blob(this.N, x, y, 520, .35); text = '一整片新植物冒出来，吃植物的要繁荣一阵'; }
    else if (kind === 'river') { const a = this.r() * 6.283; for (let k = -6; k <= 6; k++) this.blob(this.M0, clamp(x + Math.cos(a) * k * 130, 40, W - 40), clamp(y + Math.sin(a) * k * 130, 40, H - 40), 170, .3); seedPlants(14, x, y, 600); text = '一条湿润的走廊横穿过去，沿岸成了新家园'; }
    else if (kind === 'lake') { this.blob(this.M0, x, y, 300, .5); this.blob(this.T0, x, y, 300, -.06); seedPlants(12, x, y, 300); text = '低处积成湖，湖边植物和虫都换了一批'; }
    else if (kind === 'lakeDry') { this.blob(this.M0, x, y, 320, -.45); text = '一片湿地干成了硬土，靠水活的种被迫搬家或死掉'; }
    else if (kind === 'forestUp') { this.blob(this.M0, x, y, 420, .14); this.blob(this.L0, x, y, 420, -.16); seedPlants(30, x, y, 460); text = '林子往外扩了一圈，林下变暗，眼睛好的占便宜'; }
    else if (kind === 'drift') { const dT = (this.r() - .5) * .16, dM = (this.r() - .5) * .16; for (let i = 0; i < this.T0.length; i++) { this.T0[i] = clamp(this.T0[i] + dT, .04, .97); this.M0[i] = clamp(this.M0[i] + dM, .04, .97); } this.epoch++; text = `气候整体${dT > 0 ? '变暖' : '变冷'}、${dM > 0 ? '变湿' : '变干'}了一点，老住户的优势在动摇`; }
    else if (kind === 'heat') { this.blob(this.dT, x, y, 700, .3); this.blob(this.dM, x, y, 700, -.22); text = '一大片地热得发烫，植物蔫了，虫往凉处挤'; }
    else if (kind === 'coldSnap') { this.blob(this.dT, x, y, 700, -.32); text = '寒潮压下来，怕冷的种成片死，耐冻的活下来'; }
    else if (kind === 'flood') { this.blob(this.M0, x, y, 560, .42); this.blob(this.N, x, y, 560, .4); let dead = 0; for (const c of this.creatures) if (!c.dead && Math.hypot(c.x - x, c.y - y) < 330 && this.r() < .3) { this.kill(c, 'doom'); dead++; } seedPlants(18, x, y, 560); text = `洪水冲过，淹死 ${dead} 只，退水后留下一片肥泥`; }
    else if (kind === 'volcano') { this.craters.push({ x, y, t }); this.blob(this.N, x, y, 480, .5); this.blob(this.dL, x, y, 900, -.4); let dead = 0; for (const c of this.creatures) if (!c.dead && Math.hypot(c.x - x, c.y - y) < 210 && this.r() < .55) { this.kill(c, 'doom'); dead++; } seedPlants(16, x, y, 620, this.r()); text = `火山喷了，${dead} 只没跑掉，火山灰落处后来长出新植物`; }
    else if (kind === 'quake') { const a = this.r() * 6.283; for (let k = -9; k <= 9; k++) { const X = x + Math.cos(a) * k * BS * 2.2, Y = y + Math.sin(a) * k * BS * 2.2; const bx = X / BS | 0, by = Y / BS | 0; if (bx >= 0 && by >= 0 && bx < BW && by < BH) this.block[by * BW + bx] = 1; } this.epoch++; text = '地裂开一条长沟，两边的虫从此各过各的，各变各的'; }
    else if (kind === 'invasion' || kind === 'alien') {
      const alien = kind === 'alien';
      const edge = this.r() * 4 | 0, ex = alien ? x : [60, W - 60, x, x][edge], ey = alien ? y : [y, y, 60, H - 60][edge];
      if (alien) { this.craters.push({ x: ex, y: ey, t }); this.blob(this.M0, ex, ey, 340, .18); this.blob(this.L0, ex, ey, 340, .12); seedPlants(20, ex, ey, 380, this.r()); }
      const g = Float32Array.from(GENES, () => this.r());
      g[G.diet] = alien ? .25 + this.r() * .4 : .45 + this.r() * .45; g[G.hunt] = .4 + this.r() * .55; g[G.jaw] = .35 + this.r() * .55;
      g[G.speed] = .4 + this.r() * .55; g[G.social] = this.r(); g[G.skin] = this.r(); g[G.hue] = this.r();
      if (alien) { g[G.bloom] = .45 + this.r() * .5; g[G.eyes] = .6 + this.r() * .4; g[G.tint] = .7 + this.r() * .3; }
      else { g[G.spikes] = .3 + this.r() * .6; g[G.legs] = .4 + this.r() * .6; }
      const c0 = this.cell(ex, ey); g[G.tOpt] = this.T[c0]; g[G.wOpt] = this.M[c0];
      let first = null;
      for (let i = 0; i < (alien ? 9 : 13); i++) { const c = this.addCreature(this.mutate(g, .5), ex + this.gauss() * 60, ey + this.gauss() * 60, null); c.e = c.p.cap * .75; c.age = 800 + this.r() * 1200; if (!first) first = c; }
      const nm = this.species.get(first.sp).name;
      text = alien ? `一颗带着孢子的东西坠落，${nm}从坠落处爬出来，周围长出没见过的植物` : `外来的${nm}从边界涌进来，又快又能吃，本地种要被挤了`;
    }
    this.evCount++; this.fx.push({ x, y, t, kind }); this.flash = { title: E.name, sub: text, t };
    this.say(`${E.name}：${text}`, 0, size === 'big' ? 'doom' : 'era');
    this.chronicleAdd(E.name, text); this.climate(0);
    if (size === 'big') this.newEra(E.name + '之后，世界换了主人');
    return kind;
  }
  sample() {
    const row = {}; let n = 0;
    for (const s of this.species.values()) if (s.n > 0) { row[s.id] = s.n; n += s.n; }
    this.hist.push([this.t, row]);
    this.recent.push(n); if (this.recent.length > 8) this.recent.shift();
    const hi = Math.max(...this.recent);
    if (hi > 50 && n < hi * .45) { const recent = {}; for (const [t, w] of this.deathLog) if (t > this.t - YEAR / 2) recent[w] = (recent[w] || 0) + 1;
      this.say(`种群崩了：${hi} 只只剩 ${n} 只${causeText(recent)}`, 0, 'end'); this.recent = [n]; }
    if (this.hist.length > 320) { this.hist = this.hist.filter((_, i) => i % 2 === 0); this.histStep *= 2; }
    // 只活过一两只、又没有后代的种不留档
    if (this.species.size > 260) {
      const keep = new Set(); for (const s of this.species.values()) if (s.n > 0 || s.peak >= 5) { let q = s; while (q && !keep.has(q.id)) { keep.add(q.id); q = this.species.get(q.par); } }
      for (const id of [...this.species.keys()]) if (!keep.has(id)) this.species.delete(id);
    }
  }
  // 生长日志：中位代数每往前一代，记一页当时的样子
  doom(kind, x, y) {
    if (this.event) return false; const d = DOOM[kind]; this.dooms++;
    this.event = { kind, t: this.t, dur: kind === 'plague' ? 3000 : 4600, before: this.creatures.filter(c => !c.dead).length, sp: [...this.species.values()].filter(s => s.n > 1).map(s => s.id), x: x ?? W * (.2 + .6 * this.r()), y: y ?? H * (.2 + .6 * this.r()) };
    this.say(`第 ${this.dooms} 次灭绝：${d.name}。${d.note}`, 0, 'doom'); this.chronicleAdd(`第 ${this.dooms} 次灭绝：${d.name}`, d.note); this.flash = { title: d.name, sub: d.note, t: this.t };
    if (kind === 'meteor') { const E = this.event; this.craters.push({ x: E.x, y: E.y, t: this.t }); for (const c of this.creatures) if (!c.dead && Math.hypot(c.x - E.x, c.y - E.y) < 330) this.kill(c, 'doom'); this.plants = this.plants.filter(p => Math.hypot(p.x - E.x, p.y - E.y) > 300); this.hash(); }
    return true;
  }
  endDoom() {
    const E = this.event; this.event = null; this.next = this.t + YEAR * (12 + 10 * this.r()) * (this.char ? this.char.doom : 1); const n = this.creatures.filter(c => !c.dead).length, gone = E.sp.map(i => this.species.get(i)).filter(s => s && s.n === 0), last = this.pages[this.pages.length - 1];
    const text = `${DOOM[E.kind].name}过去了。${E.before} 只剩 ${n} 只，${gone.length ? `${gone.length} 个种没了` : '没有种灭绝'}`; this.say(text, 0, 'doom');
    this.newEra(`${DOOM[E.kind].name}过去，活下来的占满空地`);
    this.pages.push({ g: last.g, t: this.t, n, k: [...this.species.values()].filter(s => s.n > 2).length, m: last.m, doom: `第 ${this.dooms} 次灭绝：${DOOM[E.kind].name}`, text, tops: gone.slice(0, 8).map(s => ({ sp: s.id, name: s.name, n: 0, g: Float32Array.from(s.ref) })), ev: [] });
  }
  page(gen) {
    const C = this.creatures.filter(c => !c.dead), prev = this.pages[this.pages.length - 1], n = C.length || 1, avg = f => C.reduce((a, c) => a + f(c), 0) / n;
    const m = { size: avg(c => c.p.m), slim: avg(c => c.p.L / c.p.w), legs: avg(c => c.p.legs * 2), eyes: avg(c => c.g[8]), spikes: avg(c => c.g[9]), jaw: avg(c => c.g[10]), diet: avg(c => c.g[12]), wing: avg(c => c.g[29]), sh: C.filter(c => c.p.sh > .1).length / n, be: C.filter(c => c.p.be > .1).length / n, bl: C.filter(c => c.p.bl > .1).length / n, social: avg(c => c.g[15]), ride: C.filter(c => c.host).length / n };
    const tops = [...this.species.values()].filter(s => s.n > 0).sort((a, b) => b.n - a.n).slice(0, 6).map(s => {
      const mem = C.filter(c => c.sp === s.id), mean = GENES.map((_, i) => mem.reduce((a, c) => a + c.g[i], 0) / mem.length); let best = mem[0], bd = 9;
      for (const c of mem) { const d = distance(c.g, mean); if (d < bd) { bd = d; best = c; } }
      return { sp: s.id, name: s.name, n: s.n, g: Float32Array.from(best ? best.g : s.ref) };
    });
    const ev = prev ? this.log.filter(l => l.t > prev.t) : [], big = ev.filter(l => l.kind !== 'new' && !(l.kind === 'end' && l.text[0] === '最')), rest = ev.filter(l => !big.includes(l));
    this.pages.push({ g: gen, t: this.t, n: C.length, k: [...this.species.values()].filter(s => s.n > 2).length, m, tops, ev: big.slice(-4).concat(rest.slice(-Math.max(1, 4 - big.length))).sort((a, b) => a.t - b.t).map(l => ({ text: l.text, kind: l.kind })) });
    if (this.pages.length > 90) this.pages = this.pages.filter((p, i) => p.doom || i < 5 || i > 60 || i % 2 === 0);
  }
  save() {
    const f = a => Array.from(a, v => Math.round(v * 1000) / 1000);
    return { v: 3, names: 2, age: this.age, genera: [...(this.genera || new Map()).values()].map(x => ({ ...x, ref: f(x.ref) })), ngen: this.ngen, biome: this.biome, chronicle: this.chronicle, era: this.era, nextEvent: this.nextEvent, nextBig: this.nextBig, evCount: this.evCount, migA: this.migA, craters: this.craters, event: this.event, dooms: this.dooms, next: this.next, rules: this.rules, seed: this.seed, rs: this.rs, t: this.t, nid: this.nid, nsp: this.nsp, log: this.log, firsts: this.firsts, hist: this.hist, histStep: this.histStep,
      T0: f(this.T0), M0: f(this.M0), L0: f(this.L0), dT: f(this.dT), dM: f(this.dM), dL: f(this.dL), N: f(this.N), block: Array.from(this.block).join(''),
      plants: this.plants.map(p => ({ ...p, x: Math.round(p.x), y: Math.round(p.y), e: +p.e.toFixed(3), t: +p.t.toFixed(3), w: +p.w.toFixed(3), chem: +p.chem.toFixed(3), form: +p.form.toFixed(3), max: +p.max.toFixed(3) })), pages: this.pages.map(p => ({ ...p, tops: p.tops.map(q => ({ ...q, g: f(q.g) })) })), bank: this.bank.slice(-20).map(f), species: [...this.species.values()].map(s => ({ ...s, ref: f(s.ref) })),
      creatures: this.creatures.filter(c => !c.dead).map(c => ({ id: c.id, g: f(c.g), x: Math.round(c.x), y: Math.round(c.y), a: +c.a.toFixed(2), e: +c.e.toFixed(2), age: c.age, gen: c.gen, sp: c.sp, kids: c.kids, kills: c.kills, rest: c.rest })) };
  }
  static load(o) {
    const w = new World(o.seed, o.rules);
    for (const k of ['craters', 'event', 'dooms', 'next', 'rs', 't', 'nid', 'nsp', 'log', 'firsts', 'hist', 'histStep', 'plants']) w[k] = o[k];
    if (o.biome) { w.biome = o.biome; w.chronicle = o.chronicle || w.chronicle; w.era = o.era || w.era; w.nextEvent = o.nextEvent ?? w.t + YEAR; w.nextBig = o.nextBig ?? w.t + YEAR * 5; w.evCount = o.evCount || 0; w.migA = o.migA; }
    else { w.nextEvent = w.t + YEAR * (3 + 4 * w.r()); w.nextBig = w.t + YEAR * (8 + 8 * w.r()); w.chronicle = [{ t: w.t, title: '旧世界续上', text: '从这一年起，世界开始有大事件和编年史' }]; }
    for (const k of ['T0', 'M0', 'L0', 'dT', 'dM', 'dL', 'N']) w[k] = Float32Array.from(o[k]);
    w.pages = o.pages.map(p => ({ ...p, tops: p.tops.map(q => ({ ...q, g: Float32Array.from(q.g) })) }));
    w.block = Uint8Array.from(o.block, Number); w.bank = o.bank.map(a => Float32Array.from(a));
    w.species = new Map(o.species.map(s => [s.id, { ...s, ref: Float32Array.from(s.ref) }]));
    if (o.names !== 2) { // 旧存档：名字太像，换成新的，日志里也一起换
      const swap = [], done = []; for (const s of w.species.values()) { const n = nameOf(s.ref, s.par && w.species.get(s.par) && w.species.get(s.par).ref, done, w.seed + s.id * 7919); swap.push([s.name, n]); s.name = n; done.push(s); }
      swap.sort((a, b) => b[0].length - a[0].length); const re = t => { for (const [a, b] of swap) t = t.split(a).join(b); return t; };
      w.log = w.log.map(l => ({ ...l, text: re(l.text) })); w.pages = w.pages.map(p => ({ ...p, ev: p.ev.map(e => ({ ...e, text: re(e.text) })), text: p.text && re(p.text), tops: p.tops.map(q => ({ ...q, name: w.species.has(q.sp) ? w.species.get(q.sp).name : q.name })) }));
    }
    if (o.age) w.age = o.age; else { const yr = w.t / YEAR; w.age = { cur: yr < 18 ? 'primeval' : yr < 34 ? 'forest' : 'macaron', from: 'primeval', since: w.t, until: w.t + YEAR * 8, n: 1, plan: ['primeval', 'forest', 'macaron', 'modern', 'cyber', 'glossy'], durs: [26, 18, 13, 10, 8, 6], i: yr < 18 ? 0 : yr < 34 ? 1 : 2 }; }
    w.genera = new Map((o.genera || []).map(x => [x.id, { ...x, ref: Float32Array.from(x.ref) }])); w.ngen = o.ngen || (w.genera.size + 1);
    w.ensureTaxonomy();
    w.creatures = o.creatures.map(c => { const g = Float32Array.from({ length: GENES.length }, (_, i) => c.g[i] || 0); return { v: 0, state: '闲走', tx: 0, ty: 0, want: c.a, prey: 0, mate: 0, host: 0, riders: 0, hurt: 0, crowd: 0, ...c, g, p: phenotype(g) }; });
    w.byId = new Map(w.creatures.map(c => [c.id, c])); w.corpses = []; w.hc = null; w.recent = []; w.climate(0);
    return w;
  }
}
root.Life = { World, phenotype, distance, G, GENES, W, H, CS, CW, CH, BS, BW, BH, YEAR, SKINWORD, clamp, DIALS, ODD, WHEN, THEN, DOOM, BIOMES, EVENTS, AGES };
})(typeof window === 'undefined' ? globalThis : window);
