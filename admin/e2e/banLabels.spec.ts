/**
 * The types of a ban show their labels in the list, the filter, the form and the title, and their values go to the API.
 */
import { fakeId } from './helpers/fakeData.ts';
import { expect, openSignedIn, test } from './helpers/fixtures.ts';

const LABELS = ['Country', 'IP address', 'IP regex'];

test('filters the bans by the label of a type', async ({ page }) => {
  await openSignedIn(page, '#/bans');
  await expect(page.getByText('3 in total')).toBeVisible();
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
  expect(api.db.bans.at(-1)).toMatchObject({ type: 'IP_REGEX', value: '^10\\.' });

  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit IP regex ^10\\.' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: /^Type/ })).toHaveValue('IP regex');
  await expect(page.getByRole('link', { name: '← IP regex ^10\\.' })).toHaveAttribute('href', `#/bans/${fakeId(9, 3)}`);
});
