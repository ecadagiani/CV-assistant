/** The dashboard: its figures, its charts, and what it shows of a new database. */
import { STATS_EMPTY, STATS_SAMPLE } from '../test/statsSample.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

const CHART_COUNT = 14;

test('draws the figures and the charts', async ({ api, page }) => {
  // null, as for a limit that is not a number
  api.stats = { ...STATS_SAMPLE, conversationCount: 1234, llmAnswersLeft: { large: 1480, slim: null } };
  await openSignedIn(page);

  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Number of conversations/ })).toContainText('1,234');
  await expect(page.getByText('Slim LLM generations left this month').locator('..')).toContainText('—');
  await expect(page.getByRole('img')).toHaveCount(CHART_COUNT);
  await expect(page.getByRole('img', { name: 'Message compute time over the last month' })).toBeVisible();
});

test('hides a series, then shows it again, from the legend of its chart', async ({ api, page }) => {
  const originsPerDay = [
    { date: '2026-11-01', origins: { github: 1, linkedin: 3 } },
    { date: '2026-11-02', origins: { github: 2, linkedin: 4 } },
  ];
  api.stats = { ...STATS_EMPTY, originsPerDay };
  await openSignedIn(page);
  const origins = page.getByRole('region', { name: 'Conversation origins (cumulative) over the last 3 months' });
  const legendItem = origins.getByRole('button', { name: 'linkedin' });
  const canvas = origins.getByRole('img');
  const drawn = await canvas.screenshot();
  await expect(legendItem).toHaveAttribute('aria-pressed', 'true');

  await legendItem.click();
  await expect(legendItem).toHaveAttribute('aria-pressed', 'false');
  await expect(legendItem).toHaveAttribute('title', 'Show linkedin');
  // the line is gone from the canvas
  await expect.poll(async () => (await canvas.screenshot()).equals(drawn)).toBe(false);

  await legendItem.click();
  await expect(legendItem).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await canvas.screenshot()).equals(drawn)).toBe(true);
});

test('says that a new database has no conversation yet', async ({ page }) => {
  await openSignedIn(page);

  await expect(page.getByText('No conversation yet')).toBeVisible();
  await expect(page.getByText('No data for this period yet.')).toHaveCount(CHART_COUNT);
  await expect(page.getByRole('img')).toHaveCount(0);
});
