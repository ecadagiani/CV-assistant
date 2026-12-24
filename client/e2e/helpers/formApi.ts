/** A chat that gives the contact form, takes its message, and answers any question, for the tests of the input. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ChatButton, ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { ChatSocket, FakeApi } from './fakeApi.ts';

import { serverText } from '../../test/helpers/textMessages.ts';
import { reply } from './chatPage.ts';
import { startFakeApi } from './fakeApi.ts';

export const GREETING = 'Hello, I am the assistant of Alex Martin.';
export const SENT_ANSWER = 'Your message is on its way.';
/** Sent by the reply that the page shows as "Skills". */
export const SKILLS_QUESTION = 'What are the main skills of Alex?';
const SKILLS_REPLY: ChatButton = { payload: 'skills', text: { en: SKILLS_QUESTION, fr: 'Que sait faire Alex ?' } };
const CONTACT_REPLY: ChatButton = { payload: 'contact_simple', text: { en: 'Write', fr: 'Écrire' } };

let messageCount = 0;
export const botText = (content: string): ServerMessage => {
  messageCount += 1;
  return serverText(`message-${String(messageCount)}`, content);
};

/** The server took the message of the contact form. */
export const confirm = (socket: ChatSocket): void => {
  socket.sendResponses({
    buttons: [SKILLS_REPLY],
    input: { data: {}, type: 'DEFAULT' },
    responses: [botText(SENT_ANSWER)],
  });
};

export function startFormApi(): Promise<FakeApi> {
  let conversationCount = 0;
  return startFakeApi({
    init: (socket) => {
      socket.sendResponses({ buttons: [SKILLS_REPLY, CONTACT_REPLY], responses: [botText(GREETING)] });
    },
    start: () => {
      conversationCount += 1;
      return { conversationId: `conversation-${String(conversationCount)}`, responses: [], userId: 'user-1' };
    },
    userMessage: (message, socket) => {
      if (message.type === 'CONTACT_SIMPLE_SEND') confirm(socket);
      else if (message.type === 'DEFAULT' && message.content.payload === CONTACT_REPLY.payload)
        socket.sendResponses({
          buttons: [],
          input: { data: {}, type: 'CONTACT_SIMPLE' },
          responses: [botText('Write your message below.')],
        });
      else
        socket.sendResponses({
          buttons: [SKILLS_REPLY, CONTACT_REPLY],
          responses: [botText(`An answer to ${socket.conversationId}.`)],
        });
    },
  });
}

/** Opens the page, and waits for the end of the welcome. */
export async function openPage(page: Page, search = ''): Promise<void> {
  await page.goto(`/${search}`);
  await expect(reply(page, 'Skills')).toBeVisible();
}

/** Makes the page believe that it is on a touch screen, whose keyboard it then sees when the window gets shorter. */
export async function pretendTouchScreen(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      if (query === '(pointer: coarse)') return matchMedia('all');
      return matchMedia(query.includes('(pointer: fine)') ? 'not all' : query);
    };
  });
}

/** Presses a field, then opens the keyboard: it leaves this height to the page. */
export async function openKeyboard(page: Page, field: Locator, height: number): Promise<void> {
  await field.click();
  await page.setViewportSize({ height, width: page.viewportSize()?.width ?? 0 });
  await expect(page.locator('html')).toHaveAttribute('data-keyboard');
}
