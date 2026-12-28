// npm run check: builds the site and goes through it before it is sent online.
//   npm run check -- --links    also tries every link to another website (needs the internet)
import { existsSync } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { build } from './build.mjs';
import { CONTENT, ROOT, camera } from './content.mjs';

let bad = 0;
const say = (ok, what, more = []) => {
  if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${what}`);
  for (const m of more.slice(0, 12)) console.log('    ' + m);
  if (more.length > 12) console.log(`    …… 还有 ${more.length - 12} 条 more`);
};
async function walk(dir, out = []) {
  for (const f of await readdir(dir, { withFileTypes: true })) {
    if (['node_modules', '.wrangler', '.git'].includes(f.name)) continue;
    const p = path.join(dir, f.name);
    if (f.isDirectory()) await walk(p, out);
    else out.push(p);
  }
  return out;
}
const show = f => path.relative(ROOT, f).replaceAll('\\', '/');

const { m, pages, out } = await build(),
  HOME = m.site.url ? new URL(m.site.url).pathname.replace(/\/?$/, '/') : '/'; // where the site lives at its address: "/" or "/name/"
const BESIDE = ['tools']; // folders at the same address that come from other repositories: links to them count as links to other websites
say(true, `内容可以建站 The content builds: ${m.works.length} 件 works，${pages.length} 页 pages`);
say(true, `提醒 Notes: ${m.notes.length}`, m.notes);

// every address inside the site leads somewhere
const files = await walk(out),
  html = files.filter(f => f.endsWith('.html')),
  lost = new Set(),
  away = new Map(),
  ids = new Map();
const texts = new Map(await Promise.all(html.map(async f => [f, await readFile(f, 'utf8')])));
for (const [f, t] of texts) {
  const own = [...t.matchAll(/\sid="([^"]+)"/g)].map(x => x[1]);
  // an address can also name a page of the sketchbook; the book opens there
  const inBook = JSON.parse(/<script type="application\/json" class="data">([\s\S]*?)<\/script>/.exec(t)?.[1] ?? '{}').book ?? [];
  ids.set(f, new Set([...own, ...inBook.map(e => e.id)]));
}
for (const [f, t] of texts) {
  const base = /<base href="([^"]+)"/.exec(t)?.[1];
  const refs = [
    ...[...t.matchAll(/\s(?:href|src|poster|content)="([^"]+)"/g)].map(x => x[1]).filter(x => !/^[^/.#]*$|[ ,;]/.test(x) || /\.\w+$/.test(x)),
    ...[...t.matchAll(/\ssrcset="([^"]+)"/g)].flatMap(x => x[1].split(', ').map(y => y.split(' ')[0])),
  ];
  for (const raw of refs) {
    let u = raw.replaceAll('&amp;', '&');
    const beside = BESIDE.some(d => u.startsWith(`${m.site.url}/${d}/`));
    if (m.site.url && !beside && u.startsWith(m.site.url + '/')) u = HOME + u.slice(m.site.url.length + 1); // its own full address, as in "canonical"
    if (/^https?:/.test(u)) {
      if (!away.has(u)) away.set(u, show(f));
      continue;
    }
    if (/^(mailto|data):|^#[0-9a-f]{6}$/.test(u) || base) continue;
    const [p, hash] = u.split('#');
    if (p.startsWith('/') && !p.startsWith(HOME)) {
      lost.add(`${show(f)} → ${u}`);
      continue;
    }
    let to = p
      ? path.join(p.startsWith('/') ? out : path.dirname(f), decodeURIComponent((p.startsWith('/') ? p.slice(HOME.length) : p).split('?')[0]))
      : f;
    if (existsSync(to) && (await stat(to)).isDirectory()) to = path.join(to, 'index.html');
    if (!existsSync(to)) lost.add(`${show(f)} → ${u}`);
    else if (hash && ids.has(to) && !ids.get(to).has(hash)) lost.add(`${show(f)} → ${u}（页内没有这个位置 no such place）`);
  }
}
say(!lost.size, `网站内部的链接和图片 Links and pictures inside the site: ${html.length} 页`, [...lost]);

// what search engines, shared links and screen readers need
const head = [];
for (const [f, t] of texts) {
  const need = {
    title: /<title>[^<]+<\/title>/,
    description: /name="description" content="[^"]+"/,
    lang: /<html[^>]* lang="/,
    'og:title': /og:title/,
    h1: /<h1/,
  };
  for (const [k, r] of Object.entries(need)) if (!r.test(t)) head.push(`${show(f)}：${k}`);
  const n = (t.match(/<h1/g) ?? []).length;
  if (n > 1) head.push(`${show(f)}：${n} × h1`);
}
say(!head.length, '每页都有标题、简介、语言 Title, description and language on every page', head);
const mute = [...texts].flatMap(([f, t]) => [...t.matchAll(/<img(?![^>]*\salt=)[^>]*>/g)].map(() => show(f)));
say(!mute.length, '每张图都有 alt Every picture has an alt text', mute);
const en = pages.filter(p => p.lang === 'en' && p.path !== '404.html').map(p => p.path),
  zh = new Set(pages.filter(p => p.lang === 'zh').map(p => p.path));
say(
  en.every(p => zh.has(p)),
  '中英文页面一一对应 Every page exists in both languages',
  en.filter(p => !zh.has(p)),
);

// nothing private
const PRIVATE = [
  [/[A-Z]:\\\\?[A-Za-z]/, '电脑里的路径 a path on a computer'],
  [/\/(home|Users|mnt)\/[\w.-]+\//, '电脑里的路径 a path on a computer'],
  [/gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|sk-[A-Za-z0-9_-]{24,}|AKIA[0-9A-Z]{16}|AIza[\w-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY/, '密钥 a key'],
  [/ADMIN_KEY\s*[=:]\s*["']?(?!\W|a-long-text)[^\s"'`]{8,}/, '密钥 a key'],
];
const found = [],
  mails = new Set(),
  SOURCE = ['content', 'src', 'tools', 'docs', 'trace-backend', '.github'].filter(d => existsSync(path.join(ROOT, d)));
const mine = (await Promise.all(SOURCE.map(d => walk(path.join(ROOT, d))))).flat();
for (const f of [...files, ...mine]) {
  if (
    !/\.(html|js|mjs|css|json|jsonc|md|txt|yml|yaml|toml|sql|xml|svg|webmanifest|bat|command|example)$|\.dev\.vars/.test(f) ||
    f.endsWith('check.mjs') ||
    f.endsWith('package-lock.json')
  )
    continue;
  if (path.basename(f) === '.dev.vars') continue; // stays on this computer, see trace-backend/.gitignore
  const t = await readFile(f, 'utf8');
  for (const [r, what] of PRIVATE) if (r.test(t) && !(show(f).startsWith('docs/') && what.startsWith('电脑'))) found.push(`${show(f)}：${what}`);
  for (const x of t.matchAll(/[\w.+-]+@[\w-]+\.[a-z]{2,}(?:\.[a-z]{2,})?/gi))
    if (!/\.(js|webp|png)$|@(\dx|example|users\.noreply)/.test(x[0])) mails.add(x[0]);
}
say(!found.length, '没有密钥、没有电脑路径 No keys and no computer paths', found);
say(
  [...mails].every(x => x === m.site.contact.email),
  `出现的邮箱 E-mail addresses: ${[...mails].join(', ') || '—'}`,
);
const pics = (await walk(CONTENT)).filter(f => /\.(jpe?g|png|webp|tiff?)$/i.test(f)),
  gps = [],
  heavy = [];
await Promise.all(
  pics.map(async f => {
    const i = await sharp(f, { limitInputPixels: false }).metadata();
    if (camera(i.exif).gps) gps.push(show(f));
    if ((await stat(f)).size > 20e6) heavy.push(`${show(f)}：${Math.round((await stat(f)).size / 1e6)} MB`);
  }),
);
say(!gps.length, `图片里没有拍摄地点 No GPS position in ${pics.length} pictures`, gps);

// size
const total = async list => (await Promise.all(list.map(f => stat(f)))).reduce((a, s) => a + s.size, 0),
  big = [];
for (const f of [...files, ...mine]) if ((await stat(f)).size > 95e6) big.push(show(f));
say(!big.length, '没有超过 95 MB 的文件 No file over 95 MB', big);
if (heavy.length) say(true, '这些图片偏大，可以在编辑页换成小一点的 Large pictures', heavy);
const site = await total(files),
  repo = await total(mine);
say(site < 900e6, `网站 ${Math.round(site / 1e6)} MB（GitHub Pages 上限 limit 1000 MB）`);
say(repo < 900e6, `源文件 Source ${Math.round(repo / 1e6)} MB（GitHub 建议 recommends under 1000 MB）`);

if (process.argv.includes('--links')) {
  const dead = [];
  await Promise.all(
    [...away].map(async ([u, f]) => {
      try {
        const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0' } });
        if (r.status === 404 || r.status === 410 || r.status >= 500) dead.push(`${r.status} ${u}（${f}）`);
      } catch (e) {
        dead.push(`${e.cause?.code ?? e.message} ${u}（${f}）`);
      }
    }),
  );
  say(!dead.length, `外部链接 Links to other websites: ${away.size}`, dead);
} else say(true, `外部链接 Links to other websites: ${away.size}（没有逐个打开 not opened; npm run check -- --links）`, [...away.keys()]);

console.log(bad ? `\n${bad} 项没有通过 not passed` : '\n全部通过 All passed');
process.exitCode = bad ? 1 : 0;
