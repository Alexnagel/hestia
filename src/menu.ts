// The options that open when OK is held on an app.
import { hideApp, loadApps, showHiddenApps } from './apps';
import { STAGE_WIDTH, boxOnStage, byId, clamp, create, createDiv } from './dom';
import { applyGlass } from './glass';
import { canDeleteApp, deleteApp } from './glasshouse';
import { pickUpApp } from './moving';
import { playMove, playSelect } from './sound';
import { currentColumn, currentRow, focusedTile, state } from './state';
import { showToast } from './toast';
import type { App } from './types';
import { draw } from './view';

interface MenuItem {
  label: string;
  /** Shown in red while it has focus. */
  isDestructive?: boolean;
  choose: () => void;
}

const WIDTH = 400;
const GAP_TO_TILE = 26;
const SCREEN_MARGIN = 40;

const menu = byId('menu');
let items: MenuItem[] = [];
/** Apps that the TV is busy deleting. */
const beingDeleted = new Set<string>();

export function openMenu(app: App, tile: HTMLElement): void {
  const options: MenuItem[] = [
    { label: 'Move', choose: pickUpApp },
    { label: 'Hide', choose: () => hide(app) },
  ];
  const hiddenCount = state.hiddenApps.length;
  if (hiddenCount) options.push({ label: `Show hidden apps (${hiddenCount})`, choose: showHiddenApps });
  if (canDeleteApp(app.id) && !beingDeleted.has(app.id)) {
    options.push({ label: 'Delete', isDestructive: true, choose: () => askToDelete(app, tile) });
  }
  showMenu(options, tile);
}

function askToDelete(app: App, tile: HTMLElement): void {
  const options: MenuItem[] = [
    { label: 'Cancel', choose: () => {} },
    { label: 'Delete', isDestructive: true, choose: () => void remove(app) },
  ];
  showMenu(options, tile, `Delete ${app.title}? Its data and sign-in are deleted too.`);
}

function showMenu(options: MenuItem[], tile: HTMLElement, question?: string): void {
  items = options;
  menu.replaceChildren(...items.map(createItem));
  if (question) menu.prepend(create('p', '', question));
  placeNextTo(tile);
  applyGlass(menu);
  menu.classList.add('open');
  state.zone = 'menu';
  highlightItem(0);
  playSelect(boxOnStage(tile).centreX);
}

function createItem({ label, isDestructive }: MenuItem, index: number): HTMLElement {
  const element = createDiv(isDestructive ? 'destructive' : '', label);
  element.dataset.menu = String(index);
  element.setAttribute('role', 'menuitem');
  return element;
}

/** Above the tile, or below it if there is no room. */
function placeNextTo(tile: HTMLElement): void {
  const box = boxOnStage(tile);
  const topIfAbove = box.top - menu.offsetHeight - GAP_TO_TILE;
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
  menu.querySelectorAll('[data-menu]').forEach((element, position) => {
    element.classList.toggle('on', position === index);
  });
}

export function chooseMenuItem(): void {
  const item = items[state.menuItem];
  closeMenu();
  item.choose();
  if (state.zone !== 'menu') draw(); // Delete asks its question in the menu
}

function hide(app: App): void {
  hideApp(app);
  showToast(`${app.title} is hidden. Hold OK on any app to show it again.`);
}

async function remove(app: App): Promise<void> {
  beingDeleted.add(app.id);
  showToast(`Deleting ${app.title}…`);
  const deleted = await deleteApp(app.id);
  beingDeleted.delete(app.id);
  if (deleted) loadApps();
  showToast(deleted ? `${app.title} is deleted.` : `${app.title} couldn’t be deleted.`);
}

/** Opens the menu for the focused app. Returns false if something else has focus. */
export function openMenuForFocus(): boolean {
  const row = currentRow();
  const tile = focusedTile();
  if (row?.kind !== 'app' || !tile) return false;
  openMenu(row.items[currentColumn()], tile);
  return true;
}
