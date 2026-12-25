// setup.bat, or: node setup.mjs
// Puts the service online in Quinn's own Cloudflare account, on the free plan. It can be run again at any time: what exists is kept.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)),
  SETTINGS = path.join(HERE, 'wrangler.jsonc'),
  TRACE = path.join(HERE, '..', 'content', 'trace.json'),
  WRANGLER = process.env.WRANGLER_JS ?? path.join(HERE, 'node_modules', 'wrangler', 'bin', 'wrangler.js'),
  NAME = 'leave-a-trace';
const say = t => console.log('\n' + t);
const stop = t => {
  say('✗ ' + t);
  process.exit(1);
};
/** Runs wrangler. Without `read` it talks to the person directly, so that it can ask its own questions. */
function wrangler(args, { read = false, input, env = {} } = {}) {
  const r = spawnSync(process.execPath, [WRANGLER, ...args], {
    cwd: HERE,
    encoding: 'utf8',
    input,
    env: { ...process.env, ...env },
    stdio: read ? ['ignore', 'pipe', 'pipe'] : input === undefined ? 'inherit' : ['pipe', 'inherit', 'inherit'],
  });
  return { ok: r.status === 0, text: r.stdout ?? '' };
}
const list = () => {
  const { ok, text } = wrangler(['d1', 'list', '--json'], { read: true });
  if (!ok) return null;
  return JSON.parse(text.slice(text.indexOf('['))).find(d => d.name === NAME)?.uuid ?? '';
};

if (!existsSync(WRANGLER)) stop('先运行 npm ci。Run npm ci first.');

say('1/4  登录 Cloudflare。浏览器会打开，用自己的账号登录并点“允许”。Sign in to Cloudflare in the browser.');
let id = list();
if (id === null) {
  if (!wrangler(['login']).ok) stop('没有登录成功，再运行一次。Not signed in. Run this again.');
  id = list();
}
if (id === null) stop('读不到 Cloudflare 账号。Could not read the Cloudflare account.');

say('2/4  数据库。The database.');
if (!id) {
  wrangler(['d1', 'create', NAME], { read: true });
  id = list();
}
if (!id) stop('数据库没有建好。The database was not created.');
const settings = await readFile(SETTINGS, 'utf8');
await writeFile(SETTINGS, settings.replace(/("database_id":\s*")[^"]*"/, `$1${id}"`));
console.log('✓ ' + id);

say('3/4  上线。第一次会请你取一个 workers.dev 的名字，写 quinnmeleon 就好。Going online. The first time it asks for a workers.dev name.');
const folder = await mkdtemp(path.join(tmpdir(), 'trace-')),
  report = path.join(folder, 'out.ndjson');
if (!wrangler(['d1', 'migrations', 'apply', NAME, '--remote']).ok) stop('数据库没有准备好。The database is not ready.');
if (!wrangler(['deploy'], { env: { WRANGLER_OUTPUT_FILE_PATH: report } }).ok) stop('没有上线。Not deployed.');
const url = (await readFile(report, 'utf8').catch(() => ''))
  .split('\n')
  .filter(Boolean)
  .map(l => JSON.parse(l))
  .findLast(l => l.type === 'deploy')
  ?.targets?.find(t => /^https:\/\/\S+\.workers\.dev$/.test(t));
await rm(folder, { recursive: true, force: true });

say('4/4  审核密钥。The moderation key.');
const secrets = wrangler(['secret', 'list'], { read: true });
let key = '';
if (secrets.ok && secrets.text.includes('ADMIN_KEY')) console.log('✓ 已经有了，不改。It is already set.');
else {
  key = randomBytes(24).toString('base64url');
  if (!wrangler(['secret', 'put', 'ADMIN_KEY'], { input: key + '\n' }).ok) stop('密钥没有设好，再运行一次。The key was not set. Run this again.');
}
if (!url)
  stop('上线了，但没读到地址。把上面的 https://….workers.dev 填到编辑页“网站 → 留言后台的地址”。Online; copy the address above into the editor.');
const trace = JSON.parse(await readFile(TRACE, 'utf8'));
await writeFile(TRACE, JSON.stringify({ ...trace, enabled: true, endpoint: url }, null, 2) + '\n');
say(`✓ 好了 Done

  后台 Service     ${url}
  审核 Moderation  ${url}/admin${
    key &&
    `
  密钥 Key         ${key}

  现在就把密钥存进密码管理器，它只显示这一次，不要发给任何人。
  Save the key in a password manager now. It is shown only once.`
  }

  最后双击 publish.bat，网站就会用上它。Open publish.bat to use it on the site.`);
