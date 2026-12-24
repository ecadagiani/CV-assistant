/** A visitor who comes back to their conversation, as the server keeps it and gives it back (fictional content). */
import type { ChatButton, ChatInput, HistoryUserMessage, ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { DATE, serverText } from '../../test/helpers/textMessages.ts';

const INPUT: ChatInput = { data: {}, type: 'DEFAULT' };

export const pastText = (id: string, content: string): ServerMessage => ({
  ...serverText(id, content),
  isUser: false,
});

const fromVisitor = (id: string, content: HistoryUserMessage): ServerMessage => ({
  content,
  date: DATE,
  id: `${id}_user_message`,
  isUser: true,
  type: 'USER_MESSAGE',
});

type PastExchange = { answers: ServerMessage[]; question: string };

/**
 * The history of a conversation. The server writes a message each time that the page opens: the greeting answers the
 * first one, and nothing answers the others.
 * @param visits - what the visitor asked each time: an empty list for a visit without a question
 */
export const pastMessages = (greeting: ServerMessage, visits: PastExchange[][]): ServerMessage[] =>
  visits.flatMap((exchanges, visit) => [
    fromVisitor(`opening-${String(visit)}`, { content: {}, type: 'INITIATE' }),
    ...(visit === 0 ? [greeting] : []),
    ...exchanges.flatMap(({ answers, question }, index) => [
      fromVisitor(`question-${String(visit)}-${String(index)}`, {
        content: { payload: '', text: question },
        language: 'en',
        type: 'DEFAULT',
      }),
      ...answers,
    ]),
  ]);

/** The next visit finds this conversation: the server gives its history, then greets nobody. */
export function serveHistory({ handlers }: FakeApi, responses: ServerMessage[], buttons: ChatButton[]): void {
  handlers.start = () => ({
    buttons,
    conversationId: 'conversation-1',
    input: INPUT,
    responses,
    userId: 'user-1',
  });
  handlers.init = (socket) => {
    socket.sendResponses({ buttons, input: INPUT, language: 'en', responses: [] });
  };
}
