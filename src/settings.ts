import type { GlassStyle } from './types';

/** The settings from launcher.json, as set in the Glasshouse dashboard. */
export const settings = {
  service: '',
  sounds: true,
  glass: 'full' as GlassStyle,
  autoplay: true,
};

/** The full URL of a path on the Plex service. */
export function serviceUrl(path: string): string {
  return settings.service.replace(/\/+$/, '') + path;
}
