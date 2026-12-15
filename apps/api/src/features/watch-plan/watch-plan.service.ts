import type { Db } from '@app/db';
import {
  availableFrom,
  currentMonth,
  isoToday,
  monthsFrom,
  optimizePlan,
  type OptimizerSubscription,
  type Month,
  type RotationEntry,
  type RotationState,
  type ScheduleTitle,
  type WatchlistShow,
  type WatchPlan,
  type WatchPlanMonth,
} from '@app/shared';
import { notFound } from '../../lib/http-error.ts';
import type { HouseholdService } from '../household/household.service.ts';
import { splitNeeds, type PlanInputs, type RotationService } from '../rotation/rotation.service.ts';

/** Auto-place puts at most this many titles in a month. */
const TITLES_PER_MONTH = 5;

const IN_PLAN: ReadonlySet<RotationState> = new Set(['keep', 'resume', 'subscribe']);

/**
 * The watch plan: watchlist titles scheduled month by month. Each month is planned like the
 * rotation plan, but only for the titles scheduled in it (plus needed channels and services
 * kept every month), so a service is only paid for in the months its titles are watched.
 */
export function createWatchPlanService(
  db: Db,
  households: HouseholdService,
  rotation: RotationService,
) {
  const Items = db.orm.public.WatchPlanItem;
  const Shows = db.orm.public.WatchlistShow;

  async function placements(householdId: number): Promise<Map<number, Month>> {
    const items = await Items.where({ householdId }).limit(1000).all();
    return new Map(items.map((item) => [item.showId, item.month]));
  }

  /**
   * One month's plan for the given titles, starting from what the household has going into
   * the month (`subscriptions`), so a change is counted against the month before.
   */
  function planMonth(
    inputs: PlanInputs,
    shows: readonly WatchlistShow[],
    subscriptions: MonthSubscription[],
  ) {
    const { offerings, channelNeeds, preferences } = inputs;
    const plan = splitNeeds(
      optimizePlan({
        subscriptions,
        offerings,
        shows: [...shows, ...channelNeeds],
        preferences,
      }),
    );
    // Entries carry the household's own subscription, or none for one it doesn't have yet.
    return {
      ...plan,
      entries: plan.entries.map((entry) => ({ ...entry, service: entry.service?.real ?? null })),
    };
  }

  function build(inputs: PlanInputs, placed: Map<number, Month>, months: Month[]): WatchPlan {
    const { available, monthOf } = placement(inputs.shows, placed, months);

    let before: ReadonlyMap<string, RotationEntry> | null = null;
    const planned = months.map((month) => {
      const shows = available.filter((show) => monthOf(show) === month);
      const plan = planMonth(
        inputs,
        shows,
        before === null
          ? inputs.subscriptions.map((real) => ({ ...real, real }))
          : subscriptionsAfter(inputs, before),
      );
      const inPlan = new Set(
        plan.entries.filter((e) => IN_PLAN.has(e.state)).map((e) => e.offering.key),
      );
      // After the first month, a service's change is from the month before, not from today.
      const previous = before;
      let entries: RotationEntry[] = plan.entries;
      if (previous !== null) {
        entries = plan.entries.flatMap((entry) => {
          const state = monthState(entry, inPlan.has(entry.offering.key), previous);
          return state === 'paused' ? [] : [{ ...entry, state }];
        });
        // A service the month before needed that this month's plan doesn't list at all (one
        // the household doesn't have yet): pause it.
        for (const [key, last] of previous) {
          if (!entries.some((e) => e.offering.key === key)) {
            entries.push({
              ...last,
              state: 'pause',
              plan: null,
              planChange: false,
              plannedCostCents: null,
              shows: [],
              channels: [],
            });
          }
        }
      }
      before = new Map(entries.filter((e) => IN_PLAN.has(e.state)).map((e) => [e.offering.key, e]));
      return { month, shows, entries, uncovered: plan.uncovered, costCents: plan.plannedCostCents };
    });

    // The baseline is today's bill: every active subscription at what it costs now. Services
    // the plan adds aren't in it (they're a cost of the plan), so a month can cost more.
    const keepAllCents = inputs.subscriptions
      .filter((s) => s.status === 'active')
      .reduce(
        (sum, s) => sum + (s.perk ? s.perk.monthlyPriceCents : (s.monthlyPriceCents ?? 0)),
        0,
      );

    const result: WatchPlanMonth[] = planned.map((month) => ({
      ...month,
      keepAllCents,
      savingsCents: keepAllCents - month.costCents,
    }));
    const totalCents = result.reduce((sum, month) => sum + month.costCents, 0);
    return {
      months: result,
      unscheduled: available.filter((show) => monthOf(show) === null),
      everyMonth: inputs.everyMonth.map((key) => {
        const offering = inputs.offerings.find((o) => o.key === key);
        return { key, name: offering?.name ?? key, logoUrl: offering?.logoUrl ?? null };
      }),
      totalCents,
      keepAllTotalCents: keepAllCents * months.length,
      savingsCents: keepAllCents * months.length - totalCents,
    };
  }

  async function findShow(householdId: number, showId: number) {
    const show = await Shows.where({ id: showId, householdId }).first();
    if (!show) throw notFound(`Title ${showId} not found`);
    return show;
  }

  async function place(householdId: number, showId: number, month: Month | null) {
    if (month === null) {
      await Items.where({ showId, householdId }).delete();
      return;
    }
    const existing = await Items.where({ showId, householdId }).first();
    if (existing) await Items.where({ id: existing.id }).update({ month });
    else await Items.create({ householdId, showId, month });
  }

  return {
    async plan(userId: string, count: number): Promise<WatchPlan> {
      const { id: householdId } = await households.context(userId);
      const [inputs, placed] = await Promise.all([
        rotation.inputs(userId),
        placements(householdId),
      ]);
      return build(inputs, placed, monthsFrom(currentMonth(), count));
    },

    async schedule(userId: string, input: ScheduleTitle): Promise<ScheduleTitle> {
      const { id: householdId } = await households.context(userId);
      await findShow(householdId, input.showId);
      await place(householdId, input.showId, input.month);
      return input;
    },

    /**
     * Places each unscheduled title in the month where it adds the least cost (the earliest
     * on a tie), at most a few titles a month. Titles that fit nowhere stay unscheduled.
     */
    async autoPlace(userId: string, count: number): Promise<WatchPlan> {
      const { id: householdId } = await households.context(userId);
      const [inputs, placed] = await Promise.all([
        rotation.inputs(userId),
        placements(householdId),
      ]);
      const months = monthsFrom(currentMonth(), count);
      const { available, monthOf } = placement(inputs.shows, placed, months);
      const byMonth = new Map(months.map((m) => [m, [] as WatchlistShow[]]));
      const waiting: WatchlistShow[] = [];
      for (const show of available) {
        const month = monthOf(show);
        if (month === null) waiting.push(show);
        else byMonth.get(month)?.push(show);
      }
      // An estimate: each month's cost as if starting from today's subscriptions.
      const today = inputs.subscriptions.map((real) => ({ ...real, real }));
      const cost = (shows: readonly WatchlistShow[]) =>
        planMonth(inputs, shows, today).plannedCostCents;

      // Oldest additions first, so long-waiting titles get the earliest months.
      waiting.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id);
      for (const show of waiting) {
        let best: { month: Month; added: number } | null = null;
        for (const month of months) {
          const shows = byMonth.get(month) ?? [];
          if (shows.length >= TITLES_PER_MONTH) continue;
          const added = cost([...shows, show]) - cost(shows);
          if (!best || added < best.added) best = { month, added };
        }
        if (!best) break;
        byMonth.get(best.month)?.push(show);
        placed.set(show.id, best.month);
        await place(householdId, show.id, best.month);
      }
      return build(inputs, placed, months);
    },
  };
}

/**
 * Which titles the plan can use and the month each is in (null: unscheduled):
 * - finished titles, and caught-up series with no return date, have nothing to watch
 * - a caught-up series goes in the month its next season starts, unless scheduled later
 * - a title left in a past month (not watched yet) carries over into this month
 * Titles placed after the last month shown are left out.
 */
function placement(shows: readonly WatchlistShow[], placed: Map<number, Month>, months: Month[]) {
  const first = months[0] ?? currentMonth();
  const last = months[months.length - 1] ?? first;
  const today = isoToday();
  const from = new Map(shows.map((show) => [show.id, availableFrom(show, today)]));
  const monthOf = (show: WatchlistShow): Month | null => {
    const stored = placed.get(show.id);
    const start = from.get(show.id);
    if (start && start > today) {
      const returns = start.slice(0, 7);
      return stored !== undefined && stored > returns ? stored : returns;
    }
    return stored === undefined ? null : stored < first ? first : stored;
  };
  const available = shows.filter((show) => {
    if (from.get(show.id) == null) return false;
    const month = monthOf(show);
    return month === null || month <= last;
  });
  return { available, monthOf };
}

/** A service's state in a later month, from whether it was in the month before's plan. */
function monthState(
  entry: RotationEntry,
  inPlan: boolean,
  before: ReadonlyMap<string, RotationEntry>,
): RotationState {
  const had = before.has(entry.offering.key);
  if (inPlan) return had ? 'keep' : entry.service ? 'resume' : 'subscribe';
  return had ? 'pause' : 'paused';
}

/** A subscription as a month's plan starts from, with the household's own row (null for one
 * a previous month started). */
export type MonthSubscription = OptimizerSubscription & {
  real: PlanInputs['subscriptions'][number] | null;
};

/**
 * What the household has going into a month after the first: what the month before kept
 * or started, on the plan it chose, and everything else paused.
 */
export function subscriptionsAfter(
  inputs: PlanInputs,
  before: ReadonlyMap<string, RotationEntry>,
): MonthSubscription[] {
  const own = inputs.subscriptions.map((real): MonthSubscription => {
    const last = before.get(real.providerKey);
    // A perk keeps the plan and price as they are.
    const planned = last?.plan && !real.perk ? last : null;
    return {
      ...real,
      real,
      status: last ? 'active' : 'paused',
      planName: planned?.plan?.name ?? real.planName,
      monthlyPriceCents: planned ? planned.plannedCostCents : real.monthlyPriceCents,
    };
  });
  const started = [...before.values()]
    .filter((entry) => !inputs.subscriptions.some((s) => s.providerKey === entry.offering.key))
    .map((entry, index): MonthSubscription => ({
      id: -(index + 1),
      providerKey: entry.offering.key,
      planName: entry.plan?.name ?? null,
      monthlyPriceCents: entry.plannedCostCents,
      status: 'active',
      perk: null,
      alwaysKeep: inputs.everyMonth.includes(entry.offering.key),
      real: null,
    }));
  return [...own, ...started];
}

export type WatchPlanService = ReturnType<typeof createWatchPlanService>;
