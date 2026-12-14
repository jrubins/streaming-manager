import type { WatchlistShow } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Poster } from '@/features/rotation/poster-strip';
import { useIsMobile } from '@/hooks/use-mobile';

interface AddTitlesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "December". */
  monthLabel: string;
  /** Unscheduled titles. */
  titles: readonly WatchlistShow[];
  streamsOn: (show: WatchlistShow) => string;
  onAdd: (show: WatchlistShow) => void;
  pending?: boolean;
}

/**
 * Adds unscheduled titles to a month with one tap each: from the bottom of the screen on a
 * phone, from the side on a wider screen. Stays open, so several titles can be added in a row.
 */
export function AddTitlesSheet({
  open,
  onOpenChange,
  monthLabel,
  titles,
  streamsOn,
  onAdd,
  pending = false,
}: AddTitlesSheetProps) {
  const isMobile = useIsMobile();
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const shown = search ? titles.filter((t) => t.title.toLowerCase().includes(search)) : titles;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        className={isMobile ? 'max-h-[85svh] rounded-t-2xl' : 'w-full sm:max-w-md'}
      >
        <SheetHeader>
          <SheetTitle>Add to {monthLabel}</SheetTitle>
          <SheetDescription>Tap a title to watch it in {monthLabel}.</SheetDescription>
        </SheetHeader>
        {titles.length > 6 ? (
          <div className="relative mx-4">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              aria-label="Find a title"
              placeholder="Find a title…"
              className="pl-9"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          {titles.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Everything on your watchlist has a month.{' '}
              <Link to="/watchlist" className="font-medium text-primary hover:underline">
                Add titles to your watchlist
              </Link>
            </p>
          ) : shown.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No unscheduled titles match "{query.trim()}".
            </p>
          ) : (
            <ul aria-label="Unscheduled titles to add" className="divide-y">
              {shown.map((show) => (
                <li key={show.id}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onAdd(show)}
                    className="flex w-full items-center gap-3 py-2.5 text-left disabled:opacity-60"
                  >
                    <Poster show={show} className="w-10 shrink-0" decorative />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        <span className="sr-only">Add </span>
                        {show.title}
                        <span className="sr-only"> to {monthLabel}</span>
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {streamsOn(show)}
                      </span>
                    </span>
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Plus className="size-4" aria-hidden />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="border-t p-4">
          <Button className="w-full" variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
