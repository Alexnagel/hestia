// The parts of window.Glasshouse (version 8) that Iris uses, and what the Plex service sends.
type Done = (err?: Error | null) => void;

interface GlasshouseApp { id: string; title: string; icon?: string; hidden?: boolean }
interface GlasshouseInput { id: string; title: string; hidden?: boolean; unused?: boolean }

interface GlasshouseKit {
  version: number;
  catalogue(cb: (err: Error | null, catalogue: { apps: GlasshouseApp[]; inputs: GlasshouseInput[] }) => void): void;
  open(kind: 'app' | 'input', id: string, cb: Done): void;
  weather(cb: (err: Error | null, weather?: { temp?: number | null; unit?: string }) => void): void;
  storage: {
    all(cb: (err: Error | null, values: Record<string, any>) => void): void;
    get(key: string, cb: (err: Error | null, value: any) => void): void;
    set(key: string, value: unknown, cb: Done): void;
    onChange(cb: () => void): void;
  };
  onCovered(cb: (covered: boolean) => void): void;
  onHome(cb: () => void): void;
  onChanged(cb: () => void): void;
  onWheel?(cb: (step: number, direction: 'vertical' | 'horizontal') => void): void;
}

interface Title {
  id: string; title: string; year: number | null; summary: string; rating: string;
  minutes: number | null; progress: number; left: number | null;
  episode: { season: number | null; number: number | null; title: string } | null;
  group: { season: number | null; episodes: number | null } | null;
  wide: string | null; poster: string | null; art: string | null; logo: string | null;
}

interface Window {
  Glasshouse: GlasshouseKit;
  Iris: { state(): Record<string, any> };
  webkitAudioContext?: typeof AudioContext;
  // The browser preview and its checks
  kit: { cover(covered: boolean): void; home(): void; store: Record<string, any> };
  kitLog: any[];
  lastPoster: number[];
  runChecks(): Promise<string[]>;
  runStates(): Promise<string[]>;
}
declare var Iris: Window['Iris'];
declare var kit: Window['kit'];
declare var kitLog: Window['kitLog'];
