/**
 * The production build loads under /admin/, asks the API for the session, and shows the login without one.
 */
import { expect, test } from '@playwright/test';

test('shows the login when the API has no session', async ({ page }) => {
  await page.route('**/api/admin/session', (route) =>
    route.fulfill({ contentType: 'application/json', json: { error: 'Unauthorized' }, status: 401 }),
  );
  await page.goto('/admin/');

  await expect(page.getByRole('heading', { name: 'Sign in to the admin' })).toBeVisible();
});
