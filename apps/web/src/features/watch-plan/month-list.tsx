import type { WatchPlanMonth } from '@app/shared';
import { cn } from 'cn';
import { useState } from 'react';
import { formatList, formatPrice } from '@/lib/format';
import { DRAG_TYPE, inPlan, monthName } from './months';

interface MonthListProps {
  months: readonly WatchPlanMonth[];
  selected: string;
  onSelect: (month: string) => void;
  /** A title dropped on a month. */
  onDrop: (showId: number, month: string) => void;
  /** Set while a title is being dragged, to show where it can go. */
  dragging?: boolean;
}

/** The plan's months, each with its services, cost and savings; titles can be dropped on them. */
export function MonthList({
  months,
  selected,
  onSelect,
  onDrop,
  dragging = false,
}: MonthListProps) {
  const [over, setOver] = useState<string | null>(null);
  return (
    <ul className="surface overflow-hidden" aria-label="Months">
      {months.map((m) => {
        const services = m.entries.filter(inPlan).map((e) => e.offering.name);
        return (
          <li key={m.month} className="border-t first:border-t-0">
            <button
              type="button"
              aria-current={m.month === selected ? 'true' : undefined}
              onClick={() => onSelect(m.month)}
              onDragOver={(event) => {
                if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
                event.preventDefault();
                setOver(m.month);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(event) => {
                event.preventDefault();
                setOver(null);
                const id = Number(event.dataTransfer.getData(DRAG_TYPE));
                if (id > 0) onDrop(id, m.month);
              }}
              className={cn(
                'flex w-full items-center justify-between gap-3 border-l-3 border-transparent px-4 py-3 text-left transition-colors hover:bg-muted/50',
                m.month === selected && 'border-primary bg-primary/8',
                dragging && 'outline-1 -outline-offset-4 outline-primary/30 outline-dashed',
                over === m.month && 'bg-primary/12 outline-2 outline-primary',
              )}
            >
              <span className="min-w-0">
                <span className="block font-semibold">{monthName(m.month)}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {over === m.month
                    ? 'Drop to move here'
                    : services.length > 0
                      ? formatList(services)
                      : 'Nothing planned'}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-semibold tabular-nums">{formatPrice(m.costCents)}</span>
                {m.savingsCents > 0 ? (
                  <span className="block text-xs font-medium text-keep tabular-nums">
                    saves {formatPrice(m.savingsCents)}
                  </span>
                ) : m.savingsCents < 0 ? (
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {formatPrice(-m.savingsCents)} more
                  </span>
                ) : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
