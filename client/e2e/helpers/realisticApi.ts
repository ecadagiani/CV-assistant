/** A chat whose texts are as long as the real ones, for the tests of the layout and of the scroll. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

import type { ChatButton, ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { DATE, serverLlmText, serverText } from '../../test/helpers/textMessages.ts';
import { ask, chat, restart, suggestedReply } from './chatPage.ts';
import { holdNextMessage, startFakeApi } from './fakeApi.ts';
import { expectAtTop, waitForScrollEnd, wheel } from './scroll.ts';
import { startStream } from './streamedAnswer.ts';

export const JOB = 'Draws the maps of harbors, and the software behind them.';
export const GREETING = 'Hello, this is the robot of Alex Martin. What do you want to know?';
/** The last words of the welcome. */
export const LAST_LINK = 'Notices for the seafarer';
const link = (label: string) => `:intent-link[${label}]{input="${label}" payload=rules autoSend=true}`;
const PRIVACY = `This conversation stays in a drawer. The number painted on your boat tells the robot who you are. ${link('Rules of the harbor captains')} · ${link(LAST_LINK)}`;

/** The question that gets TIMELINE, which takes the place of the head. Any other one gets SHORT_ANSWER. */
export const TIMELINE_QUESTION = 'What did Alex do before?';
export const TIMELINE: ServerMessage = {
  content: {
    events: [
      {
        end: '2022-02-01T00:00:00.000Z',
        id: 'acme',
        start: '2018-09-01T00:00:00.000Z',
        text: 'Alex built fictional robots.',
        title: 'Acme Robotics',
      },
    ],
  },
  date: DATE,
  id: 'timeline',
  type: 'TIMELINE',
};
export const SHORT_ANSWER_QUESTION = 'Where does Alex live?';
export const SHORT_ANSWER = 'Alex lives in a small harbor, by the sea.';

/** Two texts of 60 characters: the API accepts none longer. */
export const LONG_SUGGESTED_REPLIES = [
  'What did Alex build at Acme Robotics between 2018 and 2022 ?',
  'Which technologies does Alex use every day at work nowadays?',
] as const;

export const BUTTONS: ChatButton[] = ['Skills', 'Experience', 'Write to Alex'].map((label) => ({
  text: { en: label, fr: label },
}));

export function startRealisticApi(): Promise<FakeApi> {
  let count = 0;
  return startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons: BUTTONS,
        responses: [serverText('init', GREETING), { ...serverText('privacy', PRIVACY), noDelay: true }],
      });
    },
    start: () => ({
      conversationId: 'conversation-1',
      headline: {
        en: `${JOB}\nFrom the first sketch to the open sea, with a compass and a pencil.`,
        fr: 'Dessine des cartes.',
      },
      responses: [],
      userSecret: 'secret-1',
    }),
    userMessage: (message, socket) => {
      count += 1;
      const isForTimeline = message.type === 'DEFAULT' && message.content.text === TIMELINE_QUESTION;
      socket.sendResponses({
        buttons: BUTTONS,
        responses: [isForTimeline ? TIMELINE : serverText(`answer-${String(count)}`, SHORT_ANSWER)],
      });
    },
  });
}

/** Asks a question, then waits for the suggested replies that end its answer, and for the end of the scroll. */
export async function askAndWait(page: Page, question: string): Promise<void> {
  await ask(page, question);
  await expect(suggestedReply(page, 'Skills')).toBeVisible();
  await waitForScrollEnd(page);
}

/** Asks a question whose answer is longer than the page, and waits until the page stands at the question. */
export async function askForLongAnswer(page: Page, api: FakeApi, question: string): Promise<void> {
  const answer = holdAnswer(api);
  await ask(page, question);
  await answer.finish(40);
  await expect(suggestedReply(page, 'Skills')).toBeVisible();
  await expectAtTop(page, question);
}

/** Starts a new conversation, whose greeting is longer than the page, and scrolls down in it. */
export async function restartAndScrollGreeting(page: Page, api: FakeApi): Promise<void> {
  api.handlers.init = (socket) => {
    socket.sendResponses({ responses: [serverText('next-greeting', 'Hello again.\n\n'.repeat(60))] });
  };
  await restart(page);
  await expect(chat(page).getByText('Hello again.').last()).toBeAttached();
  await wheel(page, 200);
}

const listBuoys = (count: number) =>
  Array.from({ length: count }, (_line, index) => `Buoy ${String(index + 1)}.`).join('\n\n');

/**
 * Lets the test stream the answer to the next question: `write(3)` shows its first three lines, `finish(3)` ends it
 * there. A test that needs another text than the list of buoys gives the one of each count.
 */
export function holdAnswer(api: FakeApi, textOf = listBuoys) {
  const id = `held-${randomUUID()}`;
  const question = holdNextMessage(api).then((socket) => {
    startStream(socket, id);
    return socket;
  });
  return {
    finish: async (count: number) => {
      const socket = await question;
      socket.sendResponses({
        buttons: BUTTONS,
        completesResponseId: id,
        responses: [serverLlmText(id, textOf(count))],
      });
    },
    write: async (count: number) => {
      const socket = await question;
      socket.sendStream({ content: textOf(count), isDone: false, messageId: id });
    },
  };
}
