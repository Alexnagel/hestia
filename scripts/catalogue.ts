// Describes a release the way Glasshouse's Community list reads it, so that a TV which
// has this file's address in its config offers the new version with an Update button.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const REPOSITORY = 'https://github.com/Alexnagel/iris';

interface Manifest {
  name: Record<string, string>;
  description: Record<string, string>;
  requires: { webos: number };
}

/** The contents of catalog.json for a packaged zip. */
export async function describeRelease(version: string, zip: URL, manifest: Manifest): Promise<string> {
  const contents = await readFile(zip);
  const entry = {
    kind: 'launcher',
    id: 'iris',
    name: manifest.name,
    description: manifest.description,
    author: 'Alexnagel',
    license: 'MIT', // Glasshouse skips entries without a licence
    version,
    sourceUrl: REPOSITORY,
    downloadUrl: `${REPOSITORY}/releases/download/v${version}/iris.zip`,
    sha256: createHash('sha256').update(contents).digest('hex'),
    size: contents.length,
    requires: manifest.requires,
  };
  return `${JSON.stringify({ items: [entry] }, null, 2)}\n`;
}
