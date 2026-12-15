import {
  ApiErrorSchema,
  currentMonth,
  DEFAULT_PREFERENCES,
  ServiceSchema,
  monthsFrom,
  WatchlistShowSchema,
  WatchPlanSchema,
  type WatchPlan,
} from '@app/shared';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { subscriptionsAfter } from '../src/features/watch-plan/watch-plan.service.ts';
import { bearer, createTestApp, uniqueUserId } from './helpers.ts';
import { SOON_DAYS } from './tmdb-stub.ts';

const { app, db } = createTestApp();

afterAll(async () => {
  await db.close();
});

const [thisMonth = '', nextMonth = '', thirdMonth = ''] = monthsFrom(currentMonth(), 3);

async function post(auth: string, path: string, body: object) {
  const res = await request(app).post(path).set('Authorization', auth).send(body).expect(201);
  return res.body as unknown;
}

async function addShow(auth: string, tmdbId: number) {
  return WatchlistShowSchema.parse(await post(auth, '/watchlist', { tmdbId, mediaType: 'tv' }));
}

async function schedule(auth: string, showId: number, month: string | null) {
  await request(app)
    .put('/watch-plan/items')
    .set('Authorization', auth)
    .send({ showId, month })
    .expect(200);
}

async function plan(auth: string): Promise<WatchPlan> {
  const res = await request(app).get('/watch-plan').set('Authorization', auth).expect(200);
  return WatchPlanSchema.parse(res.body);
}

const monthOf = (p: WatchPlan, month: string) => p.months.find((m) => m.month === month);
const entry = (p: WatchPlan, month: string, key: string) =>
  monthOf(p, month)?.entries.find((e) => e.offering.key === key);

describe('watch plan', () => {
  it('starts with every title unscheduled, over the next 4 months', async () => {
    const auth = await bearer(uniqueUserId());
    const harbor = await addShow(auth, 1001);
    const p = await plan(auth);
    expect(p.months.map((m) => m.month)).toEqual(monthsFrom(currentMonth(), 4));
    expect(p.unscheduled.map((s) => s.id)).toContain(harbor.id);
    expect(p.totalCents).toBe(0);
  });

  it('plans each month for the titles scheduled in it', async () => {
    const auth = await bearer(uniqueUserId());
    // On Netflix; Netflix is kept now, so next month it can be paused.
    await post(auth, '/services', { providerKey: 'netflix', planName: 'Standard with ads' });
    const harbor = await addShow(auth, 1001);
    const orchard = await addShow(auth, 1005); // On Apple TV.
    await schedule(auth, harbor.id, thisMonth);
    await schedule(auth, orchard.id, nextMonth);

    const p = await plan(auth);
    expect(monthOf(p, thisMonth)?.shows.map((s) => s.id)).toEqual([harbor.id]);
    expect(entry(p, thisMonth, 'netflix')).toMatchObject({ state: 'keep', plannedCostCents: 899 });
    expect(entry(p, nextMonth, 'netflix')?.state).toBe('pause');
    expect(entry(p, nextMonth, 'apple-tv-plus')?.state).toBe('subscribe');
    // Nothing scheduled in the third month: no Apple TV, so it's paused again.
    expect(entry(p, thirdMonth, 'apple-tv-plus')?.state).toBe('pause');
    expect(monthOf(p, thirdMonth)?.costCents).toBe(0);
    expect(p.unscheduled.map((s) => s.id)).not.toContain(harbor.id);

    // Compared with today's bill (Netflix), not with also keeping what the plan adds.
    expect(monthOf(p, thisMonth)).toMatchObject({ keepAllCents: 899, savingsCents: 0 });
    // Apple TV instead of Netflix next month costs $6.00 more.
    expect(monthOf(p, nextMonth)).toMatchObject({ costCents: 1499, savingsCents: 899 - 1499 });
    expect(monthOf(p, thirdMonth)?.savingsCents).toBe(899);
    expect(p.keepAllTotalCents).toBe(899 * 4);
    expect(p.savingsCents).toBe(p.keepAllTotalCents - p.totalCents);

    // Taking a title out of the plan makes it unscheduled again.
    await schedule(auth, orchard.id, null);
    expect((await plan(auth)).unscheduled.map((s) => s.id)).toContain(orchard.id);
  });

  it('plans a month from what the month before left, not from today', async () => {
    const auth = await bearer(uniqueUserId());
    const netflix = ServiceSchema.parse(
      await post(auth, '/services', { providerKey: 'netflix', planName: 'Standard with ads' }),
    );
    const orchard = await addShow(auth, 1005); // On Apple TV.
    await schedule(auth, orchard.id, thisMonth);
    const first = monthOf(await plan(auth), thisMonth);
    expect(entry(await plan(auth), thisMonth, 'apple-tv-plus')?.state).toBe('subscribe');
    expect(entry(await plan(auth), thisMonth, 'netflix')?.state).toBe('pause');

    // Going into next month: Apple TV (started this month) is active, Netflix is paused.
    const kept = new Map(
      (first?.entries ?? [])
        .filter((e) => e.state !== 'pause' && e.state !== 'paused')
        .map((e) => [e.offering.key, e]),
    );
    const next = subscriptionsAfter(
      {
        preferences: DEFAULT_PREFERENCES,
        subscriptions: [{ ...netflix, perk: null, alwaysKeep: false }],
        offerings: [],
        shows: [],
        channelNeeds: [],
        everyMonth: [],
      },
      kept,
    );
    expect(next).toContainEqual(
      expect.objectContaining({ providerKey: 'netflix', status: 'paused' }),
    );
    expect(next).toContainEqual(
      expect.objectContaining({
        providerKey: 'apple-tv-plus',
        status: 'active',
        monthlyPriceCents: 1499,
        real: null,
      }),
    );
  });

  it('keeps every-month services in every month', async () => {
    const auth = await bearer(uniqueUserId());
    await post(auth, '/services', { providerKey: 'hulu' });
    await request(app)
      .put('/household/every-month')
      .set('Authorization', auth)
      .send({ services: ['hulu'] })
      .expect(200);
    const p = await plan(auth);
    expect(p.everyMonth).toEqual([expect.objectContaining({ key: 'hulu', name: 'Hulu' })]);
    for (const month of p.months) {
      expect(month.entries.find((e) => e.offering.key === 'hulu')?.state).toMatch(/keep/);
      expect(month.costCents).toBe(1249);
    }
  });

  it('auto-places unscheduled titles where they add the least', async () => {
    const auth = await bearer(uniqueUserId());
    const harbor = await addShow(auth, 1001); // Netflix
    const lantern = await addShow(auth, 1011); // Netflix
    await schedule(auth, harbor.id, nextMonth);

    const res = await request(app)
      .post('/watch-plan/auto-place')
      .set('Authorization', auth)
      .expect(200);
    const p = WatchPlanSchema.parse(res.body);
    // Netflix is already planned next month, so Lantern Season joins it there for free.
    expect(monthOf(p, nextMonth)?.shows.map((s) => s.id)).toEqual(
      expect.arrayContaining([harbor.id, lantern.id]),
    );
    expect(p.unscheduled.map((s) => s.id)).not.toContain(lantern.id);
  });

  it("only schedules the household's own titles", async () => {
    const other = await bearer(uniqueUserId());
    const theirs = await addShow(other, 1001);
    const res = await request(app)
      .put('/watch-plan/items')
      .set('Authorization', await bearer(uniqueUserId()))
      .send({ showId: theirs.id, month: thisMonth })
      .expect(404);
    expect(ApiErrorSchema.parse(res.body).error.code).toBe('not_found');
  });

  it('rejects a malformed month', async () => {
    const auth = await bearer(uniqueUserId());
    const harbor = await addShow(auth, 1001);
    await request(app)
      .put('/watch-plan/items')
      .set('Authorization', auth)
      .send({ showId: harbor.id, month: '2026-13' })
      .expect(400);
  });

  it('places a caught-up series in the month its next season starts', async () => {
    const auth = await bearer(uniqueUserId());
    const harbor = await addShow(auth, 1001); // 2 seasons; season 3 in about 40 days.
    const bloom = await addShow(auth, 1009); // 1 season; season 2 not dated.
    const lights = await addShow(auth, 1010); // Ended after 3 seasons.
    for (const [show, seasonsWatched] of [
      [harbor, 2],
      [bloom, 1],
      [lights, 3],
    ] as const) {
      await request(app)
        .patch(`/watchlist/${show.id}`)
        .set('Authorization', auth)
        .send({ seasonsWatched })
        .expect(200);
    }
    // Even scheduled for this month, The Long Harbor waits for its next season.
    await schedule(auth, harbor.id, thisMonth);

    const p = await plan(auth);
    const returns = new Date(Date.now() + SOON_DAYS * 86_400_000).toISOString().slice(0, 7);
    expect(monthOf(p, returns)?.shows.map((s) => s.id)).toContain(harbor.id);
    if (returns !== thisMonth) {
      expect(monthOf(p, thisMonth)?.shows.map((s) => s.id)).not.toContain(harbor.id);
    }
    // Nothing to watch: caught up with no date, or ended.
    const everywhere = [...p.unscheduled, ...p.months.flatMap((m) => m.shows)].map((s) => s.id);
    expect(everywhere).not.toContain(bloom.id);
    expect(everywhere).not.toContain(lights.id);
  });
});
