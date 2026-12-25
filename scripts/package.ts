// Builds dist/hestia.zip, to upload in Glasshouse, and dist/catalog.json, which describes it.
// The version comes from $VERSION, or else from the latest version tag.
// If .service-address exists, its URL becomes the default Plex service address in the zip.
import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { bundle } from './build.ts';
import { describeRelease } from './catalogue.ts';

interface LauncherManifest {
  version: string;
  settings: { key: string; default: unknown }[];
}

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const staging = new URL('hestia/', dist);

const version = findVersion();
await rm(dist, { recursive: true, force: true });
await mkdir(staging, { recursive: true });
await cp(new URL('launcher/', root), staging, { recursive: true });
await cp(new URL('LICENSE', root), new URL('LICENSE', staging));
await writeFile(new URL('hestia.js', staging), await bundle(new URL('src/main.ts', root)));

await editJson<{ version: string }>('appinfo.json', (info) => {
  info.version = version;
});
const serviceAddress = await readServiceAddress();
await editJson<LauncherManifest>('launcher.json', (manifest) => {
  manifest.version = version;
  const service = manifest.settings.find((setting) => setting.key === 'service');
  if (serviceAddress && service) service.default = serviceAddress;
});

execFileSync('zip', ['-qrX', '../hestia.zip', '.', '-x', '.*', '*/.*'], { cwd: staging, stdio: 'inherit' });
await rm(staging, { recursive: true });
execFileSync('unzip', ['-l', 'hestia.zip'], { cwd: dist, stdio: 'inherit' });

const manifest = JSON.parse(await readFile(new URL('launcher/launcher.json', root), 'utf8'));
await writeFile(
  new URL('catalog.json', dist),
  await describeRelease(version, new URL('hestia.zip', dist), manifest),
);
console.log(`Hestia ${version}`);

function findVersion(): string {
  const found = (process.env.VERSION || latestTag()).replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(found)) throw new Error(`not a MAJOR.MINOR.PATCH version: ${found}`);
  return found;
}

function latestTag(): string {
  try {
    const args = ['describe', '--tags', '--abbrev=0', '--match', 'v*'];
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch {
    return '0.0.0'; // a copy without tags
  }
}

async function readServiceAddress(): Promise<string> {
  try {
    return (await readFile(new URL('.service-address', root), 'utf8')).trim();
  } catch {
    return '';
  }
}

async function editJson<Content>(name: string, edit: (content: Content) => void): Promise<void> {
  const file = new URL(name, staging);
  const content = JSON.parse(await readFile(file, 'utf8')) as Content;
  edit(content);
  await writeFile(file, JSON.stringify(content, null, 2));
}
