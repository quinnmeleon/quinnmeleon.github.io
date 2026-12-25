// The moderation page draws traces with the same code as the website. This copies that file next to it before every start and deploy.
import { copyFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
await copyFile(join(here, '../src/app/trace-data.js'), join(here, 'public/trace-data.js'));
