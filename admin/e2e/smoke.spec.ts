/**
 * The production build loads under /admin/ and renders the app.
 */
import { expect, test } from '@playwright/test';

test('renders the app under /admin/', async ({ page }) => {
  await page.goto('/admin/');

  await expect(page.getByText('The admin screens are under construction.')).toBeVisible();
});
