// Something to listen to. The word in the corner opens a small card and starts what is in it, because it was asked to; nothing ever plays by itself.
// Quinn's own tracks (content/music.json, "tracks") come first. Without any, the card holds the official player of the album, and without that a link.
// The live score stays open across navigation. Its controls can fold away while the score plays.
import { $, HERE, HTML, W as word, el, lang } from './core.js';
import { music } from './words.js';
import { playForest, muteForest, pauseForest, stopForest } from './forest.js';
const ROOM = 260; // the room to leave for the full-size player
const FOLD_DELAY = 5000;

let box = null,
  plant = null,
  sound = null,
  n = 0;
const said = v => (typeof v === 'object' && v ? v[lang()] : v) ?? '';
/** Beside the word if that is at the bottom of the window. If there is no room beside it, over the plant until the plant is gone. */
function place(up = 0) {
  if (box.live) return box.placeLive();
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
  if (box) return box.live ? box.togglePanel() : shut();
  const back = document.activeElement,
    title = el('b'),
    by = el('span'),
    keys = el('div'),
    key = f => el('button', { type: 'button', onclick: f }),
    x = key(() => (live ? showPanel(false, true) : shut())),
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
    failed = false,
    showing = true;
  let panel, foldTimer, hovering = false;
  const label = () => {
    const now = $('.listen') ?? a; // the footer is a new one on every page, and in the other language
    box.setAttribute('aria-label', live ? now.dataset.title : word('listen'));
    title.textContent = live ? word('forestShortTitle') : own ? said(music[n].title) : now.dataset.title;
    by.textContent = own && !live ? said(music[n].artist) : now.dataset.by;
    x.textContent = word('close');
    out.textContent = now.dataset.open ?? '';
    if (live) {
      now.setAttribute('aria-controls', panel.id);
      now.setAttribute('aria-expanded', String(showing));
      play.textContent = playing ? 'Ⅱ' : '▶';
      play.title = word(playing ? 'pause' : 'playSound');
      play.setAttribute('aria-label', play.title);
      x.textContent = '×';
      x.title = word('close');
      x.setAttribute('aria-label', x.title);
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
  function armFold() {
    clearTimeout(foldTimer);
    if (!live || !showing || !playing || hovering) return;
    foldTimer = setTimeout(() => {
      if (box === panel && !panel.querySelector(':focus-visible')) showPanel(false);
    }, FOLD_DELAY);
  }
  function showPanel(value, focus = false) {
    showing = value;
    panel.hidden = !value;
    if (!value) hovering = false;
    label();
    if (value) place();
    if (focus) ($('.listen') ?? a).focus({ preventScroll: true });
    armFold();
  }
  function placeLive() {
    if (!showing) return;
    const r = ($('.listen') ?? a).getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= innerHeight || !r.width) {
      showPanel(false);
      return;
    }
    const gap = 8, edge = 10, w = panel.offsetWidth;
    const left = (r.left + r.right) / 2 > innerWidth / 2 ? r.right - w : r.left;
    panel.style.setProperty('--listen-left', Math.max(edge, Math.min(innerWidth - w - edge, left)) + 'px');
    panel.style.setProperty('--listen-bottom', Math.max(gap, innerHeight - r.top + gap) + 'px');
  }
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
        place();
        armFold();
      }
    }
  };
  if (live) {
    play = key(() => {
      if (!playing) return begin();
      pauseForest();
      playing = false;
      label();
      armFold();
    });
    quiet = key(() => {
      muted = !muted;
      if (playing) muteForest(muted);
      label();
      armFold();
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
  if (live) {
    box.classList.add('live');
    box.id = 'site-listening';
    box.togglePanel = () => showPanel(!showing);
    box.placeLive = placeLive;
    panel.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse') return;
      hovering = true;
      armFold();
    });
    panel.addEventListener('pointerleave', () => {
      hovering = false;
      armFold();
    });
    panel.addEventListener('focusout', () => queueMicrotask(armFold));
    box.clearFold = () => clearTimeout(foldTimer);
  }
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
  box.append(title, ...(live ? [status, keys] : [by, keys]));
  label();
  box.back = back;
  box.key = e => {
    if (e.key !== 'Escape' || $('dialog[open]')) return;
    if (live) {
      if (showing) showPanel(false, panel.contains(document.activeElement));
    } else shut();
  };
  document.addEventListener('keydown', box.key);
  box.tongue = new MutationObserver(label);
  box.tongue.observe(HTML, { attributes: true, attributeFilter: ['lang'] });
  // another page has another foot, with the word in another place
  let foot = $('#foot');
  box.page = new MutationObserver(() => {
    if (foot === (foot = $('#foot'))) return;
    if (live) showPanel(false);
    else place();
  });
  box.page.observe(document.body, { childList: true });
  box.size = () => place();
  addEventListener('resize', box.size);
  if (live) addEventListener('scroll', box.size, { passive: true });
  plant = grow;
  document.body.append(box);
  place(plant?.HEIGHT);
  const mine = box;
  plant?.sprout(a, () => box === mine && box.style.setProperty('--up', '0px'));
  if (!live) (own ? play : player ? x : out).focus({ preventScroll: true });
  if (live) void begin();
}
export function shut() {
  if (!box) return;
  if (box.live) {
    box.clearFold();
    stopForest();
  } else sound?.pause();
  document.removeEventListener('keydown', box.key);
  removeEventListener('resize', box.size);
  removeEventListener('scroll', box.size);
  box.tongue.disconnect();
  box.page.disconnect();
  box.remove();
  plant?.back();
  const b = box.back;
  box = null;
  (b?.isConnected ? b : $('.listen'))?.focus({ preventScroll: true });
}
