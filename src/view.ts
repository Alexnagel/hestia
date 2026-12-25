// Moves the page, rows and tiles to show what has focus.
import { boxOnStage, byId, clamp, stage } from './dom';
import { drawShelf } from './shelf';
import { playEdge } from './sound';
import { columnOf, currentRow, focusedTile, state } from './state';
import type { Row } from './state';
import { loadPictures } from './tiles';

/** From one title card to the next. */
const TITLE_STEP = 438;
const TITLES_IN_VIEW = 4;
/** Where the focused row sits on the screen. */
const TITLE_ROW_Y = 690;
const APP_ROW_Y = 330;
/** Pictures load this many cards ahead of focus. */
const PICTURES_AHEAD = 5;

const page = byId('page');

/** Draws the current focus. The direction it moved in, if any, makes the new tile lean. */
export function draw(directionX = 0, directionY = 0): void {
  const row = currentRow();
  if (!row) return;
  const inTitles = row.kind === 'title';
  const belowDock = state.rowIndex > 0 && !inTitles;

  stage.classList.toggle('below', belowDock);
  stage.classList.toggle('rows', inTitles);
  stage.classList.toggle('moving', state.moving);
  stage.classList.toggle('detail', state.detail !== null);

  scrollPageTo(row, belowDock);
  state.rows.forEach((other, index) => drawRow(other, index, belowDock));
  if (row.kind === 'title') scrollSideways(row);
  highlightFocus(directionX, directionY);
  drawShelf();
}

function scrollPageTo(row: Row, belowDock: boolean): void {
  let distance = 0;
  if (belowDock) distance = Math.max(0, row.top - APP_ROW_Y);
  else if (row.kind === 'title') distance = row.top - TITLE_ROW_Y;
  page.style.transform = `translateY(${-distance}px)`;
}

function drawRow(row: Row, index: number, belowDock: boolean): void {
  // Among the apps, two rows above the focused one stay in view
  const firstInView = belowDock ? state.rowIndex - 2 : state.rowIndex;
  const isDockLeftBehind = index === 0 && state.rowIndex > 0;
  row.element.classList.toggle('away', index < firstInView || isDockLeftBehind);

  const isNearFocus = index <= state.rowIndex + 1;
  if (row.kind === 'title' && isNearFocus) loadPictures(row.tiles, columnOf(row) + PICTURES_AHEAD);
}

function scrollSideways(row: Row): void {
  const furthest = Math.max(0, row.items.length - TITLES_IN_VIEW);
  const firstInView = clamp(columnOf(row) - TITLES_IN_VIEW + 2, 0, furthest);
  row.track.style.transform = `translateX(${-firstInView * TITLE_STEP}px)`;
}

function highlightFocus(directionX: number, directionY: number): void {
  page.querySelectorAll('.tile.on').forEach((tile) => tile.classList.remove('on', 'lifted'));
  const tile = focusedTile();
  if (!tile || state.zone !== 'row') return;
  tile.classList.add('on');
  tile.classList.toggle('lifted', state.moving);
  if (directionX || directionY) lean(tile, directionX, directionY);
}

/** Tilts a tile away from where focus came from. The CSS transition settles it like a spring. */
function lean(tile: HTMLElement, directionX: number, directionY: number): void {
  const face = tile.querySelector<HTMLElement>('.face');
  if (!face) return;
  const lightFrom = directionX > 0 ? 8 : directionX < 0 ? 92 : 40;
  face.style.transition = 'none';
  face.style.setProperty('--ry', `${directionX * 11}deg`);
  face.style.setProperty('--rx', `${-directionY * 11}deg`);
  face.style.setProperty('--lx', `${lightFrom}%`);
  void face.offsetWidth; // makes the browser apply the tilt before the transition starts
  face.style.transition = '';
  face.style.setProperty('--ry', '0deg');
  face.style.setProperty('--rx', '0deg');
}

/** Bumps the focused tile against an edge, to show that there is nothing further that way. */
export function nudge(directionX: number, directionY: number): void {
  const tile = focusedTile();
  if (!tile || state.zone !== 'row') return;
  playEdge(boxOnStage(tile).centreX);
  tile.style.translate = `${directionX * 9}px ${directionY * 7}px`;
  setTimeout(() => (tile.style.translate = ''), 90);
}

/** How far across the stage the focused tile is, so that sounds can come from there. */
export function focusX(): number | undefined {
  const tile = focusedTile();
  return tile ? boxOnStage(tile).centreX : undefined;
}
