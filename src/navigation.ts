// What the arrows, OK and Back do, depending on what has focus.
import { detailButtons, highlightDetailButton } from './detail';
import { clamp, STAGE_WIDTH } from './dom';
import { chooseMenuItem, closeMenu, moveInMenu, openMenuForFocus } from './menu';
import { cancelMoving, carryApp, putDownApp } from './moving';
import { openApp, openInput } from './opening';
import { turnShelf } from './shelf';
import { playBack, playEdge, playMove, playSelect } from './sound';
import { columnOf, currentColumn, currentRow, focusStart, plexHasFocus, state } from './state';
import type { Row, Zone } from './state';
import type { Title } from './types';
import { draw, focusX, nudge } from './view';

/** Where the buttons on a title's page are, for the sound. */
const DETAIL_BUTTONS_X = 300;

/** Where Back returns to from a title's page. */
let zoneBeforeDetail: Zone = 'row';

// ---- Arrows

export function move(directionX: number, directionY: number): void {
  if (!state.rows.length) return;
  if (state.zone === 'menu') moveInMenu(directionY);
  else if (state.moving) carryApp(directionX, directionY);
  else if (state.detail) moveBetweenButtons(state.detail, directionX);
  else if (state.zone === 'shelf') moveOnShelf(directionX, directionY);
  else if (directionY) moveToRow(directionY);
  else moveInRow(directionX);
}

function moveBetweenButtons(title: Title, step: number): void {
  const button = clamp(state.detailButton + step, 0, detailButtons(title).length - 1);
  if (button === state.detailButton) playEdge(DETAIL_BUTTONS_X);
  else focusDetailButton(button);
}

export function focusDetailButton(button: number): void {
  state.detailButton = button;
  highlightDetailButton();
  playMove(DETAIL_BUTTONS_X, 'small');
}

function moveOnShelf(directionX: number, directionY: number): void {
  if (directionY > 0) {
    state.zone = 'row';
    draw(0, 1);
    playMove(focusX());
  } else if (directionX) {
    turnShelf(directionX);
    playMove(STAGE_WIDTH / 2 + directionX * 500, 'large');
  }
}

function moveToRow(step: number): void {
  if (step < 0 && plexHasFocus()) {
    state.zone = 'shelf';
    draw();
    playMove(undefined, 'large');
    return;
  }
  let index = state.rowIndex + step;
  while (state.rows[index]?.items.length === 0) index += step; // skip rows with only a message
  const from = currentRow();
  const to = state.rows[index];
  if (!from || !to) {
    nudge(0, step);
    return;
  }
  if (to.kind === 'app') {
    // Keep the column between app rows, so moving down a grid goes straight down
    const column = from.kind === 'app' ? columnOf(from) : columnOf(to);
    state.columns[to.key] = clamp(column, 0, to.items.length - 1);
  }
  state.rowIndex = index;
  draw(0, step);
  playMoveInto(to);
}

function moveInRow(step: number): void {
  const row = currentRow();
  if (!row) return;
  const column = columnOf(row) + step;
  if (column < 0 || column >= row.items.length) {
    nudge(step, 0);
    return;
  }
  state.columns[row.key] = column;
  draw(step, 0);
  playMoveInto(row);
}

function playMoveInto(row: Row): void {
  const sizes = { app: 'normal', title: 'large', input: 'small' } as const;
  playMove(focusX(), sizes[row.kind]);
}

/** Puts focus where the pointer is. */
export function focusTile(rowIndex: number, column: number): void {
  if (state.zone === 'row' && rowIndex === state.rowIndex && column === currentColumn()) return;
  state.zone = 'row';
  state.rowIndex = rowIndex;
  state.columns[state.rows[rowIndex].key] = column;
  draw();
  playMove(focusX());
}

// ---- OK

export function pressOk(): void {
  if (state.zone === 'menu') chooseMenuItem();
  else if (state.moving) putDownApp();
  else if (state.detail) detailButtons(state.detail)[state.detailButton].press();
  else if (state.zone === 'shelf') openDetail(state.titles.continueWatching[state.shelfIndex]);
  else openFocusedItem();
}

/** Holding OK opens the options of an app. On anything else it does the same as OK. */
export function holdOk(): void {
  if (state.zone !== 'row' || state.moving) return;
  if (!openMenuForFocus()) pressOk();
}

function openFocusedItem(): void {
  const row = currentRow();
  if (!row) return;
  const column = columnOf(row);
  if (column >= row.items.length) return;
  if (row.kind === 'title') openDetail(row.items[column]);
  else if (row.kind === 'input') openInput(row.items[column].id);
  else openApp(row.items[column].id);
}

function openDetail(title: Title): void {
  zoneBeforeDetail = state.zone;
  state.zone = 'detail';
  state.detail = title;
  state.detailButton = 0;
  playSelect();
  draw();
}

// ---- Back and Home

export function goBack(): void {
  if (state.zone === 'menu') {
    closeMenu();
    draw();
  } else if (state.moving) {
    cancelMoving();
  } else if (state.detail) {
    state.detail = null;
    state.zone = zoneBeforeDetail;
    draw();
  } else if (state.zone === 'shelf') {
    state.zone = 'row';
    draw();
  } else if (state.rowIndex || currentColumn()) {
    focusStart();
    draw(0, -1);
  } else {
    nudge(0, 0);
    return;
  }
  playBack();
}

export function goHome(): void {
  if (state.zone === 'menu') closeMenu();
  state.moving = false;
  state.detail = null;
  state.zone = 'row';
  focusStart();
  draw();
}
