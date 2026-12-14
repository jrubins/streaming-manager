import { WatchlistShowSchema } from '@app/shared';
import { expect, test } from './fixtures.ts';

test.describe('watchlist page', () => {
  test('searches, adds, marks watched and removes titles', async ({ page, api, capture }) => {
    await api.post('/services', { data: { providerKey: 'netflix' } });
    await api.post('/watchlist', { data: { tmdbId: 1003, mediaType: 'tv' } });
    await api.post('/watchlist', { data: { tmdbId: 1005, mediaType: 'tv' } });
    await page.goto('/');
    await page.getByRole('link', { name: 'Watchlist' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Watchlist' })).toBeVisible();

    await page.getByLabel('Search for a show or movie').fill('harbor');
    const results = page.getByRole('list', { name: 'Search results' });
    await expect(results.getByText('The Long Harbor')).toBeVisible();
    await expect(results.getByText('Harbor Person')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add The Long Harbor' }).click();
    await expect(page.getByRole('button', { name: 'Added The Long Harbor' })).toBeVisible();

    const harbor = page.getByRole('article', { name: 'The Long Harbor' });
    await expect(harbor.getByText('On Netflix')).toBeVisible();
    await expect(harbor.getByText('Not started · 2 seasons')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await capture('watchlist-search');
    await page.getByLabel('Search for a show or movie').press('Escape');
    await expect(results).toHaveCount(0);

    // Finish both seasons: it's caught up, and back when season 3 starts.
    await harbor.getByRole('button', { name: 'Finished season 1' }).click();
    await expect(harbor.getByText('On season 2 of 2')).toBeVisible();
    await harbor.getByRole('button', { name: 'Finished season 2' }).click();
    const comingBack = page.getByRole('region', { name: /Coming back/ });
    await expect(comingBack.getByText('Caught up through season 2')).toBeVisible();
    await expect(comingBack.getByText(/Season 3 · .* on the plan for/)).toBeVisible();
    await page.waitForLoadState('networkidle');
    await capture('watchlist');

    // Glass Orchard: jump straight to caught up, then remove it.
    const orchard = page.getByRole('article', { name: 'Glass Orchard' });
    await orchard.getByRole('combobox', { name: 'Where you are in Glass Orchard' }).click();
    await page.getByRole('option', { name: 'Caught up' }).click();
    await expect(orchard.getByText('Caught up through season 1')).toBeVisible();
    await page.getByRole('button', { name: 'Remove Glass Orchard' }).click();
    await expect(page.getByRole('article', { name: 'Glass Orchard' })).toHaveCount(0);

    // A movie: watched, then in Finished (folded away until shown).
    await api.post('/watchlist', { data: { tmdbId: 1004, mediaType: 'movie' } });
    await page.reload();
    await page.getByRole('button', { name: 'Mark Northbound watched' }).click();
    const finished = page.getByRole('region', { name: /Finished/ });
    await finished.getByRole('button', { name: 'Show' }).click();
    await expect(finished.getByRole('article', { name: 'Northbound' })).toBeVisible();
  });

  test('puts a caught-up series on the watch plan for the month it returns', async ({
    page,
    api,
  }) => {
    const res = await api.post('/watchlist', { data: { tmdbId: 1001, mediaType: 'tv' } });
    const { id } = WatchlistShowSchema.parse(await res.json());
    await api.patch(`/watchlist/${id}`, { data: { seasonsWatched: 2 } });
    const returns = new Date(Date.now() + 40 * 86_400_000);
    const month = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(
      returns,
    );

    await page.goto('/');
    await page
      .getByRole('list', { name: 'Months' })
      .getByRole('button', { name: new RegExp(month) })
      .click();
    const watching = page.getByRole('list', { name: `Titles in ${month}` });
    await expect(watching.getByText('The Long Harbor')).toBeVisible();
    await expect(watching.getByText(/Season 3 from/)).toBeVisible();
    await expect(page.getByRole('list', { name: 'Unscheduled titles' })).toHaveCount(0);
  });

  test('shows the most popular matches first, in a list that scrolls on its own', async ({
    page,
    capture,
  }) => {
    await page.goto('/watchlist');
    const tabs = page.getByRole('group', { name: 'Show' });
    const before = await tabs.boundingBox();
    await page.getByLabel('Search for a show or movie').pressSequentially('a', { delay: 50 });
    const results = page.getByRole('list', { name: 'Search results' });
    await expect(results.getByRole('listitem').first()).toContainText('Glass Orchard');
    await expect(page.getByText(/titles, most popular first/)).toBeVisible();

    const scrolls = await results.evaluate((list) => list.scrollHeight > list.clientHeight);
    expect(scrolls).toBe(true);
    // The results float over the page: nothing below them moves.
    expect(await tabs.boundingBox()).toEqual(before);

    // Typing more keeps the panel in place and narrows the results.
    await page.getByLabel('Search for a show or movie').pressSequentially('rbor', { delay: 50 });
    await expect(results.getByRole('listitem')).toHaveCount(2);
    await expect(results.getByRole('listitem').first()).toContainText('Harbor Lights');
    expect(await tabs.boundingBox()).toEqual(before);
    await page.waitForLoadState('networkidle');
    await capture('watchlist-search-many');
  });
});
