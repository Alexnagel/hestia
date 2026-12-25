// The remote control's keys, pointer and wheel.
import { glasshouse } from './glasshouse';
import { wakeScreen } from './idle';
import { moveInMenu } from './menu';
import { focusDetailButton, focusTile, goBack, holdOk, move, pressOk } from './navigation';
import { state } from './state';

const HOLD_MS = 550;
/** The pointer drifts a little while the remote lies still. */
const POINTER_DRIFT = 4;

const KEY_OK = 13;
const KEY_BACK = 461;
const KEY_ESCAPE = 27; // Back on a computer
const ARROWS: Record<number, [x: number, y: number]> = {
  37: [-1, 0],
  38: [0, -1],
  39: [1, 0],
  40: [0, 1],
};

let okIsDown = false;
/** Runs while OK is held, until it counts as a long press. */
let holdTimer = 0;
let pointer: { x: number; y: number } | null = null;

export function listenToRemote(): void {
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  document.addEventListener('mousemove', onPointerMove);
  document.addEventListener('click', onClick);
  glasshouse.onWheel?.((step, direction) => {
    if (wakeScreen() || state.busy) return;
    if (direction === 'vertical') move(0, step);
    else move(step, 0);
  });
}

// webOS gives its own Back button only a keyCode, so the deprecated property has to do.
function onKeyDown(event: KeyboardEvent): void {
  const { keyCode, repeat } = event;
  const arrow = ARROWS[keyCode];
  const isBack = keyCode === KEY_BACK || keyCode === KEY_ESCAPE;
  if (!arrow && !isBack && keyCode !== KEY_OK) return;
  event.preventDefault();
  if (state.busy) return;
  if (wakeScreen()) return; // the first press only brings the picture back

  if (arrow) {
    cancelHold();
    move(...arrow);
  } else if (isBack) {
    if (!repeat) goBack();
  } else if (!repeat && !okIsDown) {
    okIsDown = true;
    holdTimer = setTimeout(() => {
      holdTimer = 0;
      holdOk();
    }, HOLD_MS);
  }
}

function onKeyUp(event: KeyboardEvent): void {
  if (event.keyCode !== KEY_OK || !okIsDown) return;
  okIsDown = false;
  const wasShortPress = holdTimer !== 0;
  cancelHold();
  if (wasShortPress && !state.busy) pressOk();
}

function cancelHold(): void {
  clearTimeout(holdTimer);
  holdTimer = 0;
}

/** Forgets a key that was down when another app opened, because its release never arrives. */
export function forgetPressedKeys(): void {
  cancelHold();
  okIsDown = false;
}

function onPointerMove(event: MouseEvent): void {
  const { clientX: x, clientY: y } = event;
  if (pointer && Math.abs(x - pointer.x) + Math.abs(y - pointer.y) < POINTER_DRIFT) return;
  pointer = { x, y };
  wakeScreen();
  if (state.busy || state.moving) return;

  const target = closest(event, '.tile, .act, [data-menu]');
  if (!target) return;
  const { menu, button, row, column } = target.dataset;
  if (menu && state.zone === 'menu') {
    moveInMenu(Number(menu) - state.menuItem);
  } else if (button && state.detail) {
    if (Number(button) !== state.detailButton) focusDetailButton(Number(button));
  } else if (row && column && !state.detail && state.zone !== 'menu') {
    focusTile(Number(row), Number(column));
  }
}

function onClick(event: MouseEvent): void {
  if (!state.busy && closest(event, '.tile.on, .act, [data-menu]')) pressOk();
}

function closest(event: MouseEvent, selector: string): HTMLElement | null {
  return event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null;
}
