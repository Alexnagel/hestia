// What Plex has: Continue Watching and what was added lately, from the Plex service.
import { buildPage } from './page';
import { serviceUrl, settings } from './settings';
import { state } from './state';
import type { TitlesStatus } from './state';
import type { Title, TitlesResponse } from './types';

const TIMEOUT_MS = 15_000;
const RETRY_MS = 60_000;
const REFRESH_AFTER_MS = 2 * 60_000;

interface TitleLists {
  continueWatching: Title[];
  recentTv: Title[];
  recentFilms: Title[];
}

const NO_TITLES: TitleLists = { continueWatching: [], recentTv: [], recentFilms: [] };

let latestRequest = 0;
let retryTimer = 0;

export async function loadTitles(): Promise<void> {
  if (!settings.service) {
    setTitles('error', NO_TITLES);
    return;
  }
  const request = ++latestRequest;
  let answer: TitlesResponse;
  try {
    const response = await fetch(serviceUrl('/v1/continue'), { signal: AbortSignal.timeout(TIMEOUT_MS) });
    answer = await response.json();
  } catch {
    answer = { error: 'unreachable' };
  }
  if (request !== latestRequest) return; // a newer request is on its way

  const { items, tv = [], films = [], error } = answer;
  if (items) {
    setTitles(items.length ? 'ok' : 'empty', { continueWatching: items, recentTv: tv, recentFilms: films });
  } else {
    handleFailure(error);
  }
}

export function refreshTitlesIfOld(): void {
  if (Date.now() - state.titles.loadedAt > REFRESH_AFTER_MS) void loadTitles();
}

function handleFailure(error?: string): void {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    if (!state.covered) void loadTitles();
  }, RETRY_MS);

  const needsSignIn = error === 'token_rejected' || error === 'no_token';
  if (needsSignIn) setTitles('signin', NO_TITLES);
  else if (allTitles(state.titles).length === 0) setTitles('error', NO_TITLES);
  // Otherwise the last list stays on screen
}

function setTitles(status: TitlesStatus, lists: TitleLists): void {
  const previous = state.titles;
  state.titles = { status, ...lists, loadedAt: Date.now() };
  const isSame =
    status === previous.status && JSON.stringify(allLists(lists)) === JSON.stringify(allLists(previous));
  if (isSame) return;

  // Stay on the same title, wherever it is in the new list
  const onShelf = state.shelfIndex ? previous.continueWatching[state.shelfIndex] : undefined;
  state.shelfIndex = Math.max(
    0,
    lists.continueWatching.findIndex((title) => title.id === onShelf?.id),
  );
  const { detail } = state;
  if (detail) {
    state.detail = allTitles(lists).find((title) => title.id === detail.id) ?? detail;
  } else if (state.zone === 'shelf' && !lists.continueWatching.length) {
    state.zone = 'row';
  }
  buildPage();
}

function allLists({ continueWatching, recentTv, recentFilms }: TitleLists): Title[][] {
  return [continueWatching, recentTv, recentFilms];
}

function allTitles(lists: TitleLists): Title[] {
  return allLists(lists).flat();
}
