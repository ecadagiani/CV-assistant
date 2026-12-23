/** The language of the page: the one of the browser, unless the visitor chose the other. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { ask, chat } from './chatPage.ts';
import { botText, GREETING, startFormApi } from './formApi.ts';

let api: FakeApi;

test.beforeEach(async () => {
  api = await startFormApi();
});

test.afterEach(async () => {
  await api.close();
});

const expectLanguage = async (page: Page, code: 'en' | 'fr') => {
  const question = { en: 'Your question', fr: 'Votre question' }[code];
  await expect(page.getByRole('textbox', { name: question })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', code);
  // the server greets in it
  await expect.poll(() => api.startRequests.at(-1)).toMatchObject({ language: code });
};

for (const [locale, code] of [
  ['fr', 'fr'],
  ['fr-FR', 'fr'],
  ['fr-CA', 'fr'],
  ['en-US', 'en'],
  ['de-DE', 'en'],
] as const)
  test.describe(`a browser in ${locale}`, () => {
    test.use({ locale });

    test(`gets the page in ${code}`, async ({ page }) => {
      await page.goto('/');

      await expectLanguage(page, code);
    });
  });

test('follows the order of the languages of the browser', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { value: ['de-DE', 'fr-FR', 'en-US', 'en'] });
  });

  await page.goto('/');

  await expectLanguage(page, 'fr');
});

test.describe('a visitor who chose a language', () => {
  test.use({ locale: 'fr-FR' });

  test('finds it again, whatever their browser and their conversation speak', async ({ page }) => {
    // the conversation keeps the language that it started in
    api.handlers.init = (socket) => {
      socket.sendResponses({ language: 'fr', responses: [botText(GREETING)] });
    };
    await page.goto('/');
    await expect(chat(page).getByText(GREETING)).toBeVisible();
    await page.getByRole('radio', { name: 'English' }).check();
    await expect(page.getByRole('textbox', { name: 'Your question' })).toBeVisible();

    await page.reload();
    await expect(chat(page).getByText(GREETING)).toBeVisible();

    await expectLanguage(page, 'en');
  });
});

test('keeps no language that the visitor did not choose', async ({ page }) => {
  await page.goto('/');
  await expectLanguage(page, 'en');

  // the server finds the language of a question, and the page follows it
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({
      language: 'fr',
      languageSource: 'detection',
      responses: [botText('Alex habite dans un port.')],
    });
  };
  await ask(page, 'Où habite Alex ?');
  await expect(page.getByRole('textbox', { name: 'Votre question' })).toBeVisible();

  await page.reload();
  await expectLanguage(page, 'en');
});

test('keeps the language that the visitor asked for in the chat', async ({ page }) => {
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({ language: 'fr', languageSource: 'request', responses: [botText('Langue changée.')] });
  };
  await page.goto('/');
  await ask(page, 'Speak French');
  await expect(page.getByRole('textbox', { name: 'Votre question' })).toBeVisible();

  await page.reload();
  await expectLanguage(page, 'fr');
});

test.describe('a visitor whose browser keeps a language that they did not choose', () => {
  test.use({ locale: 'fr-FR' });

  test('gets the one of their browser', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('i18nextLng', 'en');
    });
    await page.goto('/');
    await expectLanguage(page, 'fr');
    expect(await page.evaluate(() => localStorage.getItem('i18nextLng'))).toBeNull();
  });
});
