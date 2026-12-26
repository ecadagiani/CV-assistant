/** The language of the page: the one of the browser, unless the visitor chooses the other. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './helpers/fakeApi.ts';

import { ask, chat } from './helpers/chatPage.ts';
import { botText, GREETING, startFormApi } from './helpers/formApi.ts';
import { testWith } from './helpers/test.ts';

const test = testWith(startFormApi);

const expectLanguage = async (page: Page, api: FakeApi, code: 'en' | 'fr') => {
  const question = { en: 'Your question', fr: 'Votre question' }[code];
  await expect(page.getByRole('textbox', { name: question })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', code);
  // for the greeting
  await expect.poll(() => api.startRequests.at(-1)).toMatchObject({ language: code });
};

for (const [locale, code] of [
  ['fr', 'fr'],
  ['fr-FR', 'fr'],
  ['fr-CA', 'fr'],
  ['en-US', 'en'],
  ['de-DE', 'en'],
] as const)
  test.describe(`a browser set to ${locale}`, () => {
    test.use({ locale });

    test(`gets the page in ${code}`, async ({ api, page }) => {
      await page.goto('/');

      await expectLanguage(page, api, code);
    });
  });

test('speaks the first of the languages of the browser that it knows', async ({ api, page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { value: ['de-DE', 'fr-FR', 'en-US', 'en'] });
  });

  await page.goto('/');

  await expectLanguage(page, api, 'fr');
});

test.describe('a visitor who chose a language', () => {
  test.use({ locale: 'fr-FR' });

  test('finds it again after a reload, whatever the language of their browser and of their conversation', async ({
    api,
    page,
  }) => {
    api.handlers.init = (socket) => {
      socket.sendResponses({ language: 'fr', responses: [botText(GREETING)] });
    };
    await page.goto('/');
    await expect(chat(page).getByText(GREETING)).toBeVisible();
    await page.getByRole('radio', { name: 'English' }).check();
    await expect(page.getByRole('textbox', { name: 'Your question' })).toBeVisible();

    await page.reload();
    await expect(chat(page).getByText(GREETING)).toBeVisible();

    await expectLanguage(page, api, 'en');
  });
});

test('follows the language of a question, but not after a reload', async ({ api, page }) => {
  await page.goto('/');
  await expectLanguage(page, api, 'en');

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
  await expectLanguage(page, api, 'en');
});

test('keeps the language that the visitor asks for in the chat, even after a reload', async ({ api, page }) => {
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({ language: 'fr', languageSource: 'request', responses: [botText('Langue changée.')] });
  };
  await page.goto('/');
  await ask(page, 'Speak French');
  await expect(page.getByRole('textbox', { name: 'Votre question' })).toBeVisible();

  await page.reload();
  await expectLanguage(page, api, 'fr');
});

test.describe('a visitor with a language that an older version of the site stored without asking', () => {
  test.use({ locale: 'fr-FR' });

  test('gets the page in the language of their browser', async ({ api, page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('i18nextLng', 'en');
    });

    await page.goto('/');

    await expectLanguage(page, api, 'fr');
    expect(await page.evaluate(() => localStorage.getItem('i18nextLng'))).toBeNull();
  });
});
