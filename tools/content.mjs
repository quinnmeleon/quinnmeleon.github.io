// Reads everything in content/ and turns it into one model that the build, the editor and the checks share.
import { readFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CONTENT = path.join(ROOT, 'content');
// Works that are not on the site live here, in the same folders as in content/. Git leaves this folder out, so they never reach GitHub.
export const LOCAL = path.join(ROOT, 'local-only');
export const LANGS = ['en', 'zh'];

// What a picture is. Only `work`, `photograph`, `drawing`, `poster`, `illustration` and `study` are works in their own right;
// the others show, repeat or record a work and are never counted as separate works.
export const KINDS = {
  work: null,
  photograph: null,
  drawing: null,
  poster: null,
  illustration: null,
  study: null,
  panel: { en: ['panel', 'panels'], zh: '幅分图' },
  version: { en: ['version', 'versions'], zh: '个版本' },
  detail: { en: ['detail', 'details'], zh: '张局部' },
  view: { en: ['view', 'views'], zh: '张实物图' },
  still: { en: ['still', 'stills'], zh: '张静帧' },
  documentation: { en: ['documentation photograph', 'documentation photographs'], zh: '张现场记录' },
  process: { en: ['process picture', 'process pictures'], zh: '张过程图' },
};
const PLURAL = {
  photograph: { en: ['photograph', 'photographs'], zh: '张照片' },
  drawing: { en: ['drawing', 'drawings'], zh: '张画' },
  poster: { en: ['poster', 'posters'], zh: '张海报' },
  illustration: { en: ['illustration', 'illustrations'], zh: '张插画' },
  study: { en: ['study', 'studies'], zh: '件试验' },
};

/** A plain string is used for both languages; otherwise { en, zh }. */
export const t = (v, lang) => (v == null ? '' : typeof v === 'string' ? v : (v[lang] ?? v.en ?? ''));

export async function readJson(file) {
  const text = await readFile(file, 'utf8');
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (e) {
    const at = /position (\d+)/.exec(e.message);
    const line = at ? text.slice(0, +at[1]).split('\n').length : '?';
    throw new Error(`${path.relative(ROOT, file)} 第 ${line} 行附近写错了（多半是少了或多了逗号、引号）。Near line ${line}: ${e.message}`);
  }
}

/** Every folder of a work under content/ or local-only/, as [category, id]. */
export async function workFolders(root) {
  const base = path.join(root, 'works'),
    in_ = async d => (existsSync(d) ? (await readdir(d, { withFileTypes: true })).filter(x => x.isDirectory()).map(x => x.name) : []);
  return (await Promise.all((await in_(base)).map(async c => (await in_(path.join(base, c))).map(id => [c, id])))).flat();
}

export async function loadContent() {
  const problems = [],
    notes = [];
  const bad = m => problems.push(m),
    note = m => notes.push(m);
  const [site, archive, tags, home, music] = await Promise.all(
    ['site', 'archive', 'tags', 'home', 'music'].map(n => readJson(path.join(CONTENT, n + '.json'))),
  );

  // every folder with a work.json in it is a work
  const works = new Map(),
    held = new Set(archive.held ?? []); // on Quinn's computer only
  for (const root of [CONTENT, LOCAL])
    for (const [cat, dir] of await workFolders(root)) {
      const folder = path.join(root, 'works', cat, dir),
        file = path.join(folder, 'work.json'),
        where = `${root === LOCAL ? 'local-only/' : ''}works/${cat}/${dir}`;
      if (!existsSync(file)) {
        bad(`${where}：没有 work.json。No work.json in this folder.`);
        continue;
      }
      const w = await readJson(file);
      if (root === LOCAL) w.hidden = true;
      else if (w.hidden)
        note(
          `${where}：隐藏了，但文件还在会公开的 content/ 里。Hidden, but still in the public folder: hide it in the editor, or move the folder to local-only/.`,
        );
      if (w.id !== dir) bad(`${where}：id “${w.id}” 要和文件夹名一样。The id must match the folder name.`);
      if (!/^[a-z0-9][a-z0-9-]*$/.test(w.id ?? '')) bad(`${where}：id 只能用小写字母、数字和短横线。Use lower-case letters, digits and hyphens.`);
      if (works.has(w.id)) bad(`${where}：id “${w.id}” 用了两次。This id is used twice.`);
      for (const f of ['title', 'date', 'medium', 'text', 'size', 'duration', 'credits', 'how']) {
        const v = w[f];
        if (v && typeof v === 'object') for (const l of LANGS) if (!v[l]) note(`${where}：${f} 缺${l === 'en' ? '英文' : '中文'}。Missing ${l}.`);
      }
      if (!t(w.title, 'en')) bad(`${where}：没有标题。No title.`);
      w.images ??= [];
      w.tags ??= [];
      if (!w.images.length) (w.hidden ? note : bad)(`${where}：没有图片。No pictures.`);
      w.parts ??= [];
      w.links ??= [];
      w.steps ??= [];
      for (const l of w.links) if (!/^https:\/\//.test(l.url ?? '')) bad(`${where}：links 的链接要以 https:// 开头。Links start with https://`);
      for (const im of w.images) if (im.step && !w.steps.some(s => s.id === im.step)) bad(`${where}/${im.file}：没有 “${im.step}” 这一步。No such step.`);
      for (const s of w.steps) for (const f of ['title', 'text']) for (const l of LANGS) if (s[f] && !t(s[f], l)) note(`${where}：${s.id} 的 ${f} 缺 ${l}。Missing ${l}.`);
      for (const p of w.parts) {
        if (!/^[a-z][a-z0-9-]*$/.test(p.id ?? '') || ['main', 'top', 'foot'].includes(p.id) || w.parts.filter(x => x.id === p.id).length > 1)
          bad(`${where}：parts 的 id “${p.id}” 不能用，要小写英文，不能重复。Use a lower-case id once.`);
        if (p.rows) {
          const laid = p.rows.flat(2),
            own = w.images.filter(im => im.part === p.id).map(im => im.file);
          for (const f of laid) if (!own.includes(f)) bad(`${where}：${p.id} 的 rows 里有 “${f}”，但这一段没有这张图。Not a picture of this part.`);
          for (const f of own) if (laid.filter(x => x === f).length !== 1) bad(`${where}：${f} 要在 ${p.id} 的 rows 里正好出现一次。Lay each picture once.`);
        }
        for (const f of ['title', 'text']) for (const l of LANGS) if (p[f] && !t(p[f], l)) note(`${where}：${p.id} 的 ${f} 缺 ${l}。Missing ${l}.`);
      }
      for (const x of [...w.images, ...(w.films ?? [])])
        if (x.part && !w.parts.some(p => p.id === x.part)) bad(`${where}/${x.file}：没有 “${x.part}” 这一段。No such part.`);
      for (const im of w.images) {
        im.path = path.join(folder, im.file ?? '');
        if (!im.file || !existsSync(im.path)) bad(`${where}：找不到图片 ${im.file}。Picture not found.`);
        if (!(im.kind in KINDS)) bad(`${where}/${im.file}：不认识的 kind “${im.kind}”。可用 Use: ${Object.keys(KINDS).join(', ')}`);
        if (!t(im.alt, 'en') || !t(im.alt, 'zh')) note(`${where}/${im.file}：没有写 alt 图片说明。No alternative text.`);
      }
      w.films ??= [];
      for (const [i, f] of w.films.entries()) {
        const which = `${where}：第 ${i + 1} 部影片 film ${i + 1}`;
        if (!f.file && !f.url) bad(`${which} 要有 url 或 file。Give a url or a file.`);
        if (f.url && !/^https:\/\//.test(f.url)) bad(`${which}：链接要以 https:// 开头。Links start with https://`);
        if (f.file && !existsSync(path.join(folder, f.file))) bad(`${which}：找不到 ${f.file}。File not found.`);
        else if (f.file && (await stat(path.join(folder, f.file))).size > 95e6)
          bad(`${which}：超过 95 MB，GitHub 不收，请用链接。Over 95 MB: use a link.`);
        if (f.small && !existsSync(path.join(folder, f.small))) bad(`${which}：找不到 ${f.small}。File not found.`);
        if (f.still && !w.images.some(im => im.file === f.still))
          bad(`${which}：still “${f.still}” 不在 images 里。The still is not one of the images.`);
      }
      w.folder = folder;
      w.home = cat;
      works.set(w.id, w);
    }

  // order and grouping come from archive.json
  const placed = new Map(),
    reserved = new Set(['works', 'about', 'zh', 'en', 'media', 'app', 'art', 'pages', '404']);
  const categories = [];
  for (const c of archive.categories) {
    if (reserved.has(c.id)) bad(`archive.json：类别 id 不能叫 “${c.id}”。Reserved id.`);
    const cat = { ...c, series: [] };
    for (const s of c.series ?? []) {
      const list = [];
      for (const id of s.works ?? []) {
        const w = works.get(id);
        if (!w && held.has(id)) continue;
        if (!w) {
          bad(`archive.json：${c.id} 里写了 “${id}”，但没有这件作品的文件夹。No folder for this work.`);
          continue;
        }
        if (placed.has(id)) {
          bad(`archive.json：“${id}” 放了两次。Listed twice.`);
          continue;
        }
        placed.set(id, 1);
        w.category = cat;
        w.series = s;
        if (!w.hidden) list.push(w);
      }
      if (list.length) cat.series.push({ ...s, works: list });
    }
    categories.push(cat);
  }
  // a folder that archive.json does not mention goes to the end of its category
  for (const w of works.values())
    if (!placed.has(w.id)) {
      const cat = categories.find(c => c.id === w.home);
      if (!cat) {
        bad(`works/${w.home}/${w.id}：archive.json 里没有 “${w.home}” 这个类别。No such category.`);
        continue;
      }
      note(`works/${w.home}/${w.id}：archive.json 没写到它，先放在类别最后。Not listed, placed last.`);
      w.category = cat;
      if (!w.hidden) {
        let s = cat.series.at(-1);
        if (!s || s.title) cat.series.push((s = { works: [] }));
        s.works.push(w);
        w.series = s;
      }
    }
  for (const [from, to] of Object.entries(archive.moved ?? {}))
    if (works.has(from) || !(works.has(to) || archive.held?.includes(to)))
      bad(`archive.json：moved 里的 “${from}” → “${to}” 不对。The old address must be free, the new one a work.`);
  const shown = categories.filter(c => c.series.length && !c.hidden);
  const list = shown.flatMap(c => c.series.flatMap(s => s.works));
  for (const w of list)
    for (const g of w.tags) if (!tags.tags.some(x => x.id === g)) bad(`${w.id}：标签 “${g}” 没有写在 tags.json 里。Tag is not in tags.json.`);
  // what stands at the top of the index: works, or a whole series under its first work
  const front = [];
  for (const id of archive.front ?? []) {
    const s = shown.flatMap(c => c.series).find(s => s.id === id),
      w = works.get(id);
    if (s) front.push({ series: s, works: s.works });
    else if (list.includes(w)) front.push({ works: [w] });
    else if (!w && !held.has(id) && !archive.categories.some(c => c.series?.some(s => s.id === id)))
      bad(`archive.json：front 里的 “${id}” 不是作品，也不是系列。Neither a work nor a series.`);
  }
  const drum = [];
  for (const d of home.drum) {
    const w = works.get(d.work);
    if (!w && held.has(d.work)) continue;
    if (!w) bad(`home.json：没有作品 “${d.work}”。No such work.`);
    else if (!list.includes(w))
      continue; // hidden works leave the drum too
    else if (d.image && !existsSync(path.join(CONTENT, 'drum', d.image))) bad(`home.json：找不到 drum/${d.image}。Picture not found.`);
    else drum.push({ ...d, w });
  }
  for (const m of [...(music.tracks ?? []), ...(music.live ? [music.live] : [])])
    if (!m.file || !existsSync(path.join(CONTENT, 'music', m.file))) bad(`music.json：找不到 music/${m.file}。Audio file not found.`);
  // phones play a recording of the live score; when the score has changed since, somebody has to record it again
  const live = music.live;
  if (live?.recording && !existsSync(path.join(CONTENT, 'music', live.recording)))
    bad(`music.json：找不到 music/${live.recording}。Recording not found.`);
  else if (live?.recording && existsSync(path.join(CONTENT, 'music', live.file))) {
    const now = createHash('sha256')
      .update((await readFile(path.join(CONTENT, 'music', live.file), 'utf8')).replace(/\r\n/g, '\n'))
      .digest('hex')
      .slice(0, 12);
    if (now !== live.recordedFrom)
      note(`music.json：歌的谱子改过了，手机上放的录音还是旧的（现在的谱子是 ${now}）。The score has changed since it was recorded for phones.`);
  }
  if (site.url && !/^https:\/\/.+[^/]$/.test(site.url)) bad('site.json：url 要像 https://name.github.io/site，结尾不要斜杠。No slash at the end.');
  return {
    site,
    moved: archive.moved ?? {},
    tags: tags.tags,
    music,
    categories: shown,
    works: list,
    all: works,
    drum,
    front,
    problems,
    notes,
    archive,
    home,
  };
}

/** "3 panels", "8 photographs": what a work consists of besides its main picture. */
export function parts(w, lang) {
  const n = {},
    out = [];
  for (const im of w.images) n[im.kind] = (n[im.kind] ?? 0) + 1;
  // pictures of how a work was made are not counted; beside several films, only the photographs of the work are
  delete n.process;
  if (w.films.length > 1) {
    out.push(lang === 'zh' ? `${w.films.length} 部影片` : `${w.films.length} films`);
    for (const k of Object.keys(n)) if (k !== 'documentation') delete n[k];
  } else if (w.films.length) out.push(lang === 'zh' ? '1 部影片' : '1 film');
  for (const [k, c] of Object.entries(n)) {
    if (k === 'work') continue;
    const u = KINDS[k] ?? PLURAL[k];
    if (c < 2 && !(k === 'version' && n.work) && k !== 'panel') continue;
    out.push(
      lang === 'zh'
        ? `${c + (k === 'version' && n.work ? 1 : 0)} ${u.zh}`
        : (x => `${x} ${u.en[x === 1 ? 0 : 1]}`)(c + (k === 'version' && n.work ? 1 : 0)),
    );
  }
  return out.join(lang === 'zh' ? '，' : ', ');
}
export function count(cat, lang) {
  const list = cat.series.flatMap(s => s.works),
    n = list.length,
    m = list.reduce((s, w) => s + w.images.length, 0),
    u = cat.count;
  if (!u) return lang === 'zh' ? `${n} 件作品` : `${n} ${n === 1 ? 'work' : 'works'}`;
  const a = `${n} ${t(u.works, lang)}`;
  return u.images ? `${a}${lang === 'zh' ? '，' : ', '}${m} ${t(u.images, lang)}` : a;
}

/** The two things worth knowing from a camera's data: whether it holds a GPS position, and the day the picture was taken ("2026-12-25"). */
export function camera(exif) {
  const out = { gps: false, day: '' };
  if (!exif) return out;
  let b = Buffer.from(exif);
  if (b.subarray(0, 4).toString() === 'Exif') b = b.subarray(6);
  const le = b.subarray(0, 2).toString() === 'II',
    u16 = o => (le ? b.readUInt16LE(o) : b.readUInt16BE(o)),
    u32 = o => (le ? b.readUInt32LE(o) : b.readUInt32BE(o)),
    each = (at, fn) => {
      for (let i = 0, n = u16(at); i < n; i++) fn(u16(at + 2 + i * 12), at + 2 + i * 12);
    },
    date = o => {
      const m = /^(\d{4}):(\d\d):(\d\d) /.exec(b.subarray(u32(o + 8), u32(o + 8) + 19).toString('latin1'));
      if (m && +m[1] > 1990) out.day = m.slice(1).join('-');
    };
  try {
    each(u32(4), (tag, o) => {
      if (tag === 0x8825) out.gps = true;
      if (tag === 0x8769)
        each(u32(o + 8), (t, p) => {
          if (t === 0x9003) date(p);
        });
    });
  } catch {
    /* not readable, nothing to find */
  }
  return out;
}
