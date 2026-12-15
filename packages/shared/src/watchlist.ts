import { z } from 'zod';

export const MediaTypeSchema = z.enum(['tv', 'movie']);
export type MediaType = z.infer<typeof MediaTypeSchema>;

/** A show or movie on the household's watchlist, with where it streams in their region. */
export const SeasonInfoSchema = z.object({
  /** Seasons that have started airing (specials not counted). */
  aired: z.number().int(),
  /** The next season, if announced: its number and first air date (YYYY-MM-DD) when known. */
  next: z.object({ number: z.number().int(), airDate: z.iso.date().nullable() }).nullable(),
  /** The series has ended or been cancelled. */
  ended: z.boolean(),
});
export type SeasonInfo = z.infer<typeof SeasonInfoSchema>;

export const WatchlistShowSchema = z.object({
  id: z.number().int(),
  tmdbId: z.number().int(),
  mediaType: MediaTypeSchema,
  title: z.string(),
  year: z.number().int().nullable(),
  posterUrl: z.string().nullable(),
  watched: z.boolean(),
  /** Services it streams on by subscription (not rent or buy), as provider keys. */
  providerKeys: z.string().array(),
  /** Seasons of a series the household has finished. */
  seasonsWatched: z.number().int(),
  /** The household has started the series: with no season finished, it's on season 1. */
  started: z.boolean(),
  /** A series' seasons from TMDB; null for a movie, or before they're known. */
  seasons: SeasonInfoSchema.nullable(),
  providersRefreshedAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
});
export type WatchlistShow = z.infer<typeof WatchlistShowSchema>;

export const AddToWatchlistSchema = z.object({
  tmdbId: z.number().int().positive(),
  mediaType: MediaTypeSchema,
});
export type AddToWatchlist = z.infer<typeof AddToWatchlistSchema>;

export const UpdateWatchlistShowSchema = z
  .object({
    watched: z.boolean(),
    /** Seasons finished; the next one is the one being watched. */
    seasonsWatched: z.number().int().min(0).max(200),
    /** Started: on season 1 with no season finished, rather than not started. */
    started: z.boolean(),
  })
  .partial()
  .refine((input) => Object.keys(input).length > 0, 'Nothing to update');
export type UpdateWatchlistShow = z.infer<typeof UpdateWatchlistShowSchema>;

export const WatchlistShowIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

/**
 * Where the household is with a title:
 * - movie: a movie not watched yet
 * - not-started / watching: a series with aired seasons left to watch
 * - caught-up: every aired season watched, more to come (returns on `returns`, when known)
 * - finished: watched, or a series that has ended and been watched through
 */
export type ShowStatus =
  | { kind: 'movie' }
  | { kind: 'not-started' }
  | { kind: 'watching'; season: number }
  | { kind: 'caught-up'; nextSeason: number | null; returns: string | null }
  | { kind: 'finished' };

/** What a title's status depends on; `started` is optional (false when left out). */
type StatusInput = Pick<WatchlistShow, 'mediaType' | 'watched' | 'seasonsWatched' | 'seasons'> & {
  started?: boolean;
};

export function showStatus(show: StatusInput): ShowStatus {
  if (show.watched) return { kind: 'finished' };
  if (show.mediaType === 'movie') return { kind: 'movie' };
  const { seasons, seasonsWatched } = show;
  // Seasons not known yet: treat it as still being watched.
  if (seasons === null || seasonsWatched < seasons.aired) {
    return seasonsWatched === 0 && !show.started
      ? { kind: 'not-started' }
      : { kind: 'watching', season: seasonsWatched + 1 };
  }
  if (seasons.next) {
    return { kind: 'caught-up', nextSeason: seasons.next.number, returns: seasons.next.airDate };
  }
  return seasons.ended
    ? { kind: 'finished' }
    : { kind: 'caught-up', nextSeason: null, returns: null };
}

/**
 * When a title has something to watch: `today` for now, the day its next season starts for a
 * caught-up series, or null when there's nothing to watch (finished, or no return date yet).
 */
export function availableFrom(show: StatusInput, today: string): string | null {
  const status = showStatus(show);
  if (status.kind === 'finished') return null;
  if (status.kind === 'caught-up') {
    if (status.returns === null) return null;
    return status.returns > today ? status.returns : today;
  }
  return today;
}
