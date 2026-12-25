// Stands in for the script Glasshouse adds on the TV.
import type { GlassStyle, Glasshouse, Heartbeat, StoredValues } from '../../src/types';

type LogEntry =
  | ['open', kind: string, id: string, soundOpen: boolean]
  | ['set', key: string, value: string]
  | ['delete', id: string];

declare global {
  interface Window {
    /** Does what the TV would do, and shows what Hestia stored. */
    kit: {
      cover(covered: boolean): void;
      beat(screenOff: boolean): void;
      refuseToDelete: boolean;
      home(): void;
      store: StoredValues;
    };
    kitLog: LogEntry[];
  }
}

const APPS = [
  ['com.webos.app.discovery', 'Apps'],
  ['cdp-30', 'Plex'],
  ['com.apple.appletv', 'Apple TV'],
  ['youtube.leanback.v4', 'YouTube'],
  ['com.webos.app.multiviewsettings', 'Multi View'],
  ['com.webos.app.homeconnect', 'Home Hub'],
  ['com.webos.app.browser', 'Web Browser'],
  ['com.webos.app.mediadiscovery', 'Media Player'],
  ['nlziet', 'NLZIET'],
  ['videoland2021', 'Videoland'],
  ['sbs.eu.temp', 'KIJK'],
  ['org.webosbrew.hbchannel', 'Homebrew Channel'],
  ['com.tvweb.dashboard', 'Glasshouse'],
  ['com.tvweb.iptv', 'Glasshouse IPTV'],
  ['com.webos.app.voice', 'Voice'],
];
const INPUTS = [
  { id: 'i0', title: 'Live TV' },
  { id: 'i1', title: 'PlayStation 5' },
  { id: 'i2', title: 'HDMI 2' },
  { id: 'i3', title: 'HDMI 3', unused: true },
];

const options = new URLSearchParams(location.search);
const store: StoredValues = {
  service: options.get('service') ?? location.origin.replace(/:\d+$/, ':8099'),
  sounds: true,
  glass: (options.get('glass') ?? 'full') as GlassStyle,
  autoplay: options.get('autoplay') !== '0',
};
const coveredListeners: ((covered: boolean) => void)[] = [];
const beatListeners: ((heartbeat: Heartbeat) => void)[] = [];
const homeListeners: (() => void)[] = [];

window.kitLog = [];
window.kit = {
  cover: (covered) => coveredListeners.forEach((listener) => listener(covered)),
  beat: (screenOff) => beatListeners.forEach((listener) => listener({ screenOff })),
  home: () => homeListeners.forEach((listener) => listener()),
  refuseToDelete: false,
  store,
};

/** The dashboard's uninstall, which has no call in window.Glasshouse. */
const realFetch = window.fetch;
window.fetch = async (input, init) => {
  if (input !== '/api/apps/uninstall') return realFetch(input, init);
  const { id } = JSON.parse(String(init?.body));
  window.kitLog.push(['delete', id]);
  await new Promise<void>((resolve) => later(resolve));
  if (window.kit.refuseToDelete) return Response.json({ ok: false, error: 'no' }, { status: 400 });
  APPS.splice(
    APPS.findIndex(([appId]) => appId === id),
    1,
  );
  return Response.json({ ok: true, id });
};

/** The TV never answers at once either. */
function later(answer: () => void): void {
  setTimeout(answer, 30);
}

const glasshouse: Glasshouse = {
  version: 8,
  catalogue(callback) {
    const apps = APPS.map(([id, title]) => ({ id, title, icon: `/icons/${id}.png`, hidden: false }));
    later(() => callback(null, { apps, inputs: INPUTS }));
  },
  open(kind, id, callback) {
    window.kitLog.push(['open', kind, id, window.Hestia.state().soundOpen]);
    later(() => callback(options.get('open') === 'fail' ? new Error('no') : null));
  },
  weather(callback) {
    later(() => callback(null, { temp: 4.2, unit: 'C' }));
  },
  storage: {
    all: (callback) => later(() => callback(null, { ...store })),
    set(key, value, callback) {
      store[key] = value;
      window.kitLog.push(['set', key, JSON.stringify(value)]);
      later(() => callback(null));
    },
    onChange() {},
  },
  onCovered: (listener) => void coveredListeners.push(listener),
  onBeat: (listener) => void beatListeners.push(listener),
  onHome: (listener) => void homeListeners.push(listener),
  onChanged() {},
  onWheel() {},
};
window.Glasshouse = glasshouse;
