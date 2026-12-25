// Builds the whole site into dist/ (or preview/ with --preview, a single page that also runs where only one address is available).
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile, copyFile, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import { ROOT, CONTENT, LANGS, loadContent, readJson, t } from './content.mjs';
import { bend, derive, little } from './images.mjs';
import { pages, document, forward } from './pages.mjs';

const LITTLE = /^(d_|p_|drum-still).*\.webp$/;
const SRC = path.join(ROOT, 'src'),
  sha = b => createHash('sha1').update(b).digest('hex').slice(0, 8);
async function each(list, n, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < list.length) {
        const k = i++;
        await fn(list[k], k);
      }
    }),
  );
}

/** Puts the finished folder in place of the old one. Windows may still hold a file for a moment, so it tries again for a few seconds. */
async function swap(from, to) {
  const again = { recursive: true, force: true, maxRetries: 10, retryDelay: 200 };
  await rm(to, again);
  for (let i = 0; ; i++)
    try {
      return await rename(from, to);
    } catch (e) {
      if (i > 24 || !['EPERM', 'EBUSY', 'EACCES', 'ENOTEMPTY'].includes(e.code)) throw e;
      await new Promise(r => setTimeout(r, 200));
    }
}

export async function build({ preview = false, out = path.join(ROOT, preview ? 'preview' : 'dist'), quiet = false, after = '' } = {}) {
  const say = s => quiet || console.log(s),
    t0 = Date.now(),
    m = await loadContent();
  if (m.problems.length) throw new Error('内容有问题，先改好再建站 Fix these first:\n  ' + m.problems.join('\n  '));
  m.words = await readJson(path.join(CONTENT, 'words.json'));
  const trace = await readJson(path.join(CONTENT, 'trace.json'));
  if (process.env.TRACE_ENDPOINT) trace.endpoint = process.env.TRACE_ENDPOINT; // for trying the site with a service on this computer
  m.site.url ||= (process.env.SITE_URL ?? '').replace(/\/+$/, '').replace(/^http:/, 'https:');
  const tmp = out + '.new';
  await rm(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  await mkdir(path.join(tmp, 'art'), { recursive: true });

  // pictures
  const about = path.join(CONTENT, 'about'),
    jobs = m.works.flatMap(w => w.images.map(im => ({ im, file: im.path, name: `${w.id}/${path.parse(im.file).name}` })));
  for (const p of [m.site.about.portrait, ...m.site.about.photographs])
    jobs.push({ im: p, file: path.join(about, p.file), name: `about/${path.parse(p.file).name}` });
  await each(jobs, 4, async j => {
    j.im.web = await derive(j.file, j.name, tmp);
  });
  const put = async (file, name) => {
    const b = await readFile(file),
      e = path.extname(name),
      url = `${name.slice(0, -e.length)}.${sha(b)}${e}`;
    await mkdir(path.dirname(path.join(tmp, url)), { recursive: true });
    await writeFile(path.join(tmp, url), b);
    return url;
  };
  for (const d of m.drum) {
    const f = path.join(CONTENT, 'drum', d.image),
      i = await sharp(f).metadata();
    d.url = await put(f, `art/drum/${d.image}`);
    d.small = await put(await little(f, 0.55), `art/drum/s/${path.parse(d.image).name}.webp`);
    d.size = [i.width, i.height];
  }
  // the first works of the index, very small: on the front page they hang on roots under the word “Index” (lead.js)
  m.lead = [];
  for (const { works } of m.front.slice(0, 5)) {
    const im = works[0].images[0];
    m.lead.push({ src: await put(await little(im.path, 220 / im.web.w), `art/lead/${works[0].id}.webp`), w: im.web.w, h: im.web.h });
  }
  // how the lines of the two drawings on the About page can move
  m.bends = [
    await put(await bend(path.join(SRC, 'art', 'about', 'whole-666.webp')), 'art/about/bend-moth.webp'),
    await put(await bend(m.all.get(m.site.about.drawing).images[0].path), 'art/about/bend-clues.webp'),
  ];
  m.emblems = {};
  for (const c of m.categories) {
    const want = m.home.emblems?.[c.id],
      d = m.drum.find(x => x.image === want) ?? m.drum.find(x => x.w.category.id === c.id);
    if (d) m.emblems[c.id] = d;
  }
  m.chameleon = (m.home.chameleon ?? [])
    .map(id => m.all.get(id))
    .filter(w => w && m.works.includes(w))
    .map(w => (w.images[0].web.files.find(f => f.w >= 1000) ?? w.images[0].web.files.at(-1)).url);
  for (const w of m.works)
    for (const f of w.films) {
      if (f.file) f.web = await put(path.join(w.folder, f.file), `media/${w.id}/${f.file}`);
      if (f.small) f.smallWeb = await put(path.join(w.folder, f.small), `media/${w.id}/${f.small}`);
      if (f.captions) f.captionsWeb = await put(path.join(w.folder, f.captions), `media/${w.id}/${f.captions}`);
    }
  for (const k of m.music.tracks ?? []) k.web = await put(path.join(CONTENT, 'music', k.file), `music/${k.file}`);
  const live = m.music.live;
  if (live) live.web = await put(path.join(CONTENT, 'music', live.file), `music/${live.file}`);
  if (live?.recording) live.tape = await put(path.join(CONTENT, 'music', live.recording), `music/${live.recording}`);
  await cp(path.join(SRC, 'art'), path.join(tmp, 'art'), { recursive: true });
  // what phones get instead (see art() in core.js)
  await mkdir(path.join(tmp, 'art', 's'));
  await each(
    (await readdir(path.join(SRC, 'art'))).filter(f => LITTLE.test(f)),
    4,
    async f => copyFile(await little(path.join(SRC, 'art', f), ...(f.startsWith('d_under') ? [0.45, 50] : [0.55])), path.join(tmp, 'art', 's', f)),
  );
  await each(
    (await readdir(path.join(SRC, 'art', 'about'))).filter(f => f.endsWith('-s.webp')),
    4,
    async f => copyFile(await little(path.join(SRC, 'art', 'about', f), 0.8, 60), path.join(tmp, 'art', 'about', f)),
  );
  await cp(path.join(SRC, 'brand'), tmp, { recursive: true });

  // scripts, all in one folder whose name changes when anything in it changes
  const files = (await readdir(path.join(SRC, 'app'))).filter(f => f.endsWith('.js')),
    code = await Promise.all(files.map(f => readFile(path.join(SRC, 'app', f))));
  const words = `export default ${JSON.stringify(Object.fromEntries(LANGS.map(l => [l, Object.fromEntries(Object.entries(m.words).map(([k, v]) => [k, t(v, l)]))])))};\nexport const music = ${JSON.stringify(m.music.tracks?.map(k => ({ src: k.web, title: k.title, artist: k.artist })) ?? [])};\n`;
  const app = `app/${sha(Buffer.concat([...code, Buffer.from(words)]))}`;
  // A script that needs others would only ask for them once it is here itself. The page asks for all of them at once.
  const needs = Object.fromEntries(
      files.map((f, i) => [f, [...String(code[i]).matchAll(/^(?:import|export) [^'";]*from '\.\/([\w-]+\.js)';/gm)].map(x => x[1])]),
    ),
    chain = (list, got = new Set()) => {
      for (const f of list)
        if (!got.has(f)) {
          got.add(f);
          chain(needs[f] ?? [], got);
        }
      return [...got];
    };
  await mkdir(path.join(tmp, app), { recursive: true });
  await Promise.all([...files.map((f, i) => writeFile(path.join(tmp, app, f), code[i])), writeFile(path.join(tmp, app, 'words.js'), words)]);
  // The first pages that went online could not find their way to a newer one by themselves (see anew() in pages.mjs). Where they are still kept
  // somewhere, they ask for the scripts of that time. Those now only send them on.
  if (!preview)
    for (const old of ['6573d987', '07b1e905', 'b1a5e128', 'c8e8bf1e']) {
      await mkdir(path.join(tmp, 'app', old), { recursive: true });
      await writeFile(
        path.join(tmp, 'app', old, 'main.js'),
        `const u = new URL(location.href),\n  c = document.documentElement.classList;\nif (u.searchParams.has('fresh')) c.remove('js', 'opening');\nelse {\n  if (c.contains('opening')) sessionStorage.removeItem('arrived');\n  u.searchParams.set('fresh', Date.now().toString(36));\n  location.replace(u.href);\n}\n`,
      );
    }

  // pages first with stand-in font names, to learn which characters are used
  const base = preview ? '' : m.site.url ? new URL(m.site.url).pathname.replace(/\/?$/, '/') : '/',
    fonts = { latin: '' },
    all = [];
  const make = lang => {
    const depth = p => (p === '404.html' ? null : (p.match(/\//g) ?? []).length + (lang === 'zh' ? 1 : 0)),
      rendered = [];
    // a page's own depth decides how it points to everything else, so the site works at any address
    let here = 0;
    const up = () => (preview ? '' : here === null ? base : '../'.repeat(here)),
      ctx = {
        m,
        lang,
        preview,
        trace,
        fonts,
        js: `${app}/main.js`,
        scripts: part => chain(['main.js', part].filter(Boolean)).map(f => `${app}/${f}`),
        get css() {
          return css;
        },
        asset: u => up() + u,
        href: (p, l) => (preview ? `#${[l, ...p.split('/').filter(Boolean)].join('--')}` : `${up()}${l === 'zh' ? 'zh/' : ''}${p}` || './'),
      };
    here = 0;
    const paths = pages(ctx).map(p => p.path);
    return {
      ctx,
      async write(css0) {
        css = css0;
        const cache = new Map();
        for (const p of paths) {
          here = depth(p);
          if (!cache.has(here)) cache.set(here, new Map(pages(ctx).map(x => [x.path, x])));
          const q = cache.get(here).get(p);
          rendered.push({ ...q, html: document(q, ctx) });
        }
        return rendered;
      },
    };
  };
  let css = '';
  const sets = { en: make('en'), zh: make('zh') };
  const draft =
    [...pages(sets.zh.ctx), ...pages(sets.en.ctx)].map(p => p.title + p.header + p.body + p.footer).join('') +
    words +
    'QuinnmeleonABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;!?-–—‘’“”()&/+×%#@';
  const han = [...new Set(draft)]
    .filter(c => c.codePointAt(0) > 0x2e7f || '—–…·×“”‘’'.includes(c))
    .sort()
    .join('');
  await mkdir(path.join(tmp, 'fonts'), { recursive: true });
  for (const [k, f] of [
    ['latin', 'instrument-sans-latin-standard-normal.woff2'],
    ['ext', 'instrument-sans-latin-ext-standard-normal.woff2'],
  ])
    fonts[k] = await put(path.join(SRC, 'fonts', f), `fonts/instrument-sans-${k}.woff2`);
  const fcache = path.join(ROOT, '.cache', 'fonts');
  await mkdir(fcache, { recursive: true });
  for (const w of [400, 500]) {
    const key = path.join(fcache, `${sha(han + w)}.woff2`);
    if (!existsSync(key))
      await writeFile(
        key,
        await subsetFont(await readFile(path.join(SRC, 'fonts', `noto-sans-sc-chinese-simplified-${w}-normal.woff2`)), han, {
          targetFormat: 'woff2',
        }),
      );
    fonts['han' + w] = await put(key, `fonts/noto-sans-sc-${w}.woff2`);
  }
  await copyFile(path.join(SRC, 'fonts', 'OFL-Instrument-Sans.txt'), path.join(tmp, 'fonts', 'OFL-Instrument-Sans.txt'));
  await copyFile(path.join(SRC, 'fonts', 'OFL-Noto-Sans-SC.txt'), path.join(tmp, 'fonts', 'OFL-Noto-Sans-SC.txt'));
  const style = (await readFile(path.join(SRC, 'style.css'), 'utf8'))
      .replace(/\{\{font:(\w+)\}\}/g, (_, k) => fonts[k])
      // browsers inside apps are often a few years old and do not know svh and dvh: they get vh
      .replace(/([;{]\s*)([\w-]+:[^;{}]*?\d[sd]vh\b[^;{}]*;)/g, (_, a, rule) => a + rule.replace(/(\d)[sd]vh\b/g, '$1vh') + ' ' + rule),
    cssName = `style.${sha(style)}.css`;
  await writeFile(path.join(tmp, cssName), style);

  if (preview) {
    for (const l of LANGS) {
      const list = await sets[l].write(cssName);
      await writeFile(
        path.join(tmp, app, `pages-${l}.js`),
        `export default ${JSON.stringify(Object.fromEntries(list.filter(p => p.path !== '404.html').map(p => [p.path, { title: p.title, lang: p.lang === 'zh' ? 'zh-Hans' : 'en', header: p.header, main: p.body, footer: p.footer }])))};\n`,
      );
      if (l === 'en') await writeFile(path.join(tmp, 'index.html'), list.find(p => p.path === '').html);
      all.push(...list);
    }
  } else {
    for (const l of LANGS)
      for (const p of await sets[l].write(cssName)) {
        if (p.path === '404.html' && l === 'zh') continue;
        const f = path.join(tmp, l === 'zh' ? 'zh' : '', p.path.endsWith('.html') ? p.path : path.join(p.path, 'index.html'));
        await mkdir(path.dirname(f), { recursive: true });
        await writeFile(f, after ? p.html.replace('</body>', after + '</body>') : p.html);
        all.push(p);
      }
    for (const [from, to] of Object.entries(m.moved)) {
      const w = m.works.find(w => w.id === to);
      if (!w) continue; // hidden for now
      for (const l of LANGS) {
        const d = path.join(tmp, l === 'zh' ? 'zh' : '', 'works', from);
        await mkdir(d, { recursive: true });
        await writeFile(path.join(d, 'index.html'), forward(to, t(w.title, l), l));
      }
    }
    const live = m.site.url && m.site.indexable;
    await writeFile(path.join(tmp, '.nojekyll'), '');
    await writeFile(
      path.join(tmp, 'robots.txt'),
      live ? `User-agent: *\nAllow: /\nSitemap: ${m.site.url}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n',
    );
    if (live)
      await writeFile(
        path.join(tmp, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all
          .filter(p => !p.noindex)
          .map(p => `<url><loc>${m.site.url}/${p.lang === 'zh' ? 'zh/' : ''}${p.path}</loc></url>`)
          .join('\n')}\n</urlset>\n`,
      );
    await writeFile(
      path.join(tmp, 'site.webmanifest'),
      JSON.stringify({
        name: m.site.name,
        short_name: m.site.name,
        start_url: './',
        display: 'browser',
        background_color: '#e9e9e9',
        theme_color: '#e9e9e9',
        icons: [192, 512].map(s => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })),
      }),
    );
  }
  await swap(tmp, out);
  for (const n of m.notes) say('  · ' + n);
  say(
    `${path.relative(ROOT, out)}/  ${all.length} 页 pages，${m.works.length} 件 works，${jobs.length} 张 pictures，${((Date.now() - t0) / 1000).toFixed(1)} s`,
  );
  return { m, pages: all, out };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  build({ preview: process.argv.includes('--preview') }).catch(e => {
    console.error('\n' + e.message + '\n');
    if (process.env.DEBUG) console.error(e.stack);
    process.exit(1);
  });
