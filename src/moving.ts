// Carrying an app to another place with the arrows.
import { loadApps, saveAppOrder } from './apps';
import { APPS_PER_ROW, buildPage } from './page';
import { playMove, playSelect } from './sound';
import { currentColumn, currentRow, state } from './state';
import { draw, focusX, nudge } from './view';

export function pickUpApp(): void {
  state.moving = true;
}

export function carryApp(directionX: number, directionY: number): void {
  const appRows = state.rows.filter((row) => row.kind === 'app');
  const from = appRows.findIndex((row) => row === currentRow()) * APPS_PER_ROW + currentColumn();
  const to = from + directionX + directionY * APPS_PER_ROW;
  if (to < 0 || to >= state.apps.length) {
    nudge(directionX, directionY);
    return;
  }

  const [app] = state.apps.splice(from, 1);
  state.apps.splice(to, 0, app);
  const row = appRows[Math.floor(to / APPS_PER_ROW)];
  state.rowIndex = state.rows.indexOf(row);
  state.columns[row.key] = to % APPS_PER_ROW;
  buildPage(app.id);
  playMove(focusX(), 'small');
}

export function putDownApp(): void {
  state.moving = false;
  saveAppOrder();
  draw();
  playSelect(focusX());
}

/** Puts the app back where it was, by loading the saved order again. */
export function cancelMoving(): void {
  state.moving = false;
  loadApps();
}
