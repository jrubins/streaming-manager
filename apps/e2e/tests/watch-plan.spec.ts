import { currentMonth, monthsFrom } from '@app/shared';
import { expect, test } from './fixtures.ts';

const name = (month: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
const [first = '', second = '', third = ''] = monthsFrom(currentMonth(), 3).map(name);

test.describe('watch plan', () => {
  test('schedules titles by month, by menu and by dragging, and auto-places the rest', async ({
    page,
    api,
    capture,
  }) => {
    await api.post('/services', { data: { providerKey: 'netflix' } });
    await api.post('/watchlist', { data: { tmdbId: 1001, mediaType: 'tv' } }); // Netflix
    await api.post('/watchlist', { data: { tmdbId: 1005, mediaType: 'tv' } }); // Apple TV
    await api.post('/watchlist', { data: { tmdbId: 1011, mediaType: 'tv' } }); // Netflix
    await api.post('/watchlist', { data: { tmdbId: 1009, mediaType: 'tv' } }); // Peacock
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Watch plan' })).toBeVisible();
    const unscheduled = page.getByRole('list', { name: 'Unscheduled titles' });
    await expect(unscheduled.getByText('The Long Harbor')).toBeVisible();

    // Move with the menu: The Long Harbor this month (Netflix, which they have).
    await page.getByRole('button', { name: 'Move The Long Harbor' }).click();
    await page.getByRole('menuitem', { name: new RegExp(`^${first}`) }).click();
    const watching = page.getByRole('list', { name: `Titles in ${first}` });
    await expect(watching.getByText('The Long Harbor')).toBeVisible();

    // Glass Orchard next month: Apple TV is added then.
    await page.getByRole('button', { name: 'Move Glass Orchard' }).click();
    await page.getByRole('menuitem', { name: new RegExp(`^${second}.*adds a service`) }).click();
    await expect(unscheduled.getByText('Glass Orchard')).toHaveCount(0);

    // Drag Lantern Season onto the third month.
    const months = page.getByRole('list', { name: 'Months' });
    await unscheduled
      .getByRole('listitem')
      .filter({ hasText: 'Lantern Season' })
      .dragTo(months.getByRole('button', { name: new RegExp(third) }));
    await expect(unscheduled.getByText('Lantern Season')).toHaveCount(0);
    await page.waitForLoadState('networkidle');
    await capture('watch-plan');

    await months.getByRole('button', { name: new RegExp(second) }).click();
    const nextMonth = page.getByRole('region', { name: second });
    await expect(nextMonth.getByText('Glass Orchard')).toBeVisible();
    await expect(nextMonth.getByText(/Subscribe .* 1/)).toBeVisible();
    await expect(nextMonth.getByText(/Pause by/)).toBeVisible(); // Netflix, not needed then.
    await page.waitForLoadState('networkidle');
    await capture('watch-plan-next-month');

    // Drag Static Bloom into the selected month's Watching area.
    await unscheduled
      .getByRole('listitem')
      .filter({ hasText: 'Static Bloom' })
      .dragTo(page.getByRole('group', { name: `Watching in ${second}` }));
    await expect(nextMonth.getByText('Static Bloom')).toBeVisible();

    // Back to unscheduled, then auto-place it.
    await nextMonth.getByRole('button', { name: 'Move Static Bloom' }).click();
    await page.getByRole('menuitem', { name: /^Unscheduled/ }).click();
    await expect(unscheduled.getByText('Static Bloom')).toBeVisible();

    // Auto-place the last one (Static Bloom, on Peacock).
    await page.getByRole('button', { name: 'Auto-place' }).click();
    await expect(page.getByText('Everything on your watchlist has a month.')).toBeVisible();
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    test('adds titles to the chosen month from the month itself', async ({
      page,
      api,
      capture,
    }) => {
      await api.post('/watchlist', { data: { tmdbId: 1001, mediaType: 'tv' } });
      await api.post('/watchlist', { data: { tmdbId: 1010, mediaType: 'tv' } });
      await page.goto('/');
      await page
        .getByRole('group', { name: 'Choose a month' })
        .getByRole('button', { name: new RegExp(second.slice(0, 3)) })
        .click();
      await page.getByRole('button', { name: 'Add titles' }).click();
      const sheet = page.getByRole('dialog', { name: `Add to ${second}` });
      await expect(sheet.getByText('Harbor Lights')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await capture('mobile-watch-plan-add');
      await sheet
        .getByRole('button', { name: new RegExp(`^Add The Long Harbor to ${second}`) })
        .click();
      await sheet
        .getByRole('button', { name: new RegExp(`^Add Harbor Lights to ${second}`) })
        .click();
      await expect(sheet.getByText(/Everything on your watchlist has a month/)).toBeVisible();
      await sheet.getByRole('button', { name: 'Done' }).click();

      const watching = page.getByRole('list', { name: `Titles in ${second}` });
      await expect(watching.getByText('The Long Harbor')).toBeVisible();
      await expect(watching.getByText('Harbor Lights')).toBeVisible();
    });
  });

  test('keeps a service every month from the Every month card', async ({ page, api, capture }) => {
    await api.post('/services', { data: { providerKey: 'hulu' } });
    await page.goto('/plan');
    await expect(page.getByRole('row', { name: /Hulu/ })).toContainText('Pause');

    await page.goto('/');
    const card = page.getByRole('region', { name: 'Every month' });
    await card.getByRole('button', { name: 'Add a service' }).click();
    await page.getByRole('searchbox', { name: 'Find a service' }).fill('hul');
    await page.getByRole('button', { name: 'Keep Hulu every month' }).click();
    await expect(card.getByRole('list', { name: 'Services wanted every month' })).toContainText(
      'Hulu',
    );
    await page.waitForLoadState('networkidle');
    await capture('watch-plan-every-month');

    await page.goto('/plan');
    const hulu = page.getByRole('row', { name: /Hulu/ });
    await expect(hulu).toContainText('Hulu every month');
    await expect(hulu).toContainText('Keep');

    // And back: no longer wanted, so paused again.
    await page.goto('/');
    await card.getByRole('button', { name: 'Stop keeping Hulu every month' }).click();
    await expect(card.getByText(/Services you want every month/)).toBeVisible();
  });
});
