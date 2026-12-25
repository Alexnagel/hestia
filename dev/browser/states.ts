// The states a launcher can start in, each in its own frame: await runStates()
import { DOWN, sendKey, wait } from './keys';

declare global {
  interface Window {
    runStates(): Promise<string[]>;
  }
}

interface StartState {
  mode: string;
  /** Part of the message under Continue Watching. */
  message: string;
  /** Where Down goes from the dock. It has to skip a row that only holds a message. */
  rowBelow: string;
}

const START_STATES: StartState[] = [
  { mode: 'empty', message: 'Nothing on the go', rowBelow: 'apps0' },
  { mode: 'unreachable', message: 'Can’t reach the Plex service', rowBelow: 'apps0' },
  { mode: 'revoked', message: 'needs a new sign-in', rowBelow: 'apps0' },
  { mode: 'idle', message: 'Nothing on the go', rowBelow: 'tv' },
  { mode: 'norecent', message: '', rowBelow: 'plex' },
  { mode: 'ok', message: '', rowBelow: 'plex' },
];

async function checkStart({ mode, message, rowBelow }: StartState): Promise<string> {
  const isUnreachable = mode === 'unreachable';
  await fetch(`/control?mode=${isUnreachable ? 'ok' : mode}`);

  const frame = document.createElement('iframe');
  const nobodyListens = '&service=http://127.0.0.1:1';
  frame.src = `/?glass=simple&n=${Math.random()}${isUnreachable ? nobodyListens : ''}`;
  frame.style.cssText = 'position:fixed;width:1920px;height:1080px;left:-4000px';
  document.body.append(frame);
  await wait(1800);

  const launcher = frame.contentWindow!;
  const shown = launcher.document.querySelector('.note')?.textContent ?? '';
  sendKey('keydown', DOWN, launcher);
  const row = launcher.Hestia.state().row;
  frame.remove();

  const passed = shown.includes(message) && row === rowBelow;
  return `${passed ? 'ok  ' : 'FAIL'} ${mode}: "${shown}" down goes to ${row}`;
}

window.runStates = async () => {
  const results: string[] = [];
  for (const start of START_STATES) results.push(await checkStart(start));
  return results;
};
