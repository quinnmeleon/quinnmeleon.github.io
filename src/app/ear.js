// Something to listen to. The word in the corner opens a small card and starts what is in it, because it was asked to; nothing ever plays by itself.
// Quinn's own tracks (content/music.json, "tracks") come first. Without any, the card holds the official player of the album, and without that a link.
// The card stays while other pages are opened, and closing it stops the sound.
import { $, HERE, HTML, W as word, el, lang } from './core.js';
import { music } from './words.js';
import { playForest, muteForest, pauseForest, stopForest } from './forest.js';
let box = null,
  sound = null,
  n = 0;
const said = v => (typeof v === 'object' && v ? v[lang()] : v) ?? '';
export function ear(a) {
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
  let play, quiet, next, status, playing = false, loading = false, muted = false, failed = false;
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
    next.textContent = word('next1');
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
  // the card opens on the side where the word is
  box.classList.toggle('right', a.getBoundingClientRect().left > innerWidth / 2);
  document.body.append(box);
  (live ? x : own ? play : player ? x : out).focus({ preventScroll: true });
  if (live) void begin();
}
export function shut() {
  if (!box) return;
  if (box.live) stopForest();
  else sound?.pause();
  document.removeEventListener('keydown', box.key);
  box.tongue.disconnect();
  box.remove();
  const b = box.back;
  box = null;
  (b?.isConnected ? b : $('.listen'))?.focus({ preventScroll: true });
}
