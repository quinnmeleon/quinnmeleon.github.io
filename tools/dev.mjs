// npm start: the site and the editor on this computer. Anything saved in content/ or src/ is built again and the open pages reload.
import { mkdirSync, watch } from 'node:fs';
import path from 'node:path';
import { build } from './build.mjs';
import { LOCAL, ROOT } from './content.mjs';
import { editor } from './editor.mjs';
import { openBrowser, serve } from './serve.mjs';

const OUT = path.join(ROOT, '.local'), // apart from dist/, so that nothing made for editing can go online
  pages = new Set(), // open pages that want to hear about changes
  RELOAD = `<script>new EventSource('/__edit/changes').onmessage=()=>location.reload()</script>`;
let state = { building: false, error: '', notes: [] },
  again = false;

async function make() {
  if (state.building) {
    again = true;
    return;
  }
  state = { ...state, building: true };
  try {
    const { m } = await build({ after: RELOAD, out: OUT });
    state = { building: false, error: '', notes: m.notes };
    for (const res of pages) res.write('data: built\n\n');
  } catch (e) {
    console.error('\n' + e.message + '\n');
    state = { building: false, error: e.message, notes: [] };
  }
  if (again) {
    again = false;
    make();
  }
}
await make();
let timer;
mkdirSync(LOCAL, { recursive: true });
for (const f of ['content', 'src', 'local-only'])
  watch(path.join(ROOT, f), { recursive: true }, (_, name) => {
    if (/(^|[\\/])(\.|~|Thumbs\.db)/.test(name ?? '')) return;
    clearTimeout(timer);
    timer = setTimeout(make, 350);
  });

const url = await serve(OUT, {
  first: editor({
    status: () => state,
    listen(res) {
      pages.add(res);
      res.on('close', () => pages.delete(res));
    },
  }),
});
console.log(`\n网站 Site      ${url}\n编辑 Editor    ${url}__edit/\n\n关掉这个窗口就停止。Close this window to stop.`);
if (process.argv.includes('--open')) openBrowser(url + '__edit/');
