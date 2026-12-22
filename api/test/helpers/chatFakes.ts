/**
 * Fakes for the unit tests of the chat middlewares (src/chat/middlewares): a middleware is
 * `(socket, conversation) => (next) => async (message) => {}`, see src/chat/middlewareSystem/index.ts.
 * The fakes hold only what the middlewares read; MongoDB documents are replaced by plain objects
 * with a save() spy.
 */
import type { Mock } from 'vitest';

import { vi } from 'vitest';

import type { ChatMiddleware as TypedChatMiddleware } from '../../src/chat/types.ts';
import type { PopulatedConversation } from '../../src/models/conversation/index.ts';

import { USER_MESSAGE_TYPE } from '../../src/constants.ts';

type Next = (message: unknown) => Promise<void> | void;
/** A middleware called by hand in a test, with fakes. */
export type ChatMiddleware = (
  socket: unknown,
  conversation: unknown,
) => (next: Next) => (message: unknown) => Promise<void>;

export type FakeSocket = {
  handshake: { address: string };
  sendResponses: Mock;
  sendStream: Mock;
};

/** The fields the middlewares read or write on a message; any other field can be added. */
export type FakeMessage = {
  _id: string;
  [field: string]: unknown;
  buttons?: unknown;
  createdAt: Date;
  detectedLanguage?: unknown;
  error?: unknown;
  input?: unknown;
  intent?: unknown;
  isDifferentLanguage?: unknown;
  knowledges: unknown[];
  language: string;
  markModified: Mock;
  questionId?: unknown;
  repliedAt?: unknown;
  responseId?: unknown;
  responses?: unknown;
  save: Mock;
  toolCalls: { input: unknown; name: string }[];
  userMessage: unknown;
};

export type FakeConversation = {
  _id: string;
  [field: string]: unknown;
  findLastMessageNotEmpty: Mock;
  findPreviousMessagesNotEmpty: Mock;
  ip: unknown;
  language: string;
  messages: unknown[];
  populateAll: Mock;
  save: Mock;
  user: unknown;
};

export function fakeSocket(): FakeSocket {
  return { handshake: { address: '10.0.0.1' }, sendResponses: vi.fn(), sendStream: vi.fn() };
}

export function fakeMessage(fields: Record<string, unknown> = {}): FakeMessage {
  return {
    _id: 'message-id',
    createdAt: new Date(2026, 0, 1),
    knowledges: [],
    language: 'en',
    markModified: vi.fn(),
    save: vi.fn(() => Promise.resolve()),
    toolCalls: [],
    userMessage: { content: {}, type: USER_MESSAGE_TYPE.DEFAULT },
    ...fields,
  };
}

/** A free text typed by the visitor. */
export function textMessage(text: string, fields: Record<string, unknown> = {}): FakeMessage {
  return fakeMessage({ userMessage: { content: { text }, type: USER_MESSAGE_TYPE.DEFAULT }, ...fields });
}

/** A Dialogflow parameter holding one string, as `parameters.fields` gives it. */
export function stringParameter(name: string, value: string): Record<string, { stringValue: string }> {
  return { [name]: { stringValue: value } };
}

/** A click on a button. */
export function payloadMessage(payload: string, fields: Record<string, unknown> = {}): FakeMessage {
  return fakeMessage({ userMessage: { content: { payload, text: '' }, type: USER_MESSAGE_TYPE.DEFAULT }, ...fields });
}

export function fakeConversation(fields: Record<string, unknown> = {}): FakeConversation {
  return {
    _id: 'conversation-id',
    findLastMessageNotEmpty: vi.fn(() => Promise.resolve(null)),
    findPreviousMessagesNotEmpty: vi.fn(() => Promise.resolve(null)),
    ip: { address: '10.0.0.1' },
    language: 'en',
    messages: [],
    populateAll: vi.fn(() => Promise.resolve()),
    save: vi.fn(() => Promise.resolve()),
    user: { _id: 'user-id', conversations: ['conversation-id'] },
    ...fields,
  };
}

type RunOptions = {
  conversation?: FakeConversation;
  socket?: FakeSocket;
};

/**
 * Runs one middleware on the message. Resolves with the value passed to next, or with undefined
 * when the middleware stops the chain.
 */
export async function runMiddleware(
  middleware: TypedChatMiddleware<never, unknown>,
  message: unknown,
  { conversation = fakeConversation(), socket = fakeSocket() }: RunOptions = {},
): Promise<{ next: Mock<Next>; passed: unknown }> {
  const next = vi.fn<Next>(() => Promise.resolve());
  // The fakes hold only what the middlewares read: see the top of the file
  await middleware(socket, conversation as unknown as PopulatedConversation)(next)(message as never);
  return { next, passed: next.mock.calls[0]?.[0] };
}
