// Starts the service on this computer with an empty database and goes through everything it should and should not do.
// npm test
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack } from '../../src/app/trace-data.js';

const here = join(dirname(fileURLToPath(import.meta.url)), '..'),
  data = await mkdtemp(join(tmpdir(), 'traces-')),
  PORT = 8899,
  URL_ = `http://127.0.0.1:${PORT}`,
  KEY = 'only-for-this-test-0123456789',
  SITE = 'https://site.example';
const wrangler = join(here, 'node_modules/wrangler/bin/wrangler.js');
const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' };
spawnSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'leave-a-trace', '--local', '--persist-to', data], {
  cwd: here,
  env,
  stdio: 'ignore',
});
const dev = spawn(
  process.execPath,
  [wrangler, 'dev', '--local', '--port', PORT, '--persist-to', data, '--var', `ADMIN_KEY:${KEY}`, '--var', `ALLOWED_ORIGINS:${SITE}`],
  { cwd: here, env },
);
let log = '';
dev.stdout.on('data', d => (log += d));
dev.stderr.on('data', d => (log += d));

let good = 0,
  bad = 0;
const ok = (what, yes, more = '') => {
  yes ? good++ : bad++;
  console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}${yes ? '' : '  ' + more}`);
};
const line = (dx = 0) => ({
  v: 1,
  s: [
    [
      0,
      1,
      pack([
        [100 + dx, 100],
        [300 + dx, 240],
        [420 + dx, 180],
      ]),
    ],
  ],
  x: [],
});
const words = t => ({ v: 1, s: [], x: [[0, 0, 100, 100, t]] });
const send = (body, headers = {}) =>
  fetch(URL_ + '/v1/traces', {
    method: 'POST',
    headers: { origin: SITE, 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const admin = (what, body, key = KEY) =>
  fetch(`${URL_}/v1/admin/${what}`, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
const forget = () =>
  spawnSync(process.execPath, [wrangler, 'd1', 'execute', 'leave-a-trace', '--local', '--persist-to', data, '--command', 'DELETE FROM hits'], {
    cwd: here,
    env,
    stdio: 'ignore',
  });

try {
  for (let i = 0; ; i++) {
    try {
      await fetch(URL_ + '/v1/pages/latest');
      break;
    } catch {
      if (i > 120) throw Error('the service did not start\n' + log);
      await new Promise(r => setTimeout(r, 250));
    }
  }
  let r = await fetch(URL_ + '/v1/pages/latest', { headers: { origin: SITE } }),
    j = await r.json();
  ok('an empty first page', r.status === 200 && j.page === 1 && j.last === 1 && !j.traces.length, JSON.stringify(j));
  ok('the website may read it', r.headers.get('access-control-allow-origin') === SITE);
  r = await fetch(URL_ + '/v1/pages/latest', { headers: { origin: 'https://other.example' } });
  ok('other websites may not', !r.headers.get('access-control-allow-origin'));
  r = await fetch(URL_ + '/v1/traces', { method: 'OPTIONS', headers: { origin: SITE, 'access-control-request-method': 'POST' } });
  ok('the browser is told it may send', r.status === 204 && r.headers.get('access-control-allow-headers') === 'content-type');

  // refused
  for (const [what, body, status, headers] of [
    ['not JSON', '{', 400],
    ['an empty trace', { data: { v: 1, s: [], x: [] }, took: 9000 }, 400],
    ['an unknown colour', { data: { v: 1, s: [[99, 0, 'aa']], x: [] }, took: 9000 }, 400],
    ['markup in place of a line', { data: { v: 1, s: [[0, 0, '<b>']], x: [] }, took: 9000 }, 400],
    [
      'points far outside the page',
      {
        data: {
          v: 1,
          s: [
            [
              0,
              0,
              pack([
                [0, 0],
                [9000, 9000],
              ]),
            ],
          ],
          x: [],
        },
        took: 9000,
      },
      400,
    ],
    ['a link', { data: words('see www.shop.top now'), took: 9000 }, 400],
    ['the hidden field filled in', { data: line(), took: 9000, name: 'bot' }, 400],
    ['sent within a second', { data: line(), took: 300 }, 400],
    ['far too much', { data: words('x'), took: 9000, more: 'x'.repeat(70000) }, 400],
    ['from another website', { data: line(), took: 9000 }, 403, { origin: 'https://other.example' }],
  ]) {
    r = await send(body, headers);
    ok(`refused: ${what}`, r.status === status, `${r.status} ${await r.text()}`);
  }

  // left, waiting, shown
  r = await send({ data: line(), took: 4000 });
  const first = await r.json();
  ok('a trace is taken and waits', r.status === 201 && first.state === 'waiting' && first.page === 1 && first.slot === 0, JSON.stringify(first));
  j = await (await fetch(URL_ + '/v1/pages/latest')).json();
  ok('nobody sees it yet', !j.traces.length);
  ok('no key, no moderation', (await admin('summary', null, 'x')).status === 401);
  j = await (await admin('summary')).json();
  ok('it is in the moderation list', j.count.waiting === 1 && j.review === '1' && j.open === '1', JSON.stringify(j));
  await admin('state', { ids: [first.id], state: 'shown' });
  j = await (await fetch(URL_ + '/v1/pages/1')).json();
  ok('after a yes everybody sees it', j.traces.length === 1 && j.traces[0].id === first.id && j.traces[0].data.s.length === 1);
  ok('nothing about the sender is given out', Object.keys(j.traces[0]).sort().join() === 'data,id,page,slot');
  await admin('settings', { review: false });

  // limits
  await send({ data: line(5), took: 4000 });
  r = await send({ data: line(9), took: 4000 });
  ok('shown at once when review is off', (await r.json()).state === 'shown');
  r = await send({ data: line(12), took: 4000 });
  ok('the fourth in ten minutes has to wait', r.status === 429, String(r.status));
  forget();

  // a full page and the next one, with several people at once
  const many = [];
  for (let round = 0; round < 3; round++) {
    many.push(...(await Promise.all([0, 1, 2].map(async i => (await send({ data: line(i), took: 4000 })).json()))));
    forget();
  }
  const places = [first, ...many].map(t => `${t.page}/${t.slot}`);
  ok('nobody lands on somebody else', new Set(places).size === places.length, places.join(' '));
  ok(
    'a full page is followed by a new one',
    many.some(t => t.page === 2),
    places.join(' '),
  );
  j = await (await fetch(URL_ + '/v1/pages/latest')).json();
  ok('the book opens on the newest page', j.page === 2 && j.last === 2);
  r = await fetch(URL_ + '/v1/pages/1');
  ok(
    'earlier pages can be looked at and are kept by the browser',
    (await r.json()).traces.length === 10 && /max-age=300/.test(r.headers.get('cache-control')),
  );

  // taking away, backup, restoring
  const file = (await (await admin('export')).json()).traces;
  ok('the backup holds everything', file.length === 12, String(file.length));
  ok('a trace has to be hidden before it can be deleted', (await (await admin('delete', { ids: [first.id] })).json()).deleted === 0);
  await admin('state', { ids: [first.id], state: 'hidden' });
  j = await (await fetch(URL_ + '/v1/pages/1')).json();
  ok('a hidden trace is gone from the page', !j.traces.some(t => t.id === first.id));
  ok('and can then be deleted', (await (await admin('delete', { ids: [first.id] })).json()).deleted === 1);
  r = await admin('import', { traces: file });
  ok('the backup puts it back', (await r.json()).added === 1);
  j = await (await fetch(URL_ + '/v1/pages/1')).json();
  ok('in its old place', j.traces.find(t => t.id === first.id)?.slot === 0);
  await admin('settings', { open: false });
  ok('closed means closed', (await send({ data: line(), took: 4000 })).status === 423);

  // the page for moderation
  r = await fetch(URL_ + '/admin');
  ok(
    'the moderation page opens and is not for search engines',
    r.status === 200 && /noindex/.test(r.headers.get('x-robots-tag') ?? ''),
    String(r.status),
  );
  for (let i = 0; i < 10; i++) await admin('summary', null, 'wrong' + i);
  ok('ten wrong keys and the door stays shut for an hour', (await admin('summary')).status === 429);
} catch (e) {
  bad++;
  console.error(e);
} finally {
  dev.kill('SIGTERM');
  await new Promise(r => setTimeout(r, 400));
  await rm(data, { recursive: true, force: true }).catch(() => {});
}
console.log(`\n${good} ok, ${bad} failed`);
process.exit(bad ? 1 : 0);
