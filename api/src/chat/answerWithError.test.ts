import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CONVERSATION_ID, fakeConversation, fakeSocket, MESSAGE_ID, USER_ID } from '../../test/helpers/chatFakes.ts';
import { initI18n } from '../infra/i18n.ts';
import { MessageModel } from '../models/message/index.ts';
import { logError } from '../utils/logger.ts';
import { answerWithError } from './answerWithError.ts';

beforeAll(initI18n);
beforeEach(() => {
  vi.spyOn(MessageModel.prototype, 'save').mockResolvedValue({});
});

describe('answerWithError', () => {
  it('should send an error with buttons to go on, in the language of the conversation', async () => {
    const socket = fakeSocket();

    await answerWithError(new Error('Dialogflow down'), {
      conversation: fakeConversation({ language: 'fr' }),
      socket,
    });

    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith({
      buttons: [
        { payload: 'summary', text: { en: 'Summary', fr: 'Résumé' } },
        { payload: 'experience', text: { en: 'Experience', fr: 'Expérience' } },
        { payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } },
      ],
      language: 'fr',
      responses: [expect.objectContaining({ content: 'Une erreur est survenue.', type: 'TEXT_RESPONSE' })],
    });
  });

  it('should answer in the language of the message when the conversation has left it since', async () => {
    const socket = fakeSocket();

    await answerWithError(new Error('LLM down'), {
      conversation: fakeConversation({ language: 'en' }),
      message: new MessageModel({ language: 'fr', languageSource: 'detection' }),
      socket,
    });

    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        language: 'fr',
        languageSource: 'detection',
        responses: [expect.objectContaining({ content: 'Une erreur est survenue.' })],
      }),
    );
  });

  it('should take the place of the response that was streaming', async () => {
    const socket = fakeSocket();

    await answerWithError(
      new Error('LLM down'),
      { conversation: fakeConversation(), socket },
      { completesResponseId: 'message_response0' },
    );

    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        completesResponseId: 'message_response0',
        responses: [expect.objectContaining({ content: 'An error occurred.', id: 'message_response0' })],
      }),
    );
  });

  it('should store the error, and what the visitor saw, in the message that was being answered', async () => {
    const save = vi.spyOn(MessageModel.prototype, 'save').mockResolvedValue({});
    const message = new MessageModel({
      input: { data: {}, type: 'CONTACT_SIMPLE' },
      language: 'en',
      responses: [{ content: 'Prepared, but never sent.', type: 'TEXT_RESPONSE' }],
    });

    await answerWithError(new Error('Dialogflow down'), {
      conversation: fakeConversation(),
      message,
      socket: fakeSocket(),
    });

    expect(message.toObject()).toMatchObject({
      buttons: [{ payload: 'summary' }, { payload: 'experience' }, { payload: 'skills' }],
      error: { message: 'Dialogflow down', name: 'Error' },
      responseId: 'R_ERROR',
      responses: [{ content: 'An error occurred.', type: 'TEXT_RESPONSE' }],
    });
    expect(message.input?.type).toBeUndefined();
    expect(save).toHaveBeenCalledOnce();
  });

  it('should store the error below what the visitor had already read', async () => {
    const message = new MessageModel();

    await answerWithError(
      new Error('LLM down'),
      { conversation: fakeConversation(), message, socket: fakeSocket() },
      { shownResponses: [{ content: { text: 'Robin was ' }, type: 'LLM_RESPONSE' }] },
    );

    expect(message.toObject().responses).toMatchObject([
      { content: { text: 'Robin was ' }, type: 'LLM_RESPONSE' },
      { content: 'An error occurred.', type: 'TEXT_RESPONSE' },
    ]);
  });

  it('should add a message to the conversation when the failure came before one was created', async () => {
    const conversation = fakeConversation({ messages: [] });

    await answerWithError(new Error('Invalid message'), { conversation, socket: fakeSocket() });

    expect(conversation.messages).toMatchObject([{ error: { message: 'Invalid message' }, responseId: 'R_ERROR' }]);
    expect(conversation.save).toHaveBeenCalledOnce();
  });

  it('should leave the conversation, which the next question may be saving, when it already holds the message', async () => {
    const save = vi.spyOn(MessageModel.prototype, 'save').mockResolvedValue({});
    const conversation = fakeConversation();

    await answerWithError(new Error('LLM down'), { conversation, message: new MessageModel(), socket: fakeSocket() });

    expect(save).toHaveBeenCalledOnce();
    expect(conversation.save).not.toHaveBeenCalled();
  });

  it('should log the id of the message, without what the visitor wrote', async () => {
    const message = new MessageModel({
      _id: MESSAGE_ID,
      userMessage: { content: { email: 'sam@example.test' }, type: 'CONTACT_SIMPLE_SEND' },
    });

    await answerWithError(new Error('LLM down'), { conversation: fakeConversation(), message, socket: fakeSocket() });

    expect(logError).toHaveBeenCalledExactlyOnceWith(
      { conversationId: CONVERSATION_ID, userId: USER_ID },
      'The answer failed',
      new Error('LLM down'),
      { messageId: MESSAGE_ID },
    );
  });

  it('should not reject when the database is down too', async () => {
    vi.spyOn(MessageModel.prototype, 'save').mockRejectedValue(new Error('Mongo down'));

    const answer = answerWithError(new Error('Mongo down'), {
      conversation: fakeConversation(),
      message: new MessageModel(),
      socket: fakeSocket(),
    });

    await expect(answer).resolves.toBeUndefined();
  });
});
