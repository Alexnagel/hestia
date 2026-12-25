// Opening apps and inputs, and starting titles in Plex.
import { boxOnStage } from './dom';
import { PLEX_APP, glasshouse } from './glasshouse';
import { serviceUrl } from './settings';
import { playSelect, releaseSound } from './sound';
import { focusedTile, state } from './state';
import { showToast } from './toast';
import type { Done, Title } from './types';

/** Long enough to hear the click before the audio output is given back. */
const CLICK_MS = 190;

export function openApp(id: string, afterwards?: () => void): void {
  open((done) => glasshouse.open('app', id, done), afterwards);
}

export function openInput(id: string): void {
  open((done) => glasshouse.open('input', id, done));
}

function open(start: (done: Done) => void, afterwards?: () => void): void {
  if (state.busy) return;
  state.busy = true;
  const tile = state.zone === 'row' ? focusedTile() : null;
  tile?.classList.add('press');
  playSelect(tile ? boxOnStage(tile).centreX : undefined);

  setTimeout(async () => {
    // The app may need the audio output, so it has to be free first
    await releaseSound().catch(() => {});
    start((error) => {
      state.busy = false;
      tile?.classList.remove('press');
      if (error) showToast('That didn’t open. Try again.');
      else afterwards?.();
    });
  }, CLICK_MS);
}

/** Opens Plex, then has the Plex service start the title in it. */
export function playTitle({ id, title }: Title): void {
  openApp(PLEX_APP, async () => {
    if (!(await requestPlay(id))) {
      showToast(`Plex is open, but “${title}” couldn’t be started from here.`);
    }
  });
}

async function requestPlay(id: string): Promise<boolean> {
  try {
    const response = await fetch(serviceUrl(`/v1/play/${id}`), {
      method: 'POST',
      headers: { 'X-Marquee': '1' }, // the service refuses requests without it
    });
    return response.ok;
  } catch {
    return false;
  }
}
