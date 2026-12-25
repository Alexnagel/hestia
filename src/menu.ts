// The options that open when OK is held on an app.
import { hideApp, showHiddenApps } from './apps';
import { STAGE_WIDTH, boxOnStage, byId, clamp, createDiv } from './dom';
import { applyGlass } from './glass';
import { pickUpApp } from './moving';
import { playMove, playSelect } from './sound';
import { currentColumn, currentRow, focusedTile, state } from './state';
import { showToast } from './toast';
import type { App } from './types';
import { draw } from './view';

interface MenuItem {
  label: string;
  choose: () => void;
}

const WIDTH = 400;
const ITEM_HEIGHT = 72;
const PADDING = 28;
const GAP_TO_TILE = 26;
const SCREEN_MARGIN = 40;

const menu = byId('menu');
let items: MenuItem[] = [];

export function openMenu(app: App, tile: HTMLElement): void {
  items = [
    { label: 'Move', choose: pickUpApp },
    { label: 'Hide', choose: () => hide(app) },
  ];
  const hiddenCount = state.hiddenApps.length;
  if (hiddenCount) items.push({ label: `Show hidden apps (${hiddenCount})`, choose: showHiddenApps });

  menu.replaceChildren(...items.map(createItem));
  placeNextTo(tile);
  applyGlass(menu);
  menu.classList.add('open');
  state.zone = 'menu';
  highlightItem(0);
  playSelect(boxOnStage(tile).centreX);
}

function createItem({ label }: MenuItem, index: number): HTMLElement {
  const element = createDiv('', label);
  element.dataset.menu = String(index);
  element.setAttribute('role', 'menuitem');
  return element;
}

/** Above the tile, or below it if there is no room. */
function placeNextTo(tile: HTMLElement): void {
  const box = boxOnStage(tile);
  const topIfAbove = box.top - (PADDING + ITEM_HEIGHT * items.length) - GAP_TO_TILE;
  const fitsAbove = topIfAbove > 20;
  const left = clamp(box.centreX - WIDTH / 2, SCREEN_MARGIN, STAGE_WIDTH - WIDTH - SCREEN_MARGIN);
  menu.style.left = `${left}px`;
  menu.style.top = `${fitsAbove ? topIfAbove : box.top + box.height + GAP_TO_TILE}px`;
  menu.style.transformOrigin = fitsAbove ? '50% 100%' : '50% 0';
}

export function closeMenu(): void {
  menu.classList.remove('open');
  state.zone = 'row';
}

export function moveInMenu(step: number): void {
  const index = clamp(state.menuItem + step, 0, items.length - 1);
  if (index === state.menuItem) return;
  highlightItem(index);
  playMove(undefined, 'small');
}

function highlightItem(index: number): void {
  state.menuItem = index;
  [...menu.children].forEach((element, position) => element.classList.toggle('on', position === index));
}

export function chooseMenuItem(): void {
  const item = items[state.menuItem];
  closeMenu();
  item.choose();
  draw();
}

function hide(app: App): void {
  hideApp(app);
  const row = currentRow();
  // The last app in a row leaves nothing under the focus
  if (row && currentColumn() >= row.items.length) {
    state.columns[row.key] = Math.max(0, row.items.length - 1);
    draw();
  }
  showToast(`${app.title} is hidden. Hold OK on any app to show it again.`);
}

/** Opens the menu for the focused app. Returns false if something else has focus. */
export function openMenuForFocus(): boolean {
  const row = currentRow();
  const tile = focusedTile();
  if (row?.kind !== 'app' || !tile) return false;
  openMenu(row.items[currentColumn()], tile);
  return true;
}
