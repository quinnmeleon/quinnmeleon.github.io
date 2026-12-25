// The moderation page. It draws traces with the same code as the website and never shows them as HTML.
import { PH, PW, open, stroke, text } from './trace-data.js';

const WORDS = {
  key: ['审核密钥', 'Moderation key'],
  enter: ['进入', 'Enter'],
  waiting: ['等待审核', 'Waiting'],
  shown: ['已公开', 'Shown'],
  hidden: ['已隐藏', 'Hidden'],
  review: ['先审核再公开', 'Review before showing'],
  open: ['接收新的留言', 'Take new traces'],
  save: ['导出备份', 'Export a backup'],
  back: ['从备份恢复', 'Restore a backup'],
  out: ['退出', 'Leave'],
  yes: ['公开', 'Show'],
  no: ['隐藏', 'Hide'],
  del: ['永久删除', 'Delete for good'],
  sure: ['确定删除？再按一次', 'Sure? Press again'],
  allYes: ['这一页全部公开', 'Show all of these'],
  more: ['更早的', 'Earlier'],
  none: ['这里没有东西。', 'Nothing here.'],
  wrong: ['密钥不对。', 'That is not the key.'],
  late: ['试错太多次，一小时后再来。', 'Too many wrong keys. Come back in an hour.'],
  noKey: ['后台还没有设置密钥（见 README）。', 'No key has been set yet (see the README).'],
  fail: ['没有连上，请再试一次。', 'That did not work. Please try again.'],
  sum: ['{pages} 页，公开 {shown}，等待 {waiting}，隐藏 {hidden}', '{pages} pages, {shown} shown, {waiting} waiting, {hidden} hidden'],
  place: ['第 {page} 页', 'Page {page}'],
  saved: ['已导出 {n} 条。', '{n} traces exported.'],
  put: ['已恢复 {n} 条。', '{n} traces put back.'],
};
const $ = id => document.getElementById(id),
  mem = sessionStorage;
let zh = (localStorage.getItem('lang') ?? 'zh') === 'zh',
  key = mem.getItem('key') ?? '',
  tab = 'waiting',
  last = null;
const w = (k, v = {}) => WORDS[k][zh ? 0 : 1].replace(/\{(\w+)\}/g, (_, n) => v[n]);

async function ask(what, body) {
  const r = await fetch('/v1/admin/' + what, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!r.ok) throw Object.assign(Error((await r.json().catch(() => ({}))).error), { status: r.status });
  return r.json();
}
const trouble = e => (e.status === 401 ? w('wrong') : e.status === 429 ? w('late') : e.status === 503 ? w('noKey') : w('fail'));

function labels() {
  document.documentElement.lang = zh ? 'zh-Hans' : 'en';
  for (const e of document.querySelectorAll('[data-w]')) e.textContent = w(e.dataset.w);
  $('lang').textContent = zh ? 'English' : '中文';
  $('tabs').replaceChildren(
    ...['waiting', 'shown', 'hidden'].map(t => {
      const b = document.createElement('button');
      b.textContent = w(t);
      if (t === tab) b.setAttribute('aria-current', 'true');
      b.onclick = () => {
        tab = t;
        show();
      };
      return b;
    }),
  );
}
function draw(data) {
  const c = document.createElement('canvas'),
    g = c.getContext('2d'),
    z = 0.6;
  c.width = PW * z;
  c.height = PH * z;
  g.scale(z, z);
  g.lineCap = g.lineJoin = 'round';
  const d = open(data);
  for (const q of d.s) stroke(g, q);
  for (const q of d.x) text(g, q);
  return c;
}
function card(t) {
  const li = document.createElement('li'),
    row = document.createElement('div'),
    when = document.createElement('p');
  when.className = 'soft';
  when.textContent = `${w('place', { page: t.page })} · ${new Date(t.created).toLocaleString(zh ? 'zh-CN' : 'en-AU')}`;
  li.append(draw(t.data));
  for (const q of t.data.x) {
    const p = document.createElement('pre');
    p.textContent = q[4];
    li.append(p);
  }
  const act = (label, on) => {
    const b = document.createElement('button');
    b.textContent = w(label);
    b.onclick = async () => {
      b.disabled = true;
      try {
        await on(b);
      } catch (e) {
        $('say').textContent = trouble(e);
      }
      b.disabled = false;
    };
    row.append(b);
  };
  const move = state => async () => {
    await ask('state', { ids: [t.id], state });
    li.remove();
    summary();
  };
  if (tab !== 'shown') act('yes', move('shown'));
  if (tab !== 'hidden') act('no', move('hidden'));
  else {
    let sure = false;
    act('del', async b => {
      if (!sure) {
        sure = true;
        b.textContent = w('sure');
        return;
      }
      await ask('delete', { ids: [t.id] });
      li.remove();
      summary();
    });
  }
  li.append(when, row);
  li.dataset.id = t.id;
  return li;
}
async function summary() {
  const s = await ask('summary');
  $('sum').textContent = w('sum', { pages: s.pages, ...s.count });
  $('review').checked = s.review === '1';
  $('open').checked = s.open === '1';
}
async function show(more = false) {
  labels();
  $('say').textContent = '';
  try {
    if (!more) {
      last = null;
      $('list').replaceChildren();
      await summary();
    }
    const { traces } = await ask(`traces?state=${tab}${last ? '&before=' + last : ''}`);
    $('list').append(...traces.map(card));
    last = traces.at(-1)?.created ?? last;
    $('more').hidden = traces.length < 24;
    $('all').hidden = tab !== 'waiting' || !$('list').children.length;
    if (!$('list').children.length) $('say').textContent = w('none');
  } catch (e) {
    if (e.status === 401 || e.status === 429 || e.status === 503) return leave(trouble(e));
    $('say').textContent = trouble(e);
  }
}
function leave(why = '') {
  key = '';
  mem.removeItem('key');
  $('door').hidden = false;
  document.querySelector('main').hidden = true;
  $('wrong').textContent = why;
}
async function enter() {
  try {
    await ask('summary');
    mem.setItem('key', key);
    $('door').hidden = true;
    document.querySelector('main').hidden = false;
    $('wrong').textContent = $('key').value = '';
    show();
  } catch (e) {
    leave(trouble(e));
  }
}

$('door').onsubmit = e => {
  e.preventDefault();
  key = $('key').value.trim();
  enter();
};
$('lang').onclick = () => {
  zh = !zh;
  localStorage.setItem('lang', zh ? 'zh' : 'en');
  key ? show() : labels();
};
$('out').onclick = () => leave();
$('more').onclick = () => show(true);
$('allYes').onclick = async () => {
  try {
    await ask('state', { ids: [...$('list').children].slice(0, 40).map(l => l.dataset.id), state: 'shown' });
    show();
  } catch (e) {
    $('say').textContent = trouble(e);
  }
};
for (const id of ['review', 'open'])
  $(id).onchange = async e => {
    try {
      await ask('settings', { [id]: e.target.checked });
    } catch (err) {
      e.target.checked = !e.target.checked;
      $('say').textContent = trouble(err);
    }
  };
$('save').onclick = async () => {
  try {
    const all = [];
    for (let after = ''; after !== null;) {
      const p = await ask('export?after=' + encodeURIComponent(after));
      all.push(...p.traces);
      after = p.next;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ kind: 'leave-a-trace', version: 1, made: new Date().toISOString(), traces: all }, null, 1)], {
        type: 'application/json',
      }),
    );
    a.download = `traces-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    $('say').textContent = w('saved', { n: all.length });
  } catch (e) {
    $('say').textContent = trouble(e);
  }
};
$('back').onclick = () => $('file').click();
$('file').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const { traces } = JSON.parse(await f.text());
    let n = 0;
    for (let i = 0; i < traces.length; i += 40) n += (await ask('import', { traces: traces.slice(i, i + 40) })).added;
    await show();
    $('say').textContent = w('put', { n });
  } catch (err) {
    $('say').textContent = trouble(err);
  }
};
labels();
if (key) enter();
