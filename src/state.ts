// Everything that changes while Hestia runs and that more than one module needs.
import { PLEX_APP } from './glasshouse';
import type { App, Input, Title } from './types';

/** What the arrows control: a row of tiles, the full-screen shelf, one title's page, or the options menu. */
export type Zone = 'row' | 'shelf' | 'detail' | 'menu';

export type TitlesStatus = 'loading' | 'ok' | 'empty' | 'error' | 'signin';

interface RowBase {
  /** Names the row, so that focus finds it again after the page is rebuilt. */
  key: string;
  heading: string;
  /** Distance from the top of the page. */
  top: number;
  /** Distance from the top of the row to its tiles, which leaves room for a heading. */
  trackTop: number;
}

export type RowContent =
  | (RowBase & { kind: 'app'; items: App[]; isGrid: boolean })
  | (RowBase & { kind: 'title'; items: Title[]; recentlyAdded: boolean; loading: boolean; note?: string })
  | (RowBase & { kind: 'input'; items: Input[] });

export type Row = RowContent & {
  element: HTMLElement;
  /** Holds the tiles, and slides sideways in a long row. */
  track: HTMLElement;
  tiles: HTMLElement[];
};

interface State {
  apps: App[];
  hiddenApps: App[];
  inputs: Input[];
  titles: {
    status: TitlesStatus;
    continueWatching: Title[];
    recentTv: Title[];
    recentFilms: Title[];
    loadedAt: number;
  };

  rows: Row[];
  zone: Zone;
  rowIndex: number;
  /** The focused column of each row, by the row's key. */
  columns: Record<string, number>;
  /** Which Continue Watching title fills the screen while Plex has focus. */
  shelfIndex: number;
  /** The title whose page is open. */
  detail: Title | null;
  detailButton: number;
  menuItem: number;
  /** An app is picked up and follows the arrows. */
  moving: boolean;

  /** Another app is on screen. */
  covered: boolean;
  /** Something is being opened, so presses are ignored. */
  busy: boolean;
}

export const state: State = {
  apps: [],
  hiddenApps: [],
  inputs: [],
  titles: { status: 'loading', continueWatching: [], recentTv: [], recentFilms: [], loadedAt: 0 },

  rows: [],
  zone: 'row',
  rowIndex: 0,
  columns: {},
  shelfIndex: 0,
  detail: null,
  detailButton: 0,
  menuItem: 0,
  moving: false,

  covered: false,
  busy: false,
};

/** The focused row, or undefined until the apps have loaded. */
export function currentRow(): Row | undefined {
  return state.rows[state.rowIndex];
}

export function columnOf(row: Row): number {
  return state.columns[row.key] ?? 0;
}

export function currentColumn(): number {
  const row = currentRow();
  return row ? columnOf(row) : 0;
}

export function focusedId(): string | null {
  return currentRow()?.items[currentColumn()]?.id ?? null;
}

export function focusedTile(): HTMLElement | null {
  return currentRow()?.tiles[currentColumn()] ?? null;
}

/** Plex has focus in the dock and there is something to show on the shelf. */
export function plexHasFocus(): boolean {
  return currentRow()?.key === 'dock' && focusedId() === PLEX_APP && state.titles.continueWatching.length > 0;
}

/** Puts focus on the first app in the dock. */
export function focusStart(): void {
  state.rowIndex = 0;
  state.columns = { dock: 0 };
}
