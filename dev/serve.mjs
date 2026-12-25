// Browser preview: the launcher, the real Plex service, and a pretend Plex behind it.
// /control?mode=ok|empty|down|revoked switches what the pretend Plex does.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
// The Plex service lives in the eshu repository; set ESHU if that is not next to this folder.
const eshu = new URL('deployments/glasshouse-marquee/', process.env.ESHU ? pathToFileURL(process.env.ESHU + '/') : new URL('../../eshu/', import.meta.url));
const { createApp } = await import(new URL('server.mjs', eshu).href), { fakePlex } = await import(new URL('fake-plex.mjs', eshu).href);
const root = new URL('..', import.meta.url).pathname, port = 8098;
/** @type {{ mode: string, log: { method: string, path: string, target?: string }[], clientsAfter: number }} */
const state = { mode: 'ok', log: [], clientsAfter: 1 }, H = '127.0.0.1';
fakePlex(state).listen(8097, H);
createApp({ token: 'test-token', plexUrl: `http://${H}:8097`, ttl: 0, origins: [`http://localhost:${port}`, `http://${H}:${port}`] }).listen(8099, H);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png' };
http.createServer(async (req, res) => {
  const u = new URL(req.url || '/', 'http://x');
  if (u.pathname === '/control') { state.mode = u.searchParams.get('mode') || 'ok'; return res.end(state.mode); }
  if (u.pathname === '/plexlog') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(state.log.filter((l) => /play/.test(l.path)).map((l) => [l.method, l.path, l.target]))); }
  const p = normalize(decodeURIComponent(u.pathname)), file = p === '/' ? 'launcher/index.html' : p === '/kit.js' ? 'dev/kit-mock.js' : p === '/check.js' || p === '/states.js' ? 'dev' + p : p.startsWith('/icons/') ? 'dev' + p : 'launcher' + p;
  try {
    /** @type {string | Buffer} */
    let body = await readFile(join(root, file));
    if (file.endsWith('index.html')) body = String(body).replace('<head>', '<head><script src="/kit.js"></script>');
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(port, H, () => console.log(`http://${H}:${port}/`));
