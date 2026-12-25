// Saves every trace to backups/traces-<date>.json on this computer. It asks for the address and the key and keeps neither.
//   npm run backup                 (or set TRACE_URL and TRACE_KEY beforehand)
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
const ask = createInterface({ input: process.stdin, output: process.stdout });
const url = (process.env.TRACE_URL ?? (await ask.question('后台地址 Address of the service (https://…): '))).trim().replace(/\/+$/, ''),
  key = (process.env.TRACE_KEY ?? (await ask.question('审核密钥 Moderation key: '))).trim();
ask.close();
const traces = [];
for (let after = ''; after !== null;) {
  const r = await fetch(`${url}/v1/admin/export?after=${encodeURIComponent(after)}`, { headers: { authorization: 'Bearer ' + key } });
  if (!r.ok) {
    console.error('没有成功 Did not work:', r.status, (await r.json().catch(() => ({}))).error ?? '');
    process.exit(1);
  }
  const p = await r.json();
  traces.push(...p.traces);
  after = p.next;
}
const folder = join(dirname(fileURLToPath(import.meta.url)), 'backups'),
  file = join(folder, `traces-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.json`);
await mkdir(folder, { recursive: true });
await writeFile(file, JSON.stringify({ kind: 'leave-a-trace', version: 1, made: new Date().toISOString(), traces }, null, 1));
console.log(`${traces.length} 条已保存 traces saved: ${file}`);
