/**
 * The dashboard drawn from GET /api/admin/stats: its figures and charts, a legend that hides a series, and a new
 * database.
 */
import { STATS_EMPTY, STATS_SAMPLE } from '../test/statsSample.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

const CHART_COUNT = 14;

test('draws the figures and the charts, a legend click hiding a series', async ({ api, page }) => {
  // a day without durations comes as nulls, and a limit setting that is not a number too
  api.stats = { ...STATS_SAMPLE, nbLlmSlimGenerationRemaining: null };
  await openSignedIn(page);

  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Number of conversations/ })).toContainText('1,234');
  await expect(page.getByText('Slim LLM generations left this month').locator('..')).toContainText('—');
  await expect(page.getByRole('img')).toHaveCount(CHART_COUNT);
  await expect(page.getByRole('img', { name: 'Message compute time over the last month' })).toBeVisible();

  const origins = page.getByRole('region', { name: 'Conversation origins (cumulative) over the last 3 months' });
  const legendItem = origins.getByRole('button', { name: 'linkedin' });
  const canvas = origins.getByRole('img');
  const drawn = await canvas.screenshot();
  await expect(legendItem).toHaveAttribute('aria-pressed', 'true');
  await legendItem.click();
  await expect(legendItem).toHaveAttribute('aria-pressed', 'false');
  // the line is gone from the canvas
  await expect.poll(async () => (await canvas.screenshot()).equals(drawn)).toBe(false);
  await expect(legendItem).toHaveAttribute('title', 'Show linkedin');
  await legendItem.click();
  await expect(legendItem).toHaveAttribute('aria-pressed', 'true');
});

test('says that a new database has no conversation yet', async ({ api, page }) => {
  api.stats = STATS_EMPTY;
  await openSignedIn(page);

  await expect(page.getByText('No conversation yet')).toBeVisible();
  await expect(page.getByText('No data for this period yet.')).toHaveCount(CHART_COUNT);
  await expect(page.getByRole('img')).toHaveCount(0);
});
