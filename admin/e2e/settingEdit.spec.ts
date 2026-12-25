/** Editing a setting: a refused save keeps the drafts, and a value is sent with the type that it reads as. */
import { fakeId } from './helpers/fakeData.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

const SETTING_ID = fakeId('settings', 0);

test('shows the error of the API under its field, then saves the value as a number', async ({ api, page }) => {
  api.db.settings = [
    { _id: SETTING_ID, key: 'SAMPLE_LIMIT', value: 5 },
    { _id: fakeId('settings', 1), key: 'OTHER_LIMIT', value: 10 },
  ];
  await openSignedIn(page, '#/settings?filters.key=SAMPLE');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit SAMPLE_LIMIT' })).toBeVisible();

  const key = page.getByRole('textbox', { name: /^Key/ });
  const value = page.getByRole('textbox', { name: /^Value/ });
  await expect(value).toHaveValue('5');
  await key.fill('OTHER_LIMIT');
  await value.fill('12');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByText('Already used')).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'Not saved' })).toContainText('Duplicate key');
  await expect(value).toHaveValue('12');

  await key.fill('SAMPLE_LIMIT');
  await page.getByRole('button', { name: 'Save' }).click();

  // the page keeps the query of the list the form was opened from
  await expect(page).toHaveURL(`/admin/#/settings/${SETTING_ID}?filters.key=SAMPLE`);
  await expect(page.getByRole('heading', { name: 'SAMPLE_LIMIT' })).toBeVisible();
  await expect(page.getByRole('link', { name: '← Settings' })).toHaveAttribute('href', '#/settings?filters.key=SAMPLE');
  // the key is back to its stored value: only the value is sent, read as a number
  expect(api.requests.findLast((request) => request.method === 'PATCH')).toStrictEqual({
    body: { value: 12 },
    method: 'PATCH',
    path: `/settings/${SETTING_ID}`,
  });
});
