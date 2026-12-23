/** A chat whose texts are as long as the real ones, for the tests of the layout. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { ask, reply } from './chatPage.ts';
import { startFakeApi } from './fakeApi.ts';

const DATE = '2026-12-07T10:00:00.000Z';
export const NAME = 'Eden Cadagiani';
// texts as long as the real ones
export const JOB = 'Draws the maps of harbors, and the software behind them.';
export const GREETING = 'Hello, this is the robot of Alex Martin. What do you want to know?';
const PRIVACY =
  'What you write here stays in a drawer, so that the robot can read it again tomorrow. [Privacy](/privacy) · [Terms](/terms)';
export const LONG_QUESTION = 'What did Alex do before?';
export const SHORT_QUESTION = 'Where does Alex live?';

const text = (id: string, content: string): ServerMessage => ({ content, date: DATE, id, type: 'TEXT_RESPONSE' });

const TIMELINE: ServerMessage = {
  content: {
    events: [
      {
        end: '2022-02-01T00:00:00.000Z',
        id: 'acme',
        start: '2018-09-01T00:00:00.000Z',
        text: 'Alex built fictional robots.',
        timelinePosition: 1,
        title: 'Acme Robotics',
      },
    ],
  },
  date: DATE,
  id: 'timeline',
  type: 'TIMELINE',
};

/** Answers the long question with a timeline, which takes the place of the head, and any other one with a line. */
export function startPageApi(): Promise<FakeApi> {
  const buttons = ['Skills', 'Experience', 'Write to Alex'].map((label) => ({ text: { en: label, fr: label } }));
  let count = 0;
  return startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons,
        responses: [text('init', GREETING), { ...text('privacy', PRIVACY), noDelay: true }],
      });
    },
    start: () => ({
      conversationId: 'conversation-1',
      headline: {
        en: `${JOB}\nFrom the first sketch to the open sea, with a compass and a pencil.`,
        fr: 'Dessine des cartes.',
      },
      responses: [],
      userId: 'user-1',
    }),
    userMessage: (message, socket) => {
      count += 1;
      const isLong = message.type === 'DEFAULT' && message.content.text === LONG_QUESTION;
      socket.sendResponses({
        buttons,
        responses: isLong ? [TIMELINE] : [text(`answer-${String(count)}`, 'Alex lives in a small harbor, by the sea.')],
      });
    },
  });
}

/** Opens the page in a window of this size, and waits for the end of the welcome. */
export async function openPage(page: Page, width: number, height: number) {
  await page.setViewportSize({ height, width });
  await page.goto('/');
  await expect(reply(page, 'Skills')).toBeVisible();
}

export async function askAndWait(page: Page, question: string) {
  await ask(page, question);
  await expect(reply(page, 'Skills')).toBeVisible();
  // the end of the smooth scroll and of the veil
  await page.waitForTimeout(700);
}
