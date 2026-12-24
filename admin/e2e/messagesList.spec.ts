/**
 * The list of messages filtered and paged: its state lives in the hash, so a reload keeps it and the browser back
 * button walks back through it.
 */
import { FALLBACK_COUNT, MESSAGE_COUNT } from './helpers/fakeData.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

test('filters and pages the messages, the hash keeping the state', async ({ api, page }) => {
  await openSignedIn(page, '#/messages');
  await expect(page.getByText(`${String(MESSAGE_COUNT)} in total`)).toBeVisible();
  const rows = page.locator('tbody tr');
  await expect(rows).toHaveCount(20);

  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByRole('combobox', { name: 'Response ID' }).click();
  await page.getByRole('option', { name: 'R_FALLBACK' }).click();
  await page.getByRole('button', { name: 'Apply filters' }).click();

  await expect(page).toHaveURL(/#\/messages\?filters\.responseId=R_FALLBACK$/);
  await expect(page.getByText(`${String(FALLBACK_COUNT)} in total`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
  // the panel closes, so the rows stay in view
  await expect(page.getByRole('button', { name: 'Apply filters' })).toBeHidden();
  await expect(rows.first()).toBeInViewport();
  await expect(page.getByText('Page 1 of 2')).toBeVisible();

  await page.getByRole('button', { exact: true, name: '2' }).click();
  await expect(page).toHaveURL(/#\/messages\?filters\.responseId=R_FALLBACK&page=2$/);
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await expect(rows).toHaveCount(FALLBACK_COUNT - 20);
  expect(api.requests.at(-1)?.path).toBe('/messages?filters.responseId=R_FALLBACK&page=2&perPage=20');

  await page.reload();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Apply filters' })).toBeHidden();
  await expect(rows).toHaveCount(FALLBACK_COUNT - 20);
  await expect(rows.first()).toContainText('R_FALLBACK');

  await page.goBack();
  await expect(page).toHaveURL(/#\/messages\?filters\.responseId=R_FALLBACK$/);
  await expect(page.getByText('Page 1 of 2')).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/#\/messages$/);
  await expect(page.getByText(`${String(MESSAGE_COUNT)} in total`)).toBeVisible();
});

test('shows the default sort on its header, the newest first, and flips it at the first click', async ({ page }) => {
  await openSignedIn(page, '#/messages');
  const firstRow = page.locator('tbody tr').first();
  const header = page.getByRole('columnheader', { name: /^Created at/ });
  await expect(firstRow).toContainText('Sample question number 44');
  await expect(header).toHaveAttribute('aria-sort', 'descending');
  await expect(header).toContainText('▼');

  await page.getByRole('button', { name: /^Created at/ }).click();

  await expect(page).toHaveURL(/sortBy=createdAt&direction=asc/);
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await expect(firstRow).toContainText('Sample question number 0');
});
