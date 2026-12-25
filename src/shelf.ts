// The shelf: full-screen artwork with a title's details, behind the dock and the Plex rows.
import { showBackdrop } from './backdrop';
import { glowColour } from './colours';
import { createDetailButtons, highlightDetailButton } from './detail';
import { byId, create, createDiv, stage } from './dom';
import { shelfSubtitle } from './format';
import { serviceUrl, settings } from './settings';
import { currentColumn, currentRow, focusedId, plexHasFocus, state } from './state';
import type { Title } from './types';

const AUTOPLAY_MS = 9000;
/** How long the old text fades before the new text replaces it. */
const TEXT_FADE_MS = 160;
const TEXT_FADE_SAME_TITLE_MS = 60;

const info = byId('info');
const dots = byId('dots');

/** What the shelf shows now, to tell whether anything changed. */
let shownArtwork = '';
let shownWithButtons = false;
let textTimer = 0;
let autoplayTimer = 0;

export function drawShelf(): void {
  scheduleAutoplay();
  const row = currentRow();
  if (!row) return;
  const isBehindApps = state.rowIndex > 0 && row.kind !== 'title';
  if (isBehindApps) return;

  drawDots();
  const title = titleOnShelf();
  const glow = glowColour(focusedId());
  const artwork = title ? `${row.key} title ${title.id}` : `app ${focusedId()} ${glow}`;
  const withButtons = state.detail !== null;
  if (artwork === shownArtwork && withButtons === shownWithButtons) {
    if (withButtons) highlightDetailButton();
    return;
  }

  const isSameArtwork = artwork === shownArtwork;
  shownArtwork = artwork;
  shownWithButtons = withButtons;

  info.classList.add('swap');
  clearTimeout(textTimer);
  textTimer = setTimeout(
    () => {
      writeInfo(title);
      info.classList.remove('swap');
    },
    isSameArtwork ? TEXT_FADE_SAME_TITLE_MS : TEXT_FADE_MS,
  );
  if (!isSameArtwork) showBackdrop(title?.art ? serviceUrl(title.art) : null, glow);
}

/** The title to show, or null when an app has focus. */
function titleOnShelf(): Title | null {
  if (state.detail) return state.detail;
  const row = currentRow();
  if (row?.kind === 'title') return row.items[currentColumn()] ?? null;
  return plexHasFocus() ? state.titles.continueWatching[state.shelfIndex] : null;
}

function drawDots(): void {
  dots.textContent = '';
  if (!plexHasFocus() || state.detail) return;
  state.titles.continueWatching.forEach((_, index) => {
    dots.append(create('i', index === state.shelfIndex ? 'on' : ''));
  });
}

function writeInfo(title: Title | null): void {
  info.textContent = '';
  if (!title) return;
  const row = currentRow();
  info.append(
    createDiv('from', row?.kind === 'title' ? row.heading : 'Continue Watching'),
    createHeading(title),
    createDiv('meta', shelfSubtitle(title)),
    create('p', '', title.summary),
  );
  if (state.detail) {
    info.append(createDetailButtons(state.detail));
    highlightDetailButton();
  }
}

/** The title's logo, or its name if there is no logo. */
function createHeading(title: Title): HTMLElement {
  const heading = create('h1', '', title.title);
  if (!title.logo) return heading;
  const logo = create('img');
  logo.alt = title.title;
  logo.onerror = () => logo.replaceWith(heading);
  logo.src = serviceUrl(title.logo);
  return logo;
}

/** Turns the shelf one title forwards (1) or back (-1). */
export function turnShelf(step: number): void {
  const count = state.titles.continueWatching.length;
  state.shelfIndex = (state.shelfIndex + step + count) % count;
  drawShelf();
}

/** Turns the shelf by itself after a while, but only while Plex has focus in the dock. */
export function scheduleAutoplay(): void {
  stopAutoplay();
  const canTurn =
    settings.autoplay &&
    !state.covered &&
    state.zone === 'row' &&
    plexHasFocus() &&
    state.titles.continueWatching.length > 1 &&
    !stage.classList.contains('idle');
  if (canTurn) autoplayTimer = setTimeout(() => turnShelf(1), AUTOPLAY_MS);
}

export function stopAutoplay(): void {
  clearTimeout(autoplayTimer);
}
