/** A chat whose texts are as long as the real ones, for the tests of the layout. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { ChatSocket, FakeApi } from './fakeApi.ts';

import { ask, reply } from './chatPage.ts';
import { startFakeApi } from './fakeApi.ts';
import { expectAtTop } from './scroll.ts';

const DATE = '2026-12-07T10:00:00.000Z';
export const NAME = 'Eden Cadagiani';
// texts as long as the real ones
export const JOB = 'Draws the maps of harbors, and the software behind them.';
export const GREETING = 'Hello, this is the robot of Alex Martin. What do you want to know?';
/** The last words of the welcome. */
export const LAST_LINK = 'Notices for the seafarer';
const link = (label: string) => `:intent-link[${label}]{input="${label}" payload=rules autoSend=true}`;
const PRIVACY = `This conversation stays in a drawer. The number painted on your boat tells the robot who you are. ${link('Rules of the harbor captains')} · ${link(LAST_LINK)}`;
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

const BUTTONS = ['Skills', 'Experience', 'Write to Alex'].map((label) => ({ text: { en: label, fr: label } }));

/** Answers the long question with a timeline, which takes the place of the head, and any other one with a line. */
export function startPageApi(): Promise<FakeApi> {
  let count = 0;
  return startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons: BUTTONS,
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
        buttons: BUTTONS,
        responses: isLong ? [TIMELINE] : [text(`answer-${String(count)}`, 'Alex lives in a small harbor, by the sea.')],
      });
    },
  });
}

const listBuoys = (count: number) =>
  Array.from({ length: count }, (_line, index) => `Buoy ${String(index + 1)}.`).join('\n\n');

/**
 * Streams the answer to the next question as the test says: write shows the text for this count, of as many short lines
 * unless the test gives its own, and finish ends the answer with it. Both wait for the question.
 */
export function holdAnswer({ handlers }: FakeApi, textOf = listBuoys) {
  const id = `held-${randomUUID()}`;
  const answer = (content: string): ServerMessage => ({
    content: { isVerified: false, text: content },
    date: DATE,
    id,
    type: 'LLM_RESPONSE',
  });
  const { promise: isAsked, resolve } = Promise.withResolvers<ChatSocket>();
  const { userMessage } = handlers;
  handlers.userMessage = (_message, socket) => {
    handlers.userMessage = userMessage;
    socket.sendResponses({ buttons: [], keepWaiting: true, responses: [{ ...answer(''), noDelay: true }] });
    resolve(socket);
  };
  return {
    finish: async (count: number) => {
      (await isAsked).sendResponses({
        buttons: BUTTONS,
        completesResponseId: id,
        responses: [answer(textOf(count))],
      });
    },
    write: async (count: number) => {
      (await isAsked).sendStream(id, textOf(count), false);
    },
  };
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

/** Asks a question whose answer is longer than the page, and waits until the page stops on it. */
export async function askLongQuestion(page: Page, api: FakeApi, question: string): Promise<void> {
  const answer = holdAnswer(api);
  await ask(page, question);
  await answer.finish(40);
  await expect(reply(page, 'Skills')).toBeVisible();
  await expectAtTop(page, question);
}
