/** Glasshouse adds this object to the page before Hestia starts. */
export const glasshouse = window.Glasshouse;

/** Plex's app id on LG TVs. */
export const PLEX_APP = 'cdp-30';

/** LG's own apps, Glasshouse's and the Homebrew Channel. The TV or Glasshouse refuses to delete these. */
const NOT_DELETABLE = /^(com\.webos\.|com\.palm\.|com\.tvweb\.|org\.webosbrew\.hbchannel$|airplay$)/;

export function canDeleteApp(id: string): boolean {
  return !NOT_DELETABLE.test(id);
}

/**
 * Deletes an app and its data from the TV, and waits until it is gone. window.Glasshouse has
 * no call for this, so it uses the one behind the dashboard's Apps tab.
 */
export async function deleteApp(id: string): Promise<boolean> {
  try {
    const response = await fetch('/api/apps/uninstall', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const answer: { ok?: boolean } = await response.json();
    return response.ok && answer.ok === true;
  } catch {
    return false;
  }
}
