// Runs the browser checks (dev/check.js and dev/states.js) in Chrome without a window.
// Uses the Chrome that is installed; needs the Plex service's source, as the preview does.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
const server = spawn(process.execPath, [new URL('../dev/serve.mjs', import.meta.url).pathname], { stdio: ['ignore', 'pipe', 'inherit'] });
let failed = false;
try {
  const url = await new Promise((resolve, reject) => {
    server.stdout.once('data', (d) => resolve(String(d).trim()));
    server.once('exit', () => reject(new Error('the preview did not start')));
  });
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on('pageerror', (e) => { failed = true; console.error('FAIL page error: ' + e.message); });
    // Simple glass: without a graphics card the refracting kind is too slow to time anything by.
    await page.goto(url + '?autoplay=0&glass=simple');
    await page.waitForSelector('.wide img[src]');
    for (const [file, run] of [['check', 'runChecks()'], ['states', 'runStates()']]) {
      await page.addScriptTag({ url: `/${file}.js` });
      const results = /** @type {string[]} */ (await page.evaluate(run));
      console.log(results.join('\n'));
      if (!results.length || results.some((r) => !r.startsWith('ok'))) failed = true;
    }
  } finally { await browser.close(); }
} catch (e) { failed = true; console.error(e); } finally { server.kill(); }
process.exitCode = failed ? 1 : 0;
