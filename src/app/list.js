// The index: list or pictures, tags, and the picture that belongs to the row under the pointer.
import { $, $$ } from './core.js';
import roots from './roots.js';
let last = 'list'; // the index opens as a list; pictures stay chosen only until the site is opened again
export default function list(root, how) {
  const ix = $('.ix', root),
    peek = $('.ix-peek', root),
    views = $$('.ix-view button', root),
    tags = $$('.ix-tags button', root);
  let now = null;
  const show = a => {
    if (!a || a === now) return;
    now?.classList.remove('now');
    now = a;
    a.classList.add('now');
    const im = $('img', a);
    peek.srcset = im.srcset;
    peek.sizes = '29vw';
    peek.src = im.src;
  };
  const view = v => {
    ix.dataset.view = last = v;
    peek.hidden = v !== 'list';
    views.forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v));
  };
  views.forEach(b => b.addEventListener('click', () => view(b.dataset.view)));
  view(last);
  show($('li a', ix));
  tags.forEach(b =>
    b.addEventListener('click', () => {
      tags.forEach(o => o.setAttribute('aria-pressed', o === b));
      for (const a of $$('li a', ix)) a.parentElement.hidden = b.dataset.tag && !a.dataset.tags.split(' ').includes(b.dataset.tag);
      for (const u of $$('ul', ix)) {
        u.hidden = !u.querySelector('li:not([hidden])');
        if (u.previousElementSibling?.tagName === 'H3') u.previousElementSibling.hidden = u.hidden;
      }
      for (const s of $$('section', ix)) s.hidden = !s.querySelector('li:not([hidden])');
      show($('li:not([hidden]) a', ix));
    }),
  );
  const over = e => show(e.target.closest?.('li a'));
  ix.addEventListener('pointerover', over);
  ix.addEventListener('focusin', over);
  return roots(root, how);
}
