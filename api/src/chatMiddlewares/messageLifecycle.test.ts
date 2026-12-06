/** The middlewares that create, flag, wait for and send a message. */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.js';

import {
  type ChatMiddleware,
  fakeConversation,
  fakeMessage,
  fakeSocket,
  runMiddleware,
} from '../../test/helpers/chatFakes.ts';
import { TEST_SETTINGS } from '../../test/helpers/fakeSettings.ts';
import { HOUR } from '../../test/helpers/time.ts';
import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants.js';
import Message from '../models/message.js';
import createInitMessageMiddleware from './createInitMessage.js';
import createMessageMiddleware from './createMessage.js';
import sendResponseMiddleware from './sendResponse.js';
import setInitBooleanMiddleware from './setInitBoolean.js';
import waitingMessageMiddleware from './waitingMessage.js';

vi.mock(import('../controllers/responsesController/responses.js'), () => ({
  getResponse: vi.fn(() => () => [{ content: 'Let me think...', type: 'TEXT_RESPONSE' }]),
}));

afterEach(() => {
  vi.useRealTimers();
});

function mockMessageCreate() {
  return vi
    .spyOn(Message, 'create')
    .mockImplementation((fields) => Promise.resolve({ _id: 'new-message', ...(fields as object) } as never));
}

describe('createInitMessage middleware', () => {
  it('creates the INITIATE message in the language of the conversation and adds it to the conversation', async () => {
    const create = mockMessageCreate();
    const conversation = fakeConversation({ language: 'fr', messages: [] });

    const { passed } = await runMiddleware(
      createInitMessageMiddleware,
      { conversationId: 'conversation-id' },
      { conversation },
    );

    expect(create).toHaveBeenCalledWith({
      conversation: 'conversation-id',
      language: 'fr',
      userMessage: { type: USER_MESSAGE_TYPE.INITIATE },
    });
    expect(conversation.messages).toStrictEqual(['new-message']);
    expect(conversation.save).toHaveBeenCalled();
    expect(passed).toMatchObject({ _id: 'new-message' });
  });

  it('creates nothing and stops the chain in incognito mode', async () => {
    const create = mockMessageCreate();

    const { next } = await runMiddleware(createInitMessageMiddleware, { incognitoMode: true });

    expect(create).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});

describe('createMessage middleware', () => {
  it('creates the message in the language of the conversation', async () => {
    const create = mockMessageCreate();
    const userMessage = { content: { text: 'hi' }, language: '', type: USER_MESSAGE_TYPE.DEFAULT };

    await runMiddleware(createMessageMiddleware, userMessage, { conversation: fakeConversation({ language: 'en' }) });

    expect(create).toHaveBeenCalledWith({ conversation: 'conversation-id', language: 'en', userMessage });
  });

  it.each([
    ['fr', 'fr'],
    ['de', 'en'], // not supported: the conversation keeps its language
  ])('switches the conversation to the language %s sent by the client when it is supported', async (sent, expected) => {
    const create = mockMessageCreate();
    const conversation = fakeConversation({ language: 'en' });

    await runMiddleware(createMessageMiddleware, { language: sent, type: USER_MESSAGE_TYPE.DEFAULT }, { conversation });

    expect(conversation.language).toBe(expected);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ language: expected }));
  });
});

describe('setInitBoolean middleware', () => {
  function conversationWith(messageDates: Date[], userConversations = 1) {
    return fakeConversation({
      messages: messageDates.map((createdAt) => ({ createdAt })),
      user: { _id: 'user-id', conversations: Array.from({ length: userConversations }) },
    });
  }

  it.each([
    ['a new visitor', [new Date()], 1, { isLongTimeNoSee: false, isNewConversation: true, isNewUser: true }],
    [
      'a known visitor in a new conversation',
      [new Date()],
      2,
      { isLongTimeNoSee: false, isNewConversation: true, isNewUser: false },
    ],
    [
      'a visitor who reloads the page',
      [new Date(), new Date()],
      1,
      { isLongTimeNoSee: false, isNewConversation: false, isNewUser: false },
    ],
    [
      'a visitor back after 13 hours',
      [new Date(Date.now() - 13 * HOUR), new Date()],
      1,
      { isLongTimeNoSee: true, isNewConversation: false, isNewUser: false },
    ],
  ])('flags %s', async (_label, dates, userConversations, expected) => {
    const message = fakeMessage();

    await runMiddleware(setInitBooleanMiddleware, message, {
      conversation: conversationWith(dates, userConversations),
    });

    expect(message).toMatchObject({ isInitiate: true, ...expected });
    expect(message.save).toHaveBeenCalled();
  });
});

describe('waitingMessage middleware', () => {
  it('sends the waiting message when the rest of the chain takes longer than WAITING_MESSAGE_TIMEOUT', async () => {
    vi.useFakeTimers();
    const socket = fakeSocket();
    const waitingTimeout = TEST_SETTINGS.WAITING_MESSAGE_TIMEOUT;
    const slowNext = vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, waitingTimeout + 2000)));

    const run = (waitingMessageMiddleware as ChatMiddleware)(socket, fakeConversation())(slowNext)(fakeMessage());
    await vi.advanceTimersByTimeAsync(waitingTimeout);
    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith({
      keepWaiting: true,
      responses: [expect.objectContaining({ content: 'Let me think...', type: 'TEXT_RESPONSE' })],
    });
    await vi.advanceTimersByTimeAsync(2000);
    await run;
  });

  it('sends nothing when the chain answers in time', async () => {
    vi.useFakeTimers();
    const socket = fakeSocket();

    await runMiddleware(waitingMessageMiddleware, fakeMessage(), { socket });
    await vi.advanceTimersByTimeAsync(TEST_SETTINGS.WAITING_MESSAGE_TIMEOUT * 2);

    expect(socket.sendResponses).not.toHaveBeenCalled();
  });
});

describe('sendResponse middleware', () => {
  it('sends the responses, buttons and input to the client, then saves the reply time', async () => {
    const socket = fakeSocket();
    const message = fakeMessage({
      buttons: [{ payload: 'summary', text: { en: 'Summary', fr: 'Résumé' } }],
      input: { data: {}, type: 'DEFAULT' },
      language: 'fr',
      responseId: RESPONSE_ID.R_SUMMARY,
      responses: [{ content: 'Text', noDelay: true, type: RESPONSE_TYPE.TEXT_RESPONSE }],
    });

    await runMiddleware(sendResponseMiddleware, message, { socket });

    expect(socket.sendResponses).toHaveBeenCalledWith({
      buttons: message.buttons,
      input: message.input,
      language: 'fr',
      responses: [
        {
          content: 'Text',
          date: message.createdAt,
          id: 'message-id_response0',
          isUser: false,
          noDelay: true,
          noScroll: undefined,
          type: RESPONSE_TYPE.TEXT_RESPONSE,
        },
      ],
    });
    expect(typeof message.repliedAt).toBe('number');
    expect(message.save).toHaveBeenCalled();
  });
});
