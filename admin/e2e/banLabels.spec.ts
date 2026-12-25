/** The type of a ban: the pages show its label, and the API receives its value. */
import { fakeId } from './helpers/fakeData.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

const LABELS = ['Country', 'IP address', 'IP regex'];

test('filters the bans by the label of a type', async ({ api, page }) => {
  api.db.bans = [
    { _id: fakeId('bans', 0), type: 'IP', value: '10.0.0.1' },
    { _id: fakeId('bans', 1), type: 'COUNTRY', value: 'ZZ' },
  ];
  await openSignedIn(page, '#/bans');
  await expect(page.getByText('2 in total')).toBeVisible();
  await page.getByRole('button', { name: /^Filters/ }).click();

  await page.getByRole('combobox', { name: 'Type' }).click();
  await expect(page.getByRole('option')).toHaveText(LABELS);
  await page.getByRole('option', { name: 'Country' }).click();
  await page.getByRole('button', { name: 'Apply filters' }).click();

  await expect(page).toHaveURL(/#\/bans\?filters\.type=COUNTRY$/);
  await expect(page.getByText('1 in total')).toBeVisible();
  await expect(page.locator('tbody tr')).toContainText(['Country']);
});

test('creates a ban from the label of a type, titled by its type and value', async ({ api, page }) => {
  await openSignedIn(page, '#/bans/new');

  await page.getByRole('combobox', { name: /^Type/ }).click();
  await expect(page.getByRole('option')).toHaveText(LABELS);
  await page.getByRole('option', { name: 'IP regex' }).click();
  await page.getByRole('textbox', { name: /^Value/ }).fill('^10\\.');
  await page.getByRole('textbox', { name: /^Reason/ }).fill('Sample reason');
  await page.getByRole('button', { name: 'Create' }).click();

  await expect(page.getByRole('heading', { name: 'IP regex ^10\\.' })).toBeVisible();
  expect(api.requests.findLast((request) => request.method === 'POST')).toStrictEqual({
    body: { active: true, reason: 'Sample reason', type: 'IP_REGEX', value: '^10\\.' },
    method: 'POST',
    path: '/bans',
  });

  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit IP regex ^10\\.' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: /^Type/ })).toHaveValue('IP regex');
  await expect(page.getByRole('link', { name: '← IP regex ^10\\.' })).toHaveAttribute(
    'href',
    `#/bans/${fakeId('bans', 0)}`,
  );
});
