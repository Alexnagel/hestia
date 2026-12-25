// Browser preview: the launcher, the real Plex service, and a pretend Plex behind it.
// /control?mode=ok|empty|idle|norecent|down|revoked switches what the pretend Plex does.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundle } from '../scripts/build.ts';

const HOST = '127.0.0.1';
const PREVIEW_PORT = 8098;
const SERVICE_PORT = 8099;
const PLEX_PORT = 8097;

const root = new URL('../', import.meta.url);

/** Built again for every request, so a reload shows the latest code. */
const SCRIPTS: Record<string, string> = {
  '/hestia.js': 'src/main.ts',
  '/kit.js': 'dev/browser/kit-mock.ts',
  '/check.js': 'dev/browser/check.ts',
  '/states.js': 'dev/browser/states.ts',
};

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.ttf': 'font/ttf',
  '.json': 'application/json',
  '.png': 'image/png',
};

interface PlexState {
  mode: string;
  log: { method: string; path: string; target?: string }[];
  /** How many times Plex is asked for its players before the TV is one of them. */
  clientsAfter: number;
}

const plex: PlexState = { mode: 'ok', log: [], clientsAfter: 1 };
await startPlexService();
http
  .createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://preview');
    try {
      const { type, body } = await answer(url);
      response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body);
    } catch (error) {
      const isMissing = (error as NodeJS.ErrnoException).code === 'ENOENT';
      if (!isMissing) console.error(error);
      response.writeHead(isMissing ? 404 : 500).end();
    }
  })
  .listen(PREVIEW_PORT, HOST, () => console.log(`http://${HOST}:${PREVIEW_PORT}/`));

/** The Plex service lives in the eshu repository; set ESHU if that is not next to this folder. */
async function startPlexService(): Promise<void> {
  const eshu = process.env.ESHU ? pathToFileURL(`${process.env.ESHU}/`) : new URL('../eshu/', root);
  const service = new URL('deployments/glasshouse-marquee/', eshu);
  const { createApp } = await import(new URL('server.mjs', service).href);
  const { fakePlex } = await import(new URL('fake-plex.mjs', service).href);

  fakePlex(plex).listen(PLEX_PORT, HOST);
  createApp({
    token: 'test-token',
    plexUrl: `http://${HOST}:${PLEX_PORT}`,
    ttl: 0,
    origins: [`http://localhost:${PREVIEW_PORT}`, `http://${HOST}:${PREVIEW_PORT}`],
  }).listen(SERVICE_PORT, HOST);
}

async function answer(url: URL): Promise<{ type: string; body: string | Buffer }> {
  const path = normalize(decodeURIComponent(url.pathname));
  if (path === '/control') {
    plex.mode = url.searchParams.get('mode') ?? 'ok';
    return { type: 'text/plain', body: plex.mode };
  }
  if (path === '/plexlog') {
    const plays = plex.log.filter((entry) => entry.path.includes('play'));
    const body = JSON.stringify(plays.map((entry) => [entry.method, entry.path, entry.target]));
    return { type: CONTENT_TYPES['.json'], body };
  }
  if (path in SCRIPTS) {
    return { type: CONTENT_TYPES['.js'], body: await bundle(new URL(SCRIPTS[path], root)) };
  }
  if (path === '/') {
    const page = await readFile(new URL('launcher/index.html', root), 'utf8');
    // On the TV, Glasshouse adds its own script here
    const body = page.replace('<head>', '<head><script src="/kit.js"></script>');
    return { type: CONTENT_TYPES['.html'], body };
  }
  const folder = path.startsWith('/icons/') ? 'dev' : 'launcher';
  const type = CONTENT_TYPES[extname(path)] ?? 'application/octet-stream';
  return { type, body: await readFile(new URL(folder + path, root)) };
}
