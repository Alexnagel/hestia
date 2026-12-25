import type { Episode, EpisodeGroup, Title } from './types';

const SEPARATOR = '   ';

function join(parts: (string | number | null | undefined)[], separator = SEPARATOR): string {
  return parts.filter(Boolean).join(separator);
}

/** S2 E5 */
function episodeCode({ season, number }: Episode): string {
  return join([season === null ? '' : `S${season}`, number === null ? '' : `E${number}`], ' ');
}

/** 1 h 45 min */
function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return `${hours ? `${hours} h ` : ''}${minutes % 60} min`;
}

/** Season 3   8 episodes */
function episodeGroup({ season, episodes }: EpisodeGroup): string {
  const seasonName = season === null ? '' : season === 0 ? 'Specials' : `Season ${season}`;
  const count = episodes ? `${episodes} ${episodes === 1 ? 'episode' : 'episodes'}` : '';
  return join([seasonName, count]);
}

/** The small line under a title's card. */
export function cardSubtitle(title: Title, recentlyAdded: boolean): string {
  const { episode, group, left, year } = title;
  if (recentlyAdded && !left) {
    if (group) return episodeGroup(group);
    if (episode) return join([episodeCode(episode), episode.title]);
    return year ? String(year) : '';
  }
  const progress = left ? `${duration(left)} left` : episode ? 'Next episode' : '';
  return join([episode && episodeCode(episode), progress]);
}

/** The line under the large title on the shelf. */
export function shelfSubtitle(title: Title): string {
  const { episode, group, left, minutes, year } = title;
  const length = left ? `${duration(left)} left` : minutes ? duration(minutes) : '';
  if (group) return join([episodeGroup(group), year, length]);
  if (episode) return join([episodeCode(episode), episode.title, length]);
  return join([year, length]);
}
