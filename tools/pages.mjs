// Page templates. Every page is complete HTML in one language, so it can be read, linked and refreshed without any script.
import { t, count, parts, KINDS } from './content.mjs';
import { arrange } from './roots.mjs';

// A work that is a tool visitors can open and use.
const TOOLS = 'https://quinnmeleon.github.io/tools/';
const playable = w => w.links.some(l => l.url.startsWith(TOOLS));

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const json = v => JSON.stringify(v).replace(/</g, '\\u003c');
const cap = s => s[0].toUpperCase() + s.slice(1);

/** ctx: { m: model, lang, href(path), asset(url), art, css, js, build } */
/** The player of a video service for an ordinary link to a video, set to start at once: it is only put in after somebody has pressed. */
export function player(url) {
  const yt = /(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/.exec(url),
    vm = /vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/.exec(url),
    gd = /drive\.google\.com\/file\/d\/([\w-]+)/.exec(url);
  if (yt) return { service: 'YouTube', src: `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&playsinline=1&rel=0` };
  if (vm) return { service: 'Vimeo', src: `https://player.vimeo.com/video/${vm[1]}?autoplay=1&dnt=1${vm[2] ? `&h=${vm[2]}` : ''}` };
  if (gd) return { service: 'Google Drive', src: `https://drive.google.com/file/d/${gd[1]}/preview` };
  return { service: new URL(url).hostname.replace(/^www\./, ''), src: '' };
}

export function pages(ctx) {
  const { m, lang, href, asset } = ctx,
    T = v => t(v, lang),
    W = k => esc(T(m.words[k])),
    zh = lang === 'zh';
  const L = path => href(path, lang),
    join = a => a.filter(Boolean).join(zh ? '，' : ', ');
  const picture = (im, sizes, { eager, cls, alt } = {}) =>
    `<img${cls ? ` class="${cls}"` : ''} src="${asset(im.web.files.find(f => f.w >= 1000)?.url ?? im.web.files.at(-1).url)}" srcset="${im.web.files.map(f => `${asset(f.url)} ${f.w}w`).join(', ')}" sizes="${sizes}" width="${im.web.w}" height="${im.web.h}" alt="${esc(alt ?? T(im.alt))}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async" draggable="false" style="background-color:${im.web.tone}">`;
  const paras = v =>
    (Array.isArray(v) ? v : [v])
      .filter(Boolean)
      .map(p =>
        T(p)
          .split('\n')
          .map(x => `<p>${esc(x)}</p>`)
          .join(''),
      )
      .join('');
  const main = (page, body, attrs = {}) =>
    `<main id="main" tabindex="-1" data-page="${page}"${Object.entries(attrs)
      .map(([k, v]) => ` data-${k}="${esc(typeof v === 'string' ? v : JSON.stringify(v))}"`)
      .join('')}>${body}</main>`;
  const workHref = w => L(`works/${w.id}/`),
    catHref = c => L(`${c.id}/`);
  const contents = w => parts(w, lang);

  // Rows of works for a category. Everything in a row has the same height; k gives each work its share of the width.
  // The first work of a series marked "lead" stands alone, large.
  function rows(list, lead) {
    const out = [],
      a = w => w.images[0].web.w / w.images[0].web.h;
    let i = 0,
      row = 0;
    while (i < list.length) {
      const left = list.length - i,
        o = list[i];
      let n = (lead && !i) || a(o) > 1.9 || left < 2 || (row % 4 === 3 && a(o) > 1.2 && left !== 2) ? 1 : 2;
      if (n === 2 && list.length > 5 && left > 2 && left !== 4 && row % 2 === 0 && a(o) + a(list[i + 1]) + a(list[i + 2]) < 4.2) n = 3;
      out.push({ n, side: row % 2, items: list.slice(i, i + n) });
      i += n;
      row++;
    }
    return out;
  }
  const card = (w, sizes, eager) => {
    const im = w.images[0],
      more = contents(w);
    return `<a class="w" href="${workHref(w)}" data-id="${w.id}" style="--a:${(im.web.w / im.web.h).toFixed(4)}"><span class="pic">${picture(im, sizes, { eager })}</span><span class="cap"><b>${esc(T(w.title))}</b><span>${esc(join([T(w.date)]))}</span>${more ? `<span>${esc(cap(more))}</span>` : ''}${(w.steps.length || playable(w)) && w.text ? `<span class="brief">${esc(T(w.text))}</span>` : ''}</span></a>`;
  };

  /** The sketchbook, open at this page. */
  const inBook = w => L('sketchbook/') + (ctx.preview ? '' : '#' + w.id);

  // the cut-out piece that stands for a category; a phone gets the lighter copy
  const sign = (d, later) =>
    `<picture><source media="(max-width:759px)" srcset="${asset(d.small)}"><img src="${asset(d.url)}" width="${d.size[0]}" height="${d.size[1]}" alt=""${later ? ' loading="lazy"' : ''} draggable="false"></picture>`;

  const list = [];
  const add = (path, title, desc, body, extra = {}) => list.push({ path, title, desc: desc || T(m.site.description), body, ...extra });

  // Home ---------------------------------------------------------------------------------------------------------
  const drum = m.drum.map(d => ({
    src: asset(d.url),
    small: asset(d.small),
    w: d.size[0],
    h: d.size[1],
    cat: T(d.w.category.title),
    href: d.w.category.id === 'sketchbook' ? inBook(d.w) : catHref(d.w.category),
    id: d.w.category.id,
    title: T(d.w.title),
    date: T(d.w.date),
    tone: d.w.images[0].web.lively,
    in: d.inside,
    out: d.outside,
  }));
  add(
    '',
    m.site.name,
    null,
    main(
      'home',
      `<h1 class="sr">${esc(m.site.name)}</h1><p class="sr">${esc(T(m.site.description))}</p><div class="stage"><picture><source media="(max-width:759px)" srcset="${asset('art/s/drum-still.webp')}"><img class="stage-still" src="${asset('art/drum-still.webp')}" width="1400" height="1186" alt="${zh ? '手绘的洗衣机滚筒' : 'Hand-drawn washing machine drum'}" fetchpriority="high"></picture></div><nav class="home-list" aria-label="${W('categories')}"><ul>${m.categories.map(c => `<li><a href="${c.id === 'sketchbook' ? L('sketchbook/') : catHref(c)}">${esc(T(c.title))}</a></li>`).join('')}</ul></nav><p class="hint" aria-hidden="true"></p><script type="application/json" class="data">${json({ drum })}</script>`,
    ),
  );

  // Index --------------------------------------------------------------------------------------------------------
  const sketch = m.categories.find(c => c.id === 'sketchbook'),
    pagesN = sketch ? sketch.series.flatMap(s => s.works).length : 0,
    worksN = m.works.length - pagesN;
  const used = m.tags.filter(g => m.works.some(w => w.tags.includes(g.id)));
  const row = w => {
    const im = w.images[0];
    return `<li><a href="${workHref(w)}" data-tags="${w.tags.join(' ')}"><span class="ix-pic">${picture(im, '(max-width:759px) 44vw, 260px')}</span><span class="ix-t">${esc(T(w.title))}</span><span class="ix-m">${esc(T(w.medium) || T(w.duration))}</span><span class="ix-c">${esc(cap(contents(w) || ' ').trim())}</span><span class="ix-d">${esc(T(w.date))}</span></a></li>`;
  };
  // At the top some works hang in one root system (src/app/roots.js draws it). Its ends lead to the categories, and the list follows.
  const kind = c => (c.id === 'sketchbook' ? L('sketchbook/') : catHref(c));
  const front = () => {
    if (!m.front.length) return '';
    const { boxes, high } = arrange(m.front),
      n = v => +v.toFixed(2);
    return `<section class="front" aria-label="${W('front')}" style="--h:${n(high[0])};--mh:${n(high[1])}"><div class="front-in">${boxes
      .map(({ w, series, small, at: [a, b] }, i) => {
        const im = w.images[0],
          c = w.category,
          to = series ? `${catHref(c)}#${series.id}` : c.id === 'sketchbook' ? inBook(w) : workHref(w);
        return `<a class="f${small ? ' few' : ''}" href="${to}" data-cat="${c.id}" style="--x:${n(a.x)};--y:${n(a.y)};--w:${n(a.w)};--mx:${n(b.x)};--my:${n(b.y)};--mw:${n(b.w)}"><span class="pic">${picture(im, `(max-width:759px) ${Math.round(b.w * 0.68)}vw, ${Math.ceil(a.w * 0.97)}vw`, { eager: i < 1 })}</span><span class="cap"><b>${esc(T((series ?? w).title))}</b>${small ? '' : `<span>${esc(T((series ?? w).date) || T(w.date))}</span>`}${series ? `<span>${zh ? `${series.works.length} 件作品` : `${series.works.length} works`}</span>` : ''}</span></a>`;
      })
      .join('')}</div></section>`;
  };
  add(
    'works/',
    T(m.words.index),
    null,
    main(
      'index',
      `${front()}<nav class="kinds" aria-label="${W('categories')}">${m.categories.map(c => `<a href="${kind(c)}" data-cat="${c.id}">${esc(T(c.title))}</a>`).join('')}</nav><div class="page ix-page"><div class="ix-left"><div class="ix-head"><h1>${W('index')}</h1><p class="soft">${zh ? `${worksN} 件作品，${pagesN} 页速写` : `${worksN} works, ${pagesN} sketchbook pages`}</p><div class="ix-view js-only" role="group"><button type="button" data-view="list" aria-pressed="true">${W('list')}</button><button type="button" data-view="images" aria-pressed="false">${W('images')}</button></div></div>${used.length ? `<div class="ix-tags js-only" role="group" aria-label="${W('tags')}"><button type="button" data-tag="" aria-pressed="true">${W('all')}</button>${used.map(g => `<button type="button" data-tag="${g.id}" aria-pressed="false">${esc(T(g.title))}</button>`).join('')}</div>` : ''}
<div class="ix" data-view="list">${m.categories.map(c => `<section id="${c.id}"><div class="ix-cat"><h2><a href="${kind(c)}">${esc(T(c.title))}</a></h2><p class="soft">${esc(count(c, lang))}</p></div><div>${c.series.map(s => `${s.title ? `<h3>${esc([s.parent && T(s.parent), T(s.title)].filter(Boolean).join(zh ? '：' : ': '))}</h3>` : ''}<ul>${s.works.map(row).join('')}</ul>`).join('')}</div></section>`).join('')}</div></div><div class="ix-right js-only" aria-hidden="true"><img class="ix-peek" alt=""></div></div>`,
    ),
  );

  // Categories ---------------------------------------------------------------------------------------------------
  m.categories
    .filter(c => c.id !== 'sketchbook')
    .forEach((c, ci, all) => {
      const works = c.series.flatMap(s => s.works),
        named = c.series.filter(s => s.title),
        next = all[(ci + 1) % all.length],
        e = m.emblems[c.id],
        ne = m.emblems[next.id];
      let up = '',
        first = true;
      const nav =
        named.length > 1
          ? `<nav class="cat-nav" aria-label="${W('series')}">${c.series
              .map((s, i) => {
                if (!s.title) return '';
                const p = s.parent ? T(s.parent) : '',
                  h = p && p !== up ? `<span>${esc(p)}</span>` : '';
                up = p;
                return `${h}<a href="#${s.id ?? 's' + i}"${p ? ' class="in"' : ''}>${esc(T(s.title))} <i>${s.works.length}</i></a>`;
              })
              .join('')}</nav>`
          : '';
      const body = c.series
        .map(
          (s, i) =>
            `<section class="series" id="${s.id ?? 's' + i}">${
              s.title
                ? `<header>${s.parent ? `<p class="soft">${esc(T(s.parent))}</p>` : ''}<h2>${esc(T(s.title))}</h2>${
                    s.date || s.medium
                      ? `<p class="soft facts">${[T(s.date), T(s.medium)]
                          .filter(Boolean)
                          .map(x => `<span>${esc(x)}</span>`)
                          .join('')}</p>`
                      : ''
                  }${s.text ? `<div class="text">${paras(s.text)}</div>` : ''}</header>`
                : ''
            }${rows(s.works, s.lead)
              .map(
                r =>
                  `<div class="row n${r.n} s${r.side}">${r.items
                    .map(w => {
                      const o = card(
                        w,
                        r.n === 1 ? '(max-width:759px) 62vw, 52vw' : r.n === 2 ? '(max-width:759px) 62vw, 29vw' : '(max-width:759px) 62vw, 19vw',
                        first,
                      );
                      first = false;
                      return o;
                    })
                    .join('')}</div>`,
              )
              .join('')}${s.credits ? `<p class="credits">${esc(T(s.credits))}</p>` : ''}</section>`,
        )
        .join('');
      add(
        `${c.id}/`,
        T(c.title),
        T(c.series[0].text) || null,
        main(
          'category',
          `<div class="cat"><div class="cat-side"><div class="cat-head"><h1>${esc(T(c.title))}</h1><p class="soft">${esc(count(c, lang))}</p></div>${e ? `<div class="emblem">${sign(e)}</div>` : ''}${nav}</div><div class="cat-main">${body}<a class="next" href="${catHref(next)}">${ne ? `${sign(ne, true)}` : ''}<span class="soft">${W('next').replace(/^下一件$/, '下一类')}</span><b>${esc(T(next.title))}</b></a></div></div>`,
          { id: c.id },
        ),
        { image: works[0].images[0], cat: c.id },
      );
    });

  // Works --------------------------------------------------------------------------------------------------------
  for (const w of m.works) {
    const c = w.category,
      sibs = c.series.flatMap(s => s.works),
      i = sibs.indexOf(w),
      prev = sibs[(i - 1 + sibs.length) % sibs.length],
      next = sibs[(i + 1) % sibs.length],
      sk = c.id === 'sketchbook',
      film = c.id === 'moving-image' || w.films.length,
      // a picture that stands for a film is not shown a second time under it
      shown = w.images.filter(im => !im.step && !w.films.some(f => f.still === im.file)),
      pictures = shown.filter(im => !im.part);
    const kindName = im => {
      const u = KINDS[im.kind];
      // among many photographs of one installation, the word under each of them says nothing
      if (im.kind === 'documentation' && w.parts.length) return '';
      if (['still', 'documentation', 'detail'].includes(im.kind))
        return zh
          ? { still: '静帧', documentation: '现场记录', detail: '局部' }[im.kind]
          : cap(im.kind === 'documentation' ? 'documentation' : u.en[0]);
      return '';
    };
    const caption = im => {
      const own = T(im.caption),
        kind = kindName(im),
        md = T(im.medium),
        txt = T(im.text);
      const head = own || (im.kind === 'still' || im.part ? '' : kind);
      return head || md || txt
        ? `<figcaption>${head ? `<b>${esc(head)}</b>` : ''}${own && kind && !im.part ? `<span>${esc(kind)}</span>` : ''}${md ? `<span>${esc(md)}</span>` : ''}${txt ? `<span class="fig-t">${esc(txt)}</span>` : ''}</figcaption>`
        : '';
    };
    // the first picture stands alone; after it, neighbours of the same kind share a row: three upright ones together, longer runs two by two
    const ratio = im => im.web.w / im.web.h,
      small = im => !im.full && (im.kind === 'still' || ratio(im) < 1.12),
      groups = [];
    for (let j = 0; j < pictures.length;) {
      const im = pictures[j];
      let run = 1;
      if ((j > 0 || w.films.length) && small(im)) while (pictures[j + run]?.kind === im.kind && small(pictures[j + run])) run++;
      if (run === 3 && im.kind !== 'still') {
        groups.push(pictures.slice(j, j + 3));
        j += 3;
        continue;
      }
      if (run % 2) {
        groups.push([im]);
        j++;
        run--;
      }
      for (; run > 0; run -= 2, j += 2) groups.push(pictures.slice(j, j + 2));
    }
    let n = 0;
    const figure = (im, sizes, more = '') =>
      `<figure style="--a:${ratio(im).toFixed(4)}${more && `;${more}`}"${im.full ? ' class="full"' : ''}><button class="open" type="button" data-n="${n++}" aria-label="${W('enlarge')}${zh ? '：' : ': '}${esc(T(im.alt) || T(w.title))}">${picture(im, sizes, { eager: n === 1 })}</button>${caption(im)}</figure>`;
    // A work can have parts with a title, a text, films and pictures of their own (how it was made, a test with light …).
    // Their pictures fill whole rows of one height: `wide` is how many times wider than high a row should be, more for pictures of the process.
    const even = (list, wide) => {
      const sum = a => a.reduce((s, im) => s + ratio(im), 0),
        k = Math.min(list.length, Math.max(1, Math.round(sum(list) / wide))),
        goal = sum(list) / k;
      // ways[e]: the best way so far to put the first e pictures into rows. Best is where the rows differ least in length.
      let ways = { 0: { cost: 0, rows: [] } };
      for (let r = 1; r <= k; r++) {
        const next = {};
        for (const [at, way] of Object.entries(ways))
          for (let e = +at + 1; e <= list.length - (k - r); e++) {
            const row = list.slice(+at, e),
              cost = way.cost + (sum(row) - goal) ** 2;
            if (!(next[e]?.cost <= cost)) next[e] = { cost, rows: [...way.rows, row] };
          }
        ways = next;
      }
      return ways[list.length].rows;
    };
    // On a phone such a row is laid anew: three upright pictures side by side, otherwise two by two, an odd first one alone.
    // `p` is the share of a picture in its row there.
    const strips = (list, cls, wide) =>
      even(list, wide)
        .map(g => {
          const sum = a => a.reduce((s, im) => s + ratio(im), 0),
            s = sum(g),
            odd = (g.length === 3 && s < 2.4) || (cls === 'strip' && g.length === 5) ? 3 : g.length % 2,
            row = i => (i < odd ? g.slice(0, odd) : g.slice(i - ((i - odd) % 2)).slice(0, 2)),
            alone = i => row(i).length < 2 || (cls === 'lead' && sum(row(i)) > 2.4);
          return `<div class="figs ${cls === 'lead' ? 'even' : cls} f${g.length}" style="--s:${s.toFixed(4)}">${g
            .map((im, i) =>
              figure(
                im,
                `(max-width:759px) ${alone(i) ? '94vw' : `${Math.ceil((94 * ratio(im)) / sum(row(i)))}vw`}, ${Math.ceil((66 * ratio(im)) / Math.max(s, wide * 0.8))}vw`,
                alone(i) ? '' : `--p:${(ratio(im) / sum(row(i))).toFixed(4)};--g:${row(i).length - 1}`,
              ),
            )
            .join('')}</div>`;
        })
        .join('');
    // the first picture is large; when parts follow, the others share rows, so that the parts are not far away
    const laid = w.parts.length && pictures.length > 3 ? [pictures.slice(0, 1)] : groups;
    const pics =
      laid
        .map(
          g =>
            `<div class="figs f${g.length}">${g
              .map(im => {
                const big = (g.length === 1 && ratio(im) > 0.5) || im.full;
                return figure(
                  im,
                  big ? '(max-width:759px) 94vw, 66vw' : g.length === 3 ? '(max-width:759px) 94vw, 22vw' : '(max-width:759px) 48vw, 33vw',
                );
              })
              .join('')}</div>`,
        )
        .join('') + (laid === groups ? '' : strips(pictures.slice(1), 'lead', 2.6));
    const films = list => (list.length ? `<div class="films n${Math.min(list.length, 3)}">${list.map(f => filmBlock(w, f)).join('')}</div>` : '');
    // Rows laid by hand (`rows` in a part): large and small next to each other, all of one height. A list inside a row is a column.
    const rows = (list, own) => {
      const find = f => own.find(im => im.file === f),
        wide = x => (Array.isArray(x) ? 1 / x.reduce((s, f) => s + 1 / ratio(find(f)), 0) : ratio(find(x)));
      return list
        .map(row => {
          const s = row.reduce((n, x) => n + wide(x), 0),
            sizes = x => `(max-width:759px) ${s > 2.2 ? 94 : Math.ceil((94 * wide(x)) / s)}vw, ${Math.ceil((66 * wide(x)) / s)}vw`;
          return `<div class="run${s > 2.2 ? ' far' : ''}">${row
            .map(x => {
              const share = `--w:${wide(x).toFixed(4)}`;
              return Array.isArray(x) ? `<div class="run-col" style="${share}">${x.map(f => figure(find(f), sizes(x))).join('')}</div>` : figure(find(x), sizes(x), share);
            })
            .join('')}</div>`;
        })
        .join('');
    };
    const sections = w.parts
      .map(p => {
        const own = shown.filter(im => im.part === p.id);
        if (p.rows) return `<section class="wk-part" id="${p.id}"><h2>${esc(T(p.title))}</h2>${p.text ? `<div class="text">${paras(p.text)}</div>` : ''}${films(w.films.filter(f => f.part === p.id))}${rows(p.rows, own)}</section>`;
        return `<section class="wk-part" id="${p.id}"><h2>${esc(T(p.title))}</h2>${p.text ? `<div class="text">${paras(p.text)}</div>` : ''}${films(w.films.filter(f => f.part === p.id))}${strips(
          own.filter(im => im.kind !== 'process'),
          'even',
          3.4,
        )}${strips(
          own.filter(im => im.kind === 'process'),
          'strip',
          7,
        )}</section>`;
      })
      .join('');
    // The page of a tool is about using it, so its versions are not shown; Living Brush keeps them.
    const isTool = c.id === 'digital' && w.id !== 'living-brush' && playable(w);
    const steps = !isTool && w.steps.length
      ? `<details class="wk-steps"><summary><h2>${W('steps')}</h2><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5l6 6 6-6"/></svg></summary><div class="wk-made">${w.steps
          .map(s => {
            const own = w.images.filter(im => im.step === s.id);
            return `<div class="wk-step"><p class="when">${[T(s.title), T(s.date)]
              .filter(Boolean)
              .map(x => `<span>${esc(x)}</span>`)
              .join('')}</p><p class="story">${esc(T(s.text))}</p>${own.length ? `<div class="wk-small">${own.map(im => figure(im, '(max-width:759px) 44vw, 240px')).join('')}</div>` : ''}</div>`;
          })
          .join('')}</div></details>`
      : '';
    const how = w.how ? `<div class="wk-how"><h2>${W('how')}</h2><div class="text">${paras(w.how)}</div></div>` : '';
    const open = w.links.length
      ? `<p class="wk-open">${w.links.map(l => `<a href="${esc(!zh && l.url.startsWith(TOOLS) ? l.url + '?lang=en' : l.url)}" target="_blank" rel="noopener">${esc(T(l.title))}</a>`).join('')}</p>`
      : '';
    const jump =
      w.parts.length > 2 && !ctx.preview
        ? `<nav class="wk-jump" aria-label="${W('onThisPage')}">${w.parts.map(p => `<a href="#${p.id}">${esc(T(p.title))}</a>`).join('')}</nav>`
        : '';
    const S = w.series,
      place = `<p class="crumb"><a href="${sk ? inBook(w) : catHref(c)}">${esc(T(c.title))}</a>${S?.title ? `<a href="${sk ? L('sketchbook/') : catHref(c)}${ctx.preview ? '' : '#' + S.id}">${esc([S.parent && T(S.parent), T(S.title)].filter(Boolean).join(zh ? '：' : ': '))}</a>` : ''}</p>`;
    const fact = (k, v) => (v ? `<div><dt>${W(k)}</dt><dd>${esc(v)}</dd></div>` : '');
    const facts =
      fact('medium', T(w.medium) || T(S?.medium)) +
      fact('size', T(w.size)) +
      fact('duration', T(w.duration)) +
      fact('contents', cap(contents(w) || ' ').trim());
    const video = films(w.films.filter(f => !f.part));
    const step =
      sibs.length > 1
        ? `<nav class="step" aria-label="${esc(T(c.title))}"><a rel="prev" href="${workHref(prev)}">${W(sk ? 'previousPage' : 'previous')}</a><span class="soft">${i + 1} / ${sibs.length}</span><a rel="next" href="${workHref(next)}">${W(sk ? 'nextPage' : 'next')}</a></nav>`
        : '';
    const more =
      sibs.length > 1
        ? `<nav class="more" aria-label="${W('next')}">${[
            [prev, 'previous', 'previousPage'],
            [next, 'next', 'nextPage'],
          ]
            .filter((x, j) => j === 1 || prev !== next)
            .map(
              ([o, k, k2]) =>
                `<a href="${workHref(o)}">${picture(o.images[0], '180px', { alt: '' })}<span><span class="soft">${W(sk ? k2 : k)}</span><b>${esc(T(o.title))}</b></span></a>`,
            )
            .join('')}</nav>`
        : '';
    const credit = T(w.credits) || (S?.credits && !w.credits ? T(S.credits) : '');
    const cham = w.id === 'the-chameleon' ? `<button type="button" class="let-out js-only">${W('letOut')}</button>` : '';
    const summary = w.text ? `<div class="text">${paras(w.text)}</div>` : '';
    const metadata = facts ? `<dl>${facts}</dl>` : '';
    const info = (w.steps.length || isTool) && summary ? summary + how + open + metadata : metadata + summary + (w.steps.length ? '' : open);
    add(
      `works/${w.id}/`,
      T(w.title),
      T(w.text) || join([T(w.title), T(w.medium), T(w.date)]),
      main(
        'work',
        `<article class="wk"><div class="wk-side"><header>${place}<h1>${esc(T(w.title))}</h1><p class="wk-date">${esc(T(w.date))}</p></header><div class="wk-info">${info}${jump}${cham}${step}</div>${credit ? `<p class="credits">${esc(credit)}</p>` : ''}</div><div class="wk-pics">${video}${pics}${sections}${steps}</div></article>${more}${cham ? `<script type="application/json" class="data">${json({ chameleon: m.chameleon.map(asset), creature: asset('art/creature.webp') })}</script>` : ''}`,
        { id: w.id, cat: c.id, film: film ? '1' : '' },
      ),
      { image: w.images[0], type: 'article' },
    );
  }
  function filmBlock(w, f) {
    const still = w.images.find(im => im.file === f.still) ?? w.images[0],
      name = T(f.title) || T(w.title),
      { service, src } = f.file ? {} : player(f.url),
      url = f.file ? asset(f.web) : f.url,
      // Nothing of a film is fetched before somebody presses play: neither a file of this site nor the player of a film service.
      how = f.file
        ? ` data-file="${url}"${f.small ? ` data-small="${asset(f.smallWeb)}"` : ''}${f.captions ? ` data-captions="${asset(f.captionsWeb)}"` : ''}`
        : src && !ctx.preview
          ? ` data-embed="${esc(src)}"`
          : '';
    const inside = `<div class="film" style="--a:${f.ratio ?? 16 / 9}"${how}><a class="film-go" href="${esc(url)}" target="_blank" rel="noopener" aria-label="${W('play')}${zh ? '：' : ': '}${esc(name)}">${picture(still, f.part ? '(max-width:759px) 94vw, 33vw' : w.films.length > 2 && f !== w.films[0] ? '(max-width:759px) 64vw, 22vw' : '(max-width:759px) 64vw, 66vw', { alt: '', eager: f === w.films[0] && !f.part })}<b>${W('play')}</b></a></div>`;
    const link = f.file
      ? ''
      : `<a class="soft" href="${esc(f.url)}" target="_blank" rel="noopener">${W('film').replace('{service}', esc(service))}</a>`;
    return `<figure>${inside}<figcaption>${f.title ? `<b>${esc(T(f.title))}</b>` : ''}${f.length ? `<span>${esc(f.length)}</span>` : ''}${f.text ? `<span class="fig-t">${esc(T(f.text))}</span>` : ''}${link}</figcaption></figure>`;
  }

  // Sketchbook ---------------------------------------------------------------------------------------------------
  if (sketch) {
    const all = sketch.series.flatMap(s => s.works),
      book = all.map(w => ({
        id: w.id,
        href: workHref(w),
        title: T(w.title),
        date: T(w.date),
        a: +(w.images[0].web.w / w.images[0].web.h).toFixed(4),
        tone: w.images[0].web.lively,
        src: w.images[0].web.files.map(f => [f.w, asset(f.url)]),
      }));
    add(
      'sketchbook/',
      T(sketch.title),
      null,
      main(
        'sketchbook',
        `<div class="bk js-only"><i id="trace"></i><div class="bk-in"><div class="bk-bar"><div class="bk-cap" aria-live="polite"></div><div class="bk-edge" role="slider" tabindex="0" aria-label="${W('bookEdge')}"></div><div class="bk-go"><button type="button" data-go="-1">${W('previousPage')}</button><button type="button" data-go="1">${W('nextPage')}</button>${ctx.trace?.enabled ? `<a class="bk-last" href="#trace">${W('trace')}</a>` : ''}<a href="#pages">${W('allPages')}</a></div></div></div></div><div class="page" id="pages"><div class="bk-head"><h1>${esc(T(sketch.title))}</h1><p class="soft">${esc(count(sketch, lang))}</p></div>${sketch.series.map(s => `<section class="series"${s.id ? ` id="${s.id}"` : ''}>${s.title ? `<header><h2>${esc(T(s.title))}</h2></header>` : ''}<div class="grid">${s.works.map(w => card(w, '(max-width:759px) 40vw, 23vw')).join('')}</div></section>`).join('')}${ctx.trace?.enabled ? `<p class="bk-end js-only"><a class="bk-last" href="#trace">${W('trace')}</a></p>` : ''}</div><script type="application/json" class="data">${json({ book, line: asset('art/d_chline.webp'), trace: ctx.trace })}</script>`,
      ),
      { image: all[0].images[0] },
    );
  }

  // About --------------------------------------------------------------------------------------------------------
  const A = m.site.about,
    C = m.site.contact,
    clues = m.all.get(A.drawing);
  const links = [
    `<li><a href="mailto:${esc(C.email)}">${esc(C.email)}</a></li>`,
    ...C.links.map(
      l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(T(l.title))}<span class="soft"> ${esc(l.handle ?? '')}</span></a></li>`,
    ),
  ].join('');
  // the colour versions of the moth, in the order the way in goes through them; each has a large and a small file
  const first = t => /^[\s\S]*?[.。](?=\s|$|[\u4e00-\u9fff])/.exec(t)?.[0] ?? t; // the sentence that says who this is
  const versions = part => v => [asset(`art/about/${part}-${v}.webp`), asset(`art/about/${part}-${v}-s.webp`)];
  add(
    'about/',
    T(m.words.about),
    T(A.statement),
    main(
      'about',
      `<h1 class="sr">${W('about')}</h1><section class="dive js-only"><div class="dive-in"><picture><source media="(max-width:759px)" srcset="${asset('art/about/whole-777-s.webp')}"><img class="dive-first" src="${asset('art/about/whole-777.webp')}" alt="" width="2048" height="1428" fetchpriority="high"></picture><a class="dive-cap" href="${workHref(clues)}">${esc(T(clues.title))}<span>${esc(T(clues.date))}</span></a><div class="dive-who"><p>${esc(first(T(A.biography[0])))}</p><nav aria-label="${W('about')}"><a href="#introduction">${W('introduction')}</a><a href="#contact">${W('contact')}</a></nav></div><p class="hint">${W('down')}</p><a class="dive-skip" href="#introduction">${W('introduction')}</a></div></section><a class="dive-still" href="${workHref(clues)}">${picture(clues.images[0], '100vw')}</a>
<div class="page me" id="me"><div class="me-pics"><figure class="me-main"><button class="open" type="button" data-n="0" aria-label="${W('enlarge')}${zh ? '：' : ': '}${esc(T(A.portrait.alt))}">${picture(A.portrait, '(max-width:759px) 64vw, 46vw')}</button></figure><div class="me-side">${A.photographs.map((p, i) => `<figure style="--a:${(p.web.w / p.web.h).toFixed(4)}"><button class="open" type="button" data-n="${i + 1}" aria-label="${W('enlarge')}${zh ? '：' : ': '}${esc(T(p.alt))}">${picture(p, '(max-width:759px) 40vw, 23vw')}</button></figure>`).join('')}</div></div>
<div class="me-text" id="introduction"><p class="me-state">${esc(T(A.statement))}</p><div class="me-bio">${paras(A.biography)}</div><section class="me-cv"><h2>${W('education')}</h2><ul>${A.cv.map(l => `<li><span class="soft">${esc(T(l.date))}</span><span>${esc(T(l.text))}</span></li>`).join('')}</ul></section><section class="me-contact" id="contact"><h2>${W('contact')}</h2><ul>${links}</ul></section></div></div><script type="application/json" class="data">${json({ whole: ['777', '666'].map(versions('whole')), chest: ['777', '666', '444', '333'].map(versions('chest')), feel: asset('art/feel.webp'), bends: m.bends.map(asset), clues: [clues.images[0].web.files.at(-1), clues.images[0].web.files.find(f => f.w >= 700) ?? clues.images[0].web.files.at(-1)].map(f => asset(f.url)), ratio: clues.images[0].web.h / clues.images[0].web.w })}</script>`,
    ),
    { image: A.portrait },
  );

  add(
    '404.html',
    T(m.words.missing),
    null,
    main('missing', `<div class="page"><h1>${W('missing')}</h1><p><a href="${L('works/')}">${W('index')}</a></p></div>`, {}),
    { noindex: true },
  );

  // The frame around every page ------------------------------------------------------------------------------------
  const other = zh ? 'en' : 'zh',
    music = m.music,
    link = music.links?.[0];
  return list.map(p => {
    const on = k => (p.path === k ? ' aria-current="page"' : '');
    const word = k => `<span class="word">${W(k)}</span>`;
    const header = `<header id="top"><a class="mark" href="${L('')}" aria-label="${esc(m.site.name)}"><span class="word" aria-hidden="true">${esc(m.site.wordmark.plain)}<span class="skin">${esc(m.site.wordmark.changing)}</span></span></a><nav aria-label="${zh ? '网站' : 'Site'}"><a href="${L('works/')}"${on('works/')}>${word('index')}</a><a href="${L('sketchbook/')}"${on('sketchbook/')}>${word('sketchbook')}</a><a href="${L('about/')}"${on('about/')}>${word('about')}</a><a class="tongue" data-lang="${other}" lang="${zh ? 'en' : 'zh-Hans'}" hreflang="${zh ? 'en' : 'zh-Hans'}" href="${href(p.path === '404.html' ? '' : p.path, other)}">${word('switchLanguage')}</a></nav></header>`;
    // Quinn's own tracks first; otherwise the album: its official player, or a link where a player cannot be shown
    const track = music.live ?? music.tracks?.[0],
      away = link?.player && ctx.preview ? { url: link.player, service: player(link.player).service } : link;
    const listen =
      track || away?.url
        ? `<a class="listen" href="${track ? asset(track.web) : esc(away.url)}"${music.live ? ' data-live' : ''}${music.live?.tape ? ` data-tape="${asset(music.live.tape)}"` : ''} target="_blank" rel="noopener" data-title="${esc(T((track ?? link).title))}" data-by="${esc(track ? T(track.artist) : join([T(link.artist), T(link.date)]))}"${!track && link.player && !ctx.preview ? ` data-player="${esc(player(link.player).src)}"` : ''}${track ? '' : ` data-open="${W('openIn').replace('{service}', esc(away.service))}"`}>${word('listen')}</a>`
        : '';
    const footer = `<footer id="foot"><span>© ${new Date().getFullYear()} ${esc(T(m.site.artist))}</span><a href="mailto:${esc(C.email)}">${esc(C.email)}</a>${C.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(T(l.title))}</a>`).join('')}${listen}</footer>`;
    return { ...p, lang, header, footer, title: p.path === '' ? m.site.name : `${p.title} — ${m.site.name}` };
  });
}

/** What stays at the address of a work that has become part of another one (`moved` in archive.json). */
export function forward(to, title, lang) {
  const zh = lang === 'zh';
  return `<!DOCTYPE html>
<html lang="${zh ? 'zh-Hans' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(title)}">
<meta property="og:title" content="${esc(title)}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0;url=../${to}/">
</head>
<body><h1><a href="../${to}/">${esc(title)}</a></h1></body>
</html>
`;
}

/** The script that belongs to a kind of page (see PART in src/app/main.js). */
const PART = { home: 'drum.js', category: 'threads.js', index: 'roots.js', sketchbook: 'book.js', about: 'about.js' };
/** The front page and About begin behind the drawing that comes to life (src/app/arrive.js) the first time in a visit. */
const way = (ctx, p) =>
  ctx.preview || p.path === '' || p.path === 'about/'
    ? `var s;try{s=sessionStorage.arrived;sessionStorage.arrived=1}catch(e){}if(!s&&${ctx.preview ? '/^(#(en|zh)?(--about)?)?$/.test(location.hash)&&' : ''}!matchMedia('(prefers-reduced-motion:reduce)').matches){d.classList.add('opening');setTimeout(function(){d.classList.remove('opening')},4000)}`
    : '';
/**
 * Some apps (WeChat above all) keep a page for a long time and show it again after the site has been updated. The scripts it asks for have another
 * address by then. If they do not come, this looks whether there is a newer page, and goes to it once. Otherwise the page stays, without movement.
 */
const anew = app =>
  `window.__anew=function(){var u=new URL(location.href),q=u.searchParams,off=function(){d.classList.remove('js','opening')};if(q.has('fresh')||!window.fetch)return off();q.set('fresh',Date.now().toString(36));fetch(u.href,{cache:'no-store'}).then(function(r){return r.ok?r.text():'${app}'}).then(function(t){if(t.indexOf('${app}')>=0)return off();if(d.classList.contains('opening'))sessionStorage.removeItem('arrived');location.replace(u.href)}).catch(off)};`;
export function document(p, ctx) {
  const { m, asset, url } = ctx,
    zh = p.lang === 'zh',
    live = m.site.url && m.site.indexable && !p.noindex,
    abs = u => (m.site.url ? `${m.site.url}/${u}` : asset(u)),
    here = l => (m.site.url ? `${m.site.url}/${l === 'zh' ? 'zh/' : ''}${p.path}` : '');
  const share = p.image ? (p.image.web.files.find(f => f.w >= 1000) ?? p.image.web.files.at(-1)) : null,
    about = p.desc.replace(/\s*\n\s*/g, zh ? '' : ' '),
    desc = esc(about.length > 180 ? about.slice(0, about.lastIndexOf(zh ? '。' : ' ', 176) + (zh ? 1 : 0)) + (zh ? '' : '…') : about);
  return `<!DOCTYPE html>
<html lang="${zh ? 'zh-Hans' : 'en'}"${ctx.preview ? ' data-preview' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)}</title>
${ctx.preview ? '<meta name="claude:search" content="An artist’s website and archive in English and Chinese. A hand-drawn washing machine drum throws out artworks, pencil lines pull pictures onto category pages, a sketchbook turns its pages and ends with a spread for visitors to draw on, and the About page travels down into a drawing of a moth.">\n' : ''}<meta name="description" content="${desc}">
${live ? '' : '<meta name="robots" content="noindex,nofollow">\n'}<meta name="theme-color" content="#e9e9e9">
${m.site.url && !ctx.preview && !p.noindex ? `<link rel="canonical" href="${here(p.lang)}">\n<link rel="alternate" hreflang="en" href="${here('en')}">\n<link rel="alternate" hreflang="zh-Hans" href="${here('zh')}">\n<link rel="alternate" hreflang="x-default" href="${here('en')}">\n<meta property="og:url" content="${here(p.lang)}">\n` : ''}<meta property="og:site_name" content="${esc(m.site.name)}">
<meta property="og:type" content="${p.type ?? 'website'}">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${share ? abs(share.url) : abs('share.jpg')}">
<meta property="og:locale" content="${zh ? 'zh_CN' : 'en_AU'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${asset('favicon.ico')}" sizes="32x32">
<link rel="icon" href="${asset('icon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${asset('apple-touch-icon.png')}">
${ctx.preview ? '' : `<link rel="manifest" href="${asset('site.webmanifest')}">\n`}<link rel="preload" href="${asset(ctx.fonts.latin)}" as="font" type="font/woff2" crossorigin>
${way(ctx, p) ? `<link rel="preload" href="${asset('art/arrive-tree.webp')}" as="image">\n` : ''}<script>(function(d){d.classList.add('js');[].at||Object.defineProperty(Array.prototype,'at',{value:function(i){return this[i<0?this.length+i:i]}});${ctx.preview ? '' : anew(ctx.js)}window.__late=setTimeout(function(){d.classList.remove('js','opening')},8000);${way(ctx, p)}})(document.documentElement)</script>
<link rel="stylesheet" href="${asset(ctx.css)}"${ctx.preview ? '' : ' onerror="__anew()"'}>
${ctx
  .scripts(PART[/data-page="(\w+)"/.exec(p.body)?.[1]])
  .map(f => `<link rel="modulepreload" href="${asset(f)}">`)
  .join('\n')}
</head>
<body>
<a class="skip" href="#main">${esc(t(m.words.skip, p.lang))}</a>
${p.header}
${p.body}
${p.footer}
<script type="module" src="${asset(ctx.js)}" onerror="${ctx.preview ? "document.documentElement.classList.remove('js','opening')" : '__anew()'}"></script>
</body>
</html>
`;
}
