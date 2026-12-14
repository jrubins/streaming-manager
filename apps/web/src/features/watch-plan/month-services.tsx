import type { RotationEntry, WatchPlan } from '@app/shared';
import { cn } from 'cn';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ServiceLogo } from '@/features/rotation/service-logo';
import { formatList, formatPrice } from '@/lib/format';
import { manageLink } from '@/lib/manage-link';
import { monthName } from './months';

interface MonthServicesProps {
  month: string;
  entries: readonly RotationEntry[];
  /** This month's changes can be recorded as done; later months only say when to make them. */
  current: boolean;
  onDone?: (entry: RotationEntry) => void;
  pending?: boolean;
  /** The services wanted every month. */
  everyMonth?: WatchPlan['everyMonth'];
}

function action(entry: RotationEntry, month: string, current: boolean): string {
  const first = current ? 'now' : `${monthName(month, 'short')} 1`;
  switch (entry.state) {
    case 'subscribe':
      return `Subscribe ${first}`;
    case 'resume':
      return `Resume ${first}`;
    case 'pause':
      return current ? 'Pause now' : `Pause by ${monthName(month, 'short')} 1`;
    case 'keep':
      return entry.planChange && entry.plan ? `Switch to ${entry.plan.name}` : 'Keep';
    case 'paused':
      return 'Paused';
  }
}

const RANK: Record<RotationEntry['state'], number> = {
  resume: 0,
  subscribe: 0,
  pause: 1,
  keep: 2,
  paused: 3,
};

/** A month's services: what to keep, start or stop, and what each costs that month. */
export function MonthServices({
  month,
  entries,
  current,
  onDone,
  pending = false,
  everyMonth = [],
}: MonthServicesProps) {
  // The every-month services an entry carries (Disney+ in a Disney+ and Hulu bundle).
  const carried = (entry: RotationEntry) =>
    everyMonth.filter((s) => entry.offering.includes.includes(s.key));
  const pinned = (entry: RotationEntry) => entry.state !== 'pause' && carried(entry).length > 0;
  // "every month" on the service itself; on anything else, which ones it brings along.
  const pinLabel = (entry: RotationEntry) => {
    const services = carried(entry);
    return services.some((s) => s.key === entry.offering.key)
      ? 'every month'
      : `${formatList(services.map((s) => s.name))} every month`;
  };
  // Why pausing something with an every-month service is fine: another entry this month has it.
  const coveredElsewhere = (entry: RotationEntry) => {
    if (entry.state !== 'pause') return null;
    const services = carried(entry);
    if (services.length === 0) return null;
    const cover = entries.find(
      (other) =>
        other !== entry &&
        other.state !== 'pause' &&
        other.state !== 'paused' &&
        services.every((s) => other.offering.includes.includes(s.key)),
    );
    return cover
      ? `${formatList(services.map((s) => s.name))} comes with ${cover.offering.name}`
      : null;
  };
  // Paused services that stay paused are noise; ones kept for every-month services go last.
  const steady = (entry: RotationEntry) => pinned(entry) && entry.state === 'keep';
  const shown = entries
    .filter((e) => e.state !== 'paused')
    .sort(
      (a, b) =>
        Number(steady(a)) - Number(steady(b)) ||
        RANK[a.state] - RANK[b.state] ||
        a.offering.name.localeCompare(b.offering.name),
    );
  if (shown.length === 0) {
    return <p className="text-sm text-muted-foreground">No services this month.</p>;
  }
  return (
    <ul className="divide-y">
      {shown.map((entry) => {
        const change = entry.state !== 'keep' || entry.planChange;
        const covered = coveredElsewhere(entry);
        const link = manageLink({
          name: entry.offering.name,
          manageUrl: entry.offering.manageUrl,
        });
        return (
          <li
            key={entry.offering.key}
            className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5"
          >
            <ServiceLogo service={entry.offering} className="size-8 rounded-lg" />
            <div className="min-w-32 flex-1">
              <p className="truncate text-sm font-medium">{entry.offering.name}</p>
              <p
                className={cn(
                  'text-xs',
                  change ? 'font-medium text-foreground' : 'text-muted-foreground',
                )}
              >
                {action(entry, month, current)}
                {pinned(entry) ? (
                  <span className="ml-1.5 rounded-full bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                    {pinLabel(entry)}
                  </span>
                ) : null}
                {covered ? (
                  <span className="font-normal text-muted-foreground"> · {covered}</span>
                ) : null}
              </p>
            </div>
            {current && change && onDone ? (
              // On a phone the buttons take their own line, under the name.
              <div className="order-last flex basis-full justify-end gap-2 sm:order-none sm:basis-auto">
                <Button variant="ghost" size="sm" asChild>
                  <a href={link.href} target="_blank" rel="noopener noreferrer">
                    <ExternalLink aria-hidden />
                    {link.site ? 'Open' : 'How to'}
                    <span className="sr-only"> {entry.offering.name}</span>
                  </a>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  aria-label={`Done: ${action(entry, month, current)} ${entry.offering.name}`}
                  onClick={() => onDone(entry)}
                >
                  Done
                </Button>
              </div>
            ) : null}
            <span
              className={cn(
                'w-20 text-right text-sm font-semibold tabular-nums',
                entry.state === 'pause' && 'text-muted-foreground line-through',
              )}
            >
              {formatPrice(
                entry.state === 'pause'
                  ? (entry.service?.monthlyPriceCents ?? null)
                  : entry.plannedCostCents,
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
