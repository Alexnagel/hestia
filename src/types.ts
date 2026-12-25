// The parts of window.Glasshouse (version 8) that Hestia uses, and what the Plex service sends.

export type Done = (error?: Error | null) => void;

export interface App {
  id: string;
  title: string;
  icon?: string;
  hidden?: boolean;
}

export interface Input {
  id: string;
  title: string;
  hidden?: boolean;
  unused?: boolean;
}

export interface Weather {
  temp?: number | null;
  unit?: string;
}

/** What Glasshouse keeps for Hestia: its settings, and the order and hidden apps that Hestia saves. */
export interface StoredValues {
  service?: string;
  sounds?: boolean;
  glass?: GlassStyle;
  autoplay?: boolean;
  order?: string[] | null;
  hidden?: string[];
}

export type GlassStyle = 'full' | 'blur' | 'simple';

/** What Glasshouse reports every 5 seconds. */
export interface Heartbeat {
  /** The TV is in standby, or only its screen is off. */
  screenOff: boolean;
}

export interface Glasshouse {
  version: number;
  catalogue(callback: (error: Error | null, catalogue: { apps: App[]; inputs: Input[] }) => void): void;
  open(kind: 'app' | 'input', id: string, callback: Done): void;
  weather(callback: (error: Error | null, weather?: Weather) => void): void;
  storage: {
    all(callback: (error: Error | null, values: StoredValues) => void): void;
    set<Key extends keyof StoredValues>(key: Key, value: StoredValues[Key], callback: Done): void;
    onChange(callback: () => void): void;
  };
  /** Another app covers the launcher, or no longer does. */
  onCovered(callback: (covered: boolean) => void): void;
  /** The Home button was pressed while the launcher was already showing. */
  onHome(callback: () => void): void;
  /** Apps or inputs were added or removed. */
  onChanged(callback: () => void): void;
  onBeat(callback: (heartbeat: Heartbeat) => void): void;
  onWheel?(callback: (step: number, direction: 'vertical' | 'horizontal') => void): void;
}

export interface Episode {
  season: number | null;
  number: number | null;
  title: string;
}

/** Several new episodes shown as one card: a season, or a whole show when `season` is null. */
export interface EpisodeGroup {
  season: number | null;
  episodes: number | null;
}

/** A film, episode, season or show from Plex. Pictures are paths on the Plex service. */
export interface Title {
  id: string;
  title: string;
  year: number | null;
  summary: string;
  rating: string;
  minutes: number | null;
  /** How much has been watched, from 0 to 1. */
  progress: number;
  /** Minutes left to watch, for a title that was started. */
  left: number | null;
  episode: Episode | null;
  group: EpisodeGroup | null;
  wide: string | null;
  poster: string | null;
  art: string | null;
  logo: string | null;
}

/** The answer to GET /v1/continue: either the lists, or an error. */
export interface TitlesResponse {
  items?: Title[];
  tv?: Title[];
  films?: Title[];
  error?: string;
}

/** What the browser checks read. */
export interface HestiaSnapshot {
  zone: string;
  row: string | null;
  col: number | null;
  focus: string | null;
  detail: string | null;
  moving: boolean;
  shelfAt: number;
  list: string;
  menu: number;
  soundOpen: boolean;
}

declare global {
  interface Window {
    Glasshouse: Glasshouse;
    Hestia: { state(): HestiaSnapshot };
  }
}
