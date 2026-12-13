import type { WatchlistShow } from '@app/shared';
import { cn } from 'cn';
import { ChevronDown, GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Poster } from '@/features/rotation/poster-strip';
import { DRAG_TYPE, type MoveOption } from './months';

interface TitleRowProps {
  show: WatchlistShow;
  /** Where it streams, by name. */
  streamsOn: string;
  options: readonly MoveOption[];
  onMove: (month: string | null) => void;
  /** Called with the title's id when a drag starts, and null when it ends. */
  onDrag?: (showId: number | null) => void;
  pending?: boolean;
  compact?: boolean;
}

/** A scheduled or unscheduled title: drag it onto a month, or move it with the menu. */
export function TitleRow({
  show,
  streamsOn,
  options,
  onMove,
  onDrag,
  pending = false,
  compact = false,
}: TitleRowProps) {
  return (
    <li
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData(DRAG_TYPE, String(show.id));
        event.dataTransfer.effectAllowed = 'move';
        onDrag?.(show.id);
      }}
      onDragEnd={() => onDrag?.(null)}
      className="group flex items-center gap-3 rounded-xl border border-transparent px-2 py-2 hover:border-border"
    >
      <GripVertical
        className="hidden size-4 shrink-0 cursor-grab text-muted-foreground/60 md:block"
        aria-hidden
      />
      {compact ? null : <Poster show={show} className="w-10 shrink-0" decorative />}
      <div className="min-w-0 flex-1">
        <p className={cn('truncate font-medium', compact && 'text-sm')}>{show.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          {show.mediaType === 'tv' ? 'Series' : 'Movie'}
          {show.year ? ` · ${show.year}` : ''} · {streamsOn}
        </p>
      </div>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" disabled={pending} aria-label={`Move ${show.title}`}>
            Move
            <ChevronDown aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-60">
          <DropdownMenuLabel className="text-xs text-muted-foreground">
            Move {show.title} to
          </DropdownMenuLabel>
          {options.map((option) => (
            <DropdownMenuItem
              key={option.month ?? 'unscheduled'}
              onSelect={() => onMove(option.month)}
              className="justify-between gap-6"
            >
              {option.label}
              <span className="text-xs text-muted-foreground">{option.hint}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
