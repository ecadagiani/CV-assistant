/** A chat that answers with one block that has a layout: an event, the skills or the timeline. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { ask, chat } from './chatPage.ts';
import { startFakeApi } from './fakeApi.ts';

export const DATE = '2026-12-07T10:00:00.000Z';
const GREETING = 'Hello, this is the robot of Alex Martin.';

/** @param answer - what the API answers to the question of `openAnswer` */
export function startLayoutApi(answer: ServerMessage): Promise<FakeApi> {
  return startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        input: { data: {}, type: 'DEFAULT' },
        language: 'en',
        responses: [{ content: GREETING, date: DATE, id: 'greeting', type: 'TEXT_RESPONSE' }],
      });
    },
    start: () => ({ conversationId: 'conversation-1', responses: [], userId: 'user-1' }),
    userMessage: (_message, socket) => {
      socket.sendResponses({ input: { data: {}, type: 'DEFAULT' }, responses: [answer] });
    },
  });
}

export const PHONE = { height: 568, width: 320 };
export const DESKTOP = { height: 900, width: 1440 };
/** The sizes of page that every layout holds in. In the two short ones, the head leaves less than half of the width. */
export const PAGES = [
  PHONE,
  { height: 844, width: 390 },
  { height: 375, width: 667 },
  { height: 450, width: 720 },
  { height: 1024, width: 768 },
  DESKTOP,
];

/** Opens the page and asks for the answer. The captures are plain pictures. */
export async function openAnswer(page: Page, size: { height: number; width: number }) {
  await page.route('http://pictures.test/**', async (route) => {
    await route.fulfill({
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"/>',
      contentType: 'image/svg+xml',
    });
  });
  await page.setViewportSize(size);
  await page.goto('/');
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  await ask(page, 'Tell me more');
}

/** The dialogs have left the page: they are hidden some milliseconds earlier, before the page learns that they closed. */
export const expectNoDialog = (page: Page) => expect(page.locator('dialog')).toHaveCount(0);

export async function expectNothingSideways(page: Page) {
  const overflow = await page.locator('#message-list').evaluate((list) => list.scrollWidth - list.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
