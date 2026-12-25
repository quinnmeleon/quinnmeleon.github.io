// npm run preview: builds the site exactly as it goes online and shows it.
import path from 'node:path';
import { build } from './build.mjs';
import { ROOT } from './content.mjs';
import { openBrowser, serve } from './serve.mjs';
await build();
const url = await serve(path.join(ROOT, 'dist'));
console.log(`\n网站在这里 The site is at  ${url}\n关掉这个窗口就停止。Close this window to stop.`);
if (process.argv.includes('--open')) openBrowser(url);
