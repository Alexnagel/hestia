export const LEFT = 37;
export const UP = 38;
export const RIGHT = 39;
export const DOWN = 40;
export const OK = 13;
export const BACK = 461;

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function sendKey(type: 'keydown' | 'keyup', keyCode: number, target: Window = window): void {
  const { KeyboardEvent } = target as Window & typeof globalThis;
  target.document.dispatchEvent(new KeyboardEvent(type, { keyCode, bubbles: true, cancelable: true }));
}

export async function press(keyCode: number, waitAfter = 25): Promise<void> {
  sendKey('keydown', keyCode);
  sendKey('keyup', keyCode);
  await wait(waitAfter);
}

export async function pressTimes(times: number, keyCode: number): Promise<void> {
  for (let i = 0; i < times; i++) await press(keyCode);
}

/** Long enough to count as holding. */
export async function hold(keyCode: number): Promise<void> {
  sendKey('keydown', keyCode);
  await wait(620);
  sendKey('keyup', keyCode);
}
