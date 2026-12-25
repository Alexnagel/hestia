// Starts Hestia and reacts to what Glasshouse reports.
import { loadApps, restoreSavedApps } from './apps';
import { updateClock, updateWeather } from './clock';
import { fitStageToWindow, stage } from './dom';
import { glasshouse } from './glasshouse';
import { setGlassStyle } from './glass';
import { stopDimming, wakeScreen } from './idle';
import { cancelMoving } from './moving';
import { goHome } from './navigation';
import { forgetPressedKeys, listenToRemote } from './remote';
import { settings } from './settings';
import { scheduleAutoplay, stopAutoplay } from './shelf';
import { enableSound, isSoundOpen, releaseSound } from './sound';
import { currentColumn, currentRow, focusedId, state } from './state';
import { loadTitles, refreshTitlesIfOld } from './titles';
import type { StoredValues } from './types';

const REFRESH_MS = 5 * 60_000;
const PIXEL_SHIFT_MS = 2 * 60_000;
/** The stage moves around by one pixel, so that still parts wear the OLED panel less. */
const PIXEL_SHIFTS = ['0px 0px', '1px 0px', '1px 1px', '0px 1px'];

function applySettings(values: StoredValues): void {
  const previousService = settings.service;
  settings.service = values.service ?? settings.service;
  settings.sounds = values.sounds ?? settings.sounds;
  settings.glass = values.glass ?? settings.glass;
  settings.autoplay = values.autoplay ?? settings.autoplay;

  enableSound(settings.sounds);
  setGlassStyle(settings.glass);
  scheduleAutoplay();
  if (settings.service !== previousService) void loadTitles();
}

function onCovered(covered: boolean): void {
  state.covered = covered;
  updateClock();
  stopAutoplay();
  void releaseSound();
  if (covered) pause();
  else resume();
}

function pause(): void {
  stopDimming();
  forgetPressedKeys();
  if (state.moving) cancelMoving();
}

function resume(): void {
  state.busy = false;
  wakeScreen();
  updateWeather();
  scheduleAutoplay();
  if (state.titles.status === 'ok') refreshTitlesIfOld();
  else void loadTitles();
}

function refresh(): void {
  if (state.covered) return;
  updateWeather();
  refreshTitlesIfOld();
}

let pixelShift = 0;
function shiftPixels(): void {
  if (state.covered) return;
  pixelShift = (pixelShift + 1) % PIXEL_SHIFTS.length;
  stage.style.translate = PIXEL_SHIFTS[pixelShift];
}

function start(): void {
  fitStageToWindow();
  addEventListener('resize', fitStageToWindow);
  updateClock();
  wakeScreen();
  listenToRemote();

  glasshouse.onCovered(onCovered);
  glasshouse.onHome(goHome);
  glasshouse.onChanged(loadApps);
  glasshouse.storage.onChange(() => {
    glasshouse.storage.all((error, values) => {
      if (!error) applySettings(values);
    });
  });
  setInterval(refresh, REFRESH_MS);
  setInterval(shiftPixels, PIXEL_SHIFT_MS);

  glasshouse.storage.all((_error, stored) => {
    const values = stored ?? {};
    restoreSavedApps(values.order, values.hidden);
    applySettings(values);
    if (!settings.service) void loadTitles(); // says that there is no service
    loadApps();
    updateWeather();
  });
}

// For the browser checks
window.Hestia = {
  state: () => ({
    zone: state.zone,
    row: currentRow()?.key ?? null,
    col: currentRow() ? currentColumn() : null,
    focus: focusedId(),
    detail: state.detail?.id ?? null,
    moving: state.moving,
    shelfAt: state.shelfIndex,
    list: state.titles.status,
    menu: state.menuItem,
    soundOpen: isSoundOpen(),
  }),
};

start();
