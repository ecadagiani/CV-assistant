/** Deleting one document from its page, or several from the list. */
import { fakeId } from './helpers/fakeData.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

test('deletes a ban from its page once confirmed', async ({ api, page }) => {
  const banId = fakeId('bans', 0);
  await openSignedIn(page, `#/bans/${banId}`);
  await expect(page.getByRole('heading', { name: 'IP address 10.0.0.1' })).toBeVisible();

  await page.getByRole('button', { name: 'Delete' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete' });
  await expect(dialog).toContainText('This cannot be undone.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect(api.db.bans).toHaveLength(3);

  await page.getByRole('button', { name: 'Delete' }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();

  // opened without a list before it, the page leads to the whole list
  await expect(page).toHaveURL(/#\/bans$/);
  await expect(page.getByText('2 in total')).toBeVisible();
  expect(api.db.bans.map(({ _id }) => _id)).not.toContain(banId);
  expect(api.requests.findLast((request) => request.method === 'DELETE')?.path).toBe(`/bans/${banId}`);
});

test('returns to the filtered list that the deleted ban was opened from', async ({ api, page }) => {
  const list = '#/bans?filters.type=IP&sortBy=value&direction=asc';
  await openSignedIn(page, list);
  await expect(page.getByText('2 in total')).toBeVisible();
  await page.locator('tbody tr').first().getByRole('link', { name: 'Show' }).click();
  await expect(page.getByRole('heading', { name: 'IP address 10.0.0.1' })).toBeVisible();

  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog', { name: 'Delete' }).getByRole('button', { name: 'Delete' }).click();

  await expect(page).toHaveURL(`/admin/${list}`);
  await expect(page.getByText('1 in total')).toBeVisible();
  await expect(page.locator('tbody tr')).toContainText(['10.0.0.2']);
  expect(api.db.bans.map(({ _id }) => _id)).not.toContain(fakeId('bans', 0));
});

test('deletes the selected bans once confirmed', async ({ api, page }) => {
  await openSignedIn(page, '#/bans');
  await expect(page.getByText('3 in total')).toBeVisible();
  const deleteSelection = page.getByRole('button', { name: /^Delete selection/ });
  await expect(deleteSelection).toBeDisabled();

  await page.getByRole('checkbox', { name: `Select ${fakeId('bans', 0)}` }).check();
  await page.getByRole('checkbox', { name: `Select ${fakeId('bans', 2)}` }).check();
  await deleteSelection.click();
  const dialog = page.getByRole('dialog', { name: 'Delete selection (2)' });
  await expect(dialog).toContainText('Do you really want to delete 2 selected bans?');
  await dialog.getByRole('button', { name: 'Delete 2' }).click();

  await expect(page.getByRole('status').filter({ hasText: '2 deleted.' })).toBeVisible();
  await expect(page.getByText('1 in total')).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  expect(api.db.bans.map(({ _id }) => _id)).toStrictEqual([fakeId('bans', 1)]);
  expect(api.requests.findLast((request) => request.method === 'POST')).toMatchObject({
    body: { ids: [fakeId('bans', 0), fakeId('bans', 2)] },
    path: '/bans/bulk-delete',
  });
});
