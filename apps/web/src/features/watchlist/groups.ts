import { showStatus, type WatchlistShow } from '@app/shared';

export const GROUP_KEYS = ['watching', 'coming-back', 'not-started', 'finished'] as const;
export type GroupKey = (typeof GROUP_KEYS)[number];

export const GROUP_LABELS: Record<GroupKey, string> = {
  watching: 'Watching',
  'coming-back': 'Coming back',
  'not-started': 'Not started',
  finished: 'Finished',
};

export const GROUP_HINTS: Record<GroupKey, string> = {
  watching: 'Mark each season as you finish it',
  'coming-back': 'Put on the watch plan for the month they return',
  'not-started': '',
  finished: '',
};

const GROUP_OF = {
  movie: 'not-started',
  'not-started': 'not-started',
  watching: 'watching',
  'caught-up': 'coming-back',
  finished: 'finished',
} as const;

/** The watchlist by where the household is with each title; returning shows soonest first. */
export function groupShows(shows: readonly WatchlistShow[]): Record<GroupKey, WatchlistShow[]> {
  const groups: Record<GroupKey, WatchlistShow[]> = {
    watching: [],
    'coming-back': [],
    'not-started': [],
    finished: [],
  };
  for (const show of shows) groups[GROUP_OF[showStatus(show).kind]].push(show);
  const returns = (show: WatchlistShow) => show.seasons?.next?.airDate ?? '9999';
  groups['coming-back'].sort((a, b) => returns(a).localeCompare(returns(b)));
  return groups;
}
