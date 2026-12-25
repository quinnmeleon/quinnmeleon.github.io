// Where traces are kept. With an address in content/trace.json they go to the small service Quinn runs (trace-backend/). Without one, everything stays
// in this browser, so the last spread can be tried out before the service exists. Either way an unfinished drawing is kept on the visitor's device.
import { store } from './core.js';
import { SLOTS } from './trace-data.js';
const read = k => {
    try {
      return JSON.parse(store.get(k));
    } catch {
      return null;
    }
  },
  write = (k, v) => store.set(k, JSON.stringify(v));
export const draft = { get: () => read('trace-draft'), set: v => write('trace-draft', v) };
export const mine = { all: () => read('trace-mine') ?? [], add: t => write('trace-mine', [...mine.all(), t].slice(-40)) };

const away = async (url, opt = {}) => {
  const stop = new AbortController(),
    clock = setTimeout(() => stop.abort(), 9000);
  try {
    const r = await fetch(url, { ...opt, signal: stop.signal }),
      j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(j.error ?? 'HTTP ' + r.status), { status: r.status, why: j.error });
    return j;
  } finally {
    clearTimeout(clock);
  }
};
export function service(endpoint) {
  const root = endpoint.replace(/\/+$/, '');
  if (!root)
    return {
      here: true,
      async page(n) {
        const all = read('trace-here') ?? [],
          last = Math.max(1, Math.ceil(all.length / SLOTS));
        n = Math.min(n || last, last);
        return { page: n, last, traces: all.filter(t => t.page === n) };
      },
      async leave(data) {
        const all = read('trace-here') ?? [],
          t = { id: 'h' + Date.now().toString(36), page: Math.floor(all.length / SLOTS) + 1, slot: all.length % SLOTS, data, state: 'shown' };
        write('trace-here', [...all, t]);
        return t;
      },
    };
  return {
    async page(n) {
      return away(`${root}/v1/pages/${n || 'latest'}`);
    },
    async leave(data, took) {
      return away(`${root}/v1/traces`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ data, took, name: '' }),
      });
    },
  };
}
