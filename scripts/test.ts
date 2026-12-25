// Runs the browser checks in dev/browser in Chrome without a window.
// Uses the Chrome that is installed; needs the Plex service's source, as the preview does.
import { spawn } from 'node:child_process';
import type { ChildProcessByStdio } from 'node:child_process';
import type { Readable } from 'node:stream';
import { chromium } from 'playwright-core';

const server = spawn(process.execPath, [new URL('../dev/serve.ts', import.meta.url).pathname], {
  stdio: ['ignore', 'pipe', 'inherit'],
});

try {
  const passed = await runInBrowser(await previewUrl(server));
  if (!passed) process.exitCode = 1;
} finally {
  server.kill();
}

/** The preview prints its URL when it is ready. */
function previewUrl(preview: ChildProcessByStdio<null, Readable, null>): Promise<string> {
  return new Promise((resolve, reject) => {
    preview.stdout.once('data', (data) => resolve(String(data).trim()));
    preview.once('exit', () => reject(new Error('the preview did not start')));
  });
}

async function runInBrowser(url: string): Promise<boolean> {
  const browser = await chromium.launch({ channel: 'chrome' });
  let passed = true;
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on('pageerror', (error) => {
      passed = false;
      console.error(`FAIL page error: ${error.message}`);
    });
    // Simple glass: without a graphics card the refracting kind is too slow to time anything by.
    await page.goto(`${url}?autoplay=0&glass=simple`);
    await page.waitForSelector('.wide img[src]');

    for (const [script, run] of [
      ['/check.js', 'runChecks()'],
      ['/states.js', 'runStates()'],
    ]) {
      await page.addScriptTag({ url: script });
      const results = await page.evaluate<string[]>(run);
      console.log(results.join('\n'));
      if (!results.length || results.some((result) => !result.startsWith('ok'))) passed = false;
    }
  } finally {
    await browser.close();
  }
  return passed;
}
