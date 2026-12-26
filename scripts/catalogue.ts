// Describes a release the way Glasshouse's Community list reads it, so that a TV which
// has this file's address in its config offers the new version with an Update button.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const REPOSITORY = 'https://github.com/Alexnagel/hestia';
const FILES = 'https://raw.githubusercontent.com/Alexnagel/hestia';

/** Never change this id: a TV stores the launcher's settings and app order under it. */
const ID = 'hestia';
const NAME = { en: 'Hestia' };

interface Manifest {
  description: Record<string, string>;
  requires: { webos: number };
}

/** The contents of catalog.json for a packaged zip. */
export async function describeRelease(version: string, zip: URL, manifest: Manifest): Promise<string> {
  const contents = await readFile(zip);
  const entry = {
    kind: 'launcher',
    id: ID,
    name: NAME,
    description: manifest.description,
    author: 'Alexnagel',
    license: 'MIT', // Glasshouse skips entries without a licence
    version,
    sourceUrl: REPOSITORY,
    previewUrl: `${FILES}/v${version}/preview.jpg`,
    downloadUrl: `${REPOSITORY}/releases/download/v${version}/hestia.zip`,
    sha256: createHash('sha256').update(contents).digest('hex'),
    size: contents.length,
    requires: manifest.requires,
  };
  return `${JSON.stringify({ items: [entry] }, null, 2)}\n`;
}
