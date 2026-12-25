// A small web server for looking at the finished site on this computer. It answers only this computer and behaves like GitHub Pages:
// a folder shows its index.html, and an unknown address shows 404.html.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
};

export function sendFile(req, res, file, status = 200) {
  const size = statSync(file).size,
    type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
    range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  const head = { 'content-type': type, 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
  if (range && +range[1] < size) {
    const a = +range[1],
      b = range[2] ? Math.min(+range[2], size - 1) : size - 1;
    res.writeHead(206, { ...head, 'content-range': `bytes ${a}-${b}/${size}`, 'content-length': b - a + 1 });
    return req.method === 'HEAD' ? res.end() : createReadStream(file, { start: a, end: b }).pipe(res);
  }
  res.writeHead(status, { ...head, 'content-length': size });
  req.method === 'HEAD' ? res.end() : createReadStream(file).pipe(res);
}

/** `first(req, res, url)` may answer a request itself and then returns true. */
export function serve(folder, { port = 4321, first } = {}) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost'),
        host = (req.headers.host ?? '').replace(/:\d+$/, '');
      if (!['localhost', '127.0.0.1'].includes(host)) return res.writeHead(403).end();
      if (first && (await first(req, res, url))) return;
      const file = path.join(folder, decodeURIComponent(url.pathname));
      if (!path.resolve(file).startsWith(path.resolve(folder))) return res.writeHead(403).end();
      if (existsSync(file) && statSync(file).isDirectory()) {
        if (!url.pathname.endsWith('/')) return res.writeHead(301, { location: url.pathname + '/' + url.search }).end();
        if (existsSync(path.join(file, 'index.html'))) return sendFile(req, res, path.join(file, 'index.html'));
      } else if (existsSync(file)) return sendFile(req, res, file);
      const lost = path.join(folder, '404.html');
      existsSync(lost) ? sendFile(req, res, lost, 404) : res.writeHead(404).end('404');
    } catch (e) {
      console.error(e.message);
      if (!res.headersSent) res.writeHead(500).end();
    }
  });
  return new Promise((done, fail) => {
    let p = port;
    server.on('error', e => (e.code === 'EADDRINUSE' && p < port + 20 ? server.listen(++p, '127.0.0.1') : fail(e)));
    server.on('listening', () => done(`http://localhost:${p}/`));
    server.listen(p, '127.0.0.1');
  });
}

export function openBrowser(url) {
  const [cmd, args] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref();
}
