// Turns TypeScript for the browser into one plain JavaScript file.
import { build } from 'esbuild';

/** Hestia needs webOS 25 or newer, which has Chromium 120. */
const TV_BROWSER = 'chrome120';

export async function bundle(entry: URL): Promise<string> {
  const result = await build({
    entryPoints: [entry.pathname],
    bundle: true,
    format: 'iife',
    target: TV_BROWSER,
    charset: 'utf8',
    write: false,
    logLevel: 'warning',
  });
  return result.outputFiles[0].text;
}
