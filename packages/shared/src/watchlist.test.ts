import { describe, expect, it } from 'vitest';
import { availableFrom, showStatus, type SeasonInfo } from './watchlist.ts';

const series = (seasonsWatched: number, seasons: SeasonInfo | null, watched = false) => ({
  mediaType: 'tv' as const,
  watched,
  seasonsWatched,
  seasons,
});
const today = '2026-12-14';

describe('show status', () => {
  it('follows a series through its seasons', () => {
    const seasons = { aired: 3, next: { number: 4, airDate: '2027-01-16' }, ended: false };
    expect(showStatus(series(0, seasons))).toEqual({ kind: 'not-started' });
    expect(showStatus(series(1, seasons))).toEqual({ kind: 'watching', season: 2 });
    // Started with no season finished: on season 1.
    expect(showStatus({ ...series(0, seasons), started: true })).toEqual({
      kind: 'watching',
      season: 1,
    });
    expect(showStatus(series(3, seasons))).toEqual({
      kind: 'caught-up',
      nextSeason: 4,
      returns: '2027-01-16',
    });
    expect(availableFrom(series(1, seasons), today)).toBe(today);
    expect(availableFrom(series(3, seasons), today)).toBe('2027-01-16');
  });

  it('has nothing to watch when caught up with no date, or ended', () => {
    const undated = { aired: 2, next: { number: 3, airDate: null }, ended: false };
    expect(showStatus(series(2, undated))).toEqual({
      kind: 'caught-up',
      nextSeason: 3,
      returns: null,
    });
    expect(availableFrom(series(2, undated), today)).toBeNull();
    const ended = { aired: 2, next: null, ended: true };
    expect(showStatus(series(2, ended))).toEqual({ kind: 'finished' });
    expect(availableFrom(series(2, ended), today)).toBeNull();
  });

  it('treats a returned season as available now, and unknown seasons as watchable', () => {
    const back = { aired: 3, next: { number: 4, airDate: '2026-12-01' }, ended: false };
    expect(availableFrom(series(3, back), today)).toBe(today);
    expect(availableFrom(series(0, null), today)).toBe(today);
    expect(
      availableFrom(
        { mediaType: 'movie', watched: false, seasonsWatched: 0, seasons: null },
        today,
      ),
    ).toBe(today);
    expect(availableFrom(series(0, null, true), today)).toBeNull();
  });
});
