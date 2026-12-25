// The apps and inputs on the TV, in the order the user chose, without the hidden ones.
import { PLEX_APP, glasshouse } from './glasshouse';
import { buildPage } from './page';
import { state } from './state';
import type { App } from './types';

/** The order until apps are moved. The rest follow in the TV's own order. */
const DEFAULT_ORDER = [
  PLEX_APP,
  'youtube.leanback.v4',
  'com.tvweb.iptv',
  'com.apple.appletv',
  'nlziet',
  'videoland2021',
  'sbs.eu.temp',
];
/** LG's own entries that make no sense on a home screen. */
const NEVER_SHOWN = ['com.webos.app.voice', 'com.webos.app.discovery'];
const RETRY_MS = 3000;

/** What the user changed, as kept by Glasshouse. */
const saved: { order: string[] | null; hidden: string[] } = { order: null, hidden: [] };

export function restoreSavedApps(order: unknown, hidden: unknown): void {
  if (Array.isArray(order)) saved.order = order;
  if (Array.isArray(hidden)) saved.hidden = hidden;
}

function save(): void {
  glasshouse.storage.set('order', saved.order, () => {});
  glasshouse.storage.set('hidden', saved.hidden, () => {});
}

export function loadApps(): void {
  glasshouse.catalogue((error, catalogue) => {
    if (error) {
      if (!state.apps.length) setTimeout(loadApps, RETRY_MS);
      return;
    }
    const usable = catalogue.apps.filter((app) => !app.hidden && !NEVER_SHOWN.includes(app.id));
    const sorted = sortByOrder(usable, saved.order ?? DEFAULT_ORDER);
    state.apps = sorted.filter((app) => !saved.hidden.includes(app.id));
    state.hiddenApps = sorted.filter((app) => saved.hidden.includes(app.id));
    state.inputs = catalogue.inputs.filter((input) => !input.hidden && !input.unused);
    buildPage();
  });
}

/** Apps in the order come first. Sorting keeps the others as they were. */
function sortByOrder(apps: App[], order: string[]): App[] {
  const position = (app: App) => {
    const index = order.indexOf(app.id);
    return index < 0 ? order.length : index;
  };
  return [...apps].sort((a, b) => position(a) - position(b));
}

export function saveAppOrder(): void {
  saved.order = state.apps.map((app) => app.id);
  save();
}

export function hideApp(app: App): void {
  saved.hidden.push(app.id);
  save();
  state.hiddenApps.push(app);
  state.apps = state.apps.filter((other) => other !== app);
  buildPage();
}

export function showHiddenApps(): void {
  saved.hidden = [];
  save();
  loadApps();
}
