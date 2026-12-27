/** A chat with the contact form: it takes the message of the form, and answers any question with a line. */
import { randomUUID } from 'node:crypto';

import type { ChatButton } from '@cv-assistant/contract/payloads.ts';

import type { ChatSocket, FakeApi } from './fakeApi.ts';

import { serverText } from '../../test/helpers/textMessages.ts';
import { startFakeApi } from './fakeApi.ts';

export const GREETING = 'Hello, I am the assistant of Alex Martin.';
export const SENT_ANSWER = 'Your message is on its way.';
/** What a click on the suggested reply "Skills" asks. */
export const SKILLS_QUESTION = 'What are the main skills of Alex?';

// the page shows its own short label for these two payloads: "Skills" and "Write to Eden"
const SKILLS_BUTTON: ChatButton = { payload: 'skills', text: { en: SKILLS_QUESTION, fr: 'Que sait faire Alex ?' } };
const CONTACT_BUTTON: ChatButton = { payload: 'contact_simple', text: { en: 'Write', fr: 'Écrire' } };

/** A message of the assistant, with an id of its own. */
export const botText = (content: string) => serverText(randomUUID(), content);

/** Confirms that the message of the contact form is sent, which closes the form. */
export function confirmMessage(socket: ChatSocket): void {
  socket.sendResponses({
    buttons: [SKILLS_BUTTON],
    input: { data: {}, type: 'DEFAULT' },
    responses: [botText(SENT_ANSWER)],
  });
}

export function startFormApi(): Promise<FakeApi> {
  let conversationCount = 0;
  return startFakeApi({
    init: (socket) => {
      socket.sendResponses({ buttons: [SKILLS_BUTTON, CONTACT_BUTTON], responses: [botText(GREETING)] });
    },
    start: () => {
      conversationCount += 1;
      return { conversationId: `conversation-${String(conversationCount)}`, responses: [], userSecret: 'secret-1' };
    },
    userMessage: (message, socket) => {
      if (message.type === 'CONTACT_SIMPLE_SEND') confirmMessage(socket);
      else if (message.type === 'DEFAULT' && message.content.payload === CONTACT_BUTTON.payload)
        socket.sendResponses({
          buttons: [],
          input: { data: {}, type: 'CONTACT_SIMPLE' },
          responses: [botText('Write your message below.')],
        });
      else
        socket.sendResponses({
          buttons: [SKILLS_BUTTON, CONTACT_BUTTON],
          responses: [botText(`An answer to ${socket.conversationId}.`)],
        });
    },
  });
}
