// The time and the weather in the corner.
import { byId } from './dom';
import { applyGlass } from './glass';
import { glasshouse } from './glasshouse';
import { state } from './state';

const MINUTE = 60_000;

const time = byId('time');
const weather = byId('weather');
const clock = byId('clock');
let nextMinute = 0;

/** Shows the time, and keeps it right until another app covers the launcher. */
export function updateClock(): void {
  time.textContent = new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  clearTimeout(nextMinute);
  if (!state.covered) nextMinute = setTimeout(updateClock, MINUTE - (Date.now() % MINUTE) + 50);
}

export function updateWeather(): void {
  glasshouse.weather((error, report) => {
    const temperature = error ? null : report?.temp;
    weather.textContent = temperature == null ? '' : `${Math.round(temperature)}°`;
    applyGlass(clock); // it may have become wider
  });
}
