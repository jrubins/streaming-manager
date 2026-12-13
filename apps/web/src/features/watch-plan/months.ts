import type { RotationEntry, WatchlistShow, WatchPlanMonth } from '@app/shared';

/** "December" or "Dec" for a YYYY-MM month (UTC). */
export function monthName(month: string, style: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat('en-US', { month: style, timeZone: 'UTC' }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
}

export const inPlan = (entry: RotationEntry) =>
  entry.state === 'keep' || entry.state === 'resume' || entry.state === 'subscribe';

/** The planned service that would carry `show` in `month`, if there is one. */
export function plannedCarrier(month: WatchPlanMonth, show: WatchlistShow): string | null {
  const entry = month.entries.find(
    (e) => inPlan(e) && e.offering.includes.some((key) => show.providerKeys.includes(key)),
  );
  return entry?.offering.name ?? null;
}

/** Where a title can move: every month but its own, and out of the plan. */
export interface MoveOption {
  month: string | null;
  label: string;
  hint: string;
}

export function moveOptions(
  months: readonly WatchPlanMonth[],
  show: WatchlistShow,
  current: string | null,
): MoveOption[] {
  const options: MoveOption[] = months
    .filter((m) => m.month !== current)
    .map((m) => {
      const carrier = plannedCarrier(m, show);
      return {
        month: m.month,
        label: monthName(m.month),
        hint: carrier ? `${carrier} already planned` : 'adds a service',
      };
    });
  if (current !== null) options.push({ month: null, label: 'Unscheduled', hint: '' });
  return options;
}

/** The drag-and-drop payload: a watchlist title's id. */
export const DRAG_TYPE = 'application/x-watch-plan-title';
