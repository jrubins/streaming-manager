import { showStatus, type UpdateWatchlistShow, type WatchlistShow } from '@app/shared';
import { cn } from 'cn';
import { Check, Trash2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Poster } from '@/features/rotation/poster-strip';
import { formatList } from '@/lib/format';

interface WatchlistRowProps {
  show: WatchlistShow;
  /** Provider key → name. */
  providerName: (key: string) => string;
  /** Provider keys the household has (active or paused). */
  householdKeys: ReadonlySet<string>;
  onChange: (changes: UpdateWatchlistShow) => void;
  onRemove: () => void;
  pending?: boolean;
}

const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthOnly = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' });
const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** The season picker's value for a series not started (seasonsWatched 0 is "On season 1"). */
const NOT_STARTED = 'not-started';

/** One segment per aired season, filled once watched, and a dashed one for the next season. */
function SeasonBar({ show }: { show: WatchlistShow }) {
  if (!show.seasons || show.seasons.aired === 0) return null;
  return (
    <div className="mt-2 flex max-w-xs gap-0.5" aria-hidden>
      {Array.from({ length: show.seasons.aired }, (_, i) => (
        <span
          key={i}
          className={cn(
            'h-1.5 flex-1 rounded-full',
            i < show.seasonsWatched ? 'bg-primary' : 'bg-muted',
          )}
        />
      ))}
      {show.seasons.next ? (
        <span className="h-1.5 flex-1 rounded-full border border-dashed border-resume/60" />
      ) : null}
    </div>
  );
}

/** Where the household is with a title, in words. */
function progress(show: WatchlistShow): { line: string; note: string | null } {
  const status = showStatus(show);
  const seasons = show.seasons;
  const count = seasons ? `${seasons.aired} ${seasons.aired === 1 ? 'season' : 'seasons'}` : null;
  switch (status.kind) {
    case 'movie':
      return { line: 'Movie', note: null };
    case 'not-started':
      return { line: count ? `Not started · ${count}` : 'Not started', note: null };
    case 'watching':
      return {
        line: `On season ${status.season}${seasons ? ` of ${seasons.aired}` : ''}`,
        note: null,
      };
    case 'caught-up':
      return {
        line: `Caught up through season ${show.seasonsWatched}`,
        note:
          status.returns === null
            ? `Season ${status.nextSeason ?? show.seasonsWatched + 1} · date not announced`
            : `Season ${status.nextSeason} · ${day.format(asDate(status.returns))} · on the plan for ${monthOnly.format(asDate(status.returns))}`,
      };
    case 'finished':
      return {
        line: show.mediaType === 'movie' ? 'Watched' : `Finished${count ? ` · ${count}` : ''}`,
        note: null,
      };
  }
}

/** A title on the watchlist: where it streams, how far along the household is, and its actions. */
export function WatchlistRow({
  show,
  providerName,
  householdKeys,
  onChange,
  onRemove,
  pending = false,
}: WatchlistRowProps) {
  const status = showStatus(show);
  const { line, note } = progress(show);
  const ours = show.providerKeys.filter((key) => householdKeys.has(key));
  const streams =
    show.providerKeys.length === 0
      ? 'Not streaming'
      : ours.length > 0
        ? `On ${formatList(ours.map(providerName))}`
        : `Only on ${formatList(show.providerKeys.map(providerName))}`;
  const aired = show.seasons?.aired ?? null;
  const canFinishSeason =
    show.mediaType === 'tv' && (status.kind === 'not-started' || status.kind === 'watching');

  return (
    <article aria-label={show.title} className="flex gap-3 px-4 py-3 sm:gap-4">
      <Poster
        show={show}
        className={cn(
          'w-11 shrink-0 self-start sm:w-13 sm:self-center',
          status.kind === 'finished' && 'grayscale',
        )}
        decorative
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold">{show.title}</h3>
          <p className="text-sm">
            <span className="font-medium">{line}</span>
            <span className="text-muted-foreground"> · {streams}</span>
          </p>
          {note ? (
            <p
              className={cn(
                'mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium',
                status.kind === 'caught-up' && status.returns
                  ? 'bg-resume-soft text-resume'
                  : 'bg-muted text-muted-foreground',
              )}
            >
              {note}
            </p>
          ) : null}
          <SeasonBar show={show} />
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {show.mediaType === 'tv' && aired !== null && aired > 0 && !show.watched ? (
            <Select
              value={
                show.seasonsWatched === 0 && !show.started
                  ? NOT_STARTED
                  : String(Math.min(show.seasonsWatched, aired))
              }
              disabled={pending}
              onValueChange={(value) =>
                onChange(
                  value === NOT_STARTED
                    ? { seasonsWatched: 0, started: false }
                    : { seasonsWatched: Number(value), started: true },
                )
              }
            >
              <SelectTrigger
                size="sm"
                aria-label={`Where you are in ${show.title}`}
                className="w-40"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {/* Newest first: Caught up, the latest season down to season 1, Not started. */}
                {Array.from({ length: aired + 1 }, (_, i) => aired - i).map((watched) => (
                  <SelectItem key={watched} value={String(watched)}>
                    {watched === aired ? 'Caught up' : `On season ${watched + 1}`}
                  </SelectItem>
                ))}
                <SelectItem value={NOT_STARTED}>Not started</SelectItem>
              </SelectContent>
            </Select>
          ) : null}
          {canFinishSeason ? (
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => onChange({ seasonsWatched: show.seasonsWatched + 1, started: true })}
            >
              <Check aria-hidden />
              Finished season {show.seasonsWatched + 1}
            </Button>
          ) : null}
          {show.mediaType === 'movie' || show.watched ? (
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => onChange({ watched: !show.watched })}
              aria-label={
                show.watched ? `Mark ${show.title} unwatched` : `Mark ${show.title} watched`
              }
            >
              {show.watched ? <Undo2 aria-hidden /> : <Check aria-hidden />}
              {show.watched ? 'Unwatch' : 'Watched'}
            </Button>
          ) : null}
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={pending}
            onClick={onRemove}
            aria-label={`Remove ${show.title}`}
            title="Remove"
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      </div>
    </article>
  );
}
