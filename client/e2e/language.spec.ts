/** The language of the page: the one of the browser, unless the visitor chose the other. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './helpers/fakeApi.ts';

import { ask, chat } from './helpers/chatPage.ts';
import { botText, GREETING, startFormApi } from './helpers/formApi.ts';
import { testWith } from './helpers/testWith.ts';

const test = testWith(startFormApi);

const expectLanguage = async (page: Page, api: FakeApi, code: 'en' | 'fr') => {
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

    test(`gets the page in ${code}`, async ({ api, page }) => {
      await page.goto('/');

      await expectLanguage(page, api, code);
    });
  });

test('follows the order of the languages of the browser', async ({ api, page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'languages', { value: ['de-DE', 'fr-FR', 'en-US', 'en'] });
  });

  await page.goto('/');

  await expectLanguage(page, api, 'fr');
});

test.describe('a visitor who chose a language', () => {
  test.use({ locale: 'fr-FR' });

  test('finds it again, whatever their browser and their conversation speak', async ({ api, page }) => {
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

    await expectLanguage(page, api, 'en');
  });
});

test('keeps no language that the visitor did not choose', async ({ api, page }) => {
  await page.goto('/');
  await expectLanguage(page, api, 'en');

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
  await expectLanguage(page, api, 'en');
});

test('keeps the language that the visitor asked for in the chat', async ({ api, page }) => {
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({ language: 'fr', languageSource: 'request', responses: [botText('Langue changée.')] });
  };
  await page.goto('/');
  await ask(page, 'Speak French');
  await expect(page.getByRole('textbox', { name: 'Votre question' })).toBeVisible();

  await page.reload();
  await expectLanguage(page, api, 'fr');
});

test.describe('a visitor whose browser keeps a language that they did not choose', () => {
  test.use({ locale: 'fr-FR' });

  test('gets the one of their browser', async ({ api, page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('i18nextLng', 'en');
    });
    await page.goto('/');
    await expectLanguage(page, api, 'fr');
    expect(await page.evaluate(() => localStorage.getItem('i18nextLng'))).toBeNull();
  });
});
