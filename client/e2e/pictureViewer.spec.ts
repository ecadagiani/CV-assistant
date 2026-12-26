/** A picture of the conversation, enlarged over the whole window: its size, the focus, and the page behind it. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import { DATE } from '../test/helpers/textMessages.ts';
import { ask, button, chatInput, expectNoDialog } from './helpers/chatPage.ts';
import { startFakeApi } from './helpers/fakeApi.ts';
import { headSlot } from './helpers/headSlot.ts';
import { PICTURES } from './helpers/network.ts';
import { testWith } from './helpers/test.ts';

const ROBOT = { alt: 'A robot', height: 600, width: 1000 };
const TALL_ROBOT = { alt: 'A very long robot', height: 4000, width: 300 };
const PORTRAIT = { alt: 'Alex', height: 500, width: 450 };

const pictureMessage = ({ alt, height, width }: typeof ROBOT): ServerMessage => ({
  content: { alt, height, src: `http://pictures.test/${String(width)}x${String(height)}.svg`, width },
  date: DATE,
  id: alt,
  type: 'IMAGE',
});

const test = testWith(() =>
  startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        input: { data: {}, type: 'DEFAULT' },
        language: 'en',
        responses: [pictureMessage(ROBOT), pictureMessage(TALL_ROBOT)],
      });
    },
    userMessage: (_message, socket) => {
      socket.sendResponses({ input: { data: {}, type: 'DEFAULT' }, responses: [pictureMessage(PORTRAIT)] });
    },
  }),
);

test.beforeEach(async ({ page }) => {
  // each picture has the size that its URL gives
  await page.route(PICTURES, async (route) => {
    const [width = '', height = ''] = new URL(route.request().url()).pathname.match(/\d+/g) ?? [];
    await route.fulfill({
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`,
      contentType: 'image/svg+xml',
    });
  });
  await page.goto('/');
});

const viewer = (page: Page, alt: string) => page.getByRole('dialog', { name: alt });

/** Opens a picture with the keyboard, and gives its button: not every browser focuses a button on a click. */
async function openWithKeyboard(page: Page, alt: string, action = 'enlarge') {
  const pictureButton = button(page, `${alt}, ${action}`);
  await pictureButton.focus();
  await page.keyboard.press('Enter');
  await expect(viewer(page, alt)).toBeVisible();
  return pictureButton;
}

test('moves the focus to its "Close" button, then back to the picture', async ({ page }) => {
  const pictureButton = await openWithKeyboard(page, ROBOT.alt);
  await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();

  await page.keyboard.press('Enter');
  await expectNoDialog(page);
  await expect(pictureButton).toBeFocused();

  await openWithKeyboard(page, ROBOT.alt);
  await page.keyboard.press('Escape');
  await expectNoDialog(page);
  await expect(pictureButton).toBeFocused();
});

test('gives the focus back to a clicked picture, even in Safari, where a click does not focus it', async ({ page }) => {
  const pictureButton = button(page, `${ROBOT.alt}, enlarge`);
  await pictureButton.click();
  await expect(viewer(page, ROBOT.alt)).toBeVisible();

  await page.keyboard.press('Escape');

  await expectNoDialog(page);
  await expect(pictureButton).toBeFocused();
});

test('keeps the page behind it out of reach', async ({ page }) => {
  await chatInput(page).focus();
  await expect(chatInput(page)).toBeFocused();

  await openWithKeyboard(page, ROBOT.alt);
  await chatInput(page).focus();

  await expect(chatInput(page)).not.toBeFocused();
});

for (const [width, height] of [
  [390, 844],
  [768, 1024],
] as const) {
  test(`hides the head of a page of ${String(width)} × ${String(height)} until it closes`, async ({ page }) => {
    await page.setViewportSize({ height, width });
    await ask(page, 'What does Alex look like?');
    await expect(button(page, `${PORTRAIT.alt}, enlarge`)).toBeVisible();
    await expect(headSlot(page)).toBeVisible();

    await openWithKeyboard(page, PORTRAIT.alt);
    await expect(headSlot(page)).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expectNoDialog(page);
    await expect(headSlot(page)).toBeVisible();
  });
}

test('shows an ordinary picture in full, and scrolls a very tall one, which keeps its width', async ({ page }) => {
  await page.setViewportSize({ height: 500, width: 900 });

  await openWithKeyboard(page, ROBOT.alt);
  const picture = viewer(page, ROBOT.alt).getByRole('img');
  await expect.poll(async () => (await picture.boundingBox())?.height).toBeGreaterThan(300);
  await expect(picture).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expectNoDialog(page);

  // the conversation only shows the top of this one
  await openWithKeyboard(page, TALL_ROBOT.alt, 'see the whole picture');
  const tallPicture = viewer(page, TALL_ROBOT.alt).getByRole('img');
  await expect
    .poll(() => tallPicture.boundingBox())
    .toMatchObject({ height: TALL_ROBOT.height, width: TALL_ROBOT.width });
  // it opens at its top, and the keyboard reaches its end
  expect((await tallPicture.boundingBox())?.y).toBeGreaterThan(0);
  await page.keyboard.press('Tab');
  await page.keyboard.press('End');
  await expect.poll(async () => (await tallPicture.boundingBox())?.y).toBeLessThan(0);
});
