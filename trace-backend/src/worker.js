// The service behind "Leave a trace": it gives out the shared pages, takes new traces, and lets Quinn look after them.
//
//   GET  /v1/pages/latest | /v1/pages/3     what lies on a shared page
//   POST /v1/traces                         a visitor leaves a trace
//   /v1/admin/...                           moderation, with the key only (page: /admin)
//
// Visitors can only ever add. There is no address with which one visitor could change or remove what another one left.
import { SLOTS, check } from '../../src/app/trace-data.js';

const MINUTE = 60e3,
  DAY = 864e5;
const PER_TEN_MINUTES = 3, // traces from one visitor
  PER_DAY = 12,
  ALL_PER_DAY = 400, // traces from everybody together
  WRONG_KEYS = 10, // wrong moderation keys from one place in an hour
  BODY = 60000; // characters in one request
const LINK = /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|cn|ru|io|co|xyz|top|shop|info|site|online|club|vip|link|me|cc|tv|app|biz)\b/i;

class Refuse extends Error {
  constructor(status, why) {
    super(why);
    this.status = status;
  }
}
const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff', ...headers },
  });
const bytes = t => new TextEncoder().encode(t);
const digest = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(t)));
const hex = a => [...a].map(b => b.toString(16).padStart(2, '0')).join('');

/** A mark for counting, different every day, from which the address cannot be read back. */
const mark = async (request, env) => {
  const from = request.headers.get('cf-connecting-ip') ?? 'local',
    day = Math.floor(Date.now() / DAY);
  // one household usually has a whole /64 of IPv6 addresses
  const near = from.includes(':') ? from.split(':').slice(0, 4).join(':') : from;
  return hex(await digest(`${env.ADMIN_KEY ?? ''}|${day}|${near}`)).slice(0, 24);
};
const settings = async db => Object.fromEntries((await db.prepare('SELECT name, value FROM settings').all()).results.map(r => [r.name, r.value]));

function origins(request, env) {
  const from = request.headers.get('origin'),
    list = (env.ALLOWED_ORIGINS ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .map(o => o.replace(/\/+$/, ''));
  return from && (list.includes(from) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(from)) ? from : null;
}

async function page(env, which) {
  const last = (await env.DB.prepare("SELECT MAX(page) AS n FROM traces WHERE state = 'shown'").first()).n ?? 1,
    n = which === 'latest' ? last : Number(which);
  if (!Number.isInteger(n) || n < 1 || n > 1e6) throw new Refuse(404, 'no such page');
  const { results } = await env.DB.prepare("SELECT id, slot, page, data FROM traces WHERE page = ? AND state = 'shown' ORDER BY slot").bind(n).all();
  return { page: n, last, traces: results.map(r => ({ ...r, data: JSON.parse(r.data) })) };
}

/** The next empty place on the newest page, or the first place of a new page. Full pages are left as they are. */
async function place(db) {
  const n = (await db.prepare("SELECT MAX(page) AS n FROM traces WHERE state <> 'hidden'").first()).n ?? 1;
  const { results } = await db.prepare("SELECT slot FROM traces WHERE page = ? AND state <> 'hidden'").bind(n).all();
  const taken = new Set(results.map(r => r.slot));
  for (let slot = 0; slot < SLOTS; slot++) if (!taken.has(slot)) return [n, slot];
  return [n + 1, 0];
}
/** Two people may send at the same moment; the database lets one have the place, and the other looks again. */
async function settle(db, write) {
  for (let i = 0; i < 6; i++) {
    const at = await place(db);
    try {
      await write(...at).run();
      return at;
    } catch (e) {
      if (!/UNIQUE/i.test(String(e.message))) throw e;
    }
  }
  throw new Refuse(503, 'busy');
}

async function leave(request, env) {
  const text = await request.text();
  if (text.length > BODY) throw new Refuse(400, 'too large');
  let body, data;
  try {
    body = JSON.parse(text);
    data = check(body.data);
  } catch (e) {
    throw new Refuse(400, 'not a trace: ' + e.message);
  }
  if (body.name || !(body.took > 1200)) throw new Refuse(400, 'not a trace'); // filled in, or too quick, by a machine
  if (data.x.some(q => LINK.test(q[4]))) throw new Refuse(400, 'link');
  const db = env.DB,
    set = await settings(db);
  if (set.open !== '1') throw new Refuse(423, 'closed');
  const who = await mark(request, env),
    now = Date.now();
  const n = await db
    .prepare(
      "SELECT (SELECT COUNT(*) FROM hits WHERE who = ?1 AND kind = 'trace' AND at > ?2) AS soon, (SELECT COUNT(*) FROM hits WHERE who = ?1 AND kind = 'trace' AND at > ?3) AS day, (SELECT COUNT(*) FROM hits WHERE at > ?3 AND kind = 'trace') AS everybody",
    )
    .bind(who, now - 10 * MINUTE, now - DAY)
    .first();
  if (n.soon >= PER_TEN_MINUTES || n.day >= PER_DAY || n.everybody >= ALL_PER_DAY) throw new Refuse(429, 'enough for now');
  const id = hex(crypto.getRandomValues(new Uint8Array(8))),
    state = set.review === '1' ? 'waiting' : 'shown',
    row = JSON.stringify(data);
  const [p, slot] = await settle(db, (page, slot) =>
    db.prepare('INSERT INTO traces (id, page, slot, data, created, state) VALUES (?, ?, ?, ?, ?, ?)').bind(id, page, slot, row, now, state),
  );
  await db.batch([
    db.prepare("INSERT INTO hits (who, kind, at) VALUES (?, 'trace', ?)").bind(who, now),
    db.prepare('DELETE FROM hits WHERE at < ?').bind(now - 2 * DAY),
  ]);
  return { id, page: p, slot, state };
}

// ---- moderation -----------------------------------------------------------------------------------------------------------
async function allow(request, env) {
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 16) throw new Refuse(503, 'no key set'); // no key, or one that is easy to guess: nobody gets in
  const who = await mark(request, env),
    now = Date.now();
  const wrong = await env.DB.prepare("SELECT COUNT(*) AS n FROM hits WHERE who = ? AND kind = 'key' AND at > ?")
    .bind(who, now - 60 * MINUTE)
    .first();
  if (wrong.n >= WRONG_KEYS) throw new Refuse(429, 'too many wrong keys');
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, ''),
    [a, b] = await Promise.all([digest(given), digest(env.ADMIN_KEY)]);
  let differ = 0;
  for (let i = 0; i < a.length; i++) differ |= a[i] ^ b[i];
  if (differ) {
    await env.DB.prepare("INSERT INTO hits (who, kind, at) VALUES (?, 'key', ?)").bind(who, now).run();
    throw new Refuse(401, 'wrong key');
  }
}
const STATES = ['waiting', 'shown', 'hidden'];
const ids = v => {
  if (!Array.isArray(v) || !v.length || v.length > 40 || v.some(i => typeof i !== 'string' || i.length > 40)) throw new Refuse(400, 'ids');
  return v;
};
async function admin(request, env, what, url) {
  await allow(request, env);
  const db = env.DB,
    body = request.method === 'GET' ? null : await request.json().catch(() => ({}));
  switch (request.method + ' ' + what) {
    case 'GET summary': {
      const { results } = await db.prepare('SELECT state, COUNT(*) AS n FROM traces GROUP BY state').all(),
        last = (await db.prepare("SELECT MAX(page) AS n FROM traces WHERE state = 'shown'").first()).n ?? 0;
      return {
        count: { waiting: 0, shown: 0, hidden: 0, ...Object.fromEntries(results.map(r => [r.state, r.n])) },
        pages: last,
        ...(await settings(db)),
      };
    }
    case 'GET traces': {
      const state = url.searchParams.get('state'),
        before = Number(url.searchParams.get('before')) || 9e15;
      if (!STATES.includes(state)) throw new Refuse(400, 'state');
      const { results } = await db
        .prepare('SELECT * FROM traces WHERE state = ? AND created < ? ORDER BY created DESC LIMIT 24')
        .bind(state, before)
        .all();
      return { traces: results.map(r => ({ ...r, data: JSON.parse(r.data) })) };
    }
    case 'POST state': {
      if (!STATES.includes(body.state)) throw new Refuse(400, 'state');
      const done = [];
      for (const id of ids(body.ids)) {
        const t = await db.prepare('SELECT * FROM traces WHERE id = ?').bind(id).first();
        if (!t) continue;
        const set = (page, slot) => db.prepare('UPDATE traces SET state = ?, page = ?, slot = ? WHERE id = ?').bind(body.state, page, slot, id);
        try {
          await set(t.page, t.slot).run();
        } catch (e) {
          if (!/UNIQUE/i.test(String(e.message))) throw e;
          await settle(db, set); // its old place has been given to somebody else
        }
        done.push(id);
      }
      return { done };
    }
    case 'POST delete': {
      const list = ids(body.ids);
      const r = await db
        .prepare(`DELETE FROM traces WHERE state = 'hidden' AND id IN (${list.map(() => '?').join()})`)
        .bind(...list)
        .run();
      return { deleted: r.meta.changes };
    }
    case 'POST settings': {
      for (const name of ['review', 'open'])
        if (name in body)
          await db
            .prepare('UPDATE settings SET value = ? WHERE name = ?')
            .bind(body[name] ? '1' : '0', name)
            .run();
      return settings(db);
    }
    case 'GET export': {
      const after = url.searchParams.get('after') ?? '';
      const { results } = await db.prepare('SELECT * FROM traces WHERE id > ? ORDER BY id LIMIT 100').bind(after).all();
      return { traces: results.map(r => ({ ...r, data: JSON.parse(r.data) })), next: results.length === 100 ? results.at(-1).id : null };
    }
    case 'POST import': {
      // puts traces from a backup file back; what is already here is left alone
      const list = Array.isArray(body.traces) ? body.traces.slice(0, 40) : [];
      let added = 0;
      for (const t of list) {
        if (
          typeof t.id !== 'string' ||
          !/^[\w-]{1,40}$/.test(t.id) ||
          !STATES.includes(t.state) ||
          !Number.isInteger(t.page) ||
          t.page < 1 ||
          !Number.isInteger(t.slot) ||
          t.slot < 0 ||
          t.slot >= SLOTS
        )
          throw new Refuse(400, 'not a backup');
        const put = (page, slot) =>
          db
            .prepare('INSERT INTO traces (id, page, slot, data, created, state) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING')
            .bind(t.id, page, slot, JSON.stringify(check(t.data)), Number(t.created) || Date.now(), t.state);
        try {
          added += (await put(t.page, t.slot).run()).meta.changes;
        } catch (e) {
          if (!/UNIQUE/i.test(String(e.message))) throw e;
          await settle(db, put);
          added++;
        }
      }
      return { added };
    }
  }
  throw new Refuse(404, 'nothing here');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url),
      path = url.pathname.replace(/\/+$/, ''),
      from = origins(request, env),
      cors = from ? { 'access-control-allow-origin': from, vary: 'Origin' } : { vary: 'Origin' };
    try {
      const m = path.match(/^\/v1\/admin\/(\w+)$/);
      if (m) return json(await admin(request, env, m[1], url), 200, { 'cache-control': 'no-store' });
      if (request.method === 'OPTIONS')
        return new Response(null, {
          status: 204,
          headers: {
            ...cors,
            'access-control-allow-methods': 'GET, POST',
            'access-control-allow-headers': 'content-type',
            'access-control-max-age': '86400',
          },
        });
      const p = path.match(/^\/v1\/pages\/(latest|\d{1,7})$/);
      if (p && request.method === 'GET') {
        const r = await page(env, p[1]);
        return json(r, 200, { ...cors, 'cache-control': `public, max-age=${r.page < r.last ? 300 : 20}` });
      }
      if (path === '/v1/traces' && request.method === 'POST') {
        if (!from) throw new Refuse(403, 'not from the website');
        return json(await leave(request, env), 201, { ...cors, 'cache-control': 'no-store' });
      }
      return json({ error: 'nothing here' }, 404, cors);
    } catch (e) {
      if (!(e instanceof Refuse)) console.error(e.message);
      return json({ error: e instanceof Refuse ? e.message : 'not working at the moment' }, e.status ?? 500, {
        ...cors,
        'cache-control': 'no-store',
      });
    }
  },
};
