// The editor. It runs only on this computer (npm start) and writes the same plain files in content/ that can also be changed by hand.
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
};
const button = (textContent, onclick, more = {}) => el('button', { type: 'button', textContent, onclick, ...more });

const FIELD = {
  title: '名称 Title',
  date: '日期 Date',
  medium: '材料 Medium',
  size: '尺寸 Size',
  duration: '影片形式与时长 Format and duration',
  text: '说明 Description',
  credits: '署名与来源 Credits',
};
const KIND = {
  work: '作品本身 work',
  photograph: '照片 photograph',
  drawing: '一张画 drawing',
  poster: '海报 poster',
  illustration: '插画 illustration',
  study: '试验 study',
  panel: '分图 panel',
  version: '另一版本 version',
  detail: '局部 detail',
  view: '实物图 view',
  still: '影片静帧 still',
  documentation: '现场记录 documentation',
  process: '过程 process',
};
let S,
  tab = sessionStorage.getItem('tab') ?? 'works',
  now = sessionStorage.getItem('work'),
  busy = 0;
const zh = v => (v == null ? '' : typeof v === 'string' ? v : v.zh || v.en || '');

function tell(text, bad = false) {
  $('state').textContent = text;
  $('state').classList.toggle('bad', bad);
}
async function send(what, body, raw) {
  busy++;
  tell('正在保存……');
  try {
    const r = await fetch('/__edit/do/' + what, { method: 'POST', headers: { 'x-editor': '1' }, body: raw ?? JSON.stringify(body ?? {}) }),
      j = await r.json();
    if (!r.ok) throw Error(j.error);
    tell('已保存，网站正在更新');
    return j;
  } catch (e) {
    tell('没有保存成功：' + e.message, true);
    throw e;
  } finally {
    busy--;
  }
}
async function load() {
  S = await send('state');
  report();
}
function report() {
  if (S.error) tell(S.error, true);
  else if (S.problems.length) tell(`有 ${S.problems.length} 个问题要改，见“检查”`, true);
  else tell('网站是最新的');
}
new EventSource('/__edit/changes').onmessage = async () => {
  if (busy) return;
  const r = await fetch('/__edit/do/state', { method: 'POST', headers: { 'x-editor': '1' }, body: '{}' }).then(r => r.json());
  Object.assign(S, { problems: r.problems, notes: r.notes, error: r.error });
  report();
  if (tab === 'check') draw();
};

/** A text in one or two languages. Saved when the field is left. */
function pair(label, value, set, { long } = {}) {
  const box = el('div', { className: 'pair' }, el('span', { textContent: label })),
    v = typeof value === 'string' || value == null ? { en: value ?? '', zh: value ?? '' } : { ...value };
  for (const l of ['en', 'zh']) {
    const f = el(long ? 'textarea' : 'input', { value: v[l] ?? '', placeholder: l === 'en' ? 'English' : '中文' });
    f.setAttribute('aria-label', `${label} ${l}`);
    f.onchange = () => {
      v[l] = f.value.trim();
      set(!v.en && !v.zh ? undefined : v.en === v.zh ? v.en : { en: v.en, zh: v.zh });
    };
    box.append(f);
  }
  return box;
}
const one = (label, value, set, more = {}) => {
  const f = el('input', { value: value ?? '', ...more });
  f.onchange = () => set(f.value.trim());
  return el('label', { className: 'one' }, el('span', { textContent: label }), f);
};
const tick = (label, value, set) => {
  const f = el('input', { type: 'checkbox', checked: value });
  f.onchange = () => set(f.checked);
  return el('label', {}, f, label);
};
const pick = (label, list, value, set) => {
  const f = el(
    'select',
    {},
    list.map(([v, t]) => el('option', { value: v, textContent: t, selected: v === value })),
  );
  f.onchange = () => set(f.value);
  return el('label', {}, label, f);
};
const put = (o, k) => v => {
  if (v === undefined || v === '') delete o[k];
  else o[k] = v;
};

/** Makes rows movable with the mouse; every row also has buttons for the same thing. */
let held = null;
function movable(node, data, drop) {
  node.draggable = true;
  node.ondragstart = e => {
    if (e.target !== node) return;
    held = data;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', '');
  };
  node.ondragover = e => {
    if (!held || held.type !== data.type) return;
    e.preventDefault();
    node.classList.add('over');
  };
  node.ondragleave = () => node.classList.remove('over');
  node.ondrop = e => {
    if (!held || held.type !== data.type) return;
    e.preventDefault();
    node.classList.remove('over');
    drop(held);
    held = null;
  };
  // selecting text in a field must not start a drag
  for (const f of node.querySelectorAll('input,textarea,select')) {
    f.onfocus = () => (node.draggable = false);
    f.onblur = () => (node.draggable = true);
  }
}
const thumb = id => {
  const w = S.works[id],
    im = w?.images[0];
  return el('img', {
    alt: '',
    loading: 'lazy',
    src: im ? `content/works/${w.folder}/${encodeURIComponent(im.file)}?small` : 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=',
  });
};
function dropFiles(text, take, sound) {
  const input = el('input', { type: 'file', multiple: true, accept: sound ? 'audio/*' : 'image/*', hidden: true }),
    box = el(
      'div',
      { className: 'drop' },
      text + ' ',
      button(sound ? '选音乐' : '选图片', () => input.click()),
      input,
    );
  input.onchange = () => take([...input.files]);
  box.ondragover = e => {
    if (held) return;
    e.preventDefault();
    box.classList.add('over');
  };
  box.ondragleave = () => box.classList.remove('over');
  box.ondrop = e => {
    if (held) return;
    e.preventDefault();
    box.classList.remove('over');
    take([...e.dataTransfer.files].filter(f => f.type.startsWith('image/')));
  };
  return box;
}
const upload = async (work, file) => (await send(`picture?work=${encodeURIComponent(work)}&name=${encodeURIComponent(file.name)}`, null, file)).file;

// ---- works
const saveArchive = () => send('file', { name: 'archive', value: S.archive });
const saveWork = w => send('work', { work: w });
function where(id) {
  for (const [ci, c] of S.archive.categories.entries())
    for (const [si, s] of c.series.entries()) if (s.works.includes(id)) return { c, s, ci, si, i: s.works.indexOf(id) };
  return null;
}
function moveWork(id, ci, si, i) {
  const from = where(id);
  if (from) from.s.works.splice(from.i, 1);
  const list = S.archive.categories[ci].series[si].works;
  if (from && from.ci === ci && from.si === si && from.i < i) i--;
  list.splice(i, 0, id);
  saveArchive();
  draw();
}
const isBook = c => c.id === 'sketchbook';
/** Each photograph becomes a page of the sketchbook. */
async function addSheets(si, files) {
  const made = [];
  for (const f of files)
    try {
      made.push((await send(`sheet?series=${si}&at=${f.lastModified}`, null, f)).id);
    } catch (e) {
      alert(`${f.name}：${e.message}`);
    }
  if (!made.length) return;
  now = made[0];
  sessionStorage.setItem('work', now);
  await load();
  draw();
  tell(`加了 ${made.length} 页。名称先写“无题”，日期先用拍照那天，点开可以改`);
}
function chooseSheets(si) {
  const f = el('input', { type: 'file', accept: 'image/*', multiple: true });
  f.onchange = () => addSheets(si, [...f.files]);
  f.click();
}
function worksTab() {
  const side = el('div', { className: 'side' }, el('div', { className: 'line' }, button('＋ 新作品', create), button('＋ 新类别', createCategory)));
  S.archive.categories.forEach((c, ci) => {
    side.append(
      el(
        'h2',
        {},
        zh(c.title),
        button('改名', () => names(c, saveArchive), { className: 'tiny' }),
        button('↑', () => shift(S.archive.categories, ci, -1), { className: 'tiny', disabled: !ci, title: '类别往前' }),
        button('↓', () => shift(S.archive.categories, ci, 1), {
          className: 'tiny',
          disabled: ci === S.archive.categories.length - 1,
          title: '类别往后',
        }),
        button(c.hidden ? '显示' : '隐藏', () => (put(c, 'hidden')(c.hidden ? undefined : true), saveArchive(), draw()), {
          className: 'tiny',
          title: c.hidden ? '让这个类别回到网站上' : '整个类别先不放在网站上',
        }),
        !c.series.some(s => s.works.length) &&
          !isBook(c) &&
          button('删掉空类别', () => (S.archive.categories.splice(ci, 1), saveArchive(), draw()), { className: 'tiny' }),
        button(
          '＋系列',
          () => (
            c.series.push({ id: 'series-' + Date.now().toString(36), title: { en: 'New series', zh: '新系列' }, works: [] }),
            saveArchive(),
            draw()
          ),
          { className: 'tiny' },
        ),
      ),
    );
    c.series.forEach((s, si) => {
      const head = el(
        'h3',
        {},
        s.title ? zh(s.title) : '不分系列',
        button('改', () => names(s, saveArchive, true), { className: 'tiny' }),
        button('↑', () => shift(c.series, si, -1), { className: 'tiny', disabled: !si }),
        button('↓', () => shift(c.series, si, 1), { className: 'tiny', disabled: si === c.series.length - 1 }),
        isBook(c) && button('＋ 放照片（可多选）', () => chooseSheets(si), { className: 'tiny' }),
        !s.works.length && !isBook(c) && button('删掉空系列', () => (c.series.splice(si, 1), saveArchive(), draw()), { className: 'tiny' }),
      );
      movable(head, { type: 'work' }, h => moveWork(h.id, ci, si, 0));
      side.append(head);
      s.works.forEach((id, i) => {
        const w = S.works[id];
        if (!w) return;
        const row = el(
          'div',
          { className: 'row' + (w.hidden ? ' off' : '') },
          thumb(id),
          button(zh(w.title) || id, () => ((now = id), sessionStorage.setItem('work', id), draw())),
          w.hidden && el('span', { className: 'tiny', textContent: '已隐藏' }),
        );
        if (id === now) row.setAttribute('aria-current', 'true');
        movable(row, { type: 'work', id }, h => h.id !== id && moveWork(h.id, ci, si, i));
        side.append(row);
      });
    });
  });
  const top = document.querySelector('.side')?.scrollTop ?? 0;
  $('body').replaceChildren(
    el(
      'div',
      { className: 'two' },
      side,
      now && S.works[now]
        ? workForm(S.works[now])
        : el('p', {
            className: 'note',
            textContent: '左边选一件作品来改；上下拖动就是换顺序，也可以拖到别的系列或类别。改完会自动保存，网站几秒后跟着更新。',
          }),
    ),
  );
  side.scrollTop = top;
}
function shift(list, i, d) {
  list.splice(i + d, 0, ...list.splice(i, 1));
  saveArchive();
  draw();
}
function names(o, done, series) {
  const d = el('dialog', {}, pair('名称 Title', o.title, put(o, 'title')));
  if (series)
    for (const k of ['date', 'medium', 'text', 'credits']) d.append(pair(FIELD[k], o[k], put(o, k), { long: k === 'text' || k === 'credits' }));
  d.append(button('好了', () => d.close()));
  d.onclose = () => {
    d.remove();
    done();
    draw();
  };
  document.body.append(d);
  d.showModal();
}
const toId = t =>
  t
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
function createCategory() {
  let title = '';
  const error = el('p', { className: 'bad' }),
    id = one('网址里的 id（小写英文，定了就不要改）', '', () => {}, { placeholder: 'performance' }),
    d = el(
      'dialog',
      {},
      el('h1', { textContent: '新类别' }),
      pair('名称 Title', '', x => {
        title = x ?? '';
        id.querySelector('input').value ||= toId(typeof x === 'string' ? x : (x?.en ?? ''));
      }),
      id,
      el('p', { className: 'note', textContent: '里面有了作品，网站上才会出现这个类别。' }),
      error,
      el(
        'div',
        { className: 'line' },
        button('建立', async () => {
          const k = id.querySelector('input').value.trim();
          if (!zh(title)) return (error.textContent = '先写名称。');
          if (!/^[a-z][a-z0-9-]*$/.test(k) || ['works', 'about', 'zh', 'en', 'media', 'app', 'art', 'pages', 'fonts', 'music'].includes(k))
            return (error.textContent = '这个 id 不能用，换一个小写英文的。');
          if (S.archive.categories.some(c => c.id === k)) return (error.textContent = '这个 id 已经有了。');
          // the sketchbook stays last
          const last = S.archive.categories.findIndex(isBook);
          S.archive.categories.splice(last < 0 ? S.archive.categories.length : last, 0, { id: k, title, series: [{ works: [] }] });
          await saveArchive();
          d.close();
          draw();
        }),
        button('取消', () => d.close()),
      ),
    );
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}
function create() {
  const v = { title: { en: '', zh: '' }, date: '', id: '', at: '0/0' };
  const id = one('网址里的 id（小写英文，定了就不要改）', '', x => (v.id = x), { placeholder: 'my-new-work', pattern: '[a-z0-9][a-z0-9-]+' }),
    error = el('p', { className: 'bad' });
  const places = S.archive.categories.flatMap((c, ci) =>
    (c.series.length ? c.series : [{}]).map((s, si) => [`${ci}/${si}`, zh(c.title) + (s.title ? ' › ' + zh(s.title) : '')]),
  );
  const d = el(
    'dialog',
    {},
    el('h1', { textContent: '新作品' }),
    pair('名称 Title', '', x => {
      v.title = x ?? '';
      const f = id.querySelector('input');
      if (!v.id) f.value = toId(typeof x === 'string' ? x : (x?.en ?? ''));
    }),
    one('日期 Date', String(new Date().getFullYear()), x => (v.date = x)),
    el(
      'div',
      { className: 'line' },
      pick('放在', places, v.at, x => (v.at = x)),
    ),
    id,
    error,
    el(
      'div',
      { className: 'line' },
      button('建立', async () => {
        const [ci, si] = v.at.split('/').map(Number);
        v.id ||= id.querySelector('input').value;
        v.date ||= String(new Date().getFullYear());
        if (!zh(v.title)) return (error.textContent = '先写名称。');
        try {
          await send('create', { id: v.id, title: v.title, date: v.date, category: S.archive.categories[ci].id, series: si });
          now = v.id;
          await load();
          d.close();
          draw();
        } catch (e) {
          error.textContent = e.message;
        }
      }),
      button('取消', () => d.close()),
    ),
  );
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}
function workForm(w) {
  const save = () => saveWork(w),
    p = where(w.id),
    set = k => v => (put(w, k)(v), save()),
    form = el('div', {});
  const places = S.archive.categories.flatMap((c, ci) =>
    c.series.map((s, si) => [`${ci}/${si}`, zh(c.title) + (s.title ? ' › ' + zh(s.title) : '')]),
  );
  form.append(
    el('h1', { textContent: zh(w.title) }),
    el(
      'div',
      { className: 'line' },
      tick('隐藏（只留在这台电脑，不上网站也不进 GitHub）', !!w.hidden, v => (set('hidden')(v), draw())),
      pick('放在', places, p ? `${p.ci}/${p.si}` : '', v => {
        const [ci, si] = v.split('/').map(Number);
        moveWork(w.id, ci, si, S.archive.categories[ci].series[si].works.length);
      }),
      el('a', { href: `/works/${w.id}/`, target: 'site', textContent: '看这一页 ↗' }),
      el('span', { className: 'note', textContent: `id：${w.id}` }),
    ),
    pair(FIELD.title, w.title, set('title')),
    pair(FIELD.date, w.date, set('date')),
    pair(FIELD.medium, w.medium, set('medium')),
    pair(FIELD.size, w.size, set('size')),
    pair(FIELD.text, w.text, set('text'), { long: true }),
    pair(FIELD.credits, w.credits, set('credits'), { long: true }),
  );
  if (S.tags.length)
    form.append(
      el(
        'div',
        { className: 'line' },
        '标签',
        ...S.tags.map(g =>
          tick(zh(g.title), w.tags.includes(g.id), on => ((w.tags = on ? [...w.tags, g.id] : w.tags.filter(x => x !== g.id)), save())),
        ),
      ),
    );

  const pics = el('div', { className: 'pics' });
  w.images.forEach((im, i) => {
    const box = el(
      'div',
      { className: 'pic' },
      el('img', { src: `content/works/${w.folder}/${encodeURIComponent(im.file)}?small`, alt: zh(im.alt) }),
      el(
        'div',
        { className: 'line' },
        pick(
          '',
          S.kinds.map(k => [k, KIND[k] ?? k]),
          im.kind,
          v => ((im.kind = v), save()),
        ),
        button('↑', () => (w.images.splice(i - 1, 0, ...w.images.splice(i, 1)), save(), draw()), { disabled: !i, title: '往前' }),
        button('↓', () => (w.images.splice(i + 1, 0, ...w.images.splice(i, 1)), save(), draw()), {
          disabled: i === w.images.length - 1,
          title: '往后',
        }),
        button('换一张', () => {
          const f = el('input', { type: 'file', accept: 'image/*' });
          f.onchange = async () => {
            const old = im.file;
            im.file = await upload(w.id, f.files[0]);
            for (const m of w.films ?? []) if (m.still === old) m.still = im.file;
            await save();
            await send('dropPicture', { id: w.id, file: old });
            draw();
          };
          f.click();
        }),
        button('拿掉', async () => {
          w.images.splice(i, 1);
          for (const m of w.films ?? []) if (m.still === im.file) delete m.still;
          if (!w.images.length) w.hidden = true;
          await save();
          await send('dropPicture', { id: w.id, file: im.file });
          draw();
        }),
      ),
      pair('图注（可空）Caption', im.caption, v => (put(im, 'caption')(v), save())),
      pair('给看不见图的人的描述 Alt', im.alt, v => (put(im, 'alt')(v), save())),
    );
    movable(box, { type: 'pic', i }, h => (w.images.splice(i, 0, ...w.images.splice(h.i, 1)), save(), draw()));
    pics.append(box);
  });
  form.append(
    el(
      'fieldset',
      {},
      el('legend', { textContent: '图片（第一张是封面）' }),
      pics,
      dropFiles('把图片拖到这里，或者', async files => {
        const kind =
          w.images.at(-1)?.kind ??
          { photography: 'photograph', posters: 'poster', 'moving-image': 'still', performance: 'documentation' }[w.folder.split('/')[0]] ??
          'work';
        const empty = !w.images.length;
        for (const f of files) w.images.push({ file: await upload(w.id, f), kind });
        if (empty) w.hidden = false;
        await save();
        draw();
      }),
    ),
  );

  w.films ??= [];
  const films = el('fieldset', {}, el('legend', { textContent: '影片' }), pair(FIELD.duration, w.duration, set('duration')));
  w.films.forEach((f, i) => {
    const s = k => v => (put(f, k)(v), save());
    films.append(
      f.file
        ? el('p', { textContent: `影片文件在这件作品的文件夹里：${[f.file, f.small].filter(Boolean).join('、')}` })
        : one('链接 Link（YouTube、Vimeo、Google Drive；要设成“知道链接的人可看”）', f.url, s('url'), { type: 'url' }),
      pair('这一段的名称（只有一部可空）Title', f.title, s('title')),
      pair('这一段的说明（可空）', f.text, s('text'), { long: true }),
      el(
        'div',
        { className: 'line' },
        one('时长', f.length, s('length'), { placeholder: '2:59' }),
        pick(
          '封面用',
          w.images.map(im => [im.file, im.file]),
          f.still,
          s('still'),
        ),
        button('↑', () => (w.films.splice(i - 1, 0, ...w.films.splice(i, 1)), save(), draw()), { disabled: !i }),
        button('拿掉这一段', () => (w.films.splice(i, 1), save(), draw())),
      ),
    );
  });
  films.append(button('＋ 加一部影片', () => (w.films.push({ url: '', still: w.images[0]?.file }), draw())));
  form.append(films);

  let sure = false;
  form.append(
    el(
      'fieldset',
      {},
      button('把这件作品拿出网站', async e => {
        if (!sure) {
          sure = true;
          e.target.textContent = '再按一次确定（文件会留在 .history 里）';
          return;
        }
        await send('remove', { id: w.id });
        now = null;
        await load();
        draw();
      }),
    ),
  );
  return form;
}

// ---- the drum on the home page
function homeTab() {
  const save = () => send('file', { name: 'home', value: S.home }),
    list = el('div', { className: 'pics' }),
    all = Object.values(S.works).map(w => [w.id, zh(w.title) + (w.hidden ? '（隐藏）' : '')]);
  S.home.drum.forEach((d, i) => {
    const box = el(
      'div',
      { className: 'pic' },
      el('img', { src: `content/drum/${encodeURIComponent(d.image)}`, alt: '' }),
      el(
        'div',
        { className: 'line' },
        pick('点开是', all, d.work, v => ((d.work = v), save())),
        button('↑', () => (S.home.drum.splice(i - 1, 0, ...S.home.drum.splice(i, 1)), save(), draw()), { disabled: !i }),
        button('↓', () => (S.home.drum.splice(i + 1, 0, ...S.home.drum.splice(i, 1)), save(), draw()), { disabled: i === S.home.drum.length - 1 }),
        button('拿出滚筒', () => (S.home.drum.splice(i, 1), save(), draw())),
      ),
      one('在滚筒里的大小（1 = 一般）', d.inside ?? 1, v => ((d.inside = +v || 1), save()), { type: 'number', step: 0.05, min: 0.4, max: 1.6 }),
      one('甩出来以后的大小', d.outside ?? 1, v => ((d.outside = +v || 1), save()), { type: 'number', step: 0.05, min: 0.4, max: 1.6 }),
    );
    movable(box, { type: 'drum', i }, h => (S.home.drum.splice(i, 0, ...S.home.drum.splice(h.i, 1)), save(), draw()));
    list.append(box);
  });
  $('body').replaceChildren(
    el('h1', { textContent: '首页滚筒' }),
    el('p', {
      className: 'note',
      textContent: '这里的顺序就是甩出来的顺序。图片最好是抠好的透明 PNG 或 WebP；普通照片也可以，会是一张方图。加好以后选它点开是哪件作品。',
    }),
    dropFiles('把抠好的图拖到这里，或者', async files => {
      for (const f of files) S.home.drum.push({ image: await upload('(drum)', f), work: now ?? Object.keys(S.works)[0], inside: 0.9, outside: 1 });
      await save();
      draw();
    }),
    list,
  );
}

// ---- About, contact, the site itself
function aboutTab() {
  const A = S.site.about,
    C = S.site.contact,
    save = () => send('file', { name: 'site', value: S.site }),
    set = (o, k) => v => (put(o, k)(v), save()),
    body = el('div', {}, el('h1', { textContent: 'About 和联系方式' }), pair('最前面那段话', A.statement, set(A, 'statement'), { long: true }));
  const rows = (list, draw1, blank, label) => {
    list.forEach((x, i) =>
      body.append(
        draw1(x, i),
        el(
          'div',
          { className: 'line' },
          button('↑', () => (list.splice(i - 1, 0, ...list.splice(i, 1)), save(), draw()), { disabled: !i }),
          button('删掉这一条', () => (list.splice(i, 1), save(), draw())),
        ),
      ),
    );
    body.append(button('＋ ' + label, () => (list.push(blank()), draw())));
  };
  body.append(el('h2', { textContent: '介绍（一段一格）' }));
  rows(
    A.biography,
    (x, i) => pair(`第 ${i + 1} 段`, x, v => ((A.biography[i] = v ?? ''), save()), { long: true }),
    () => ({ en: '', zh: '' }),
    '加一段',
  );
  body.append(el('h2', { textContent: '教育经历' }));
  rows(
    A.cv,
    x => el('div', {}, pair('时间', x.date, set(x, 'date')), pair('内容', x.text, set(x, 'text'))),
    () => ({ date: '', text: '' }),
    '加一条',
  );
  body.append(el('h2', { textContent: '联系方式' }), one('公开邮箱', C.email, set(C, 'email'), { type: 'email' }));
  rows(
    C.links,
    x =>
      el(
        'div',
        {},
        pair('名称', x.title, set(x, 'title')),
        one('账号名', x.handle, set(x, 'handle')),
        one('链接', x.url, set(x, 'url'), { type: 'url' }),
      ),
    () => ({ title: '', handle: '', url: '' }),
    '加一个链接',
  );
  body.append(el('h2', { textContent: 'About 的照片' }));
  const pics = el('div', { className: 'pics' });
  [A.portrait, ...A.photographs].forEach((p, i) =>
    pics.append(
      el(
        'div',
        { className: 'pic' },
        el('img', { src: `content/about/${encodeURIComponent(p.file)}?small`, alt: '' }),
        el(
          'div',
          { className: 'line' },
          i ? `小照片 ${i}` : '主头像',
          button('换一张', () => {
            const f = el('input', { type: 'file', accept: 'image/*' });
            f.onchange = async () => {
              p.file = await upload('(about)', f.files[0]);
              await save();
              draw();
            };
            f.click();
          }),
        ),
        pair('描述 Alt', p.alt, set(p, 'alt')),
      ),
    ),
  );
  body.append(pics);
  $('body').replaceChildren(body);
}

// ---- the site itself
function siteTab() {
  const save = name => send('file', { name, value: S[name] }),
    set = (name, o, k) => v => (put(o, k)(v), save(name)),
    M = (S.music.links[0] ??= {});
  $('body').replaceChildren(
    el('h1', { textContent: '网站' }),
    pair('一句话介绍（搜索结果和分享时用）', S.site.description, set('site', S.site, 'description')),
    one('网站地址（放在 GitHub Pages 上就空着，会自动填；有自己的域名也一样）', S.site.url, v => ((S.site.url = v), save('site')), {
      type: 'url',
      placeholder: 'https://…',
    }),
    el(
      'div',
      { className: 'line' },
      tick('允许 Google 等搜索引擎收录（正式公开时再勾）', S.site.indexable, v => ((S.site.indexable = v), save('site'))),
    ),
    el('h2', { textContent: '右下角“听一张专辑”' }),
    pair('专辑名', M.title, set('music', M, 'title')),
    pair('音乐人', M.artist, set('music', M, 'artist')),
    pair('年份', M.date, set('music', M, 'date')),
    one('平台名称', M.service, set('music', M, 'service'), { placeholder: 'Apple Music' }),
    one('官方链接', M.url, set('music', M, 'url'), { type: 'url' }),
    one('点“听”就在页面里播放的官方 YouTube 视频（可空）', M.player, set('music', M, 'player'), {
      type: 'url',
      placeholder: 'https://www.youtube.com/watch?v=…',
    }),
    el('p', { className: 'note', textContent: '只放官方平台的链接。整栏清空，网站上就不出现这个入口。' }),
    el('h2', { textContent: '自己的音乐（放了就播自己的，上面的专辑让位）' }),
    ...S.music.tracks.flatMap((k, i) => [
      pair(`第 ${i + 1} 首的名字`, k.title, set('music', k, 'title')),
      pair('音乐人', k.artist, set('music', k, 'artist')),
      el(
        'div',
        { className: 'line' },
        el('audio', { controls: true, preload: 'none', src: 'content/music/' + encodeURIComponent(k.file) }),
        button('↑', () => (S.music.tracks.splice(i - 1, 0, ...S.music.tracks.splice(i, 1)), save('music'), draw()), { disabled: !i }),
        button('拿掉', () => (S.music.tracks.splice(i, 1), save('music'), draw())),
      ),
    ]),
    dropFiles(
      '把 mp3 或 m4a 拖到这里，或者',
      async files => {
        for (const f of files) {
          const { file } = await send('sound?name=' + encodeURIComponent(f.name), null, f);
          S.music.tracks.push({ file, title: f.name.replace(/\.\w+$/, ''), artist: 'Quinn' });
        }
        await save('music');
        draw();
      },
      true,
    ),
    el('h2', { textContent: '速写本最后一页“留下一点痕迹”' }),
    el(
      'div',
      { className: 'line' },
      tick('放在速写本最后', S.trace.enabled, v => ((S.trace.enabled = v), save('trace'))),
    ),
    one('留言后台的地址（空着时，访客画的只留在自己的浏览器里）', S.trace.endpoint, v => ((S.trace.endpoint = v), save('trace')), {
      type: 'url',
      placeholder: 'https://leave-a-trace.….workers.dev',
    }),
  );
}

// ---- research tags
function tagsTab() {
  const save = () => send('file', { name: 'tags', value: S.tags });
  $('body').replaceChildren(
    el('h1', { textContent: '研究标签' }),
    el('p', {
      className: 'note',
      textContent: '加了标签以后，作品页的表单里可以勾选，作品索引里会多出按标签筛选。没有标签时，网站上什么都不会多出来。',
    }),
    ...S.tags.map((g, i) =>
      el(
        'div',
        {},
        pair(`id：${g.id}`, g.title, v => ((g.title = v), save())),
        button('删掉', async () => {
          for (const w of Object.values(S.works)) if (w.tags.includes(g.id)) ((w.tags = w.tags.filter(x => x !== g.id)), await saveWork(w));
          S.tags.splice(i, 1);
          await save();
          draw();
        }),
      ),
    ),
    el(
      'div',
      { className: 'line' },
      one('新标签的 id（小写英文，例如 body-and-care）', '', v => {
        if (!/^[a-z0-9-]+$/.test(v) || S.tags.some(g => g.id === v)) return tell('这个 id 不能用，或已经有了', true);
        S.tags.push({ id: v, title: { en: v.replace(/-/g, ' '), zh: v } });
        save();
        draw();
      }),
    ),
  );
}

// ---- every word of the interface
function wordsTab() {
  const save = () => send('file', { name: 'words', value: S.words });
  $('body').replaceChildren(
    el('h1', { textContent: '界面文字' }),
    el('p', { className: 'note', textContent: '按钮和提示的文字，中英文各一格。{n} 这种大括号要留着，网站会在那里填数字或名字。' }),
    ...Object.entries(S.words)
      .filter(([, v]) => v && typeof v === 'object' && 'en' in v)
      .map(([k, v]) => pair(k, v, x => ((S.words[k] = x ?? v), save()))),
  );
}
function checkTab() {
  $('body').replaceChildren(
    el('h1', { textContent: '检查' }),
    S.error ? el('p', { className: 'bad', textContent: S.error }) : null,
    el('h2', { textContent: `要先改的问题：${S.problems.length}` }),
    ...S.problems.map(p => el('p', { className: 'bad', textContent: p })),
    el('h2', { textContent: `提醒（不影响网站）：${S.notes.length}` }),
    ...S.notes.map(p => el('p', { textContent: p })),
    el('p', { className: 'note', textContent: '更完整的检查：在这个文件夹里运行 npm run check。' }),
  );
}

const TABS = {
  works: ['作品', worksTab],
  home: ['首页滚筒', homeTab],
  about: ['About', aboutTab],
  site: ['网站', siteTab],
  tags: ['标签', tagsTab],
  words: ['界面文字', wordsTab],
  check: ['检查', checkTab],
};
function draw() {
  $('tabs').replaceChildren(
    ...Object.entries(TABS).map(([k, [name]]) => {
      const b = button(name, () => {
        tab = k;
        sessionStorage.setItem('tab', k);
        draw();
        scrollTo(0, 0);
      });
      if (k === tab) b.setAttribute('aria-current', 'page');
      return b;
    }),
  );
  TABS[tab][1]();
}
await load();
draw();
