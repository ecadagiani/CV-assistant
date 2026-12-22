/** A picture of the conversation opened over the whole window: what the browser does with a modal dialog. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { startFakeApi } from './fakeApi.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const ORDINARY = { alt: 'A robot', height: 600, width: 1000 };
const HIGH = { alt: 'A very long robot', height: 4000, width: 300 };

const pictureMessage = ({ alt, height, width }: typeof ORDINARY): ServerMessage => ({
  content: { alt, height, src: `http://pictures.test/${String(width)}x${String(height)}.svg`, width },
  date: DATE,
  id: alt,
  type: 'IMAGE',
});

let api: FakeApi;

test.beforeEach(async ({ page }) => {
  await page.route('http://pictures.test/**', async (route) => {
    const [width = '', height = ''] = new URL(route.request().url()).pathname.match(/\d+/g) ?? [];
    await route.fulfill({
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`,
      contentType: 'image/svg+xml',
    });
  });
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        input: { data: {}, type: 'DEFAULT' },
        language: 'en',
        responses: [pictureMessage(ORDINARY), pictureMessage(HIGH)],
      });
    },
    start: () => ({ conversationId: 'conversation-1', responses: [], userId: 'user-1' }),
    userMessage: () => undefined,
  });
  await page.goto('/');
});

test.afterEach(async () => {
  await api.close();
});

const viewer = (page: Page, alt: string) => page.getByRole('dialog', { name: alt });

/** Opens the picture with the keyboard: a click does not give the focus to a button in every browser. */
async function openWithKeyboard(page: Page, alt: string) {
  const button = page.getByRole('button', { exact: true, name: `${alt}, enlarge` });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(viewer(page, alt)).toBeVisible();
  return button;
}

test('gives the focus to the button that closes it, then back to the picture', async ({ page }) => {
  const button = await openWithKeyboard(page, ORDINARY.alt);
  await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(viewer(page, ORDINARY.alt)).toHaveCount(0);
  await expect(button).toBeFocused();

  await openWithKeyboard(page, ORDINARY.alt);
  await page.keyboard.press('Escape');
  await expect(viewer(page, ORDINARY.alt)).toHaveCount(0);
  await expect(button).toBeFocused();
});

test('shows an ordinary picture whole, and lets a very high one keep its width and scroll', async ({ page }) => {
  await page.setViewportSize({ height: 500, width: 900 });

  await openWithKeyboard(page, ORDINARY.alt);
  const ordinary = viewer(page, ORDINARY.alt).getByRole('img');
  await expect.poll(async () => (await ordinary.boundingBox())?.height).toBeGreaterThan(300);
  await expect(ordinary).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');

  await openWithKeyboard(page, HIGH.alt);
  const high = viewer(page, HIGH.alt).getByRole('img');
  await expect.poll(() => high.boundingBox()).toMatchObject({ height: HIGH.height, width: HIGH.width });
  // it opens on its top
  expect((await high.boundingBox())?.y).toBeGreaterThan(0);
});
