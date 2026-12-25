// Keeps the version in the launcher's own files equal to the one in package.json.
// `npm version patch|minor|major` runs this; --check only compares.
import { readFileSync, writeFileSync } from 'node:fs';
const file = (/** @type {string} */ p) => new URL('../' + p, import.meta.url), read = (/** @type {string} */ p) => readFileSync(file(p), 'utf8');
const { version } = JSON.parse(read('package.json'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`package.json version "${version}" is not MAJOR.MINOR.PATCH`);
let wrong = 0;
for (const p of ['launcher/launcher.json', 'launcher/appinfo.json']) {
  const text = read(p), has = JSON.parse(text).version;
  if (has === version) continue;
  if (process.argv.includes('--check')) { console.error(`${p} is at ${has}, package.json at ${version}`); wrong++; }
  else writeFileSync(file(p), text.replace(/("version":\s*")[^"]*"/, `$1${version}"`));
}
if (wrong) process.exit(1);
console.log('version ' + version);
