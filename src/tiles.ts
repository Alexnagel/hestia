// The cards and icons in a row.
import { readColours, tileColour } from './colours';
import { create, createDiv } from './dom';
import { cardSubtitle } from './format';
import { serviceUrl } from './settings';
import { drawShelf } from './shelf';
import { currentRow, focusedId, state } from './state';
import type { RowContent } from './state';
import type { App, Input, Title } from './types';

export function createTiles(row: RowContent): HTMLElement[] {
  switch (row.kind) {
    case 'app':
      return row.items.map(createAppTile);
    case 'title':
      return row.items.map((title) => createTitleTile(title, row.recentlyAdded));
    case 'input':
      return row.items.map(createInputTile);
  }
}

/** An empty card, shown while the titles load. */
export function createPlaceholderTile(): HTMLElement {
  const tile = createDiv('tile wide ghost');
  tile.append(createDiv('face'));
  return tile;
}

function createAppTile(app: App): HTMLElement {
  const { tile, face } = createTile('app');
  face.style.background = tileColour(app.id) ?? '';
  if (app.icon) {
    const icon = createPicture(face, app.title);
    icon.onload = () => {
      face.style.background = readColours(app.id, icon).tile;
      const isFocusedInDock = state.zone === 'row' && currentRow()?.key === 'dock' && focusedId() === app.id;
      if (isFocusedInDock) drawShelf(); // its glow is known now
    };
    icon.src = app.icon;
  } else {
    writeName(face, app.title);
  }
  tile.append(createDiv('name', app.title));
  return tile;
}

function createTitleTile(title: Title, recentlyAdded: boolean): HTMLElement {
  const { tile, face } = createTile('wide');
  const path = title.wide ?? title.poster;
  if (path) createPicture(face, title.title).dataset.src = serviceUrl(path);
  else writeName(face, title.title);
  if (title.progress) face.append(createProgressBar(title.progress));
  tile.append(createDiv('name', title.title), createDiv('sub', cardSubtitle(title, recentlyAdded)));
  return tile;
}

function createInputTile(input: Input): HTMLElement {
  const { tile, face } = createTile('input');
  face.textContent = input.title;
  return tile;
}

function createTile(className: string): { tile: HTMLElement; face: HTMLElement } {
  const tile = createDiv(`tile ${className}`);
  const face = createDiv('face');
  tile.append(face);
  return { tile, face };
}

/** Adds a picture to a tile's face. If it can't load, the name takes its place. */
function createPicture(face: HTMLElement, name: string): HTMLImageElement {
  const picture = create('img');
  picture.alt = '';
  picture.onerror = () => writeName(face, name);
  face.append(picture);
  return picture;
}

function writeName(face: HTMLElement, name: string): void {
  face.replaceChildren(createDiv('word', name));
}

function createProgressBar(progress: number): HTMLElement {
  const bar = createDiv('bar');
  const fill = create('i');
  fill.style.width = `${Math.max(3, progress * 100)}%`; // always visible
  bar.append(fill);
  return bar;
}

/** Loads the pictures up to a column. Those further away wait, which saves memory on the TV. */
export function loadPictures(tiles: HTMLElement[], lastColumn: number): void {
  for (const tile of tiles.slice(0, lastColumn + 1)) {
    const picture = tile.querySelector<HTMLImageElement>('img[data-src]');
    if (!picture?.dataset.src) continue;
    picture.src = picture.dataset.src;
    delete picture.dataset.src;
  }
}
