// Dims the screen when nobody has pressed anything for a while, to protect the OLED panel.
import { stage } from './dom';
import { scheduleAutoplay, stopAutoplay } from './shelf';

const DIM_AFTER_MS = 4 * 60_000;

let dimTimer = 0;

/** Restarts the countdown. Returns true if the screen was dimmed. */
export function wakeScreen(): boolean {
  const wasDimmed = stage.classList.contains('idle');
  stage.classList.remove('idle');
  clearTimeout(dimTimer);
  dimTimer = setTimeout(dimScreen, DIM_AFTER_MS);
  if (wasDimmed) scheduleAutoplay();
  return wasDimmed;
}

function dimScreen(): void {
  stage.classList.add('idle');
  stopAutoplay();
}

export function stopDimming(): void {
  clearTimeout(dimTimer);
}

/** While the TV is off: undims the picture, so that it is bright as soon as the TV wakes. */
export function brightenWhileOff(): void {
  stage.classList.remove('idle');
  stopDimming();
  stopAutoplay();
}
