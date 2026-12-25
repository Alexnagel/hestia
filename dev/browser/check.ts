// Drives the launcher with remote-control keys and checks what happened.
// Run in the page: await runChecks()
import { BACK, DOWN, LEFT, OK, RIGHT, UP, hold, press, pressTimes, sendKey, wait } from './keys';

declare global {
  interface Window {
    runChecks(): Promise<string[]>;
  }
}

const { kit, kitLog } = window;
const state = () => window.Hestia.state();
let results: string[] = [];

function check(name: string, passed: boolean): void {
  results.push(passed ? `ok   ${name}` : `FAIL ${name} ${JSON.stringify(state())}`);
}

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`nothing matches ${selector}`);
  return element;
}

const textOf = (selector: string) => find(selector).textContent ?? '';
const boxOf = (selector: string) => find(selector).getBoundingClientRect();
const focusedTiles = () => document.querySelectorAll('.tile.on').length;
const isOnPlexIn = (row: string, column: number) =>
  state().focus === 'cdp-30' && state().row === row && state().col === column;

window.runChecks = async () => {
  results = [];
  await checkDockAndShelf();
  await checkTitleRows();
  await checkDockBorder();
  await checkAppsAndInputs();
  await checkOpening();
  await checkOptions();
  await checkPlaying();
  await checkFastRepeat();
  checkStandby();
  await checkDeleting();
  return results;
};

function checkStandby(): void {
  const { classList } = find('#stage');
  const isDim = () => classList.contains('idle');
  const realNow = Date.now;

  kit.beat(false);
  classList.add('idle');
  kit.beat(false);
  check('stays dim while the TV is on', isDim());
  kit.beat(true);
  check('is bright again while the TV is off', !isDim());

  classList.add('idle');
  kit.beat(false);
  check('is bright after standby', !isDim());

  classList.add('idle');
  Date.now = () => realNow() + 60_000;
  kit.beat(false);
  Date.now = realNow;
  check('is bright after the TV slept without saying so', !isDim());
  kit.beat(false);
}

/** Last, because the app stays gone until the page is loaded again. */
async function checkDeleting(): Promise<void> {
  const menuItems = () => [...document.querySelectorAll('#menu [data-menu]')].map((item) => item.textContent);
  const shows = (id: string) =>
    [...document.querySelectorAll('.app img')].some((icon) => icon.matches(`[src*="${id}"]`));
  const openDelete = async () => {
    await hold(OK);
    await pressTimes(menuItems().length - 1, DOWN);
    await press(OK);
  };
  kit.home();
  await wait(30);
  kitLog.length = 0;

  while (state().focus !== 'com.tvweb.iptv' && state().col !== 5) await press(RIGHT);
  await hold(OK);
  check(
    'Glasshouse’s own app cannot be deleted',
    state().focus === 'com.tvweb.iptv' && !menuItems().includes('Delete'),
  );
  await press(BACK);

  while (state().col !== 5) await press(RIGHT);
  check('the last app in the dock has focus', state().focus === 'videoland2021');
  await openDelete();
  check(
    'Delete asks first, with Cancel selected',
    state().zone === 'menu' && textOf('#menu .on') === 'Cancel',
  );
  await press(OK, 100);
  check('Cancel deletes nothing', state().zone === 'row' && kitLog.length === 0);

  kit.refuseToDelete = true;
  await openDelete();
  await press(DOWN);
  await press(OK, 200);
  check(
    'says so when the TV refuses',
    textOf('#toast').includes('couldn’t be deleted') && shows('videoland2021'),
  );

  kit.refuseToDelete = false;
  kitLog.length = 0;
  await openDelete();
  await press(DOWN);
  await press(OK, 200);
  check(
    'Delete removes the app from the TV',
    kitLog.length === 1 && kitLog[0].join() === 'delete,videoland2021',
  );
  check(
    'and from the screen, with focus on the next',
    !shows('videoland2021') && state().col === 5 && focusedTiles() === 1,
  );
}

async function checkDockAndShelf(): Promise<void> {
  kit.home();
  await wait(50);
  check('starts on Plex in the dock', isOnPlexIn('dock', 0) && focusedTiles() === 1);
  await press(LEFT);
  check('stops at the left edge', state().col === 0);
  await pressTimes(9, RIGHT);
  check('stops at the right edge', state().col === 5);
  await pressTimes(5, LEFT);

  await press(UP);
  check('Up enters the shelf', state().zone === 'shelf');
  await press(RIGHT);
  check('Right turns the shelf', state().shelfAt === 1);
  await pressTimes(2, LEFT);
  check('the shelf wraps round', state().shelfAt === 7);
  await press(OK);
  check('OK opens that title', state().detail === '100');
  await press(BACK);
  check('Back returns to the shelf', state().zone === 'shelf' && !state().detail);
  await press(BACK);
}

async function checkTitleRows(): Promise<void> {
  await press(DOWN);
  check('Down reaches Continue Watching', state().row === 'plex');
  await pressTimes(9, RIGHT);
  await wait(1500);
  const card = boxOf('.tile.on');
  const isOnScreen = card.left >= 0 && card.right <= innerWidth && card.bottom <= innerHeight + 1;
  check('the last card is fully on screen', state().col === 7 && isOnScreen);

  await press(DOWN);
  check('Down reaches Recently Added TV', state().row === 'tv' && textOf('.tile.on .sub') === '17 episodes');
  await wait(400);
  check('and names the row above the title', textOf('#info .from') === 'Recently Added TV');
  await press(RIGHT);
  check('a season says which', textOf('.tile.on .sub').startsWith('Season 3'));

  await press(DOWN);
  check('then Recently Added Films', state().row === 'films' && textOf('.tile.on .sub') === '2022');
  await pressTimes(9, RIGHT);
  await wait(900);
  const pictures = [...document.querySelectorAll<HTMLImageElement>('.wide img')];
  const allLoaded = pictures.every((picture) => !picture.dataset.src && picture.naturalWidth > 0);
  check('every picture passed has loaded', state().col === 4 && allLoaded);

  await press(OK);
  await wait(250);
  check('a new film offers Play', textOf('.act') === 'Play');
  await pressTimes(2, BACK);
  check('Back goes to the start', state().row === 'dock' && state().col === 0);
}

async function checkDockBorder(): Promise<void> {
  const scale = boxOf('#plate').width / 1828;
  const gaps: number[] = [];
  for (let column = 0; column < 6; column++) {
    if (column) await press(RIGHT);
    await wait(700);
    const plate = boxOf('#plate');
    const tile = boxOf('.tile.on');
    const smallest = Math.min(
      tile.left - plate.left,
      plate.right - tile.right,
      tile.top - plate.top,
      plate.bottom - tile.bottom,
    );
    gaps.push(Math.round(smallest / scale));
  }
  check(
    `the focused app stays inside the dock border: ${gaps}`,
    gaps.every((gap) => gap >= 16),
  );
  await press(BACK);
}

async function checkAppsAndInputs(): Promise<void> {
  await pressTimes(2, RIGHT);
  await pressTimes(4, DOWN);
  await press(RIGHT);
  await press(DOWN);
  check('the grid keeps its column, or the nearest', state().row === 'apps1' && state().col === 0);
  await press(DOWN);
  check('Down reaches the inputs', state().row === 'inputs');
  await press(DOWN);
  check('stops at the bottom', state().row === 'inputs');
}

/** The first thing Hestia asked Glasshouse for since the log was emptied. */
const firstRequest = () => JSON.stringify(kitLog[0]);

async function checkOpening(): Promise<void> {
  kitLog.length = 0;
  await press(RIGHT);
  await press(OK, 350);
  check('opens an input, sound output closed first', firstRequest() === '["open","input","i1",false]');

  kit.home();
  await press(RIGHT);
  kitLog.length = 0;
  await press(OK, 350);
  check(
    'opens an app, sound output closed first',
    firstRequest() === '["open","app","youtube.leanback.v4",false]',
  );

  kit.cover(true);
  check('sound output closed while covered', !state().soundOpen);
  kit.cover(false);
}

async function checkOptions(): Promise<void> {
  kit.home();
  await wait(30);
  await hold(OK);
  check('holding OK opens the options', state().zone === 'menu');

  await press(OK);
  check('Move picks the app up', state().moving && state().zone === 'row');
  await pressTimes(2, RIGHT);
  check('arrows carry it', isOnPlexIn('dock', 2));
  await press(DOWN);
  check('and across rows', isOnPlexIn('apps0', 2));
  await press(UP);
  await press(OK);
  check('OK puts it down and saves the order', !state().moving && kit.store.order?.[2] === 'cdp-30');

  await hold(OK);
  await press(DOWN);
  await press(OK, 80);
  check('Hide removes it and saves', kit.store.hidden?.join() === 'cdp-30' && state().focus !== 'cdp-30');

  await hold(OK);
  await pressTimes(2, DOWN);
  await press(OK, 120);
  const appCount = document.querySelectorAll('.app').length;
  check('hidden apps come back in place', kit.store.hidden?.length === 0 && appCount === 13);
  kit.store.order = null;
}

async function checkPlaying(): Promise<void> {
  kit.home();
  await press(DOWN);
  while (state().col) await press(LEFT);
  kitLog.length = 0;
  await press(OK);
  await press(OK, 1200);
  check('Play opens Plex first', kitLog[0]?.[2] === 'cdp-30');

  await wait(1500);
  const log: string[][] = await (await fetch('/plexlog')).json();
  const [, path, target] = log.at(-1) ?? [];
  check('then starts the title on the TV', path === '/player/playback/playMedia' && target === 'tv1');

  await press(BACK);
  await pressTimes(2, RIGHT);
  await press(OK);
  await wait(250);
  const buttons = [...document.querySelectorAll('.act')].map((button) => button.textContent);
  check('a title part-way through offers Resume', buttons.join() === 'Resume,Open Plex');
  await press(BACK);
}

async function checkFastRepeat(): Promise<void> {
  kit.home();
  for (let i = 0; i < 40; i++) sendKey('keydown', [RIGHT, DOWN, LEFT, UP][i % 4]);
  await wait(50);
  check('fast repeat leaves one focus', focusedTiles() === 1);
}
