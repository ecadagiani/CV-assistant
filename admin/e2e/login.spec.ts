/**
 * Signing in: the login shows without a session, a wrong password is refused, then the right one opens the admin;
 * the 429 of too many failures and the 503 of a disabled login are explained.
 */
import type { Page } from '@playwright/test';

import { FAKE_LOGIN } from './helpers/fakeApi.ts';
import { expect, test } from './helpers/fixtures.ts';

async function signIn(page: Page, password: string) {
  await page.getByLabel('Username').fill(FAKE_LOGIN.username);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('refuses a wrong password, then opens the dashboard with the right one', async ({ api, page }) => {
  await page.goto('/admin/');
  await expect(page.getByRole('heading', { name: 'Sign in to the admin' })).toBeVisible();

  await signIn(page, 'wrong-password');
  await expect(page.getByRole('alert')).toHaveText('Wrong username or password.');

  await signIn(page, FAKE_LOGIN.password);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  // the login went through the proxy of vite preview, which kept the Host of the page
  expect(api.requests.findLast((request) => request.method === 'POST')).toMatchObject({
    body: FAKE_LOGIN,
    path: '/session',
  });

  // the session cookie opens the admin again after a reload
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

test('gives the delay to wait after too many failed logins', async ({ api, page }) => {
  api.loginMode = { retryAfter: 840, type: 'blocked' };
  await page.goto('/admin/');

  await signIn(page, FAKE_LOGIN.password);

  await expect(page.getByRole('alert')).toHaveText('Too many failed attempts from this IP. Try again in 14 minutes.');
});

test('explains a login disabled by a short password in production', async ({ api, page }) => {
  api.loginMode = { type: 'disabled' };
  await page.goto('/admin/');

  await signIn(page, FAKE_LOGIN.password);

  await expect(page.getByRole('alert')).toContainText('ADMIN_PASSWORD must have at least 16 characters');
});
