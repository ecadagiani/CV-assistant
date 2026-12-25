/** A chat that answers any question with one layout: an event, the skills or the timeline. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { serverText } from '../../test/helpers/textMessages.ts';
import { ask, chat } from './chatPage.ts';
import { startFakeApi } from './fakeApi.ts';
import { servePictures } from './network.ts';

const GREETING = 'Hello, this is the robot of Alex Martin.';

export function startLayoutApi(layout: ServerMessage): Promise<FakeApi> {
  return startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        input: { data: {}, type: 'DEFAULT' },
        language: 'en',
        responses: [serverText('greeting', GREETING)],
      });
    },
    userMessage: (_message, socket) => {
      socket.sendResponses({ input: { data: {}, type: 'DEFAULT' }, responses: [layout] });
    },
  });
}

export const SMALL_PHONE = { height: 568, width: 320 };
export const DESKTOP = { height: 900, width: 1440 };
/** Every layout must fit in these pages. In the two short ones, the head leaves less than half of the width. */
export const PAGE_SIZES = [
  SMALL_PHONE,
  { height: 844, width: 390 },
  { height: 375, width: 667 },
  { height: 450, width: 720 },
  { height: 1024, width: 768 },
  DESKTOP,
];

/** Opens the page and asks the question that the layout answers. Its captures are blank pictures. */
export async function openAnswer(page: Page, size: { height: number; width: number }): Promise<void> {
  await servePictures(page, '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"/>');
  await page.setViewportSize(size);
  await page.goto('/');
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  await ask(page, 'Tell me more');
}
