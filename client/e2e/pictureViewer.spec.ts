/** A picture of the conversation opened over the whole window: what the browser does with a modal dialog. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { ask } from './chatPage.ts';
import { startFakeApi } from './fakeApi.ts';
import { headSlot } from './headSlot.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const ORDINARY = { alt: 'A robot', height: 600, width: 1000 };
const HIGH = { alt: 'A very long robot', height: 4000, width: 300 };
const ANSWER = { alt: 'Alex', height: 500, width: 450 };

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
    userMessage: (_message, socket) => {
      socket.sendResponses({ input: { data: {}, type: 'DEFAULT' }, responses: [pictureMessage(ANSWER)] });
    },
  });
  await page.goto('/');
});

test.afterEach(async () => {
  await api.close();
});

const viewer = (page: Page, alt: string) => page.getByRole('dialog', { name: alt });

/** Opens the picture with the keyboard: a click does not give the focus to a button in every browser. */
async function openWithKeyboard(page: Page, alt: string, action = 'enlarge') {
  const button = page.getByRole('button', { exact: true, name: `${alt}, ${action}` });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(viewer(page, alt)).toBeVisible();
  return button;
}

/**
 * Waits until the viewer has left the page. It is hidden some milliseconds earlier, before the page learns that it is
 * closed: a key pressed in between, faster than any visitor, would open nothing.
 */
const expectClosed = (page: Page) => expect(page.locator('dialog')).toHaveCount(0);

test('gives the focus to the button that closes it, then back to the picture', async ({ page }) => {
  const button = await openWithKeyboard(page, ORDINARY.alt);
  await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();

  await page.keyboard.press('Enter');
  await expectClosed(page);
  await expect(button).toBeFocused();

  await openWithKeyboard(page, ORDINARY.alt);
  await page.keyboard.press('Escape');
  await expectClosed(page);
  await expect(button).toBeFocused();
});

test('gives the focus back to a picture that was pressed, in Safari too, where a press gives it none', async ({
  page,
}) => {
  const button = page.getByRole('button', { exact: true, name: `${ORDINARY.alt}, enlarge` });
  await button.click();
  await expect(viewer(page, ORDINARY.alt)).toBeVisible();

  await page.keyboard.press('Escape');
  await expectClosed(page);
  await expect(button).toBeFocused();
});

test('keeps the page behind it out of reach', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Your question' });
  await input.focus();
  await expect(input).toBeFocused();

  await openWithKeyboard(page, ORDINARY.alt);
  await input.focus();
  await expect(input).not.toBeFocused();
});

for (const [width, height] of [
  [390, 844],
  [768, 1024],
] as const) {
  test(`folds the head of a page of ${String(width)} × ${String(height)} until it closes`, async ({ page }) => {
    await page.setViewportSize({ height, width });
    await ask(page, 'What does Alex look like?');
    await expect(page.getByRole('button', { exact: true, name: `${ANSWER.alt}, enlarge` })).toBeVisible();
    await expect(headSlot(page)).toBeVisible();

    await openWithKeyboard(page, ANSWER.alt);
    await expect(headSlot(page)).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expectClosed(page);
    await expect(headSlot(page)).toBeVisible();
  });
}

test('shows an ordinary picture whole, and lets a very high one keep its width and scroll', async ({ page }) => {
  await page.setViewportSize({ height: 500, width: 900 });

  await openWithKeyboard(page, ORDINARY.alt);
  const ordinary = viewer(page, ORDINARY.alt).getByRole('img');
  await expect.poll(async () => (await ordinary.boundingBox())?.height).toBeGreaterThan(300);
  await expect(ordinary).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expectClosed(page);

  // the conversation shows its top only
  await openWithKeyboard(page, HIGH.alt, 'see the whole picture');
  const high = viewer(page, HIGH.alt).getByRole('img');
  await expect.poll(() => high.boundingBox()).toMatchObject({ height: HIGH.height, width: HIGH.width });
  // it opens on its top, and the keyboard reaches its end
  expect((await high.boundingBox())?.y).toBeGreaterThan(0);
  await page.keyboard.press('Tab');
  await page.keyboard.press('End');
  await expect.poll(async () => (await high.boundingBox())?.y).toBeLessThan(0);
});
