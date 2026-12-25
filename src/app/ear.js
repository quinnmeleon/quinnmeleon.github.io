// Something to listen to. The word in the corner opens a small card and starts what is in it, because it was asked to; nothing ever plays by itself.
// Quinn's own tracks (content/music.json, "tracks") come first. Without any, the card holds the official player of the album, and without that a link.
// The card stays while other pages are opened, and closing it stops the sound. It opens beside the word, where a small plant comes up meanwhile (sprout.js).
import { $, HERE, HTML, W as word, el, lang } from './core.js';
import { music } from './words.js';
import { playForest, muteForest, pauseForest, stopForest } from './forest.js';
const ROOM = 260; // the card is at least this wide; the player of the album may not be narrower than 200 px
let box = null,
  plant = null,
  sound = null,
  n = 0;
const said = v => (typeof v === 'object' && v ? v[lang()] : v) ?? '';
/** Beside the word if that is at the bottom of the window. If there is no room beside it, over the plant until the plant is gone. */
function place(up = 0) {
  const r = $('.listen')?.getBoundingClientRect(),
    seen = r?.width && r.top < innerHeight && r.bottom > innerHeight - 90,
    right = seen ? (r.left + r.right) / 2 > innerWidth / 2 : box.classList.contains('right'),
    edge = right ? innerWidth - r?.left : r?.right,
    beside = seen ? Math.max(edge + 16, edge - r.width / 2 + 40) : 0,
    fits = innerWidth - beside - 16 >= ROOM;
  box.classList.toggle('right', right);
  box.style.setProperty('--beside', (fits ? beside : 0) + 'px');
  box.style.setProperty('--up', (seen && !fits && up && innerHeight - r.top + up + 300 < innerHeight ? innerHeight - r.top + up : 0) + 'px');
}
/** `grow` is the module of the plant, if there is to be one. */
export function ear(a, grow) {
  if (box) return shut();
  const back = document.activeElement,
    title = el('b'),
    by = el('span'),
    keys = el('div'),
    key = f => el('button', { type: 'button', onclick: f }),
    x = key(shut),
    out = el('a', { target: '_blank', rel: 'noopener' }),
    live = a.hasAttribute('data-live'),
    own = live || music.length > 0,
    player = !own && a.dataset.player;
  let play,
    quiet,
    next,
    status,
    playing = false,
    loading = false,
    muted = false,
    failed = false;
  let panel;
  const label = () => {
    const now = $('.listen') ?? a; // the footer is a new one on every page, and in the other language
    box.setAttribute('aria-label', word('listen'));
    title.textContent = own && !live ? said(music[n].title) : now.dataset.title;
    by.textContent = own && !live ? said(music[n].artist) : now.dataset.by;
    x.textContent = word('close');
    out.textContent = now.dataset.open ?? '';
    if (live) {
      play.textContent = word(playing ? 'pause' : 'playSound');
      play.disabled = loading;
      quiet.textContent = word(muted ? 'unmute' : 'mute');
      status.textContent = loading ? word('loadingSound') : failed ? word('lostSound') : '';
      status.hidden = !loading && !failed;
      return;
    }
    if (!own) return;
    play.textContent = word(sound.paused ? 'playSound' : 'pause');
    quiet.textContent = word(sound.muted ? 'unmute' : 'mute');
    next.textContent = word('nextSong');
  };
  const begin = async () => {
    loading = true;
    failed = false;
    label();
    try {
      playing = await playForest(a.href, muted);
    } catch {
      failed = true;
    } finally {
      loading = false;
      if (panel === box) {
        label();
        if (document.activeElement === document.body) {
          play.focus({ preventScroll: true });
        }
      }
    }
  };
  if (live) {
    play = key(() => {
      if (!playing) return begin();
      pauseForest();
      playing = false;
      label();
    });
    quiet = key(() => {
      muted = !muted;
      if (playing) muteForest(muted);
      label();
    });
    status = el('span');
    status.setAttribute('role', 'status');
    keys.append(play, quiet);
  } else if (own) {
    sound ??= new Audio();
    const put = () => {
      sound.src = new URL(music[n].src, HERE).href;
      sound.play().catch(() => {});
      label();
    };
    play = key(() => (sound.paused ? sound.play().catch(() => {}) : sound.pause()));
    quiet = key(() => ((sound.muted = !sound.muted), label()));
    next = key(() => ((n = (n + 1) % music.length), put()));
    sound.onplay = sound.onpause = () => box && label();
    sound.onended = () => (n + 1 < music.length ? (n++, put()) : ((n = 0), label()));
    keys.append(play, quiet, ...(music.length > 1 ? [next] : []));
    queueMicrotask(put);
  } else if (a.hasAttribute('href')) {
    out.href = a.href;
    keys.append(out);
  }
  x.className = 'x';
  keys.append(x);
  box = panel = el('aside', { className: 'ear' });
  box.live = live;
  if (player) {
    box.classList.add('plays');
    box.append(
      el('iframe', {
        src: player,
        title: a.dataset.title,
        allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
        referrerPolicy: 'strict-origin-when-cross-origin',
      }),
    );
  }
  box.append(title, by, ...(status ? [status] : []), keys);
  label();
  box.back = back;
  box.key = e => {
    if (e.key === 'Escape' && !$('dialog[open]')) shut();
  };
  document.addEventListener('keydown', box.key);
  box.tongue = new MutationObserver(label);
  box.tongue.observe(HTML, { attributes: true, attributeFilter: ['lang'] });
  // another page has another foot, with the word in another place
  let foot = $('#foot');
  box.page = new MutationObserver(() => {
    if (foot === (foot = $('#foot'))) return;
    place();
  });
  box.page.observe(document.body, { childList: true });
  box.size = () => place();
  addEventListener('resize', box.size);
  plant = grow;
  place(plant?.HEIGHT);
  document.body.append(box);
  const mine = box;
  plant?.sprout(a, () => box === mine && box.style.setProperty('--up', '0px'));
  (live ? x : own ? play : player ? x : out).focus({ preventScroll: true });
  if (live) void begin();
}
export function shut() {
  if (!box) return;
  if (box.live) stopForest();
  else sound?.pause();
  document.removeEventListener('keydown', box.key);
  removeEventListener('resize', box.size);
  box.tongue.disconnect();
  box.page.disconnect();
  box.remove();
  plant?.back();
  const b = box.back;
  box = null;
  (b?.isConnected ? b : $('.listen'))?.focus({ preventScroll: true });
}
