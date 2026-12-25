// What the editor page can do to content/. Nothing is ever thrown away: every file that is changed or taken out is first copied to .history/.
import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { CONTENT, KINDS, LOCAL, ROOT, camera, loadContent, readJson, workFolders } from './content.mjs';
import { sendFile } from './serve.mjs';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'editor'),
  LONGEST = 2400; // pictures are taken in at this size at most; the originals stay where they are
const stamp = () => new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
const json = v => JSON.stringify(v, null, 2) + '\n';
const FILES = ['archive', 'site', 'home', 'tags', 'words', 'music', 'trace']; // what the page may read and save besides the works

async function keep(file) {
  if (!existsSync(file)) return;
  const to = path.join(
    ROOT,
    '.history',
    stamp(),
    file.startsWith(LOCAL + path.sep) ? path.join('local-only', path.relative(LOCAL, file)) : path.relative(CONTENT, file),
  );
  await mkdir(path.dirname(to), { recursive: true });
  await cp(file, to, { recursive: true });
}
async function save(file, value) {
  await keep(file);
  await writeFile(file + '.new', json(value));
  await rename(file + '.new', file);
}
const top = n => path.join(CONTENT, n + '.json');

async function folderOf(id) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw Error('这个 id 不能用 Not a valid id');
  for (const root of [CONTENT, LOCAL])
    for (const [c, d] of await workFolders(root))
      if (d === id && existsSync(path.join(root, 'works', c, d, 'work.json'))) return path.join(root, 'works', c, d);
  throw Error(`没有这件作品 No such work: ${id}`);
}

async function move(from, to) {
  if (!existsSync(from)) return;
  await mkdir(path.dirname(to), { recursive: true });
  await rename(from, to).catch(async () => {
    await cp(from, to, { recursive: true });
    await rm(from, { recursive: true });
  });
}
/** archive.json names the works that are on this computer only, so that the site can be built without them. */
async function saveArchive(archive) {
  const ids = async root => (await workFolders(root)).map(x => x[1]),
    [out, here] = await Promise.all([ids(CONTENT), ids(LOCAL)]),
    placed = new Set(archive.categories.flatMap(c => c.series.flatMap(s => s.works ?? []))),
    before = (await readJson(top('archive'))).held ?? [];
  archive.held = [...new Set([...before, ...here])].filter(id => placed.has(id) && !out.includes(id)).sort();
  if (!archive.held.length) delete archive.held;
  await save(top('archive'), archive);
}
/** A hidden work leaves content/, which is public on GitHub, together with its picture in the drum. Shown again, it comes back. */
async function settle(id, hidden) {
  const at = await folderOf(id),
    [from, to] = hidden ? [CONTENT, LOCAL] : [LOCAL, CONTENT];
  if (!at.startsWith(from + path.sep)) return;
  await move(at, path.join(to, path.relative(from, at)));
  const { drum } = await readJson(top('home')),
    away = new Set((await workFolders(LOCAL)).map(x => x[1]));
  for (const d of drum)
    if (d.work === id && d.image && !(hidden && drum.some(o => o.image === d.image && !away.has(o.work))))
      await move(path.join(from, 'drum', d.image), path.join(to, 'drum', d.image));
  await saveArchive(await readJson(top('archive')));
}

/** Pictures are turned upright, made no larger than needed and written again, which also removes the camera's data and any GPS position. */
async function takePicture(body, folder, name, { cut = false } = {}) {
  const im = sharp(body, { limitInputPixels: false })
    .rotate()
    .resize({ width: LONGEST, height: LONGEST, fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb');
  const base = (
    path
      .parse(name)
      .name.normalize('NFKD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'picture'
  ).slice(0, 40);
  const ext = cut ? '.webp' : '.jpg';
  let file = base + ext;
  if (!cut) {
    const n = (await readdir(folder)).map(f => +(/^(\d+)-/.exec(f)?.[1] ?? 0));
    file = `${String(Math.max(0, ...n) + 1).padStart(2, '0')}-${base.replace(/^\d+-/, '') || 'picture'}${ext}`;
  }
  for (let i = 2; existsSync(path.join(folder, file)); i++) file = `${base}-${i}${ext}`;
  await (
    cut
      ? im.resize({ width: 1100, height: 1100, fit: 'inside', withoutEnlargement: true }).webp({ quality: 88, alphaQuality: 95 })
      : im.flatten({ background: '#ffffff' }).jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
  ).toFile(path.join(folder, file));
  return file;
}
/** One photograph of a sketchbook page becomes one page. The date is the day it was photographed until Quinn writes a better one. */
async function takeSheet(body, series, at) {
  const { exif } = await sharp(body, { limitInputPixels: false }).metadata(),
    day = camera(exif).day || new Date(Number(at) || Date.now()).toISOString().slice(0, 10),
    [y, m, d] = day.split('-').map(Number);
  const archive = await readJson(top('archive')),
    book = archive.categories.find(c => c.id === 'sketchbook'),
    list = book?.series[series]?.works;
  if (!list) throw Error('没有这一栏 No such part of the sketchbook');
  let id = 'page-' + day;
  for (let i = 2; await folderOf(id).catch(() => null); i++) id = `page-${day}-${i}`;
  const f = path.join(CONTENT, 'works', 'sketchbook', id);
  await mkdir(f, { recursive: true });
  try {
    const file = await takePicture(body, f, 'page.jpg');
    const date = {
      en: new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
      zh: `${y} 年 ${m} 月 ${d} 日`,
    };
    await writeFile(
      path.join(f, 'work.json'),
      json({ id, title: { en: 'Untitled', zh: '无题' }, date, hidden: false, tags: [], images: [{ file, kind: 'drawing' }], films: [] }),
    );
  } catch (e) {
    await rm(f, { recursive: true });
    throw e;
  }
  list.push(id);
  await save(top('archive'), archive);
  return id;
}
const read = req =>
  new Promise((done, fail) => {
    const parts = [];
    let n = 0;
    req.on('data', d => {
      if ((n += d.length) > 300e6) req.destroy(Error('too large'));
      else parts.push(d);
    });
    req.on('end', () => done(Buffer.concat(parts)));
    req.on('error', fail);
  });

export function editor({ status, listen }) {
  const act = {
    async state() {
      const all = Object.fromEntries(await Promise.all(FILES.map(async n => [n, await readJson(top(n))]))),
        works = {};
      for (const root of [LOCAL, CONTENT])
        for (const [c, id] of await workFolders(root)) {
          const f = path.join(root, 'works', c, id, 'work.json');
          if (existsSync(f)) works[id] = { ...(await readJson(f)), folder: `${c}/${id}` };
        }
      const m = await loadContent().catch(e => ({ problems: [e.message], notes: [] }));
      return { ...all, tags: all.tags.tags, works, kinds: Object.keys(KINDS), problems: m.problems, notes: m.notes, ...status() };
    },
    async work({ work }) {
      const f = await folderOf(work.id),
        { folder, ...clean } = work;
      await save(path.join(f, 'work.json'), clean);
      await settle(work.id, !!clean.hidden);
    },
    async create({ id, category, series, title, date }) {
      if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(id)) throw Error('id 只能用小写英文字母、数字和短横线。Use lower-case letters, digits and hyphens.');
      const archive = await readJson(top('archive')),
        cat = archive.categories.find(c => c.id === category);
      if (!cat) throw Error('没有这个类别 No such category');
      if (await folderOf(id).catch(() => null)) throw Error('这个 id 已经用过了 This id is taken');
      const f = path.join(LOCAL, 'works', category, id);
      await mkdir(f, { recursive: true });
      // hidden, and on this computer only, until it has a picture
      await writeFile(path.join(f, 'work.json'), json({ id, title, date, hidden: true, tags: [], images: [], films: [] }));
      (cat.series[series] ?? (cat.series[cat.series.length] = { works: [] })).works.push(id);
      await saveArchive(archive);
    },
    async remove({ id }) {
      const f = await folderOf(id),
        [archive, home] = await Promise.all([readJson(top('archive')), readJson(top('home'))]);
      for (const c of archive.categories) for (const s of c.series) s.works = s.works.filter(x => x !== id);
      if (archive.front) archive.front = archive.front.filter(x => x !== id);
      for (const [from, to] of Object.entries(archive.moved ?? {})) if (to === id) delete archive.moved[from];
      home.drum = home.drum.filter(d => d.work !== id);
      if (home.chameleon) home.chameleon = home.chameleon.filter(x => x !== id);
      await keep(f);
      await rm(f, { recursive: true });
      await saveArchive(archive);
      await save(top('home'), home);
    },
    async file({ name, value }) {
      if (!FILES.includes(name)) throw Error('?');
      if (name === 'archive') await saveArchive(value);
      else await save(top(name), name === 'tags' ? { tags: value } : value);
    },
    async dropPicture({ id, file }) {
      const f = path.join(await folderOf(id), path.basename(file));
      await keep(f);
      await rm(f, { force: true });
    },
  };
  return async (req, res, url) => {
    if (!url.pathname.startsWith('/__edit')) return false;
    const what = url.pathname.slice(8).replace(/^\//, ''),
      reply = (v, s = 200) =>
        res.writeHead(s, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(v ?? {}));
    if (url.pathname === '/__edit') return (res.writeHead(301, { location: '/__edit/' }).end(), true);
    if (what === 'changes') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.write(': here\n\n');
      listen(res);
      return true;
    }
    if (what.startsWith('content/')) {
      const f = [CONTENT, LOCAL]
        .map(root => [root, path.resolve(root, decodeURIComponent(what.slice(8)))])
        .find(([root, x]) => x.startsWith(root + path.sep) && existsSync(x))?.[1];
      if (!f) return (res.writeHead(404).end(), true);
      if (url.searchParams.has('small')) {
        res.writeHead(200, { 'content-type': 'image/webp', 'cache-control': 'no-store' });
        res.end(
          await sharp(f, { limitInputPixels: false })
            .rotate()
            .resize({ width: 420, height: 420, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 74 })
            .toBuffer(),
        );
      } else sendFile(req, res, f);
      return true;
    }
    if (what.startsWith('do/')) {
      // only this page may change anything: other websites cannot send this header
      if (req.method !== 'POST' || req.headers['x-editor'] !== '1') return (reply({ error: 'no' }, 403), true);
      try {
        const name = what.slice(3);
        if (name === 'picture') {
          const id = url.searchParams.get('work'),
            cut = id === '(drum)',
            folder = cut ? path.join(CONTENT, 'drum') : id === '(about)' ? path.join(CONTENT, 'about') : await folderOf(id);
          reply({ file: await takePicture(await read(req), folder, url.searchParams.get('name') ?? '', { cut }) });
        } else if (name === 'sheet')
          reply({ id: await takeSheet(await read(req), Number(url.searchParams.get('series')), url.searchParams.get('at')) });
        else if (name === 'sound') {
          const file = (url.searchParams.get('name') ?? '')
            .toLowerCase()
            .replace(/[^a-z0-9.]+/g, '-')
            .replace(/^[-.]+/, '');
          if (!/\w\.(mp3|m4a|ogg)$/.test(file))
            throw Error('请放 mp3、m4a 或 ogg，文件名里要有英文字母或数字。Use an mp3, m4a or ogg file with a Latin name.');
          const data = await read(req);
          if (data.length > 95e6) throw Error('超过 95 MB，GitHub 不收。Over 95 MB.');
          await mkdir(path.join(CONTENT, 'music'), { recursive: true });
          await writeFile(path.join(CONTENT, 'music', file), data);
          reply({ file });
        } else if (Object.hasOwn(act, name)) reply(await act[name](JSON.parse((await read(req)).toString() || '{}')));
        else reply({ error: '?' }, 404);
      } catch (e) {
        reply({ error: e.message }, 400);
      }
      return true;
    }
    sendFile(req, res, path.join(HERE, { '': 'index.html', 'editor.js': 'editor.js', 'editor.css': 'editor.css' }[what] ?? 'index.html'));
    return true;
  };
}
