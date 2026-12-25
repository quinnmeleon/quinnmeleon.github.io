// Something to listen to. The word in the corner opens a small card and starts what is in it, because it was asked to; nothing ever plays by itself.
// Quinn's own tracks (content/music.json, "tracks") come first. Without any, the card holds the official player of the album, and without that a link.
// The live score has a small box of buttons beside the word. It stays while other pages are opened, can be dragged anywhere, and closing it stops the sound.
// Pressing the word again calls it back to its place. The plant comes up every time (sprout.js), and its insects walk over the box.
import { $, HERE, HTML, W as word, clamp, el, lang } from './core.js';
import { music } from './words.js';
import { playForest, muteForest, pauseForest, stopForest } from './forest.js';
const ROOM = 260; // the room to leave for the full-size player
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
/** Moves the box with the mouse or a finger, wherever on it one begins; a press that does not move is still a press on the button under it. */
function drag(panel, to) {
  let moved = false;
  panel.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary) return;
    moved = false;
    const dx = e.clientX - panel.offsetLeft,
      dy = e.clientY - panel.offsetTop,
      off = new AbortController(),
      on = { signal: off.signal, passive: true };
    // a quick hand leaves the box behind for a moment, so the whole window listens
    addEventListener(
      'pointermove',
      m => {
        if (m.pointerId !== e.pointerId || !panel.isConnected) return;
        if (!moved && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 5) return;
        moved = true;
        panel.classList.add('held');
        to(m.clientX - dx, m.clientY - dy);
      },
      on,
    );
    for (const t of ['pointerup', 'pointercancel', 'blur'])
      addEventListener(
        t,
        () => {
          off.abort();
          panel.classList.remove('held');
        },
        on,
      );
  });
  panel.addEventListener(
    'click',
    e => {
      if (!moved) return;
      moved = false;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
}
/** `grow` is the module of the plant, if there is to be one. */
export function ear(a, grow) {
  if (box) return box.live ? box.again(a) : shut();
  const back = document.activeElement,
    title = el('b'),
    by = el('span'),
    keys = el('div'),
    key = f => el('button', { type: 'button', onclick: f }),
    x = key(shut),
    out = el('a', { target: '_blank', rel: 'noopener' }),
    live = a.hasAttribute('data-live'),
    own = live || music.length > 0,
    player = !own && a.dataset.player,
    // resolved now: the word belongs to this page, and the box outlives it
    score = a.href,
    tape = a.dataset.tape && new URL(a.dataset.tape, document.baseURI).href;
  let play,
    quiet,
    next,
    status,
    playing = false,
    loading = false,
    muted = false,
    failed = false;
  let panel,
    spot = null; // where it was dragged to
  const label = () => {
    const now = $('.listen') ?? a; // the footer is a new one on every page, and in the other language
    box.setAttribute('aria-label', live ? now.dataset.title : word('listen'));
    title.textContent = live ? word('forestShortTitle') : own ? said(music[n].title) : now.dataset.title;
    by.textContent = own && !live ? said(music[n].artist) : now.dataset.by;
    x.textContent = word('close');
    out.textContent = now.dataset.open ?? '';
    if (live) {
      play.innerHTML = `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="${playing ? 'M2 1h3v10H2zM7 1h3v10H7z' : 'M2 .6 11.4 6 2 11.4z'}"/></svg>`;
      play.title = word(playing ? 'pause' : 'playSound');
      play.setAttribute('aria-label', play.title);
      x.textContent = '×';
      x.title = word('close');
      x.setAttribute('aria-label', x.title);
      play.disabled = loading;
      quiet.textContent = word(muted ? 'unmute' : 'mute');
      status.textContent = loading ? word('loadingSound') : failed ? word('lostSound') : '';
      status.hidden = !loading && !failed;
      title.hidden = loading || failed;
      return;
    }
    if (!own) return;
    play.textContent = word(sound.paused ? 'playSound' : 'pause');
    quiet.textContent = word(sound.muted ? 'unmute' : 'mute');
    next.textContent = word('nextSong');
  };
  /** Beside the word, in one line with it; or where it was dragged to. It never leaves the window. */
  function placeLive() {
    const r = ($('.listen') ?? a).getBoundingClientRect(),
      gap = 10,
      edge = 8,
      after = r.left + r.right < innerWidth, // the word is on the left, the box comes after it
      room = after ? innerWidth - edge - r.right - gap : r.left - gap - edge;
    panel.classList.remove('tight');
    if (!spot && panel.offsetWidth > room) panel.classList.add('tight');
    const w = panel.offsetWidth,
      h = panel.offsetHeight,
      [x, y] = spot ?? [after ? r.right + gap : r.left - gap - w, (r.top + r.bottom - h) / 2];
    panel.style.left = Math.round(clamp(x, edge, innerWidth - w - edge)) + 'px';
    panel.style.top = Math.round(clamp(y, edge, innerHeight - h - 4)) + 'px';
  }
  const begin = async () => {
    loading = true;
    failed = false;
    label();
    place();
    try {
      playing = await playForest(score, muted, tape);
    } catch {
      failed = true;
    } finally {
      loading = false;
      if (panel === box) {
        label();
        place();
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
      place();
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
    box.placeLive = placeLive;
    box.again = word => {
      spot = null;
      place();
      plant?.sprout(word, { box: () => box });
    };
    drag(panel, (x, y) => {
      spot = [x, y];
      place();
    });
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
    if (!live || panel.contains(document.activeElement) || document.activeElement?.matches('.listen')) shut();
  };
  document.addEventListener('keydown', box.key);
  box.tongue = new MutationObserver(label);
  box.tongue.observe(HTML, { attributes: true, attributeFilter: ['lang'] });
  // another page has another foot, with the word in another place
  let foot = $('#foot');
  box.page = new MutationObserver(() => {
    if (foot === (foot = $('#foot'))) return;
    if (live) spot ??= [panel.offsetLeft, panel.offsetTop];
    else place();
  });
  box.page.observe(document.body, { childList: true });
  box.size = () => {
    if (live) spot ??= [panel.offsetLeft, panel.offsetTop]; // it stays where it is, inside the window
    place();
  };
  addEventListener('resize', box.size);
  plant = grow;
  document.body.append(box);
  place(plant?.HEIGHT);
  const mine = box;
  plant?.sprout(a, { box: live && (() => box), done: () => box === mine && box.style.setProperty('--up', '0px') });
  if (!live) (own ? play : player ? x : out).focus({ preventScroll: true });
  if (live) void begin();
}
export function shut() {
  if (!box) return;
  if (box.live) {
    stopForest();
  } else sound?.pause();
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
