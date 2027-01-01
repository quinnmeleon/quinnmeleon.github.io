// 生态规则。不碰画面，可以单独在 Node 里快进。
(function (root) {
'use strict';
const W = 3000, H = 1900, CS = 50, CW = W / CS, CH = H / CS;   // 气候格
const BS = 20, BW = W / BS, BH = H / BS;                                    // 沟的格子
const YEAR = 5400, HASH = 100, HW = W / HASH, HH = H / HASH;
const G = {}; // 基因名 -> 位置
const GENES = ['len','wid','w1','w2','w3','w4','legs','legLen','eyes','spikes','jaw','tail','diet','hunt','fear','social',
  'tOpt','wOpt','speed','brood','life','gut','cling','give','tol','skin','u','v','hue','tint','wander','rings','shell','beast','bloom',
  'cx','plan','fly','petal','stalk','sail','garden','bead','lure','frill','crown','rise','giant','heads'];   // 最后四个很晚才有：满头角、站起来、长成巨兽、好几个脑袋。 cx 是身体有多复杂：0 是一个细胞；plan 是长成哪一路；后面八个是怪零件，要很多代才长得出来
GENES.forEach((n, i) => G[n] = i);
// 判断“是不是同一种”时各基因的分量：身体和食性重，花纹轻
const WEIGHT = GENES.map(n => ({len:1.3,wid:1,legs:1.2,diet:1.6,jaw:1,spikes:1,gut:.9,tOpt:.9,wOpt:.9,skin:.12,u:0,v:.08,hue:.04,tint:.04,wander:.2,rings:.12,give:.3,tol:.3,brood:.4,life:.4,speed:.5,fear:.4,
  cx:2.6,plan:2.6,shell:1.5,beast:1.5,bloom:1.5,fly:1.3,petal:1.3,stalk:1.1,sail:1.2,garden:1.2,bead:1.3,lure:1,frill:1,crown:1.2,rise:2.2,giant:1.6,heads:1.3}[n] || .6));   // 颜色几乎不算：同样的身子换个颜色还是同一种
const WSUM = WEIGHT.slice(0, 45).reduce((a, b) => a + b, 0);
const PARTS = ['shell', 'beast', 'bloom', 'fly', 'petal', 'stalk', 'sail', 'garden', 'bead', 'lure', 'frill'].map(n => G[n]);
// 后来才有的四样，各自从第几年起可以长
const LATE = [['crown', 42], ['heads', 54], ['giant', 62], ['rise', 76]], LATE_AT = Object.fromEntries(LATE.map(([k, y]) => [G[k], y]));
const CAP = 380, GREEN = 600, EASY = 215;   // 动物和植物最多这么多，再多手机会卡
const ROOT = .09;   // 吃不到的根：植物被啃光还能再长
const SPLIT = .15, GENUS = .235;   // 差到 SPLIT 算新种，差到 GENUS 算新的一类
// 人可以改的规则。滑杆是倍数，1 是默认
const DIALS = { mut: 1, grow: 1, hunger: 1, climate: 1, hunt: 1, breed: 1, life: 1, split: 1, rot: 1, crowd: 1, season: 1, pace: 1, doom: 1 };
const ODD = { chimera: 0, sprout: 0, cannibal: 0, swap: 0, drift: 0, float: 0 };
// 自己拼的句子：当 WHEN，就 THEN
const WHEN = ['hungry', 'full', 'old', 'bitten', 'kin', 'stranger', 'cold', 'hot', 'dark', 'light', 'wet', 'dry', 'alone', 'crowded', 'ridden', 'ditch'];
const THEN = ['split', 'grow', 'shrink', 'spikes', 'legs', 'nolegs', 'eyes', 'skin', 'jaw', 'plant', 'meat', 'grass', 'copy', 'fast', 'freeze', 'root', 'die'];
// 大事：十几二十年一次，过后地貌和住户都不一样了
const DOOM = {
  ice: { name: '冰期', T: -.42, M: -.05, L: -.08, note: '整片地冷下去，冰退了以后地形也变了' }, drought: { name: '大旱', T: .16, M: -.42, L: .1, note: '植物先枯，吃它的跟着饿' },
  ash: { name: '火山灰', T: -.12, M: 0, L: -.55, note: '天黑了，植物不长' }, plague: { name: '瘟疫', T: 0, M: 0, L: 0, note: '专找数量最多的种' },
  meteor: { name: '陨石', T: -.1, M: 0, L: -.35, note: '砸中的地方什么都不剩' }, flood: { name: '大水', T: -.03, M: .3, L: 0, note: '水漫上来，低处以后都是湿地' },
  rift: { name: '大地裂开', T: .05, M: 0, L: 0, note: '一条深沟把世界切成两半，两边以后各长各的' }, invade: { name: '外来物种', T: 0, M: 0, L: 0, note: '一群没见过的东西从边上进来了' },
  alien: { name: '天外来客', T: 0, M: 0, L: -.05, note: '有东西落了下来，里面有活的' }, tide: { name: '疯长', T: .03, M: .06, L: 0, note: '一种植物盖住了半个世界' },
  storm: { name: '变异潮', T: 0, M: 0, L: .1, note: '这一阵出生的孩子，都长得不太像父母' } };
// 小事：几年一次，看得出来，但不要命
const MINOR = { warm: { name: '暖年', T: .1, M: 0, L: .04 }, cool: { name: '寒年', T: -.1, M: 0, L: 0 }, rain: { name: '雨年', T: 0, M: .14, L: -.05 }, fog: { name: '起雾', T: 0, M: .05, L: -.16 }, fire: { name: '野火', T: 0, M: 0, L: 0 }, bloom: { name: '花年', T: 0, M: .03, L: .06 }, river: { name: '河改道', T: 0, M: 0, L: 0 }, seed: { name: '新植物', T: 0, M: 0, L: 0 }, guest: { name: '迁来几只', T: 0, M: 0, L: 0 } };
// 开局的地貌。冷热、干湿、明暗的底子和起伏，spots 是绿洲或水塘
const LANDS = { meadow: { name: '草甸', T: .5, M: .56, L: .74, a: .42 }, forest: { name: '密林', T: .46, M: .68, L: .5, a: .42 }, desert: { name: '沙漠绿洲', T: .66, M: .27, L: .86, a: .3, spots: 7, dm: .42, dt: -.14 }, marsh: { name: '沼泽', T: .55, M: .78, L: .6, a: .32 }, ice: { name: '冰原', T: .28, M: .5, L: .72, a: .34, spots: 5, dm: .14, dt: .3 }, mixed: { name: '半荒漠半森林', T: .52, M: .48, L: .68, a: .85 }, reef: { name: '浅滩', T: .58, M: .62, L: .8, a: .6, spots: 5, dm: .2, dt: 0 } };
// 画风的时代：前面走得慢，后面越来越快；相邻两个之间慢慢混
const ERAS = ['史前', '森林', '马卡龙', '赛博朋克', '油彩', '深海', '水墨', '青瓷', '菌境', '琥珀', '极光'], ERA_AT = [0, 18, 33, 46, 57, 67];
const FLORA = 13;   // 植物有十三种长法，最后一种是天外来的
const hyp = (a, b) => Math.sqrt(a * a + b * b);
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
const STAGE = ['细胞', '软体', '虫', '怪物'];
const PLANS = [['ball', 'chain', 'spore', 'blob'], ['leaf', 'frond', 'disc', 'bell'], ['worm', 'shield', 'star', 'coil']];
// 基因 -> 身体。cx 小的只是一个球，零件要等身体够复杂才显出来
function phenotype(g) {
  const cx = g[35] ?? .9, st = cx < .25 ? 0 : cx < .5 ? 1 : cx < .72 ? 2 : 3, k = clamp((cx - .5) / .1), k3 = clamp((cx - .58) / .12), pl = g[36] || 0;
  const k4 = clamp((cx - .7) / .08), up = on(g[46] || 0) * k4 > .2 && st > 2;
  const body = up ? 'stand' : st < 2 ? PLANS[st][Math.min(3, pl * 4 | 0)] : PLANS[2][pl < .46 ? 0 : pl < .6 ? 1 : pl < .8 ? 2 : 3], worm = body === 'worm', shield = body === 'shield', arms = 5 + (g[31] * 4 | 0);
  const X = i => on(g[i] || 0), sh = worm ? X(32) * k : 0, bl = worm ? X(34) * k : 0, be = worm && bl < .3 ? X(33) * k3 : 0;
  const x = { fly: worm || shield ? X(37) * k3 : 0, petal: worm && bl < .3 ? X(38) * k3 : 0, stalk: X(39) * k * (st > 1), sail: worm || shield ? X(40) * k3 * (1 - sh) : 0, garden: X(41) * k3, bead: worm && !be ? X(42) * k3 : 0, lure: worm || shield || body === 'coil' ? X(43) * k3 : 0, frill: worm ? X(44) * k : 0, horn: worm || shield || up ? X(45) * k4 : 0 };
  const gi = X(47) * k4, hx = (worm && bl < .3) || up ? X(48) * k4 : 0, hd = hx > .12 ? 1 + Math.min(3, hx * 3.6 | 0) : 0, big = 1 + (up ? 1.25 : 2.1) * gi;   // big 是看起来大几倍；吃喝按小一点的身子算，不然养不活
  let L = (20 + 62 * g[0] ** 1.35) * (1 - .4 * bl) * (1 + .12 * be), w = (5.5 + g[1] * (4 + L * .24)) * (1 + .45 * bl + .15 * sh);
  if (st === 0) { L = 9 + 9 * g[0] + 14 * cx; w = body === 'chain' ? L * .42 : L; if (body === 'chain') L *= 1.9; }
  else if (st === 1) { L = 15 + 26 * g[0] + 16 * (cx - .25); w = L * (body === 'frond' ? .46 : body === 'leaf' ? .62 : .92); }
  else if (shield) { L *= .82; w = L * (.5 + .2 * g[1]); } else if (body === 'star' || body === 'coil') { L = 20 + 34 * g[0]; w = L * .88; } else if (up) { L = 50 + 58 * g[0]; w = L * (.34 + .24 * g[1]); }
  const legs = st < 2 || body === 'star' || body === 'coil' || up ? 0 : bl > .45 ? 0 : be > .12 ? 2 : Math.round(g[6] * 6.4 * k);
  const m = Math.max(.12, L * w / (up ? 620 : 480)) * (1 + .8 * gi), q = m ** .75, xs = x.sail + x.garden + x.bead + x.lure + x.petal + x.stalk + x.frill + x.horn; L *= big; w *= big; if (gi > .25 && !up) x.garden = Math.max(x.garden, .2 + .45 * gi);
  const speed = (.28 + .95 * g[18]) * (st === 0 ? .5 : st === 1 ? .62 : 1) * (1 + .1 * Math.min(legs, 4) * (.4 + g[7])) * (1 - .3 * g[9]) * (1 + .35 * be) * (1 - .4 * sh) * (1 - .25 * bl) * (1 + .22 * x.fly) * (1 - .18 * x.garden) * (.7 + Math.min(110, L) / 105);
  return { gi, hd, up: up ? 1 : 0, L, w, legs, arms, sh, be, bl, m, q, speed, st, body, x, cx, sun: clamp(1.2 - cx / .5), cap: 34 + 62 * m, sense: st === 0 ? 34 : st === 1 ? 60 + 70 * g[8] : 60 + 190 * g[8] * (.4 + .6 * k) + 40 * x.stalk + (gi ? L * .7 : 0), life: (4200 + 11000 * g[20]) * (st === 0 ? .3 : st === 1 ? .5 : .85) * (1 + .6 * gi),
    upkeep: m ** .62 * .86 * (1 - .38 * Math.min(1, gi * 1.5)) * (1 - .15 * (up ? 1 : 0)) * (.0105 + .010 * g[18] * g[18] + .003 * g[8] + .003 * g[9] + .0025 * g[10] + .0006 * legs + .0022 * be + .0012 * sh - .0032 * bl + .0006 * xs) + .003 * g[20] + .0035,
    power: m * (.35 + 1.5 * g[10] * (.3 + .7 * k)) * (1 + .5 * be + .4 * x.petal), armor: 1 + 1.6 * g[9] + 2.4 * sh + .5 * bl + (shield ? 1 : 0) + (body === 'coil' ? 1.2 : 0) + .5 * x.bead + .9 * x.horn + 2.5 * gi };
}

// 名字 = 颜色 + 最显眼的一样东西：锈瓮是锈色带壳的，苔梳是绿色多腿的。活着的种之间尽量不共用一个字
const TINT = ['潭黛蓝湖靛', '苔萍藓竹艾', '鸢茄堇葡桔', '紫藕莓苋梅', '朱赤椒枣柿', '锈姜铜栗茶', '沙蜡麻米纸', '灰铅烟铁霜'];
const PART = { ball: '珠卵露泡丸', chain: '链串绦', spore: '星芒霰', blob: '糊涎斑', leaf: '毯席笺', frond: '羽翎箩', disc: '盘钱饼', bell: '铃钟罩', shield: '甲胄盾', star: '爪轮蒺', coil: '螺涡卷', stand: '偶巫叟僧俑', giant: '鲸岳象鳌', horn: '冠冕戟杖', heads: '歧骈孪', petal: '蕊萼瓣', stalk: '杈枝叉', sail: '帆旌篷', garden: '圃岛丘', bead: '簇葫葚', lure: '烛萤盏', frill: '缕鳃绺', shell: '瓮钵盔瓦碗', beast: '蹄鬃犊獠角', bloom: '伞帘铃裙灯', wing: '扇蝶翅', many: '梳耙帚篦', none: '舌绳肠带', spike: '刺芒针棘', eyes: '瞳镜窗', blind: '芋薯茧', jaw: '钳锯剪斧', tail: '鞭穗须', big: '墩缸鼓', small: '籽豆粒芽', thin: '杆藤线', other: '皮团梭囊袋' };
const KIND = { ball: '球胞', chain: '链藻', spore: '星孢', blob: '变形体', leaf: '叶毯', frond: '羽叶', disc: '盘虫', bell: '铃水母', shield: '盾甲', star: '多臂', coil: '螺壳', stand: '立偶', giant: '巨兽', horn: '角冠', heads: '多首', beast: '兽形', bloom: '触手伞', shell: '背壳', petal: '花面', bead: '串珠', wing: '有翅', sail: '背帆', garden: '驮园', stalk: '眼柄', lure: '提灯', frill: '须鳃', worm: '长虫' };
// 一个种属于哪个大类：看它最要紧的一样
function kindOf(g) { const p = phenotype(g), x = p.x; if (p.up) return 'stand'; if (p.gi > .25) return 'giant'; if (p.hd) return 'heads'; if (x.horn > .25) return 'horn'; if (p.body !== 'worm') return p.body; if (p.bl > .1) return 'bloom'; if (p.be > .1) return 'beast'; const o = [['petal', x.petal], ['bead', x.bead], ['shell', p.sh], ['wing', x.fly], ['sail', x.sail], ['garden', x.garden], ['stalk', x.stalk * .7], ['lure', x.lure * .7], ['frill', x.frill * .7]].sort((a, b) => b[1] - a[1])[0]; return o[1] > .12 ? o[0] : 'worm'; }
function traits(g) {
  const p = phenotype(g), t = [], x = p.x; if (p.gi > .25 && !p.up) t.push('giant'); if (p.hd) t.push('heads'); if (p.body !== 'worm') t.push(p.body); if (x.horn > .25) t.push('horn'); if (p.st < 2) return t.concat('other');
  for (const k of ['petal', 'bead', 'sail', 'garden', 'lure', 'stalk', 'frill']) if (x[k] > .12) t.push(k);
  if (p.sh > .1) t.push('shell'); if (p.be > .1) t.push('beast'); if (p.bl > .1) t.push('bloom'); if (x.fly > .1) t.push('wing');
  if (g[9] > .6) t.push('spike'); if (g[10] > .68) t.push('jaw'); if (p.legs >= 5) t.push('many'); if (!p.legs && p.bl < .1) t.push('none');
  if (p.m > 2.4) t.push('big'); if (g[8] > .75) t.push('eyes'); if (g[11] > .72) t.push('tail'); if (p.m < .5) t.push('small'); if (g[8] < .2) t.push('blind'); if (p.L / p.w > 4.4) t.push('thin');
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

// 同一类里的小种：前面加一个字，说它和这一类最早那种哪里不一样
function epithet(g, ref, names, base, seed) {
  const p = phenotype(g), q = phenotype(ref), o = [], add = (d, a, b) => { if (Math.abs(d) > .05) o.push([Math.abs(d), d > 0 ? a : b]); };
  add(Math.log(p.m / q.m) * .5, '大', '小'); add(Math.log(p.L / p.w * q.w / q.L), '长', '圆'); add((p.legs - q.legs) * .2, '多足', '少足'); add(g[16] - ref[16], '炎', '霜'); add(g[17] - ref[17], '泽', '旱'); add(g[12] - ref[12], '噬', '素'); add(g[9] - ref[9], '棘', '光'); add(g[8] - ref[8], '明', '盲'); add(g[15] - ref[15], '群', '独'); add(g[18] - ref[18], '疾', '缓'); add(g[11] - ref[11], '曳', '秃'); add(g[10] - ref[10], '巨颚', '软'); add(g[30] - ref[30], '游', '守');
  add(p.gi - q.gi, '巨', '矮'); add((p.hd - q.hd) * .4, '多头', '单头');
  for (const k in p.x) add(p.x[k] - q.x[k], { fly: '翅', petal: '花', stalk: '枝', sail: '帆', garden: '苔', bead: '节', lure: '灯', frill: '须', horn: '角' }[k], '素');
  o.sort((a, b) => b[0] - a[0]); for (const [, a] of o) if (!names.has(a + base)) return a + base; for (const [, a] of o.slice(0, 4)) for (const [, b] of o) if (a !== b && !names.has(a + b + base)) return a + b + base;
  const alt = '东西南北上下左右甲乙丙丁戊己庚辛'; for (let i = 0; i < alt.length; i++) { const a = alt[(i + seed) % alt.length]; if (!names.has(a + base)) return a + base; } return '又' + base + names.size;
}

// 所有动物都是同一个形状的对象，引擎才跑得快；画面用的几格也先留好
class Creature {
  constructor(id, g, x, y, a, gen) {
    this.id = id; this.x = x; this.y = y; this.a = a; this.v = .01; this.e = 10.01; this.age = 0; this.g = g; this.p = phenotype(g); this.gen = gen; this.sp = 0; this.state = '刚出来'; this.want = .01; this.go = .4; this.kind = ''; this.target = 0;
    this.mate = 0; this.host = 0; this.riders = 0; this.hurt = .01; this.kids = 0; this.kills = 0; this.rest = 0; this.crowd = 0; this.dead = 0; this.stress = .01; this.stuck = 0; this.side = .01; this.eating = -99; this.boost = 0; this.still = 0; this.cut = 0; this.sow = 0; this.flash = -99; this.helpT = -99; this.helped = 0; this.noCling = 0; this.sick = -9999; this.other = 0; this.rev = 0;
    this.ca = 9.5; this.sa = 9.5; this.seen = -99; this.used = 0; this.usedT = 0; this.sprRev = 0; this.tinyRev = 0; this.pts = null; this.ph = .01; this.stiff = 1; this.spr = null; this.tiny = null; this.look = 0;
  }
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
    this.char = { T: bias(.16), M: bias(.14), L: bias(.12), chem: this.r(), diet: bias(.22), hunt: bias(.25), social: bias(.3), size: bias(.18), mut: .8 + this.r() * .45, doom: .85 + this.r() * .3, tempo: .85 + this.r() * .35, land: Object.keys(LANDS)[this.r() * 7 | 0], tone: this.r() };
    // 这个世界偏爱哪几样零件，别的几样在这里很难长出来
    const pool = PARTS.slice(); this.bent = []; for (let i = 0; i < 4; i++) this.bent.push(pool.splice(this.r() * pool.length | 0, 1)[0]);
    const kinds = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]; this.flora = []; for (let i = 0; i < 8; i++) this.flora.push(kinds.splice(this.r() * kinds.length | 0, 1)[0]); this.known = 4;
    const Q = LANDS[this.char.land], C = this.char; this.noise(this.T0, Q.T + C.T * .7, Q.a); this.noise(this.M0, Q.M + C.M * .7, Q.a + .06); this.noise(this.L0, Q.L + C.L, .36);
    if (Q.spots) for (let i = 0; i < Q.spots; i++) this.lump(W * ((i % 4) + .2 + .6 * this.r()) / 4, H * (((i / 4) | 0) + .2 + .6 * this.r()) / 2, 230 + 200 * this.r(), Q.dt, Q.dm, 0);
    this.T1 = this.T0.slice(); this.M1 = this.M0.slice(); this.L1 = this.L0.slice(); this.e0 = 0;
    this.climate(1);
    // 植物成片长：先撒十几丛，每丛是同一种的亲戚
    for (let i = 0; i < 34; i++) {
      let x = 0, y = 0, b = -1; for (let q = 0; q < 5; q++) { const X = W * (.03 + .94 * this.r()), Y = H * (.04 + .92 * this.r()), c = this.cell(X, Y), v = this.M[c] + .5 * this.Lt[c] + .2 * this.r(); if (v > b) { b = v; x = X; y = Y; } } this.addPlant(x, y, null, .4); const mom = this.plants[this.plants.length - 1]; mom.chem = (this.char.chem + i * .37 + this.r() * .1) % 1;
      for (let k = 0, n = 3 + this.r() * 9; k < n; k++) { const a = this.r() * 6.283, d = 40 + this.r() * 150, X = clamp(x + Math.cos(a) * d, 20, W - 20), Y = clamp(y + Math.sin(a) * d, 20, H - 20); if (this.room(X, Y, .5)) this.addPlant(X, Y, mom, .3); }
    }
    for (const p of this.plants) { p.e = p.max * (.4 + .6 * this.r()); p.age = this.r() * 20000 | 0; }
    // 最早的几种：都只是一个细胞，晒太阳就能活
    for (let s = 0; s < 6; s++) {
      const g = Float32Array.from(GENES, () => this.r());
      g[G.diet] = clamp(this.r() * .3 + C.diet * .6); g[G.hunt] = clamp(this.r() * .6 + C.hunt); g[G.social] = clamp(.3 + g[G.social] * .6 + C.social); g[G.len] = clamp(g[G.len] * .5 + C.size); g[G.speed] = .2 + this.r() * .5;
      g[G.jaw] *= .3; g[G.legs] *= .6; g[G.spikes] *= .35; g[G.eyes] = .1 + g[G.eyes] * .4; g[G.cling] *= .5; g[G.skin] = (s + this.r()) / 6; g[G.hue] = (s + this.r() * .8) / 6;
      for (const i of PARTS) g[i] = .1 * this.r(); for (const [k] of LATE) g[G[k]] = .1 * this.r(); g[G.cx] = .03 + .1 * this.r(); g[G.plan] = (s % 4 + .15 + .7 * this.r()) / 4;
      const x = W * (.1 + .8 * this.r()), y = H * (.12 + .76 * this.r()), c = this.cell(x, y); g[G.tOpt] = this.T[c]; g[G.wOpt] = this.M[c];
      for (let i = 0; i < 26; i++) { const c = this.addCreature(this.mutate(g, .3), x + this.gauss() * 170, y + this.gauss() * 170, null); c.age = this.r() * 2500; c.e = c.p.cap * .6; }
    }
    this.eras = []; this.eraOld = 0; this.lateN = 0; this.nextLate = 0; this.event = null; this.dooms = 0; this.craters = []; this.next = YEAR * (10 + 6 * this.r()) * C.doom; this.nextS = YEAR * (4 + 3 * this.r()); this.minor = null; this.nextDrift = YEAR * 9; this.last = []; this.pages = []; this.sample(); this.page(1);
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
  lump(x, y, R, t, m, l, a = this.T0, b = this.M0, c = this.L0) { for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const d = hyp((i + .5) * CS - x, (j + .5) * CS - y) / R; if (d < 1.4) { const k = Math.min(1, (1.4 - d) * 1.3), q = j * CW + i; a[q] = clamp(a[q] + t * k, .04, .96); b[q] = clamp(b[q] + m * k, .04, .96); c[q] = clamp(c[q] + l * k, .1, .96); } } }
  /* 时代走到哪了：0 史前，1 森林…… 小数是两个之间混了多少。走完一轮就挑两个混着走 */
  era(t = this.t) {
    let P = 0; for (const p of this.eras) if (p.t <= t) P = p; if (!P) return this.flow(t);
    const k = clamp((t - P.t) / (YEAR * .8)); if (P.b < 0) return k < 1 ? { a: P.a, b: this.lead(t + YEAR), k: k * k * (3 - 2 * k) } : this.flow(t); return k < 1 ? { a: P.a, b: P.b, k: k * k * (3 - 2 * k) } : { a: P.b, b: P.b, k: 0 };
  }
  // 不去管它的时候，时代自己怎么走
  flow(t) {
    const y = (t - (this.e0 || 0)) / YEAR * this.char.tempo, n = ERA_AT.length - 1; let i = 0; while (i < n - 1 && y >= ERA_AT[i + 1]) i++;
    if (y < ERA_AT[n]) { const u = clamp((y - ERA_AT[i]) / (ERA_AT[i + 1] - ERA_AT[i])), k = clamp((u - .45) / .55); return { a: i, b: Math.min(4, i + 1), k: i === 4 ? 0 : k * k * (3 - 2 * k) }; }
    const q = (y - ERA_AT[n]) / 13, j = q | 0, u = clamp((q - j - .4) / .6), old = t < this.eraOld, S = this.seed, N = ERAS.length - 5;
    const at = v => v < 1 ? 4 : old ? (S % 97 * 7 + v * 3 + (v * v * (S % 5 + 1))) % 5 : v % 3 === 0 ? (S + v / 3 * 2) % 5 : 5 + (S + (v - (v / 3 | 0)) * (S % 2 ? 5 : 1)) % N;
    return { a: at(j), b: at(j + 1), k: u * u * (3 - 2 * u) };
  }
  lead(t) { const e = this.flow(t); return e.k > .5 ? e.b : e.a; }
  // 人挑一个时代；-1 是让它自己走
  setEra(i) { const e = this.era(), a = e.k > .5 ? e.b : e.a; if (i >= ERAS.length || (i === a && this.held() === i)) return; this.eras.push({ t: this.t, a, b: i }); if (this.eras.length > 80) this.eras.splice(1, 1); if (i >= 0) { this.firsts['era' + i] = 1; this.say(`你让世界往${ERAS[i]}时代走`, 0, 'era'); } else this.say('你让时代自己走下去', 0, 'era'); }
  lead2() { const e = this.era(); return e.k > .5 ? e.b : e.a; }
  held() { const p = this.eras[this.eras.length - 1]; return p ? p.b : -1; }
  goal() { const y = this.t / YEAR * this.char.tempo; return y < 3 ? .1 + y * .05 : y < 9 ? .25 + (y - 3) * .047 : y < 18 ? .532 + (y - 9) * .032 : Math.min(.97, .82 + (y - 18) * .008); }
  // 每一大类有自己的偏向：爱长哪两样零件、吃什么、长多大、变得快还是慢。由世界编号和类别算出来，不用存
  niche(fam) {
    const all = this.niches ||= new Map(); let n = all.get(fam); if (n) return n;
    let h = Math.imul(this.seed ^ Math.imul(fam, 0x9E3779B1), 0x85EBCA6B) >>> 0; const r = () => (h = Math.imul(h ^ h >>> 15, 0x2C1B3C6D) + 0x3C6EF372 >>> 0) / 4294967296; r();
    const from = this.bent.slice(), parts = [from.splice(r() * from.length | 0, 1)[0], r() < .8 ? from[r() * from.length | 0] : PARTS[r() * PARTS.length | 0]], d = r();
    n = { parts, diet: d < .58 ? .06 + .2 * r() : d < .8 ? .42 + .15 * r() : .76 + .15 * r(), len: r() < .25 ? .8 + .15 * r() : .12 + .55 * r(), wid: .15 + .75 * r(), pace: .8 + .32 * r() };
    const L = [45, 47, 46, 48], a = r() * 4 | 0; n.late = [L[a], L[(a + 1 + (r() * 3 | 0)) % 4]]; n.both = r(); all.set(fam, n); return n;
  }
  cell(x, y) { return clamp(y / CS | 0, 0, CH - 1) * CW + clamp(x / CS | 0, 0, CW - 1); }
  climate(k) {
    const s = Math.sin(this.t / YEAR * 6.2832) * this.rules.d.season, f = Math.pow(1 - 1 / 34000, k);
    let eT = 0, eM = 0, eL = 0; const E = this.event, N = this.minor;
    if (N) { const u = clamp((this.t - N.t) / N.dur), e = Math.min(1, u * 4, (1 - u) * 4), d = MINOR[N.kind]; eT += d.T * e; eM += d.M * e; eL += d.L * e; }
    if (k > 1) { const r = 30 / 9000; for (let i = 0; i < this.T.length; i++) { this.T0[i] += (this.T1[i] - this.T0[i]) * r; this.M0[i] += (this.M1[i] - this.M0[i]) * r; this.L0[i] += (this.L1[i] - this.L0[i]) * r; } }
    if (E) { const u = clamp((this.t - E.t) / E.dur), e = .85 * Math.min(1, u * 5, (1 - u) * 4), d = DOOM[E.kind]; eT += d.T * e; eM += d.M * e; eL += d.L * e; }
    for (let i = 0; i < this.T.length; i++) {
      this.dT[i] *= f; this.dM[i] *= f; this.dL[i] *= f;
      this.T[i] = clamp(this.T0[i] + this.dT[i] + .1 * s + eT);
      this.M[i] = clamp(this.M0[i] + this.dM[i] - .05 * s + eM);
      this.Lt[i] = clamp(this.L0[i] + this.dL[i] + .1 * s + eL);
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
      const d = hyp((i + .5) * CS - x, (j + .5) * CS - y) / rad;
      if (d < 1) { const c = j * CW + i; arr[c] = clamp(arr[c] + sg * amt * (1 - d * d), -.8, .8); }
    }
    this.climate(0);
  }
  say(text, sp, kind) { this.log.push({ t: this.t, text, sp: sp || 0, kind: kind || '' }); if (this.log.length > 400) this.log.splice(1, 1); }

  addPlant(x, y, par, e) {
    const c = this.cell(x, y), r = () => this.r();
    const mu = (v, s) => clamp(v + (r() - .5) * s);
    let k = par ? par.k ?? Math.min(4, par.form * 5 | 0) : this.flora[r() * this.known | 0]; if (par && k < 12 && r() < .006) k = this.flora[r() * this.known | 0];
    this.plants.push({ id: this.nid++, x, y, e, age: 0, c, t: par ? mu(par.t, .12) : mu(this.T[c], .3), w: par ? mu(par.w, .12) : mu(this.M[c], .3),
      chem: par ? mu(par.chem, .07) : r(), form: par ? mu(par.form, .12) : r(), k, max: par && r() > .12 ? clamp(par.max * Math.exp((r() - .48) * .7), .22, 2.6) : .22 + 2.3 * r() ** 2.4, seed: r() * 1e9 | 0 });
  }
  room(x, y, max) { let ok = true; for (const q of this.plants) if (hyp(q.x - x, q.y - y) < 9 + 21 * (Math.sqrt(max) + Math.sqrt(q.max)) * .78) { ok = false; break; } return ok; }
  mutate(g, k = 1, sp, cell) {
    k *= this.rules.d.mut * (this.char ? this.char.mut : 1); if (this.event && this.event.kind === 'storm') k *= 2.8; else if (this.burst > this.t) k *= 1.5;   // 大事过后空出来的地方多，变得快
    const o = Float32Array.from(g), r = () => this.r(), N = sp && this.niche(sp.fam), slow = sp ? sp.slow : 1, to = this.t && N ? Math.min(.97, this.goal() * N.pace) : 0, late = o[35] > .45, lean = late && N && k > 0 && !slow; let turn = false;   // 每上一个台阶，身子有一半机会换个长法
    const year = this.t / YEAR * (this.char ? this.char.tempo : 1), stop = this.bigs > 12, dye = year > 30 ? .085 : .032;   // 后来颜色花纹变得更快，同一种里也有深有浅
    for (let i = 0; i < GENES.length; i++) {
      const q = r(), part = i > 31;
      if (i === 35) { o[i] += (slow ? 0 : Math.max(0, to - o[i]) * .14 * Math.min(1.6, k)) + this.gauss() * .006; o[i] = clamp(o[i], .02, .98); if ((g[35] < .25 && o[35] >= .25) || (g[35] < .5 && o[35] >= .5)) turn = r() < .5; continue; }
      if (i === 36) { if (turn) o[i] = r() * .9999; else if (q < .006 * k) o[i] = clamp(o[i] + this.gauss() * .55, 0, .9999); else o[i] = clamp(o[i] + this.gauss() * .006, 0, .9999); continue; }
      if (i > 44) { // 很晚才有的四样：先有一类往这边长，越往后一类占得越多
        if (k && q < .36) o[i] += this.gauss() * .03 * k; if (lean && q < .45) { const own = year > LATE_AT[i] && (N.late[0] === i || (N.late[1] === i && (year > 105 || N.both < .3))); o[i] += own && o[i] < .92 && !(i === 47 && stop) && !(i === 46 && this.ups > 40) ? .034 * k : !own && o[i] < .4 ? -.006 : 0; } o[i] = clamp(o[i], 0, .9999); continue; }
      if (q < .008 * k) o[i] += this.gauss() * (part ? .2 : .4); else if (q < .36 && k) o[i] += this.gauss() * (part ? .035 : i > 24 && i < 30 ? dye : .032) * k;
      if (lean && q < .4) {
        if (part) { let push = N.parts.includes(i) ? .042 : o[i] > .45 ? .001 : -.006;   // 脚下的地也在推
          if (cell !== undefined) { const T = this.T[cell], M = this.M[cell], L = this.Lt[cell]; if ((i === 32 || i === 40) && T > .6 && M < .4) push += .008; if ((i === 34 || i === 38 || i === 44) && M > .66) push += .007; if ((i === 39 || i === 43) && L < .42) push += .01; if ((i === 41 || i === 33) && T < .36) push += .008; if (i === 37 && L > .86) push += .004; }
          if (o[i] < .85 || push < 0) o[i] += push * k; }
        else if (i === 12) o[i] += (N.diet - o[i]) * .05 * k; else if (i === 0) o[i] += (N.len - o[i]) * .04 * k; else if (i === 1) o[i] += (N.wid - o[i]) * .03 * k;
      }
      if (o[i] < 0) o[i] = -o[i]; if (o[i] > 1) o[i] = 2 - o[i]; o[i] = clamp(o[i], 0, .9999);
    }
    return o;
  }
  addCreature(g, x, y, par, spid) {
    const c = new Creature(this.nid++, g, clamp(x, 40, W - 40), clamp(y, 40, H - 40), this.r() * 6.283, par ? par.gen + 1 : 1);
    c.sp = spid || this.classify(g, par ? par.sp : 0);
    const s = this.species.get(c.sp); s.n++; s.total++; if (s.n > s.peak) s.peak = s.n;
    if (!s.told && s.n >= 5 && s.par) { s.told = 1; const p = this.species.get(s.par); this.say(s.fam === s.id ? `新的一类：${s.name}，祖先是${p ? p.name : '别处来的'}` : `${p ? p.name : ''}里分出一个新种：${s.name}`, s.id, s.fam === s.id ? 'kind' : 'new'); }
    this.creatures.push(c); this.byId.set(c.id, c);
    if (par || this.t > 10) { const f = this.firsts, p = c.p, hit = (k, t) => { f[k] = 1; this.say(`第一次：${t}（${s.name}）`, c.sp, 'first'); };
      if (p.st > 0 && !f.st1) hit('st1', '细胞抱成一团，成了软软的一片'); if (p.st > 1 && !f.st2) hit('st2', '有了头和尾，会爬了'); if (p.st > 2 && !f.st3) hit('st3', '身体复杂到什么都长得出来');
      if (p.st > 1) { for (const [k, t] of [['sh', '背上长出了壳'], ['be', '有了脖子和粗腿，开始像兽'], ['bl', '身子散开，长成一圈触手']]) if (!f[k] && p[k] > .12) hit(k, t);
        for (const [k, t] of [['fly', '长出翅膀'], ['petal', '脸像花一样张开'], ['stalk', '眼睛举到了杆子上'], ['sail', '背上竖起一面帆'], ['garden', '背上长出一片林子'], ['bead', '身子断成一串珠子'], ['lure', '头上挑起一盏灯'], ['frill', '两边垂下成排的鳃']]) if (!f[k] && p.x[k] > .14) hit(k, t);
        for (const [k, t] of [['shield', '身子压成一面盾'], ['star', '没有头尾，只有几条胳膊'], ['coil', '缩进一只螺里'], ['stand', '站了起来']]) if (!f[k] && p.body === k) hit(k, t);
        if (!f.horn && p.x.horn > .2) hit('horn', '头上长满了角'); if (!f.hd && p.hd) hit('hd', '长出了不止一个脑袋'); if (!f.gi && p.gi > .3) hit('gi', '长成了巨兽'); } }
    this.bank.push(g); if (this.bank.length > 60) this.bank.splice(this.r() * 60 | 0, 1);
    return c;
  }
  classify(g, parSp, alien) {
    const p = parSp && this.species.get(parSp), lim = SPLIT * this.rules.d.split;
    if (!alien) {
      if (p && distance(g, p.ref) < lim) return parSp;
      let best = 0, bd = lim * .9; const st = phenotype(g).body;
      for (const s of this.species.values()) if (s.n > 0) { const d = distance(g, s.ref); if (d < bd && (s.body ||= phenotype(s.ref).body) === st) { bd = d; best = s.id; } }
      if (best) return best;
    }
    // 新种归到哪一类：和这一类最早那种差得不远就算近亲，差远了自成一类
    const id = this.nsp++, all = [...this.species.values()]; let fam = id, base = '';
    if (p && !alien) { const h = this.species.get(p.fam) || p, R = h.famRef || h.ref; if (distance(g, R) < GENUS * this.rules.d.split && kindOf(g) === kindOf(R)) { fam = p.fam || p.id; base = p.famName || p.name; } }
    let name; if (fam !== id) { const h = this.species.get(fam); name = epithet(g, h ? h.ref : p.ref, new Set(all.map(s => s.name)), base, id); } else { name = nameOf(g, p && p.ref, all, this.seed + id * 7919); base = name; }
    this.species.set(id, { id, name, ref: Float32Array.from(g), par: parSp, born: this.t, died: 0, n: 0, peak: 0, total: 0, told: parSp ? 0 : 1, fam, famName: base, slow: parSp ? (this.r() < (p && p.slow ? .75 : phenotype(g).st < 2 ? .28 : .06) ? 1 : 0) : id % 3 === 0 && !alien ? 1 : 0, al: alien ? 1 : p && p.al || 0 });
    if (fam === id) this.species.get(id).famRef = Float32Array.from(g); else { const h = this.species.get(fam); this.species.get(id).famRef = h && h.famRef || p.famRef || p.ref; }
    return id;
  }
  blocked(x, y) { const X = x / BS | 0, Y = y / BS | 0; return X < 0 || Y < 0 || X >= BW || Y >= BH || this.block[Y * BW + X] === 1; }

  hash() {
    const n = HW * HH, mk = () => Array.from({ length: n }, () => []), wipe = h => { for (let i = 0; i < n; i++) h[i].length = 0; };
    const put = (h, o) => h[clamp(o.y / HASH | 0, 0, HH - 1) * HW + clamp(o.x / HASH | 0, 0, HW - 1)].push(o);
    if (!this.hc) { this.hc = mk(); this.hp = mk(); this.hd = mk(); this.hpAt = -1; }
    wipe(this.hc); wipe(this.hd); for (const c of this.creatures) if (!c.dead) put(this.hc, c); for (const d of this.corpses) put(this.hd, d);
    if (this.t - this.hpAt >= 36 || this.hpAt < 0 || this.t < this.hpAt) { this.hpAt = this.t; wipe(this.hp); for (const p of this.plants) { p.c = this.cell(p.x, p.y); put(this.hp, p); } }   // 植物不会走，不用每次重排
  }
  near(h, x, y, R, fn) {
    const x0 = Math.max(0, (x - R) / HASH | 0), x1 = Math.min(HW - 1, (x + R) / HASH | 0), y0 = Math.max(0, (y - R) / HASH | 0), y1 = Math.min(HH - 1, (y + R) / HASH | 0);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (const o of h[j * HW + i]) {
      const d = hyp(o.x - x, o.y - y); if (d < R) fn(o, d);
    }
  }
  // 每一类占多少；晒太阳的有多挤。每 40 步数一次
  weigh() {
    if (this.sunAt !== undefined && this.t - this.sunAt < 40 && this.t >= this.sunAt && this.famN) return this.sunOver; this.sunAt = this.t; const by = new Map(), like = new Map(), all = this.creatures.length || 1; this.famN = new Map(); this.common = new Map(); let sun = 0, meat = 0; this.cells = 0; this.bigs = 0; this.ups = 0;
    for (const s of this.species.values()) if (s.n > 0) { this.common.set(s.id, s.n > 34 ? 1 : .03 + (s.n / 34) ** 2); by.set(s.fam, (by.get(s.fam) || 0) + s.n); const kd = s.kd ||= kindOf(s.ref); like.set(kd, (like.get(kd) || 0) + s.n); const p = s.ph ||= phenotype(s.ref); if (s.ref[12] > .5) meat += s.n; if (p.up) this.ups += s.n; if (p.gi > .3) this.bigs += s.n; if (p.st < 2) sun += s.n; if (p.st === 0) { this.cells += s.n; if (!this.spore || s.n > 25) this.spore = { id: s.id }; } }
    for (const s of this.species.values()) if (s.n > 0) this.famN.set(s.id, Math.max(by.get(s.fam) / all - .22, like.get(s.kd) / all - .34)); this.fams = 0; for (const v of by.values()) if (v > 2) this.fams++; this.meat = Math.max(0, meat / all - .24); return this.sunOver = Math.max(0, sun - Math.max(75, 215 - (this.creatures.length - sun) * 1.2));
  }
  size(c) { return .4 + .6 * Math.min(1, c.age / 900); }

  // 一棵植物对它有多大吸引力
  taste(g, q, d, f, D) { const u = q.chem - g[21], k = q.c ?? this.cell(q.x, q.y), hard = Math.max(0, Math.abs(this.T[k] - g[16]) - .13) + Math.max(0, Math.abs(this.M[k] - g[17]) - .16); return Math.min(.9, q.e - ROOT) * Math.exp(-u * u / .24) * f / (d + 25) / (1 + 9 * hard * D.climate); }
  think(c) {
    const g = c.g, p = c.p, x = c.x, y = c.y, cell = this.cell(x, y), D = this.rules.d, R = p.sense * (.45 + .55 * this.Lt[cell]) + 20, diet = g[12], mine = p.power * this.size(c), body = p.m * this.size(c) * p.armor * .42;
    let sx = 0, sy = 0, best = 0, tx = 0, ty = 0, kind = '', target = 0, fx = 0, fy = 0, scare = 0, kx = 0, ky = 0, kin = 0, mate = 0, md = 90, crowd = 0;
    if (!this.common) this.weigh(); const hungry = clamp(1.25 - c.e / p.cap), x0 = Math.max(0, (x - R) / HASH | 0), x1 = Math.min(HW - 1, (x + R) / HASH | 0), y0 = Math.max(0, (y - R) / HASH | 0), y1 = Math.min(HH - 1, (y + R) / HASH | 0), R2 = R * R;
    const wide = p.up || p.gi > .25; const old = c.target, f = Math.min(1, 1.25 * (1 - diet)) * hungry * 9;
    if (diet < .85 && hungry > .26) {
      if (c.kind === 'plant' && old && old.e > ROOT) { const d = hyp(old.x - x, old.y - y); if (d < R) best = this.taste(g, old, d, f, D); if (best > 0) { tx = old.x; ty = old.y; kind = 'plant'; target = old; } }
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const L = this.hp[j * HW + i]; for (let n = 0; n < L.length; n++) { const q = L[n], a = q.x - x, b = q.y - y, d2 = a * a + b * b; if (d2 > R2 || q.e <= ROOT) continue; const d = Math.sqrt(d2); if (Math.min(.9, q.e - ROOT) * f / (d + 25) <= best) continue; const s = this.taste(g, q, d, f, D); if (s > best) { best = s; tx = q.x; ty = q.y; kind = 'plant'; target = q; } } }
    }
    if (diet > .25 && hungry > .26) for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const L = this.hd[j * HW + i]; for (let n = 0; n < L.length; n++) { const q = L[n], d = hyp(q.x - x, q.y - y); if (d > R) continue; const s = Math.min(q.e, 20) * diet / (d + 25) * hungry * .8; if (s > best) { best = s; tx = q.x; ty = q.y; kind = 'corpse'; target = q; } } }
    const eatKin = this.rules.odd.cannibal && hungry > .7 && diet > .3, hunts = diet > .35 && hungry > .45, clings = g[22] > .6 && !c.host && hungry < .9;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const L = this.hc[j * HW + i]; for (let n = 0; n < L.length; n++) {
      const o = L[n], a = o.x - x, b = o.y - y, d2 = a * a + b * b; if (d2 > R2 || o === c || o.dead || o.host === c.id || c.host === o.id) continue;
      const d = Math.sqrt(d2), op = o.p, gap = (p.w + op.w) * (wide && (op.up || op.gi > .25) ? .95 : .55) + 5; if (d < gap && !o.host) { const k = (gap - d) / (d + .5); sx -= a * k; sy -= b * k; }
      if (o.sp === c.sp && !eatKin) { kin++; kx += o.x; ky += o.y; if (d < 70) crowd++; if (d < md && o.age > 700) { md = d; mate = o.id; } continue; }
      if (!hunts && !clings && o.g[12] <= .35) continue;
      const os = this.size(o);
      if (hunts && !o.host && mine > op.m * os * op.armor * (1 + .16 * Math.min(6, o.crowd) * o.g[15]) * (diet > .6 ? .33 : .42)) { const s = Math.min(op.m * os * 26, 40) * diet * (.3 + g[13]) / (d + 25) * hungry * .62 * D.hunt * (op.st === 0 ? .4 : 1) * (this.common.get(o.sp) ?? .1); if (s > best) { best = s; tx = o.x; ty = o.y; kind = 'prey'; target = o; } }
      if (o.g[12] > .35 && op.power * os > body && d < R * .7) { const k = g[14] * (1 - d / R); fx -= a / (d + 1) * k; fy -= b / (d + 1) * k; scare += k; }
      if (clings && op.m * os > p.m * 1.9 && !o.riders) { const s = g[22] * 6 / (d + 25); if (s > best) { best = s; tx = o.x; ty = o.y; kind = 'cling'; target = o; } }
    } }
    c.crowd = crowd; c.mate = mate;
    { const q = hyp(sx, sy); if (q > 0) { const k = Math.min(wide ? 6 : 2.2, q) / q, nx = clamp(c.x + sx * k, 24, W - 24), ny = clamp(c.y + sy * k, 24, H - 24); if (!this.blocked(nx, ny)) { c.x = nx; c.y = ny; } } }
    let ang = c.a + this.gauss() * (.3 + g[30] * 1.1), sp = .45, st = '闲走';
    if (kind) {
      ang = Math.atan2(ty - c.y, tx - c.x); sp = kind === 'prey' ? 1.75 : .85;
      st = { plant: '找吃的', corpse: '去吃尸体', prey: '追', cling: '想趴到别人身上' }[kind];
      // 群居的边吃边往同伴靠；独居的避开同类
      if (kin && kind === 'plant') { const kd = hyp(kx / kin - c.x, ky / kin - c.y); if (g[15] > .6 && kd > 70) { const b = Math.atan2(ky / kin - c.y, kx / kin - c.x), k = .55 * g[15]; ang = Math.atan2(Math.sin(ang) * (1 - k) + Math.sin(b) * k, Math.cos(ang) * (1 - k) + Math.cos(b) * k); st = '跟着群吃'; } }
      if (c.stuck > 0) { ang += c.side; c.stuck--; }
    } else {
      // 没有目标：离开不舒服的气候，社会性高的往同类靠
      let bx = 0, by = 0; const here = Math.abs(this.T[cell] - g[16]) + Math.abs(this.M[cell] - g[17]);
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = this.cell(c.x + i * 70, c.y + j * 70), q = here - Math.abs(this.T[k] - g[16]) - Math.abs(this.M[k] - g[17]); bx += i * q; by += j * q; }
      if (here > .3 && hyp(bx, by) > .02) { ang = Math.atan2(by, bx) + this.gauss() * .5; sp = .7; st = '换个地方'; }
      else if (kin && g[15] < .3 && hyp(kx / kin - c.x, ky / kin - c.y) < 160) { ang = Math.atan2(c.y - ky / kin, c.x - kx / kin) + this.gauss() * .4; sp = .6; st = '躲开同类'; }
      else if (kin && g[15] > .5 && crowd < 9) { ang = Math.atan2(ky / kin - c.y, kx / kin - c.x) + this.gauss() * .6; st = '跟着同类'; }
      else if (hungry < .32) { sp = .12; st = '歇着'; }
    }
    if (scare > .22) { ang = Math.atan2(fy, fx); sp = 1.4; st = '逃'; kind = ''; target = 0; }
    // 离边近了就往里拐。不管是找吃的、跟着同伴还是逃，都不会一直顶着墙
    { const m = 130 + p.L * .5, ex = c.x < m ? 1 - c.x / m : c.x > W - m ? (W - c.x) / m - 1 : 0, ey = c.y < m ? 1 - c.y / m : c.y > H - m ? (H - c.y) / m - 1 : 0;
      if (ex || ey) { let vx = Math.cos(ang), vy = Math.sin(ang); const k = target && kind === 'plant' ? .7 : 1.9; if (vx * ex < 0 || !kind) vx += ex * k; if (vy * ey < 0 || !kind) vy += ey * k; ang = Math.atan2(vy, vx); if (!kind && sp < .45) sp = .45; } }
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
      else if (h === 'split') { did = 0; if (this.creatures.length < CAP - 20 && !(c.cut > t) && c.e > c.p.cap * .08) { did = 1; c.cut = t + 700; const b = this.addCreature(this.mutate(g, 1, this.species.get(c.sp), cell), c.x + this.gauss() * 20, c.y + this.gauss() * 20, c); b.e = c.e = c.e / 2; b.cut = t + 700; } }
      else if (h === 'plant') { did = 0; if (this.plants.length < GREEN + 40 && !(c.sow > t)) { did = 1; c.sow = t + 260; this.addPlant(clamp(c.x, 12, W - 12), clamp(c.y, 12, H - 12), null, .2); } }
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
    // 植物。身子越长越大，地也要越来越肥才养得起
    const lush = D.grow * (1 + .9 * clamp((t / YEAR - 20) / 50));
    for (let i = t % 16; i < this.plants.length; i += 16) {
      const p = this.plants[i], c = p.c ??= this.cell(p.x, p.y); p.age += 16;
      const fit = Math.exp(-((this.T[c] - p.t) ** 2 + (this.M[c] - p.w) ** 2) / .05) * (.15 + 1.1 * this.Lt[c]) * (.25 + this.N[c]) * (.25 + .9 * this.M[c]);
      const grow = .112 * lush * fit * (p.e + .12) * (1 - p.e / p.max);
      p.e += grow - .001 * (1 - Math.min(1, fit * 2.2)) - (p.age > 26000 ? .004 : 0);
      this.N[c] = Math.max(.05, this.N[c] - grow * .02);
      if (p.e > p.max * .55 && this.plants.length < GREEN && this.r() < .032 * fit * D.grow) {
        const a = this.r() * 6.283, d = 26 + this.r() * (this.r() < .1 ? 420 : 60 + 60 * p.max), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (x > 44 && y > 44 && x < W - 44 && y < H - 44) { if (this.room(x, y, p.max * .8)) { this.addPlant(x, y, p, .06); p.e -= .06; } }
      }
    }
    if (this.event) { const E = this.event; if (t - E.t > E.dur) this.endDoom();
      else if (E.kind === 'plague' && t % 20 === 0) { let top = 0; for (const s of this.species.values()) if (!top || s.n > top.n) top = s; for (const c of this.creatures) if (!c.dead && c.sp === top.id && this.r() < .02 + .012 * Math.min(6, c.crowd)) { c.sick = t; if (this.r() < .4) this.kill(c, 'doom'); } }
      else if (E.kind === 'tide' && t % 12 === 0 && this.plants.length < GREEN + 60) { const a = this.r() * 6.283, d = this.r() * 700 * Math.min(1, (t - E.t) / 2200) + 30, x = E.x + Math.cos(a) * d, y = E.y + Math.sin(a) * d * .8; if (x > 44 && y > 44 && x < W - 44 && y < H - 44) { const mom = this.plants.find(p => p.id === E.mom); if (this.room(x, y, .5)) { this.addPlant(x, y, mom || E.seed, .3); const p = this.plants[this.plants.length - 1]; p.t = this.T[this.cell(x, y)]; p.w = this.M[this.cell(x, y)]; } } }
    } else if (D.doom && t > this.next && t > YEAR * 2 && this.r() < .002 * D.doom) this.doom(this.pick());
    if (this.minor) { const N = this.minor; if (t - N.t > N.dur) this.minor = null; else if (N.kind === 'fire' && t % 15 === 0) this.burn(N); }
    else if (D.doom && !this.event && t > this.nextS && t < this.next - 1200) this.small();
    if (t > this.nextDrift) this.drift();
    if (t % 600 === 0) { const e = this.era(), i = e.k > .5 ? e.b : e.a; if (i && !this.firsts['era' + i]) { this.firsts['era' + i] = 1; this.say(`世界慢慢变了样：${ERAS[i]}时代`, 0, 'era'); } }
    if (t % 40 === 0) { const N0 = this.creatures.length;
      this.plants = this.plants.filter(p => p.e > .015);
      if (t > YEAR * 10 && t % 120 === 0 && this.plants.length < GREEN + 30) { const x = 60 + (W - 120) * this.r(), y = 60 + (H - 120) * this.r(); if (!this.plants.some(p => hyp(p.x - x, p.y - y) < 190)) { this.addPlant(x, y, null, .35); this.plants[this.plants.length - 1].max = .6 + 1.5 * this.r(); } }   // 大片空地会自己冒出新的一丛
      if (this.plants.length < 90) this.addPlant(this.r() * W, this.r() * H, null, .2);
      // 空了就有东西从边上搬进来；活化石断了，土里的孢子会醒
      if (t > YEAR * 2 && !(this.lastCome > t - YEAR * (this.fams < 6 && t > YEAR * 25 ? .7 : 1.6)) && (N0 < 95 || (t > YEAR * 12 && t % 400 === 0 && N0 < 330 && this.fams < 8))) { this.lastCome = t; const [x, y] = this.edge(), s = this.strangers(12, clamp(x, 200, W - 200), clamp(y, 200, H - 200), 0, .08 + .3 * this.r()); this.say(`${N0 < 95 ? '地方空了，' : ''}边上搬来一群${s.name}`, s.id, 'egg'); }
      if (t > YEAR * 13 && t % 400 === 0 && !(this.lastHunt > t - YEAR * 5) && N0 > 180 && this.hunters() < 4) { this.lastHunt = t; const [x, y] = this.edge(), s = this.strangers(9, clamp(x, 150, W - 150), clamp(y, 150, H - 150), 0, .84); this.say(`来了一群吃肉的：${s.name}`, s.id, 'kill'); }
      if (t > YEAR * 6 && this.cells < 14 && this.spore && !(this.lastSpore > t - YEAR * 2.5)) { this.lastSpore = t; const s = this.species.get(this.spore.id); if (s) { const x = W * (.1 + .8 * this.r()), y = H * (.1 + .8 * this.r()), c0 = this.cell(x, y); if (s.n === 0) { s.died = 0; this.say(`土里的孢子醒了，${s.name}又回来了`, s.id, 'egg'); } s.slow = 1;
        for (let i = 0; i < 16; i++) { const g = Float32Array.from(s.ref); g[16] = this.T[c0]; g[17] = this.M[c0]; const c = this.addCreature(g, x + this.gauss() * 160, y + this.gauss() * 160, null, s.id); c.age = 600; c.e = c.p.cap * .6; } } }
      if (this.creatures.length < 30 && this.bank.length && this.r() < .16) {
        const g = this.bank[this.r() * this.bank.length | 0], x = W * (.1 + .8 * this.r()), y = H * (.1 + .8 * this.r());
        for (let i = 0; i < 4; i++) { const c = this.addCreature(this.mutate(g), x + this.gauss() * 40, y + this.gauss() * 40, null); c.gen = this.pages.length ? this.pages[this.pages.length - 1].g : 1; c.e = c.p.cap * .6; }
        if (!(this.lastBank > t - YEAR)) { this.say('快死光的时候，埋在土里的卵醒了几颗', 0, 'egg'); this.lastBank = t; }
      }
    }
    if (t % 200 === 0 && t > this.nextLate) this.later();
    for (const d of this.corpses) { d.age++; const k = d.e0 * .00022 * D.rot; d.e -= k; const c = this.cell(d.x, d.y); this.N[c] = Math.min(1.3, this.N[c] + k * .02);
      if (O.sprout && d.age === 500) for (let i = 0; i < 2 + d.c.p.m; i++) this.addPlant(clamp(d.x + this.gauss() * d.c.p.L * .5, 12, W - 12), clamp(d.y + this.gauss() * d.c.p.L * .5, 12, H - 12), null, .25);
    }
    if (t % 10 === 0) this.corpses = this.corpses.filter(d => d.e > .3);
    // 动物
    const famK = .045 + .05 * clamp((t / YEAR - 35) / 30), list = this.creatures, N = list.length, over = Math.max(0, N - EASY) / 100, W0 = this.weigh(), Tm = this.T, Mm = this.M, Lm = this.Lt, famN = this.famN, clim = D.climate, hung = D.hunger, cwd = D.crowd, pace = D.pace, lifeK = D.life, lines = this.rules.lines.length, floatK = O.float, swapK = O.swap, driftK = O.drift;
    for (let i = 0, n = list.length; i < n; i++) {
      const c = list[i]; if (c.dead) continue;
      const g = c.g, p = c.p; c.age++;
      if (c.hurt > 0) c.hurt -= .02;
      const cell = this.cell(c.x, c.y), sz = this.size(c);
      const dt = Math.max(0, Math.abs(Tm[cell] - g[16]) - .13), dw = Math.max(0, Math.abs(Mm[cell] - g[17]) - .16);
      let stress = (dt * dt * .24 + dw * dw * .16) * p.q * clim;
      let cost = hung * p.upkeep * (.5 + .5 * sz) * (.55 + .6 * (c.go || .4)) * (1 - .25 * g[12]) + (c.crowd > 1 + 8 * g[15] ? (c.crowd - 1 - 8 * g[15]) * .0022 * p.q * cwd : 0) + (over * over * .02 * (p.q + .25) * (g[12] > .6 ? .15 : 1) + Math.max(0, famN.get(c.sp) || 0) * famK * p.q + (g[12] > .5 ? this.meat * .085 * p.q : 0) + (p.gi > .3 && this.bigs > 12 ? (this.bigs - 12) * .0016 * p.q : 0) + (p.up && this.ups > 40 ? (this.ups - 40) * .0011 * p.q : 0)) * cwd;
      const host = c.host && this.byId.get(c.host);
      if (c.host && !host) { c.host = 0; }
      if (host) {
        // 趴着的一方：give 低是寄生，高是互利（替宿主挡气候、清理拥挤带来的病）
        const take = .017 * p.q; c.e += take * 1.15; host.e -= take * (1.25 - 1.3 * g[23]); host.helped = g[23]; host.helpT = t;
        cost *= .45; c.x = host.x; c.y = host.y; c.a = host.a; c.state = g[23] > .5 ? '趴在别人背上，帮它清理' : '趴在别人背上，吸它';
        if (this.r() < (1 - host.g[24]) * .0009 || c.e > p.cap * .9) { c.host = 0; host.riders = 0; c.noCling = t + 900; c.x += 12; }
      } else {
        if ((t + c.id) % (p.st === 0 ? 24 : p.st === 1 ? 14 : p.up || p.gi > .25 ? 12 : 8) === 0) this.think(c);
        // 走
        let da = c.want - c.a; da -= 6.283185307 * Math.round(da / 6.283185307);
        if (da > .02 || da < -.02 || c.stuck) { c.a += (da < -1 ? -1 : da > 1 ? 1 : da) * Math.max(.022, .09 - .0004 * p.L); c.ca = Math.cos(c.a); c.sa = Math.sin(c.a); } else if (c.ca === 9.5) { c.ca = Math.cos(c.a); c.sa = Math.sin(c.a); }
        const tgt = p.speed * pace * (c.boost > t ? 1.9 : 1) * (c.still > t ? 0 : 1) * (c.go || .4) * (.7 + .3 * sz) * (c.kind && c.target && hyp(c.target.x - c.x, c.target.y - c.y) < 9 + p.w * .4 + (c.kind === 'plant' ? 14 * Math.sqrt(c.target.max) : 0) ? .08 : 1);
        c.v += (tgt - c.v) * .06;
        const nx = c.x + c.ca * c.v, ny = c.y + c.sa * c.v, wl = 18 + p.L * .2, out = (nx < wl && nx < c.x) || (ny < wl && ny < c.y) || (nx > W - wl && nx > c.x) || (ny > H - wl && ny > c.y);
        if (out) { // 到边了：贴着滑开，头往里转
          c.want = Math.atan2(clamp(c.y, 300, H - 300) - c.y + this.gauss() * 60, clamp(c.x, 300, W - 300) - c.x + this.gauss() * 60); c.a += clamp(Math.atan2(Math.sin(c.want - c.a), Math.cos(c.want - c.a)), -.12, .12); c.v *= .8; if (c.kind !== 'plant') { c.kind = ''; c.target = 0; }
          c.x += c.x < wl ? .5 : c.x > W - wl ? -.5 : 0; c.y += c.y < wl ? .5 : c.y > H - wl ? -.5 : 0;
        } else if (this.blocked(nx, ny) && !floatK) {
          c.v *= .3; c.stuck = 14; c.side = c.side && this.r() < .97 ? c.side : (this.r() < .5 ? -1.9 : 1.9); c.a += c.side * .06;
          if (this.blocked(c.x, c.y)) { c.x += Math.cos(c.a) * 1.2; c.y += Math.sin(c.a) * 1.2; c.x = clamp(c.x, 10, W - 10); c.y = clamp(c.y, 10, H - 10); }
        } else { c.x = nx; c.y = ny; }
        // 吃
        const o = c.target;
        if (o && c.kind) {
          const d = hyp(o.x - c.x, o.y - c.y);
          if (c.kind === 'plant' && d < 13 + p.w * .5 + 16 * Math.sqrt(o.max) && o.e > ROOT) {
            const eff = Math.exp(-((o.chem - g[21]) ** 2) / .24) * Math.min(1, 1.25 * (1 - g[12])), b = Math.min(o.e - ROOT, .0042 * (.4 + p.q) * sz); o.e -= b; c.e += b * eff * 74; c.state = '吃'; c.eating = t;
          } else if (c.kind === 'corpse' && d < 14 + p.w * .5 && o.e > 0) {
            const b = Math.min(o.e, .13 * p.q * (.4 + g[10])); o.e -= b; c.e += b * g[12] * 1.5; c.state = '吃尸体'; c.eating = t;
          } else if (c.kind === 'prey' && !o.dead && d < 12 + p.w * .5 + o.p.w * .4) {
            const b = .2 * p.power * sz / o.p.armor; o.e -= b * 1.1; o.hurt = 1; c.e += b * g[12] * 1.25; c.eating = t; c.state = '咬';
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
      if (p.sun > 0) { const near = c.crowd + W0 * .16; c.e += p.sun * (.0062 + .021 * p.q) * (.3 + .85 * Lm[cell]) / (1 + .16 * near); if (!c.kind && p.st === 0 && c.state === '闲走') c.state = '晒太阳'; }
      c.e -= cost + stress; c.stress = stress / p.q;
      if (c.e > p.cap) c.e = p.cap;
      if (c.e <= 0) { this.kill(c, stress > cost ? 'climate' : 'starve'); continue; }
      if (lines && (t + c.id) % 30 === 0) { this.speak(c); if (c.dead) continue; }
      if (c.age > p.life * lifeK && this.r() < .0012) { this.kill(c, 'old'); continue; }
      if (swapK && c.other !== 0 && (t + c.id) % 120 === 0) {
        let o = 0; this.near(this.hc, c.x, c.y, 30 + p.w, q => { if (q !== c && !q.dead && q.sp !== c.sp) o = q; });
        if (o) { const a = Float32Array.from(c.g), b = Float32Array.from(o.g), i = this.r() * 12 | 0; a[i] = o.g[i]; b[i] = c.g[i]; this.alter(c, a); this.alter(o, b); }
      }
      if (driftK && (t + c.id) % 200 === 0) { const a = Float32Array.from(c.g); a[26] = (a[26] + .06) % 1; a[27] = (a[27] + .04) % 1; a[28] = this.Lt[cell] * .99; a[29] = Math.min(.95, a[29] + .05); this.alter(c, a); }
      // 生
      if (D.breed && c.age > 900 && c.rest < t && c.e > p.cap * (.66 + .2 * over) && this.creatures.length < CAP) {
        const sp0 = this.species.get(c.sp), n = 1 + Math.round((1 - g[19]) * 2), give = c.e * (.34 + .18 * g[19]) / n; c.rest = t + (500 + 500 * g[19]) / D.breed; c.e *= .52;
        const m = c.mate && this.byId.get(c.mate);
        for (let k = 0; k < n; k++) {
          let ng = c.g;
          if (m && m.sp === c.sp) { ng = Float32Array.from(c.g, (v, q) => this.r() < .5 ? v : m.g[q]); }
          const b = this.addCreature(this.mutate(ng, m ? 1 : 1.35, sp0, cell), c.x - Math.cos(c.a) * p.L * .4 + this.gauss() * 14, c.y - Math.sin(c.a) * p.L * .4 + this.gauss() * 14, c);
          b.e = Math.min(give, b.p.cap * .8); c.kids++;
        }
      }
    }
    if (t % 10 === 0) this.creatures = this.creatures.filter(c => !c.dead);
    if (t % this.histStep === 0) this.sample();
    if (t % 60 === 0 && this.creatures.length > 5) { const g = this.creatures.map(c => c.gen).sort((a, b) => a - b), m = g[g.length >> 1]; if (m > this.pages[this.pages.length - 1].g && t > (this.pageAt || 0) + YEAR * (t < YEAR * 40 ? .9 : 1.8)) this.page(m); }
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
      const keep = new Set(); if (this.spore) keep.add(this.spore.id); for (const s of this.species.values()) if (s.n > 0 || s.peak >= 5) { let q = s; while (q && !keep.has(q.id)) { keep.add(q.id); q = this.species.get(q.par); } }
      for (const id of [...this.species.keys()]) if (!keep.has(id)) this.species.delete(id);
    }
  }
  // 挑一件大事：最近来过的先不来
  pick() { const early = this.t < YEAR * 14, all = Object.keys(DOOM).filter(k => !this.last.includes(k) && !(early && (k === 'plague' || k === 'alien' || k === 'rift'))), hot = this.char.land === 'desert' ? 'drought' : this.char.land === 'ice' ? 'ice' : ''; const a = all.filter(k => !(k === hot && this.t < YEAR * 30)); return a[this.r() * a.length | 0]; }
  count() { return this.creatures.filter(c => !c.dead).length; }
  // 地貌慢慢挪：冷热干湿往一张新的地图上靠
  drift(k = .35) { this.nextDrift = this.t + YEAR * (8 + 6 * this.r()); const n = () => new Float32Array(CW * CH), a = n(), b = n(), c = n(), s = Object.values(LANDS)[this.r() * 7 | 0]; this.noise(a, s.T, .6); this.noise(b, s.M, .66); this.noise(c, s.L, .4); for (let i = 0; i < a.length; i++) { this.T1[i] += (a[i] - this.T1[i]) * k; this.M1[i] += (b[i] - this.M1[i]) * k; this.L1[i] += (c[i] - this.L1[i]) * k; } }
  // 一群外来的：borrow 是现在这里的一只，改得很厉害
  strangers(n, x, y, alien, diet, late) {
    const live = this.creatures.filter(c => !c.dead), from = live.length ? live[this.r() * live.length | 0].g : this.bank[0], g = Float32Array.from(from, (v, i) => i < 32 ? (this.r() < .6 ? this.r() : v) : v); const c = this.cell(x, y); g[G.tOpt] = this.T[c]; g[G.wOpt] = this.M[c];
    g[G.cx] = clamp(alien ? .86 : Math.max(from[35], this.goal()) + .03, .1, .96); const odd = PARTS.filter(i => !this.bent.includes(i)).sort(() => this.r() - .5); for (const i of PARTS) g[i] = .12 * this.r(); if (alien || g[G.cx] > .55) for (const i of odd.slice(0, alien ? 3 : 2)) g[i] = .6 + .35 * this.r();
    g[G.plan] = alien ? .56 + .42 * this.r() : this.r(); g[G.len] = .3 + .5 * this.r(); g[G.eyes] = Math.max(.4, g[G.eyes]); g[G.life] = .5 + .4 * this.r(); g[G.jaw] = .3 + .5 * this.r(); g[G.diet] = alien ? .3 + .35 * this.r() : g[G.diet]; const near = this.plants.slice().sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y)).slice(0, 8); if (near.length) g[G.gut] = near[this.r() * near.length | 0].chem;
    for (const [k] of LATE) g[G[k]] = .1 * this.r(); if (late) { g[G.cx] = .88 + .08 * this.r(); g[G.plan] = this.r() < .8 ? .2 : .5; for (const k in late) g[G[k]] = late[k]; if (late.giant) { g[G.len] = .55 + .4 * this.r(); g[G.wid] = .35 + .5 * this.r(); g[G.speed] *= .7; } g[G.life] = .6 + .3 * this.r(); g[G.brood] = .1 + .25 * this.r(); g[G.speed] = .3 + .35 * this.r(); g[G.spikes] = Math.max(.35, g[G.spikes]); if (late.heads) g[G.bloom] *= .5; g[G.hue] = this.r(); g[G.skin] = this.r(); }
    if (diet !== undefined) g[G.diet] = diet; const id = this.classify(g, 0, 1), s = this.species.get(id); if (!alien) s.al = 0; for (let i = 0; i < n; i++) { const q = this.addCreature(this.mutate(g, .25), x + this.gauss() * 80, y + this.gauss() * 80, null, id); q.age = 900; q.e = q.p.cap * .8; q.gen = this.pages.length ? this.pages[this.pages.length - 1].g : 1; } return s;
  }
  // 很晚才来的：先是满头角的、好几个脑袋的、巨兽、站起来的，各来一回；之后隔几年来一群更怪的
  later() {
    const Y = this.t / YEAR * this.char.tempo, i = this.lateN, r = () => this.r(); if (i < LATE.length && Y < LATE[i][1]) return; if (i >= LATE.length && this.creatures.length > CAP - 30) { this.nextLate = this.t + YEAR; return; }
    const a = i < LATE.length ? LATE[i][0] : !this.bigs ? 'giant' : !this.ups ? 'rise' : this.bigs > 12 ? ['rise', 'crown', 'heads'][r() * 3 | 0] : LATE[r() * 4 | 0][0], more = i < LATE.length ? [] : LATE.map(q => q[0]).filter(k => k !== a && r() < (Y > 150 ? .5 : Y > 105 ? .34 : .18) && !(k === 'giant' && this.bigs > 12)), set = {}; set[a] = .74 + .24 * r(); for (const k of more) set[k] = .55 + .4 * r();
    const x = 260 + (W - 520) * r(), y = 260 + (H - 520) * r(), big = !!set.giant, F = this.firsts; if (i < LATE.length) F[{ crown: 'horn', heads: 'hd', giant: 'gi', rise: 'stand' }[a]] = 1;
    const s = this.strangers(big ? 7 : set.rise ? 16 : 12, x, y, 0, big ? .1 + .3 * r() : r() < .6 ? .08 + .3 * r() : .5 + .35 * r(), set);
    this.say((i < LATE.length ? { crown: '来了一群头上长满角的：', heads: '来了一群不止一个脑袋的：', giant: '地面在抖，巨兽来了：', rise: '有东西站起来了：' }[a] : more.length ? '来了一群更怪的：' : { crown: '又来了一群长角的：', heads: '又来了一群多头的：', giant: '又来了几头巨兽：', rise: '又有东西站起来了：' }[a]) + s.name, s.id, 'egg');
    this.lateN++; this.nextLate = this.t + YEAR * (this.lateN < LATE.length ? .7 : this.bigs && this.ups ? 4 + 4 * r() : 2);
  }
  edgeR() { return this.er = ((this.er || .37) * 9301 + .49297) % 1; }   // 读档时把挤在边上的往里散开，不动世界自己的随机数
  hunters() { let n = 0; for (const c of this.creatures) if (!c.dead && c.g[12] > .6) n++; return n; }
  edge() { const a = this.r(), x = 220 + (W - 440) * this.r(), y = 220 + (H - 440) * this.r(); return a < .25 ? [220, y] : a < .5 ? [W - 220, y] : a < .75 ? [x, 220] : [x, H - 220]; }
  burn(N) { const u = (this.t - N.t) / N.dur, R = 60 + 420 * u; N.R = R; for (const p of this.plants) { const d = hyp(p.x - N.x, p.y - N.y); if (d < R && d > R - 90 && this.r() < .3) { p.e = Math.min(p.e, .1); const c = this.cell(p.x, p.y); this.N[c] = Math.min(1.3, this.N[c] + .12); } } }
  small() {
    let k = Object.keys(MINOR)[this.r() * 9 | 0]; if (k === 'seed' && this.known >= this.flora.length) k = 'bloom'; if (k === this.lastS) k = 'guest'; if (this.known < this.flora.length && this.t > YEAR * 6 * (this.known - 2)) k = 'seed'; this.lastS = k; const r = () => this.r();
    const N = this.minor = { kind: k, t: this.t, dur: k === 'fire' ? 1300 : 3800, x: W * (.15 + .7 * r()), y: H * (.15 + .7 * r()) }; this.nextS = this.t + YEAR * (5 + 4.5 * r()); let text = '';
    if (k === 'warm') text = '这几年偏暖，怕热的往冷处搬'; if (k === 'cool') text = '这几年偏冷，草长得慢'; if (k === 'rain') text = '雨多了起来，旱地也绿了'; if (k === 'fog') text = '起雾了，谁都看不远';
    if (k === 'fire') text = '起了一场野火，烧过的地会更肥'; if (k === 'bloom') { text = '今年到处开花，吃的多了'; for (let i = 0; i < 70; i++) { const p = this.plants[r() * this.plants.length | 0]; if (!p) break; p.e = p.max; const a = r() * 6.283, d = 50 + r() * 160, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (x > 12 && y > 12 && x < W - 12 && y < H - 12 && this.plants.length < GREEN && this.room(x, y, p.max * .6)) this.addPlant(x, y, p, .3); } }
    if (k === 'river') { text = '河改了道，一条地变湿，另一条干了'; let y = N.y, v = 0; const wet = r() < .8 ? .3 : .2; for (let x = 0; x < W; x += 90) { v += (r() - .5) * 40; v *= .8; y += v; this.lump(x, y, 110, -.04, wet, 0, this.T1, this.M1, this.L1); this.lump(x, (y + H * .5) % H, 110, .02, -.1, 0, this.T1, this.M1, this.L1); } }
    if (k === 'seed') { const f = this.flora[this.known++]; text = '长出了一种以前没有的植物'; for (let j = 0; j < 5; j++) { const x = W * (.08 + .84 * r()), y = H * (.08 + .84 * r()); this.addPlant(x, y, null, .4); const mom = this.plants[this.plants.length - 1]; mom.k = f; mom.max = .8 + 1.4 * r(); for (let i = 0; i < 7; i++) { const a = r() * 6.283, d = 50 + r() * 150, X = clamp(x + Math.cos(a) * d, 20, W - 20), Y = clamp(y + Math.sin(a) * d, 20, H - 20); if (this.room(X, Y, .4)) this.addPlant(X, Y, mom, .3); } } }
    if (k === 'guest') { const [x, y] = this.edge(), s = this.strangers(10, x, y, 0, this.hunters() < 8 && this.t > YEAR * 10 ? .82 : undefined); text = `边上迁来几只没见过的：${s.name}`; N.x = x; N.y = y; }
    this.say(text, 0, 'small');
  }
  doom(kind, x, y) {
    if (this.event) return false; const d = DOOM[kind], r = () => this.r(); this.dooms++; this.last = this.last.concat(kind).slice(-5); this.minor = null;
    const E = this.event = { kind, t: this.t, dur: { plague: 3000, invade: 3000, alien: 3400, rift: 2400, storm: 5000 }[kind] || 4600, before: this.count(), sp: [...this.species.values()].filter(s => s.n > 1).map(s => s.id), x: x ?? W * (.2 + .6 * r()), y: y ?? H * (.2 + .6 * r()) };
    let note = d.note; const hole = (R, by) => { for (const c of this.creatures) if (!c.dead && hyp(c.x - E.x, c.y - E.y) < R) this.kill(c, 'doom'); this.plants = this.plants.filter(p => hyp(p.x - E.x, p.y - E.y) > R * .92); this.hash(); };
    if (kind === 'meteor') { this.craters.push({ x: E.x, y: E.y, t: this.t }); hole(380); this.lump(E.x, E.y, 330, .12, -.16, -.05, this.T1, this.M1, this.L1); }
    if (kind === 'alien') { this.craters.push({ x: E.x, y: E.y, t: this.t, al: 1 }); hole(170); const s = this.strangers(16, E.x, E.y, 1); note = `有东西落了下来，里面爬出${s.name}`; for (let i = 0; i < 26; i++) { const a = r() * 6.283, q = 60 + r() * 330, X = clamp(E.x + Math.cos(a) * q, 20, W - 20), Y = clamp(E.y + Math.sin(a) * q, 20, H - 20); if (this.room(X, Y, .5)) { this.addPlant(X, Y, null, .5); const p = this.plants[this.plants.length - 1], c = this.cell(X, Y); p.k = 12; p.chem = s.ref[G.gut]; p.t = this.T[c]; p.w = this.M[c]; p.max = .5 + 1.6 * r(); } } }
    if (kind === 'invade') { const [a, b] = this.edge(), s = this.strangers(24, a, b, 0, this.hunters() < 12 && r() < .7 ? .84 : undefined); E.x = a; E.y = b; note = `一群${s.name}从边上进来了，本地的要让路`; }
    if (kind === 'flood') { for (let i = 0; i < 4; i++) this.lump(W * r(), H * r(), 300 + 200 * r(), -.05, .34, 0, this.T1, this.M1, this.L1); }
    if (kind === 'ice') this.drift(.5); if (kind === 'drought') for (let i = 0; i < 3; i++) this.lump(W * r(), H * r(), 330, .14, -.26, .06, this.T1, this.M1, this.L1);
    if (kind === 'ash') for (let i = 0; i < 3; i++) this.lump(W * r(), H * r(), 300, 0, .1, -.24, this.T1, this.M1, this.L1);
    if (kind === 'rift') { const up = r() < .5, n = up ? BH : BW; let q = (up ? BW : BH) * (.3 + .4 * r()), v = 0, gap = 0; for (let i = 0; i < n; i++) { v = v * .8 + (r() - .5) * .9; q = clamp(q + v, 4, (up ? BW : BH) - 5); if (r() < .025) gap = 5; if (gap-- > 0) continue; for (let w = 0; w < 2; w++) this.block[up ? i * BW + (q + w | 0) : (q + w | 0) * BW + i] = 1; } const s = r() < .5 ? 1 : -1; for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const c = j * CW + i, side = (up ? i / CW : j / CH) < .5 ? s : -s; this.T1[c] = clamp(this.T1[c] + .12 * side, .05, .95); this.M1[c] = clamp(this.M1[c] - .14 * side, .05, .95); } }
    if (kind === 'tide') { let mom = this.plants[r() * this.plants.length | 0]; if (mom) { E.x = mom.x; E.y = mom.y; E.mom = mom.id; E.seed = { t: mom.t, w: mom.w, chem: mom.chem, form: mom.form, max: 1.2, k: mom.k ?? Math.min(4, mom.form * 5 | 0) }; } else E.seed = { t: .5, w: .5, chem: r(), form: r(), max: 1.2, k: this.flora[0] }; }
    E.note = note; this.say(`${d.name}：${note}`, 0, 'doom');
    return true;
  }
  endDoom() {
    const E = this.event; this.event = null; this.burst = this.t + YEAR * 3; this.next = this.t + YEAR * (9.6 + 5.6 * this.r()) * this.char.doom; this.nextS = Math.max(this.nextS, this.t + YEAR * (3 + 2 * this.r())); const n = this.creatures.filter(c => !c.dead).length, gone = E.sp.map(i => this.species.get(i)).filter(s => s && s.n === 0), last = this.pages[this.pages.length - 1];
    const text = `${DOOM[E.kind].name}过去了。之前 ${E.before} 只，现在 ${n} 只，${gone.length ? `${gone.length} 个种没了` : '没有种灭绝'}`; this.say(text, 0, 'doom');
    this.pages.push({ g: last.g, t: this.t, n, k: [...this.species.values()].filter(s => s.n > 2).length, m: last.m, doom: DOOM[E.kind].name, text, tops: gone.slice(0, 8).map(s => ({ sp: s.id, name: s.name, n: 0, g: Float32Array.from(s.ref) })), ev: [] });
  }
  page(gen) {
    const C = this.creatures.filter(c => !c.dead), prev = this.pages[this.pages.length - 1], n = C.length || 1, avg = f => C.reduce((a, c) => a + f(c), 0) / n;
    const m = { size: avg(c => c.p.m), slim: avg(c => c.p.L / c.p.w), legs: avg(c => c.p.legs * 2), eyes: avg(c => c.g[8]), spikes: avg(c => c.g[9]), jaw: avg(c => c.g[10]), diet: avg(c => c.g[12]), wing: C.filter(c => c.p.x.fly > .1).length / n, cx: avg(c => c.p.cx), st: [0, 1, 2, 3].map(q => C.filter(c => c.p.st === q).length / n), x: Object.fromEntries(['petal', 'stalk', 'sail', 'garden', 'bead', 'lure', 'frill'].map(k => [k, C.filter(c => c.p.x[k] > .12).length / n])), body: Object.fromEntries(['shield', 'star', 'coil'].map(k => [k, C.filter(c => c.p.body === k).length / n])), sh: C.filter(c => c.p.sh > .1).length / n, be: C.filter(c => c.p.be > .1).length / n, bl: C.filter(c => c.p.bl > .1).length / n, late: { horn: C.filter(c => c.p.x.horn > .2).length / n, hd: C.filter(c => c.p.hd).length / n, gi: C.filter(c => c.p.gi > .25).length / n, up: C.filter(c => c.p.up).length / n }, social: avg(c => c.g[15]), ride: C.filter(c => c.host).length / n };
    const tops = [...this.species.values()].filter(s => s.n > 0).sort((a, b) => b.n - a.n).slice(0, 6).map(s => {
      const mem = C.filter(c => c.sp === s.id), mean = GENES.map((_, i) => mem.reduce((a, c) => a + c.g[i], 0) / mem.length); let best = mem[0], bd = 9;
      for (const c of mem) { const d = distance(c.g, mean); if (d < bd) { bd = d; best = c; } }
      return { sp: s.id, name: s.name, n: s.n, g: Float32Array.from(best ? best.g : s.ref) };
    });
    this.pageAt = this.t; const ev = prev ? this.log.filter(l => l.t > prev.t) : [], big = ev.filter(l => l.kind !== 'new' && !(l.kind === 'end' && l.text[0] === '最')), rest = ev.filter(l => !big.includes(l));
    this.pages.push({ g: gen, t: this.t, n: C.length, k: [...this.species.values()].filter(s => s.n > 2).length, m, tops, ev: big.slice(-4).concat(rest.slice(-Math.max(1, 4 - big.length))).sort((a, b) => a.t - b.t).map(l => ({ text: l.text, kind: l.kind })) });
    if (this.pages.length > 90) this.pages = this.pages.filter((p, i) => p.doom || i < 5 || i > 60 || i % 2 === 0);
  }
  save() {
    const f = a => Array.from(a, v => Math.round(v * 1000) / 1000);
    return { v: 3, names: 2, char: this.char, bent: this.bent, flora: this.flora, known: this.known, minor: this.minor, nextS: this.nextS, nextDrift: this.nextDrift, last: this.last, lastS: this.lastS, e0: this.e0, spore: this.spore, lastSpore: this.lastSpore, lastCome: this.lastCome, burst: this.burst, lastHunt: this.lastHunt, eras: this.eras, eraOld: this.eraOld, lateN: this.lateN, nextLate: this.nextLate, pageAt: this.pageAt, T1: f(this.T1), M1: f(this.M1), L1: f(this.L1), craters: this.craters, event: this.event, dooms: this.dooms, next: this.next, rules: this.rules, seed: this.seed, rs: this.rs, t: this.t, nid: this.nid, nsp: this.nsp, log: this.log, firsts: this.firsts, hist: this.hist, histStep: this.histStep,
      T0: f(this.T0), M0: f(this.M0), L0: f(this.L0), dT: f(this.dT), dM: f(this.dM), dL: f(this.dL), N: f(this.N), block: Array.from(this.block).join(''),
      plants: this.plants.map(p => ({ ...p, c: undefined, x: Math.round(p.x), y: Math.round(p.y), e: +p.e.toFixed(3), t: +p.t.toFixed(3), w: +p.w.toFixed(3), chem: +p.chem.toFixed(3), form: +p.form.toFixed(3), max: +p.max.toFixed(3) })), pages: this.pages.map(p => ({ ...p, tops: p.tops.map(q => ({ ...q, g: f(q.g) })) })), bank: this.bank.slice(-20).map(f), species: [...this.species.values()].map(s => ({ ...s, ph: undefined, kd: undefined, ref: f(s.ref), famRef: s.fam === s.id && s.famRef ? f(s.famRef) : undefined })),
      creatures: this.creatures.filter(c => !c.dead).map(c => ({ id: c.id, g: f(c.g), x: Math.round(c.x), y: Math.round(c.y), a: +c.a.toFixed(2), e: +c.e.toFixed(2), age: c.age, gen: c.gen, sp: c.sp, kids: c.kids, kills: c.kills, rest: c.rest })) };
  }
  static load(o) {
    const w = new World(o.seed, o.rules), old = !(o.v >= 3), pad = a => { const g = Float32Array.from({ length: GENES.length }, (_, i) => a[i] || 0); if (a.length < 36) { g[35] = .8; g[36] = .2; g[37] = clamp((a[29] - .3) * 1.1); } return g; };
    if (old) o = grow(o, w);
    for (const k of ['craters', 'event', 'dooms', 'next', 'rs', 't', 'nid', 'nsp', 'log', 'firsts', 'hist', 'histStep', 'plants']) w[k] = o[k];
    if (!old) for (const k of ['char', 'bent', 'flora', 'known', 'minor', 'nextS', 'nextDrift', 'last', 'lastS', 'e0', 'spore', 'lastSpore', 'lastCome', 'burst', 'lastHunt', 'pageAt']) w[k] = o[k];
    else { w.e0 = Math.max(0, o.t - 14 * YEAR); w.nextS = o.t + YEAR * 2; w.nextDrift = o.t + YEAR * 5; w.next = Math.max(o.next, o.t + YEAR * 5); w.known = w.flora.length; for (const k of ['st1', 'st2', 'st3']) w.firsts[k] = 1; if (w.firsts.wing) w.firsts.fly = 1; }
    w.eras = Array.isArray(o.eras) ? o.eras.filter(e => e && isFinite(e.t) && e.a >= 0 && e.a < ERAS.length && e.b >= -1 && e.b < ERAS.length).map(e => ({ t: +e.t, a: e.a | 0, b: e.b | 0 })) : []; w.lateN = o.lateN | 0; w.nextLate = o.nextLate || o.t + YEAR * .3; w.eraOld = o.eraOld || 0;
    if (!o.eras) { w.eraOld = o.t; const e = w.flow(o.t - 1), a = e.k > .5 ? e.b : e.a; if (!old) w.eras.push({ t: o.t + YEAR * 3, a, b: -1 }); w.eraOld = o.t + YEAR * 3; }   // 以前只有五个时代：先照旧，三年后再慢慢走进新的
    for (const k of ['T0', 'M0', 'L0', 'dT', 'dM', 'dL', 'N', 'T1', 'M1', 'L1']) w[k] = Float32Array.from(o[k]);
    w.pages = o.pages.map(p => ({ ...p, tops: p.tops.map(q => ({ ...q, g: pad(q.g) })) }));
    w.block = Uint8Array.from(o.block, Number); w.bank = o.bank.map(pad);
    w.species = new Map(o.species.map(s => [s.id, { ...s, ref: pad(s.ref), famRef: s.famRef ? pad(s.famRef) : undefined }]));
    for (const s of w.species.values()) { if (!s.fam) { const p = w.species.get(s.par), h = p && p.famRef; if (h && distance(s.ref, h) < GENUS && kindOf(s.ref) === kindOf(h)) { s.fam = p.fam; s.famName = p.famName; s.famRef = h; } else { s.fam = s.id; s.famName = s.name; s.famRef = s.ref; } } else if (!s.famRef) { const h = w.species.get(s.fam), p = w.species.get(s.par); s.famRef = h && h.famRef || p && p.famRef || s.ref; } }
    if (o.names !== 2) { // 旧存档：名字太像，换成新的，日志里也一起换
      const swap = [], done = []; for (const s of w.species.values()) { const n = nameOf(s.ref, s.par && w.species.get(s.par) && w.species.get(s.par).ref, done, w.seed + s.id * 7919); swap.push([s.name, n]); s.name = n; done.push(s); }
      swap.sort((a, b) => b[0].length - a[0].length); const re = t => { for (const [a, b] of swap) t = t.split(a).join(b); return t; };
      w.log = w.log.map(l => ({ ...l, text: re(l.text) })); w.pages = w.pages.map(p => ({ ...p, ev: p.ev.map(e => ({ ...e, text: re(e.text) })), text: p.text && re(p.text), tops: p.tops.map(q => ({ ...q, name: w.species.has(q.sp) ? w.species.get(q.sp).name : q.name })) }));
    }
    w.creatures = o.creatures.map(c => { const g = pad(c.g); const q = new Creature(c.id, g, c.x, c.y, c.a, c.gen); q.state = '闲走'; q.want = c.a; q.x = clamp(c.x, 40, W - 40); q.y = clamp(c.y, 40, H - 40); const mid = 200; if (c.x < 60 || c.x > W - 60) q.x += (c.x < W / 2 ? 1 : -1) * w.edgeR() * mid; if (c.y < 60 || c.y > H - 60) q.y += (c.y < H / 2 ? 1 : -1) * w.edgeR() * mid; for (const k of ['e', 'age', 'sp', 'kids', 'kills', 'rest']) q[k] = +c[k] || 0; return q; });
    for (const p of w.plants) { p.x = clamp(p.x, 46, W - 46); p.y = clamp(p.y, 46, H - 46); }
    w.byId = new Map(w.creatures.map(c => [c.id, c])); w.corpses = []; w.hc = null; w.recent = []; w.climate(0);
    if (old) { w.say('世界长大了一圈：你原来那块地还在正中间', 0, 'egg'); }
    return w;
  }
}
// 旧存档的世界小一圈。原来的地和住户原样放到正中间，外面补上新地
function grow(o, w) {
  const OW = 48, OH = 30, OC = 40, dx = (W - 1900) / 2, dy = (H - 1200) / 2, n = CW * CH, out = { ...o };
  for (const [k, base] of [['T0', 0], ['M0', 0], ['L0', 0], ['dT', 1], ['dM', 1], ['dL', 1], ['N', 2]]) { const a = o[k], b = new Float32Array(n), far = w[k]; if (a.length !== OW * OH) throw 0;
    for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const x = ((i + .5) * CS - dx) / OC - .5, y = ((j + .5) * CS - dy) / OC - .5, X = clamp(x, 0, OW - 1), Y = clamp(y, 0, OH - 1), x0 = X | 0, y0 = Y | 0, x1 = Math.min(OW - 1, x0 + 1), y1 = Math.min(OH - 1, y0 + 1), u = X - x0, v = Y - y0, q = (a[y0 * OW + x0] * (1 - u) + a[y0 * OW + x1] * u) * (1 - v) + (a[y1 * OW + x0] * (1 - u) + a[y1 * OW + x1] * u) * v, d = clamp(hyp(x - X, y - Y) / 7); b[j * CW + i] = q + ((base === 1 ? 0 : base === 2 ? .7 : far[j * CW + i]) - q) * d; }
    out[k] = b; }
  out.T1 = out.T0.slice(); out.M1 = out.M0.slice(); out.L1 = out.L0.slice();
  const B = new Uint8Array(BW * BH); for (let j = 0; j < 60; j++) for (let i = 0; i < 95; i++) if (o.block[j * 95 + i] === '1') { const X = i + Math.round(dx / BS), Y = j + Math.round(dy / BS); B[Y * BW + X] = 1; } out.block = Array.from(B).join('');
  const mv = q => ({ ...q, x: q.x + dx, y: q.y + dy }), inside = p => p.x > dx - 10 && p.y > dy - 10 && p.x < W - dx + 10 && p.y < H - dy + 10;
  out.plants = o.plants.map(p => ({ ...mv(p), k: p.k ?? Math.min(4, p.form * 5 | 0) })); let id = o.nid; for (const p of w.plants) if (!inside(p)) out.plants.push({ ...p, id: id++ }); out.nid = id;
  out.creatures = o.creatures.map(mv); out.craters = (o.craters || []).map(mv); out.event = o.event ? mv(o.event) : null; return out;
}
root.Life = { World, kindOf, KIND, STAGE, LANDS, MINOR, ERAS, SPLIT, GENUS, PARTS, LATE, phenotype, distance, G, GENES, W, H, CS, CW, CH, BS, BW, BH, YEAR, clamp, DIALS, ODD, WHEN, THEN, DOOM };
})(typeof window === 'undefined' ? globalThis : window);
