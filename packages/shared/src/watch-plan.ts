import { z } from 'zod';
import { RotationEntrySchema } from './rotation.ts';
import { WatchlistShowSchema } from './watchlist.ts';

/**
 * The watch plan: watchlist titles scheduled month by month, so each month has only the
 * services its titles need, plus the services the household keeps every month.
 */

/** A calendar month, YYYY-MM. */
export const MonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Expected YYYY-MM');
export type Month = z.infer<typeof MonthSchema>;

export const WatchPlanMonthSchema = z.object({
  month: MonthSchema,
  /** Titles scheduled for the month. */
  shows: WatchlistShowSchema.array(),
  /** Its services: in the plan (keep, resume, subscribe) and changes from the month before. */
  entries: RotationEntrySchema.array(),
  /** Scheduled titles no service in the plan can carry. */
  uncovered: WatchlistShowSchema.array(),
  costCents: z.number().int(),
  /** Today's bill: every active subscription, as it costs now. */
  keepAllCents: z.number().int(),
  /** Today's bill less the month's cost; negative when the month costs more. */
  savingsCents: z.number().int(),
});
export type WatchPlanMonth = z.infer<typeof WatchPlanMonthSchema>;

export const WatchPlanSchema = z.object({
  months: WatchPlanMonthSchema.array(),
  /** Unwatched titles not scheduled for any month shown. */
  unscheduled: WatchlistShowSchema.array(),
  /** Services wanted every month, however each month's plan covers them. */
  everyMonth: z
    .object({ key: z.string(), name: z.string(), logoUrl: z.string().nullable() })
    .array(),
  totalCents: z.number().int(),
  keepAllTotalCents: z.number().int(),
  savingsCents: z.number().int(),
});
export type WatchPlan = z.infer<typeof WatchPlanSchema>;

export const WatchPlanQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(12).default(4),
});

/** The services a household wants every month, by key. */
export const EveryMonthSchema = z.object({
  services: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9-]+$/)
    .array()
    .max(30),
});
export type EveryMonth = z.infer<typeof EveryMonthSchema>;

/** Put a title in a month, or take it out of the plan (null). */
export const ScheduleTitleSchema = z.object({
  showId: z.number().int().positive(),
  month: MonthSchema.nullable(),
});
export type ScheduleTitle = z.infer<typeof ScheduleTitleSchema>;

/** The `count` months from `start` (YYYY-MM), in order. */
export function monthsFrom(start: Month, count: number): Month[] {
  const [year, month] = start.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const index = (year ?? 0) * 12 + (month ?? 1) - 1 + i;
    return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
  });
}

/** This month, YYYY-MM (UTC). */
export function currentMonth(now: Date = new Date()): Month {
  return now.toISOString().slice(0, 7);
}
