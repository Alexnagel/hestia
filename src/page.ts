// Builds the rows of the home screen: dock, Plex titles, the other apps, and inputs.
import { byId, clamp, create, createDiv } from './dom';
import { applyGlass } from './glass';
import { columnOf, currentRow, focusedId, state } from './state';
import type { Row, RowContent, TitlesStatus } from './state';
import { createPlaceholderTile, createTiles } from './tiles';
import type { Title } from './types';
import { draw } from './view';

export const APPS_PER_ROW = 6;

const DOCK_TOP = 762;
const DOCK_HEIGHT = 262;
const TITLE_ROW_HEIGHT = 420;
/** Continue Watching when it only holds a message. */
const MESSAGE_ROW_HEIGHT = 250;
const APP_ROW_HEIGHT = 232;
const HEADING_HEIGHT = 60;
const APPS_HEADING_HEIGHT = 62;
const PLACEHOLDERS = 5;

const MESSAGES: Partial<Record<TitlesStatus, string>> = {
  empty: 'Nothing on the go. Start something in Plex and it shows up here.',
  error: 'Can’t reach the Plex service. Trying again every minute.',
  signin: 'The Plex service needs a new sign-in.',
};

const page = byId('page');

/** Rebuilds the page. Focus stays on the same item, or moves to the item with `focusId`. */
export function buildPage(focusId = focusedId()): void {
  if (!state.apps.length) return;
  const focusedKey = currentRow()?.key ?? 'dock';

  page.textContent = '';
  state.rows = describeRows().map(createRow);
  restoreFocus(focusedKey, focusId);

  const dockPlate = document.getElementById('plate');
  if (dockPlate) applyGlass(dockPlate);
  draw();
}

function describeRows(): RowContent[] {
  const { apps, inputs, titles } = state;
  const rows: RowContent[] = [];
  let top = DOCK_TOP;

  const dockApps = apps.slice(0, APPS_PER_ROW);
  rows.push({ kind: 'app', key: 'dock', heading: '', items: dockApps, isGrid: false, top, trackTop: 0 });
  top += DOCK_HEIGHT;

  const loading = titles.status === 'loading';
  rows.push({
    ...titleRow('plex', 'Continue Watching', titles.continueWatching, top, false),
    loading,
    note: MESSAGES[titles.status],
  });
  top += titles.continueWatching.length || loading ? TITLE_ROW_HEIGHT : MESSAGE_ROW_HEIGHT;

  if (titles.recentTv.length) {
    rows.push(titleRow('tv', 'Recently Added TV', titles.recentTv, top, true));
    top += TITLE_ROW_HEIGHT;
  }
  if (titles.recentFilms.length) {
    rows.push(titleRow('films', 'Recently Added Films', titles.recentFilms, top, true));
    top += TITLE_ROW_HEIGHT;
  }

  for (let first = APPS_PER_ROW; first < apps.length; first += APPS_PER_ROW) {
    const number = first / APPS_PER_ROW - 1;
    const isFirst = number === 0;
    const trackTop = isFirst ? APPS_HEADING_HEIGHT : 0;
    rows.push({
      kind: 'app',
      key: `apps${number}`,
      heading: isFirst ? 'Apps' : '',
      items: apps.slice(first, first + APPS_PER_ROW),
      isGrid: true,
      top,
      trackTop,
    });
    top += APP_ROW_HEIGHT + trackTop;
  }

  if (inputs.length) {
    rows.push({
      kind: 'input',
      key: 'inputs',
      heading: 'Inputs',
      items: inputs,
      top: top + 10,
      trackTop: HEADING_HEIGHT,
    });
  }
  return rows;
}

function titleRow(key: string, heading: string, items: Title[], top: number, recentlyAdded: boolean) {
  return {
    kind: 'title',
    key,
    heading,
    items,
    recentlyAdded,
    loading: false,
    top,
    trackTop: HEADING_HEIGHT,
  } as const;
}

function createRow(content: RowContent, rowIndex: number): Row {
  const element = createDiv(content.kind === 'app' && content.isGrid ? 'row grid' : 'row');
  element.style.top = `${content.top}px`;
  if (content.key === 'dock') {
    const plate = createDiv('glass');
    plate.id = 'plate';
    element.append(plate);
  }
  if (content.heading) element.append(create('h2', '', content.heading));
  if (content.kind === 'title' && content.note) element.append(createDiv('note', content.note));

  const track = createDiv('track');
  track.style.top = `${content.trackTop}px`;
  const tiles = createTiles(content);
  tiles.forEach((tile, column) => {
    // The pointer finds its tile by these
    tile.dataset.row = String(rowIndex);
    tile.dataset.column = String(column);
  });
  track.append(...tiles);
  if (content.kind === 'title' && content.loading) {
    for (let i = 0; i < PLACEHOLDERS; i++) track.append(createPlaceholderTile());
  }
  element.append(track);
  page.append(element);
  return { ...content, element, track, tiles };
}

function restoreFocus(rowKey: string, itemId: string | null): void {
  const index = state.rows.findIndex((row) => row.key === rowKey && row.items.length > 0);
  state.rowIndex = Math.max(0, index);
  const row = state.rows[state.rowIndex];
  const column = row.items.findIndex((item) => item.id === itemId);
  // Without the item, stay in the same place, or on the last one if the row became shorter
  state.columns[row.key] = column >= 0 ? column : clamp(columnOf(row), 0, row.items.length - 1);
}
