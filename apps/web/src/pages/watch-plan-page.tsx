import { showStatus, type WatchlistShow, type WatchPlanMonth } from '@app/shared';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { Plus, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { changeFor } from '@/features/rotation/change-for';
import { ServiceLogo } from '@/features/rotation/service-logo';
import {
  providersQueryOptions,
  useCreateService,
  useUpdateService,
} from '@/features/services/queries';
import { AddTitlesSheet } from '@/features/watch-plan/add-titles-sheet';
import { MonthList } from '@/features/watch-plan/month-list';
import { MonthServices } from '@/features/watch-plan/month-services';
import { DRAG_TYPE, monthName, moveOptions } from '@/features/watch-plan/months';
import {
  useAutoPlace,
  useScheduleTitle,
  watchPlanQueryOptions,
} from '@/features/watch-plan/queries';
import { TitleRow } from '@/features/watch-plan/title-row';
import { formatList, formatPrice } from '@/lib/format';

const returnDay = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export function WatchPlanPage() {
  const { data: plan } = useSuspenseQuery(watchPlanQueryOptions);
  const providers = useQuery(providersQueryOptions);
  const schedule = useScheduleTitle();
  const autoPlace = useAutoPlace();
  const createService = useCreateService();
  const updateService = useUpdateService();
  const [selected, setSelected] = useState(plan.months[0]?.month ?? '');
  const [dragging, setDragging] = useState(false);
  const [overWatching, setOverWatching] = useState(false);
  const [adding, setAdding] = useState(false);

  const month: WatchPlanMonth | undefined =
    plan.months.find((m) => m.month === selected) ?? plan.months[0];
  const current = month?.month === plan.months[0]?.month;
  const providerName = (key: string) => providers.data?.find((p) => p.key === key)?.name ?? key;
  const streamsOn = (show: WatchlistShow) => {
    const where =
      show.providerKeys.length > 0
        ? formatList(show.providerKeys.map(providerName))
        : 'not streaming';
    // Which season it's for: the next one of a series coming back, or the one being watched.
    const status = showStatus(show);
    if (status.kind === 'caught-up' && status.returns) {
      return `Season ${status.nextSeason} from ${returnDay.format(new Date(`${status.returns}T00:00:00Z`))} · ${where}`;
    }
    if (status.kind === 'watching') return `Season ${status.season} · ${where}`;
    return where;
  };
  const move = (showId: number, to: string | null) => schedule.mutate({ showId, month: to });
  const pending = schedule.isPending || autoPlace.isPending;

  const months = plan.months.map((m) => monthName(m.month, 'short'));
  const span = months.length > 1 ? `${months[0]}–${months[months.length - 1]}` : months[0];

  return (
    <>
      <PageHeader
        title="Watch plan"
        description="Put titles in the month you'll watch them. Each month gets only the services its titles need."
        actions={
          <div className="surface flex gap-6 px-4 py-2.5" role="group" aria-label="Plan totals">
            <div>
              <p className="text-xs text-muted-foreground">{span}</p>
              <p className="text-lg font-semibold tabular-nums">{formatPrice(plan.totalCents)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">vs keeping everything</p>
              <p className="text-lg font-semibold text-keep tabular-nums">
                {plan.savingsCents > 0 ? `−${formatPrice(plan.savingsCents)}` : formatPrice(0)}
              </p>
            </div>
          </div>
        }
      />

      {/* Phone: months as tabs above the month. */}
      <div
        className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 md:hidden"
        role="group"
        aria-label="Choose a month"
      >
        {plan.months.map((m) => (
          <button
            key={m.month}
            type="button"
            aria-pressed={m.month === month?.month}
            onClick={() => setSelected(m.month)}
            className={cn(
              'shrink-0 rounded-xl border bg-card px-3 py-2 text-left text-sm',
              m.month === month?.month && 'border-2 border-primary bg-primary/8',
            )}
          >
            <span className="block font-semibold">{monthName(m.month, 'short')}</span>
            <span className="tabular-nums">{formatPrice(m.costCents)}</span>
          </button>
        ))}
      </div>

      {/* minmax(0, 1fr) tracks: long, truncated text must not widen the layout past the screen. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 md:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="order-2 space-y-4 md:order-1">
          <div className="hidden md:block">
            <MonthList
              months={plan.months}
              selected={month?.month ?? ''}
              onSelect={setSelected}
              onDrop={move}
              dragging={dragging}
            />
          </div>

          <section aria-labelledby="unscheduled-heading" className="surface p-4">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 id="unscheduled-heading" className="font-semibold">
                Unscheduled
              </h2>
              <span className="text-xs text-muted-foreground">
                {plan.unscheduled.length} {plan.unscheduled.length === 1 ? 'title' : 'titles'}
              </span>
            </div>
            {plan.unscheduled.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Everything on your watchlist has a month.{' '}
                <Link to="/watchlist" className="font-medium text-primary hover:underline">
                  Add titles
                </Link>
              </p>
            ) : (
              <>
                <ul aria-label="Unscheduled titles" className="-mx-2">
                  {plan.unscheduled.map((show) => (
                    <TitleRow
                      key={show.id}
                      show={show}
                      streamsOn={streamsOn(show)}
                      options={moveOptions(plan.months, show, null)}
                      onMove={(to) => move(show.id, to)}
                      onDrag={(id) => setDragging(id !== null)}
                      pending={pending}
                      compact
                    />
                  ))}
                </ul>
                <Button
                  variant="outline"
                  className="mt-2 w-full"
                  disabled={pending}
                  onClick={() => autoPlace.mutate()}
                >
                  <Sparkles aria-hidden />
                  Auto-place
                </Button>
              </>
            )}
          </section>

          <section aria-labelledby="every-month-heading" className="surface p-4">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 id="every-month-heading" className="font-semibold">
                Every month
              </h2>
              {plan.everyMonth.length > 0 ? (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatPrice(
                    plan.everyMonth.reduce(
                      (sum, s) =>
                        sum + (s.perk ? s.perk.monthlyPriceCents : (s.monthlyPriceCents ?? 0)),
                      0,
                    ),
                  )}
                </span>
              ) : null}
            </div>
            <ul className="space-y-2">
              {plan.everyMonth.map((service) => (
                <li key={service.id} className="flex items-center gap-2 text-sm">
                  <ServiceLogo service={service} className="size-6 rounded-md" />
                  {service.name}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              {plan.everyMonth.length === 0 ? 'Services you want every month, for one-offs. ' : ''}
              <Link to="/services" className="font-medium text-primary hover:underline">
                Choose in Services
              </Link>{' '}
              (⋯ → Always keep)
            </p>
          </section>
        </aside>

        {month ? (
          <section
            aria-label={monthName(month.month)}
            className="surface order-1 overflow-hidden md:order-2"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b p-5">
              <div>
                <h2 className="text-xl font-semibold">{monthName(month.month)}</h2>
                <p className="text-sm text-muted-foreground">
                  {month.shows.length === 0
                    ? 'Nothing scheduled'
                    : `${month.shows.length} ${month.shows.length === 1 ? 'title' : 'titles'}`}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-semibold tabular-nums">
                  {formatPrice(month.costCents)}
                </p>
                {month.savingsCents > 0 ? (
                  <p className="text-sm text-keep">
                    saves {formatPrice(month.savingsCents)} vs keeping everything
                  </p>
                ) : null}
              </div>
            </div>

            {/* Titles can be dropped here, as on a month in the list. */}
            <div
              role="group"
              aria-label={`Watching in ${monthName(month.month)}`}
              onDragOver={(event) => {
                if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
                event.preventDefault();
                setOverWatching(true);
              }}
              onDragLeave={(event) => {
                const to = event.relatedTarget;
                if (!(to instanceof Node && event.currentTarget.contains(to))) {
                  setOverWatching(false);
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                setOverWatching(false);
                const id = Number(event.dataTransfer.getData(DRAG_TYPE));
                if (id > 0 && !month.shows.some((s) => s.id === id)) move(id, month.month);
              }}
              className={cn(
                'border-b p-5 transition-colors',
                dragging &&
                  'bg-primary/4 outline-1 -outline-offset-8 outline-primary/30 outline-dashed',
                overWatching && 'bg-primary/10 outline-2 outline-primary',
              )}
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Watching{overWatching ? ` · drop to watch in ${monthName(month.month)}` : ''}
                </h3>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={plan.unscheduled.length === 0}
                  onClick={() => setAdding(true)}
                >
                  <Plus aria-hidden />
                  Add titles
                </Button>
              </div>
              {month.shows.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {plan.unscheduled.length === 0
                    ? 'Nothing left to schedule.'
                    : 'Use Add titles, or drag titles here.'}
                </p>
              ) : (
                <ul aria-label={`Titles in ${monthName(month.month)}`} className="-mx-2">
                  {month.shows.map((show) => (
                    <TitleRow
                      key={show.id}
                      show={show}
                      streamsOn={streamsOn(show)}
                      options={moveOptions(plan.months, show, month.month)}
                      onMove={(to) => move(show.id, to)}
                      onDrag={(id) => setDragging(id !== null)}
                      pending={pending}
                    />
                  ))}
                </ul>
              )}
              {month.uncovered.length > 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Not on any service that meets your preferences:{' '}
                  {formatList(month.uncovered.map((s) => s.title))}.
                </p>
              ) : null}
            </div>

            <div className="p-5">
              <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Services {current ? 'this month' : `in ${monthName(month.month)}`}
              </h3>
              <MonthServices
                month={month.month}
                entries={month.entries}
                current={current}
                pending={createService.isPending || updateService.isPending}
                onDone={(entry) => {
                  const change = changeFor(entry);
                  if (change && 'create' in change) createService.mutate(change.create);
                  else if (change) updateService.mutate(change.update);
                }}
              />
            </div>
          </section>
        ) : null}
      </div>

      {month ? (
        <AddTitlesSheet
          open={adding}
          onOpenChange={setAdding}
          monthLabel={monthName(month.month)}
          titles={plan.unscheduled}
          streamsOn={streamsOn}
          onAdd={(show) => move(show.id, month.month)}
          pending={schedule.isPending}
        />
      ) : null}

      <p className="mt-6 text-sm text-muted-foreground">
        Want one plan for your whole watchlist at once?{' '}
        <Link to="/plan" className="font-medium text-primary hover:underline">
          See the whole-list plan
        </Link>
      </p>
    </>
  );
}
