/**
 * A conversation opened as the page does it, on the faked /api/start and the fake socket: a test file mocks
 * src/services/api.ts, then plays the server.
 */
import { act } from '@testing-library/react';
import { vi } from 'vitest';

import type { AppStore } from '../../src/store/chat.ts';

import { openConversation } from '../../src/chat/socket/conversation.ts';
import { sendMessage } from '../../src/chat/socket/sendMessage.ts';
import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../src/constants/index.ts';
import { postStart } from '../../src/services/api.ts';
import { messagesState } from '../../src/store/messages.ts';
import { fakeSocket } from './fakeSocket.ts';
import { getStore } from './store.tsx';

const DATE = '2026-12-07T10:00:00.000Z';

/** /api/start answers with this conversation from now on, and its history. */
export function serveConversation(conversationId: string, history: object[] = []): void {
  vi.mocked(postStart).mockResolvedValue({ conversationId, responses: history, userId: 'user-1' });
}

/** A question of the visitor in the history of /api/start: its id is not the one that the page gave it. */
export const historyQuestion = (text: string, id = 'q1') => ({
  content: { content: { payload: '', text }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT },
  date: DATE,
  id: `${id}_user_message`,
  isUser: true,
  type: RESPONSE_TYPE.USER_MESSAGE,
});

/** A text of the server, shown without the pause between two messages. */
export const textMessage = (id: string, content: string) => ({
  content,
  date: DATE,
  id,
  noDelay: true,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
});

/** The text of an answer of the LLM: empty when its stream starts. */
export const llmMessage = (id: string, text: string) => ({
  ...textMessage(id, ''),
  content: { isVerified: false, text },
  type: RESPONSE_TYPE.LLM_RESPONSE,
});

/** One text of the server, as `send_responses` carries it. */
export const textPayload = (id: string, content: string) => ({ responses: [textMessage(id, content)] });

/** The server takes the connection. */
export const beReady = () => act(() => fakeSocket.receive('ready'));

/** The server answers `send_init`. */
export const greet = () =>
  act(() => fakeSocket.receive('send_responses', textPayload('greeting', 'Hello, I am the assistant of Alex.')));

export async function openGreetedConversation(store: AppStore, conversationId = 'conversation-1'): Promise<void> {
  serveConversation(conversationId);
  await act(() => openConversation(store));
  await beReady();
  await greet();
}

/** Cuts the connection, by the reason that Socket.IO gives. */
export function cutConnection(reason = 'transport close'): void {
  act(() => {
    fakeSocket.disconnect(reason);
  });
}

/** The visitor asks a question, in the store of the test. */
export function ask(text: string): void {
  act(() => {
    sendMessage(getStore(), { content: { text }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT });
  });
}

/** The questions that the server received. */
export const sentTexts = () =>
  (fakeSocket.emittedPayloads('send_userMessage') as { content: { text: string } }[]).map(
    ({ content }) => content.text,
  );

/** The ids of the messages of the server on the page. */
export const answerIds = () =>
  getStore()
    .get(messagesState)
    .filter(({ isOwn }) => !isOwn)
    .map(({ id }) => id);
