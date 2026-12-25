import { byId } from './dom';
import { applyGlass } from './glass';

const SHOWN_FOR_MS = 6000;

const toast = byId('toast');
let hideTimer = 0;

/** Shows a short message at the edge of the screen for a few seconds. */
export function showToast(message: string): void {
  toast.textContent = message;
  applyGlass(toast);
  toast.classList.add('open');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => toast.classList.remove('open'), SHOWN_FOR_MS);
}
