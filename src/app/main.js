// The shell. Every page is complete HTML from the server; this file moves between them without a full reload, and wakes up the part of the site
// that belongs to each page. If anything here fails, links still work as links.
import { unlockForestAudio } from './forest.js';
import { $, $$, HERE, HTML, W as word, calm, el, store } from './core.js';
import list from './list.js';
import { change as reskin, touch } from './skin.js';
import { zoom } from './zoom.js';

// The preview has one address only, so the place in the site is kept after the #: "#en--works--canal", "#zh--about", "#en" for the first page.
const PREVIEW = 'preview' in HTML.dataset,
  NAME = /^#(en|zh)(?:--(.+))?$/;
const PART = {
  home: () => import('./drum.js'),
  category: () => import('./threads.js'),
  index: () => ({ default: list }),
  sketchbook: () => import('./book.js'),
  about: () => import('./about.js'),
};
let part = null,
  undo = null,
  turn = 0,
  change = null, // the short change from one page to the next, while it is running
  path = '',
  at = 0;

const pathOf = u => {
  if (PREVIEW) {
    const [, l, rest] = NAME.exec(u.hash) ?? [];
    return (l === 'zh' ? 'zh/' : '') + (rest ? rest.replaceAll('--', '/') + '/' : '');
  }
  return decodeURI(u.pathname)
    .slice(HERE.pathname.length)
    .replace(/index\.html$/, '');
};
const inside = u =>
  PREVIEW
    ? u.origin === location.origin && u.pathname === location.pathname && NAME.test(u.hash)
    : u.origin === HERE.origin && u.pathname.startsWith(HERE.pathname) && !/\.(?!html$)\w+$/.test(u.pathname);

const cache = new Map();
function page(p, url) {
  if (cache.has(p)) return cache.get(p);
  let got;
  if (PREVIEW) {
    const zh = p.startsWith('zh/') || p === 'zh';
    got = (zh ? import('./pages-zh.js') : import('./pages-en.js')).then(m => m.default[zh ? p.slice(3) : p] ?? Promise.reject(Error('No page ' + p)));
  } else
    got = fetch(url).then(async r => {
      if (!r.ok) throw Error(r.status);
      const d = new DOMParser().parseFromString(await r.text(), 'text/html'),
        h = q => d.querySelector(q).outerHTML;
      return { title: d.title, lang: d.documentElement.lang, header: h('#top'), main: h('#main'), footer: h('#foot') };
    });
  cache.set(p, got);
  got.catch(() => cache.delete(p));
  return got;
}
const make = html => {
  const t = document.createElement('template');
  t.innerHTML = html;
  return t.content.firstElementChild;
};

async function wake(root, how = {}) {
  const me = ++turn;
  undo?.();
  undo = null;
  const old = part;
  part = null;
  try {
    old?.leave?.();
  } catch (e) {
    console.error(e);
  }
  reskin();
  undo = zoom(root);
  const get = PART[root.dataset.page];
  if (root.dataset.page === 'work') {
    $('.let-out', root)?.addEventListener('click', async () => (await import('./chameleon.js')).default(JSON.parse($('.data', root).textContent)));
    // The text beside the pictures stays in view. When it is longer than the window, it first moves along until its end can be read.
    const side = $('.wk-side', root),
      tall = () => {
        if (!side.isConnected) return removeEventListener('resize', tall);
        side.style.setProperty(
          '--tall',
          `${Math.max(0, parseFloat(getComputedStyle(side.parentNode).paddingTop) + side.offsetHeight + 20 - innerHeight)}px`,
        );
      };
    if (side) {
      new ResizeObserver(tall).observe(side);
      addEventListener('resize', tall);
    }
    // a film of this site: the browser's own player, in the size that suits the screen; the still stays until there is a picture
    for (const f of $$('.film[data-file]', root)) {
      const still = $('.film-go', f);
      still.addEventListener('click', e => {
        e.preventDefault();
        const { file, small, captions } = f.dataset,
          film = el('video', {
            src: small && innerWidth < 760 ? small : file,
            poster: $('img', still)?.currentSrc ?? '',
            controls: true,
            playsInline: true,
            ariaLabel: still.getAttribute('aria-label'),
          });
        film.setAttribute('controlslist', 'nodownload');
        if (captions) film.append(el('track', { kind: 'captions', srclang: HTML.lang.slice(0, 2), src: captions, default: true }));
        film.addEventListener('contextmenu', ev => ev.preventDefault());
        film.addEventListener('play', () => $$('video').forEach(o => o !== film && o.pause()));
        film.addEventListener('error', () => {
          $('b', still).textContent = word('lostFilm');
          f.replaceChildren(still);
        });
        f.replaceChildren(film);
        film.play().catch(() => {});
        film.focus({ preventScroll: true });
      });
    }
    for (const f of $$('.film[data-embed]', root))
      $('.film-go', f).addEventListener('click', e => {
        e.preventDefault();
        const frame = el('iframe', {
          src: f.dataset.embed,
          allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture',
          allowFullscreen: true,
          title: $('.film-go', f).getAttribute('aria-label'),
        });
        // On a narrow screen the player would cut its picture and hide its buttons. It is made wider and shown smaller.
        // The still stays until the player is there.
        const still = $('.film-go', f),
          fit = () => {
            const k = Math.min(1, f.clientWidth / 640);
            frame.style.cssText = k < 1 ? `width:${f.clientWidth / k}px;height:${f.clientHeight / k}px;transform:scale(${k})` : '';
          };
        still.classList.add('soon');
        $('b', still).textContent = word('loading');
        frame.addEventListener('load', () => setTimeout(() => f.replaceChildren(...[...f.children].filter(c => c !== still)), 500), { once: true });
        f.append(frame);
        new ResizeObserver(fit).observe(f);
        frame.focus({ preventScroll: true });
      });
  }
  // a picture may have failed before this file was running
  for (const im of $$('img[src]', root)) if (im.complete && im.currentSrc && !im.naturalWidth) im.dispatchEvent(new Event('error'));
  if (!get) return;
  try {
    const m = await Promise.resolve(get()).catch(e => {
      window.__anew?.(); // the site may have been updated since this page was opened
      throw e;
    });
    const p = await m.default(root, { ...how, open, go });
    if (me !== turn) p?.leave?.();
    else part = p;
  } catch (e) {
    console.error(e);
    if (me === turn) {
      root.classList.remove('pull');
      $$('.w', root).forEach(w => w.classList.add('in'));
      if (['home', 'sketchbook'].includes(root.dataset.page)) root.classList.add('still');
    }
  }
}

/** Shows at once which word was pressed, and that something is coming when a page takes its time. */
let slow = 0,
  waking = null; // the page that is being brought to life
function going(u) {
  for (const a of $$('#top a')) a.classList.toggle('going', !!u && a.href === u.href);
  clearTimeout(slow);
  if (u) slow = setTimeout(() => HTML.classList.add('waiting'), 260);
  else HTML.classList.remove('waiting');
}

async function go(url, { push = true, y = 0, flight = null, back = false, keep = false, from = null } = {}) {
  const u = new URL(url, document.baseURI),
    p = pathOf(u),
    anchor = !PREVIEW && u.hash ? u.hash.slice(1) : '',
    me = ++at;
  let got;
  going(u);
  try {
    got = await page(p, u);
  } catch (e) {
    if (PREVIEW) {
      going(null);
      console.error(e);
      return;
    }
    location.href = u.href;
    return;
  }
  if (me !== at) return;
  going(null);
  if (push) {
    history.replaceState({ ...history.state, y: scrollY }, '');
    history.pushState({ y: 0 }, '', u);
  }
  path = p;
  const swap = () => {
    const root = make(got.main);
    HTML.lang = got.lang;
    document.title = got.title;
    const head = make(got.header),
      now = $('#top');
    $('.mark', now).href = $('.mark', head).getAttribute('href');
    $('nav', now).replaceWith($('nav', head));
    $('#foot').replaceWith(make(got.footer));
    $('#main').replaceWith(root);
    $('.skip').textContent = word('skip');
    const to = keep ? y / Math.max(1, HTML.scrollHeight - innerHeight || 1) : 0;
    void to;
    waking = wake(root, { flight, back, y });
    scrollTo({ top: y, behavior: 'instant' });
    const goal = anchor && document.getElementById(anchor);
    if (goal) goal.scrollIntoView();
    else if (!back && !keep) (($('h1', root) ?? root).setAttribute('tabindex', '-1'), ($('h1', root) ?? root).focus({ preventScroll: true }));
    if (from) {
      const im = $('.wk-pics img', root);
      if (im) {
        im.style.viewTransitionName = 'picture';
        from.style.viewTransitionName = '';
        im.loading = 'eager';
        return im.decode?.().catch(() => {});
      }
    }
  };
  if (document.startViewTransition && !calm && !flight && !document.hidden) {
    if (from) from.style.viewTransitionName = 'picture';
    const v = (change = document.startViewTransition(() => Promise.race([swap(), new Promise(r => setTimeout(r, 260))])));
    v.finished
      .catch(() => {})
      .finally(() => {
        if (change === v) change = null;
        const im = $('.wk-pics img');
        if (im) im.style.viewTransitionName = '';
      });
    v.ready.catch(() => {});
    await v.updateCallbackDone.catch(e => console.error(e));
  } else swap();
}
/** Opens a page from the drum: the thing that was clicked flies to its place on the next page. */
const open = (href, flight) => {
  // a finger's click comes after it is lifted; by then the next page may be here, and the click would open whatever lies under the finger
  const late = e => (e.preventDefault(), e.stopPropagation());
  addEventListener('click', late, { capture: true, once: true });
  setTimeout(() => removeEventListener('click', late, true), 450);
  return go(href, { flight });
};

// Somebody who presses while a page is still changing means what they see on the new page.
let early = false;
document.addEventListener(
  'pointerdown',
  () => {
    early = !!change;
    change?.skipTransition();
  },
  true,
);
document.addEventListener(
  'click',
  e => {
    if (early && e.target === HTML) document.elementFromPoint(e.clientX, e.clientY)?.click?.();
    early = false;
  },
  true,
);

// what “Listen” needs is here before it is pressed
const bring = () => Promise.all([import('./ear.js'), calm || import('./sprout.js')]).catch(() => {});
document.addEventListener('pointerover', e => e.target.closest?.('.listen') && bring(), { passive: true });

document.addEventListener('click', e => {
  const a = e.target.closest?.('a');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (a.classList.contains('listen')) {
    e.preventDefault();
    if (a.hasAttribute('data-live') && !$('.ear'))
      unlockForestAudio(a.dataset.tape && new URL(a.dataset.tape, document.baseURI).href).catch(() => {});
    Promise.all([import('./ear.js'), calm ? null : import('./sprout.js').catch(() => null)])
      .then(([m, plant]) => m.ear(a, plant))
      .catch(() => {
        window.open(a.href, '_blank', 'noopener');
      });
    return;
  }
  if (a.target || a.hasAttribute('download')) return;
  const raw = a.getAttribute('href') ?? '';
  if (raw.startsWith('#') && !(PREVIEW && NAME.test(raw))) {
    const t = document.getElementById(raw.slice(1));
    e.preventDefault();
    if (t) {
      t.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
    }
    return;
  }
  const u = new URL(a.href);
  if (!inside(u)) return;
  e.preventDefault();
  if (a.dataset.lang) store.set('lang', a.dataset.lang);
  if (pathOf(u) === path && (PREVIEW || !u.hash)) {
    scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    return;
  }
  const pic = a.closest('.w,.more,.ix li') && $('img', a),
    seen = pic && pic.getBoundingClientRect();
  go(u, { keep: !!a.dataset.lang, y: a.dataset.lang ? scrollY : 0, from: pic && seen.width > 20 && pathOf(u).includes('works/') ? pic : null });
});
addEventListener('popstate', e => {
  const u = new URL(location.href),
    p = pathOf(u);
  if (p === path) return;
  go(u, { push: false, back: true, y: e.state?.y ?? 0 });
});
history.scrollRestoration = 'manual';
let mark = 0;
addEventListener(
  'scroll',
  () => {
    clearTimeout(mark);
    mark = setTimeout(() => history.replaceState({ ...history.state, y: scrollY }, ''), 140);
  },
  { passive: true },
);
// the next page is fetched when a link is about to be used
const warm = e => {
  const a = e.target.closest?.('a[href]');
  if (!a || a.target || PREVIEW) return;
  const u = new URL(a.href, document.baseURI);
  if (inside(u) && !navigator.connection?.saveData) page(pathOf(u), u).catch(() => {});
};
document.addEventListener('pointerover', warm, { passive: true });
document.addEventListener('touchstart', warm, { passive: true });
// A hand often moves a little while it presses. The browser would take that for dragging the word away and no click would follow.
document.addEventListener('dragstart', e => {
  if (e.target.closest?.('a,img')) e.preventDefault();
});
let pressed = null;
document.addEventListener('pointerdown', e => (pressed = e.button ? null : (e.target.closest?.('#top a') ?? null)), true);
document.addEventListener(
  'pointerup',
  e => {
    const a = pressed;
    pressed = null;
    if (!a?.isConnected || e.target.closest?.('#top a') === a) return; // its own click is on the way
    const b = a.getBoundingClientRect();
    if (e.clientX > b.left - 18 && e.clientX < b.right + 18 && e.clientY < b.bottom + 26) a.click();
  },
  true,
);
// previous and next work
document.addEventListener('keydown', e => {
  if (e.target.closest?.('input,textarea,dialog,select') || e.altKey || e.metaKey || e.ctrlKey) return;
  const r = { ArrowLeft: 'prev', ArrowRight: 'next' }[e.key];
  if (r && !$('dialog[open]')) $(`.step a[rel=${r}]`)?.click();
});
// the skin of the animal and of the name changes with everything the pointer touches; canvases say themselves what is under it
document.addEventListener('pointerover', e => {
  if (e.pointerType === 'mouse' && e.target.tagName !== 'CANVAS') touch(e.target.closest?.('a[href],button:not([disabled]),summary') ?? null);
});
document.addEventListener('keen', e => touch(e.detail));
// a picture that does not arrive is asked for once more, then says so
document.addEventListener(
  'error',
  e => {
    const im = e.target;
    if (im.tagName !== 'IMG' || im.closest('.zoom')) return;
    if (!im.dataset.again) {
      im.dataset.again = '1';
      const { src, srcset } = im;
      setTimeout(() => {
        im.removeAttribute('srcset');
        im.src = src + (src.includes('?') ? '&' : '?') + 'again';
        im.dataset.set = srcset;
      }, 1200);
      return;
    }
    const box = el('span', { className: 'lost' }, el('span', { textContent: word('lost') })),
      b = el('span', { role: 'button', tabIndex: 0, textContent: word('retry'), className: 'u' }),
      again = ev => {
        ev.preventDefault();
        ev.stopPropagation();
        const n = im.cloneNode();
        delete n.dataset.again;
        n.src = im.src.replace(/[?&]again.*/, '') + '?t=' + Date.now();
        box.replaceWith(n);
      };
    b.addEventListener('click', again);
    b.addEventListener('keydown', ev => ev.key === 'Enter' && again(ev));
    box.style.setProperty('--r', im.getAttribute('width') / im.getAttribute('height') || 1.4);
    box.append(b);
    im.replaceWith(box);
  },
  true,
);

// the addresses in the head are written in full, because the page they were written for changes
for (const l of $$('link[rel~=icon],link[rel=manifest],link[rel=apple-touch-icon]', document.head)) l.href = String(l.href);

// a page that came in place of an outdated one (see anew() in tools/pages.mjs) gets its plain address back, and the outdated copy is replaced
if (new URLSearchParams(location.search).has('fresh')) {
  const u = new URL(location.href);
  u.searchParams.delete('fresh');
  history.replaceState(history.state, '', u);
  fetch(u, { cache: 'reload' }).catch(() => {});
}

// start
const opening = HTML.classList.contains('opening');
let begun;
if (PREVIEW) {
  path = pathOf(new URL(location.href));
  if (path && path !== '') {
    const p = path;
    path = null;
    begun = go(location.href, { push: false, y: history.state?.y ?? 0 }).then(() => {
      path = p;
      return waking;
    });
  } else begun = wake($('#main'));
} else {
  path = pathOf(new URL(location.href));
  if (path === '' && store.get('lang') === 'zh' && !document.referrer.startsWith(HERE.href)) location.replace(new URL('zh/', HERE));
  begun = wake($('#main'), { back: !!history.state?.y, y: history.state?.y });
  if (history.state?.y) scrollTo({ top: history.state.y, behavior: 'instant' });
}
if (opening) import('./arrive.js').then(m => m.default(begun)).catch(() => HTML.classList.remove('opening'));
// the pages behind the words at the top are fetched as soon as this one is there
begun.finally(() =>
  setTimeout(() => {
    if (PREVIEW) page(path.startsWith('zh') ? 'zh/' : '', location.href).catch(() => {});
    else if (!navigator.connection?.saveData) for (const a of $$('#top nav a')) page(pathOf(new URL(a.href)), a.href).catch(() => {});
  }, 400),
);
if (!navigator.connection?.saveData) setTimeout(bring, 3000);
clearTimeout(window.__late);
HTML.classList.add('js');
HTML.dataset.ready = '1';
if (matchMedia('(hover:hover) and (pointer:fine)').matches && !calm)
  for (const f of ['pet', 'crack']) import(`./${f}.js`).then(m => m.default()).catch(() => {});
if (!calm && !navigator.connection?.saveData) setTimeout(() => import('./visit.js').then(m => m.default()).catch(() => {}), 5000);
globalThis.__part = () => part;
