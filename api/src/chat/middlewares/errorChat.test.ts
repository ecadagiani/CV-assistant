import { beforeAll, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { fakeConversation, fakeSocket } from '../../../test/helpers/chatFakes.ts';
import { initI18n } from '../../infra/i18n.ts';
import { ConversationModel } from '../../models/conversation.ts';
import { MessageModel } from '../../models/message/index.ts';
import typedErrorChatMiddleware, { handleError as typedHandleError } from './errorChat.ts';

// Called by hand with fakes, which hold only what the handler reads
const handleError = typedHandleError as (
  error: unknown,
  args: unknown[],
  socket: unknown,
  conversation: unknown,
  options?: { completesResponseId?: string },
) => Promise<void>;
const errorChatMiddleware = typedErrorChatMiddleware as (
  socket: unknown,
  conversation: unknown,
) => (next: () => void) => (error: unknown, args: unknown[]) => Promise<void> | void;

beforeAll(async () => {
  await initI18n();
});

const ERROR_BUTTONS = ['summary', 'experience', 'skills'];

describe('handleError', () => {
  it('sends the error response in the language of the conversation, with three default buttons', async () => {
    const socket = fakeSocket();

    await handleError(new Error('boom'), [], socket, fakeConversation({ language: 'fr' }));

    expect(socket.sendResponses).toHaveBeenCalledWith({
      buttons: ERROR_BUTTONS.map((payload) => expect.objectContaining({ payload }) as unknown),
      language: 'fr',
      responses: [expect.objectContaining({ content: 'Une erreur est survenue.', type: 'TEXT_RESPONSE' })],
    });
  });

  it('saves the error and the error response on the message being answered, without the input it had', async () => {
    const message = new MessageModel({ input: { data: {}, type: 'CONTACT_SIMPLE' }, language: 'en' });
    const save = vi.spyOn(message, 'save').mockResolvedValue(message);

    await handleError(new Error('boom'), [message], fakeSocket(), fakeConversation());

    expect(save).toHaveBeenCalled();
    expect(message.toObject()).toMatchObject({
      error: { message: 'boom', name: 'Error' },
      responseId: RESPONSE_ID.R_ERROR,
      responses: [{ content: 'An error occurred.', type: 'TEXT_RESPONSE' }],
    });
    expect(message.input?.type).toBeUndefined();
    expect(message.buttons.map((button) => button.payload)).toStrictEqual(ERROR_BUTTONS);
  });

  it('speaks the language of the message being answered, which the conversation can have left during its stream', async () => {
    const message = new MessageModel({ language: 'fr', languageSource: 'detection' });
    vi.spyOn(message, 'save').mockResolvedValue(message);
    const socket = fakeSocket();

    await handleError(new Error('boom'), [message], socket, fakeConversation({ language: 'en' }));

    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        language: 'fr',
        languageSource: 'detection',
        responses: [expect.objectContaining({ content: 'Une erreur est survenue.' })],
      }),
    );
  });

  it('replaces the streamed response that it completes', async () => {
    const socket = fakeSocket();

    await handleError(new Error('boom'), [], socket, fakeConversation(), { completesResponseId: 'a_response0' });

    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        completesResponseId: 'a_response0',
        responses: [expect.objectContaining({ content: 'An error occurred.', id: 'a_response0' })],
      }),
    );
  });

  it('creates an error message in the conversation when no message exists yet', async () => {
    const conversation = new ConversationModel({ language: 'en' });
    const saveConversation = vi.spyOn(conversation, 'save').mockResolvedValue(conversation);
    const saveMessage = vi.spyOn(MessageModel.prototype, 'save').mockImplementation(function save(this: unknown) {
      return Promise.resolve(this);
    } as never);

    await handleError(new Error('invalid payload'), ['not a message'], fakeSocket(), conversation);

    expect(saveMessage).toHaveBeenCalledOnce();
    expect(saveConversation).toHaveBeenCalled();
    expect(conversation.messages).toHaveLength(1);
  });

  it('ignores a value that is not an Error', async () => {
    const socket = fakeSocket();

    await handleError('a rate limiter rejection', [], socket, fakeConversation());

    expect(socket.sendResponses).not.toHaveBeenCalled();
  });
});

describe('errorChat middleware', () => {
  it('saves the conversation, then handles the error', async () => {
    const socket = fakeSocket();
    const conversation = fakeConversation();

    await errorChatMiddleware(socket, conversation)(vi.fn())(new Error('boom'), []);

    expect(conversation.save).toHaveBeenCalled();
    expect(socket.sendResponses).toHaveBeenCalledOnce();
  });
});
