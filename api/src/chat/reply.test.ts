import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CONVERSATION_ID, fakeConversation, fakeMessage, fakeSocket, USER_ID } from '../../test/helpers/chatFakes.ts';
import { isCountryBanned, isIpBanned } from '../controllers/banController.ts';
import { initI18n } from '../infra/i18n.ts';
import { rateLimiters } from '../infra/rateLimiters.ts';
import { logInfo } from '../utils/logger.ts';
import { answerWithError } from './answerWithError.ts';
import { createMessage } from './createMessage.ts';
import { replyToVisitor } from './reply.ts';
import { runChain } from './runChain.ts';
import { refreshConversation } from './storedConversation.ts';

vi.mock('../controllers/banController.ts', () => ({
  isCountryBanned: vi.fn(() => Promise.resolve(false)),
  isIpBanned: vi.fn(() => Promise.resolve(false)),
}));
vi.mock('./answerWithError.ts', () => ({ answerWithError: vi.fn() }));
vi.mock('./chains.ts', () => ({ REPLY_CHAIN: ['the steps of a reply'] }));
vi.mock('./createMessage.ts', () => ({ createMessage: vi.fn() }));
vi.mock('./runChain.ts', () => ({ runChain: vi.fn() }));
vi.mock('./storedConversation.ts', () => ({ refreshConversation: vi.fn() }));

const HELLO = { content: { text: 'hello' }, language: 'en', type: 'DEFAULT' };

beforeAll(initI18n);
beforeEach(() => {
  vi.mocked(refreshConversation).mockResolvedValue(fakeConversation());
  vi.spyOn(rateLimiters.messagePerUser, 'request').mockResolvedValue({ isAllowed: true });
});

describe('replyToVisitor', () => {
  it('should run the steps of a reply on the message that the visitor sent', async () => {
    const conversation = fakeConversation();
    const message = fakeMessage();
    const socket = fakeSocket();
    vi.mocked(refreshConversation).mockResolvedValue(conversation);
    vi.mocked(createMessage).mockResolvedValue(message);

    await replyToVisitor({ conversation: fakeConversation(), socket }, HELLO);

    expect(createMessage).toHaveBeenCalledExactlyOnceWith(conversation, {
      content: { payload: '', text: 'hello' },
      language: 'en',
      type: 'DEFAULT',
    });
    expect(runChain).toHaveBeenCalledExactlyOnceWith(['the steps of a reply'], { conversation, message, socket });
  });

  it('should answer with an error, stored in the message, when a step fails', async () => {
    const conversation = fakeConversation();
    const message = fakeMessage();
    const socket = fakeSocket();
    vi.mocked(refreshConversation).mockResolvedValue(conversation);
    vi.mocked(createMessage).mockResolvedValue(message);
    vi.mocked(runChain).mockRejectedValue(new Error('Dialogflow down'));

    await replyToVisitor({ conversation: fakeConversation(), socket }, HELLO);

    expect(answerWithError).toHaveBeenCalledExactlyOnceWith(new Error('Dialogflow down'), {
      conversation,
      message,
      socket,
    });
  });

  it('should answer with an error when the message is invalid', async () => {
    const conversation = fakeConversation();
    const socket = fakeSocket();
    vi.mocked(refreshConversation).mockResolvedValue(conversation);

    await replyToVisitor({ conversation: fakeConversation(), socket }, 'not a message');

    expect(answerWithError).toHaveBeenCalledExactlyOnceWith(expect.any(Error), {
      conversation,
      message: undefined,
      socket,
    });
  });
});

describe('replyToVisitor, in the logs', () => {
  it('should log only ids when it ignores a banned visitor', async () => {
    vi.mocked(isIpBanned).mockResolvedValue(true);

    await replyToVisitor({ conversation: fakeConversation(), socket: fakeSocket() }, HELLO);

    expect(logInfo).toHaveBeenCalledExactlyOnceWith(
      { conversationId: CONVERSATION_ID, userId: USER_ID },
      'Message of a banned visitor ignored',
    );
  });

  it('should log only an id when it ignores a message sent during an answer', async () => {
    vi.spyOn(rateLimiters.replyPerUser, 'request').mockResolvedValue({
      isAllowed: false,
      isFirstRefusal: true,
      retryAfterMs: 6000,
    });

    await replyToVisitor({ conversation: fakeConversation(), socket: fakeSocket() }, HELLO);

    expect(logInfo).toHaveBeenCalledExactlyOnceWith(
      { userId: '0000000000000000000000a1' },
      'Message ignored: the one before is not answered yet',
    );
  });
});

describe('replyToVisitor, for a visitor who sends too many messages', () => {
  it('should ask them to slow down when they go over the limit', async () => {
    const socket = fakeSocket();
    vi.spyOn(rateLimiters.messagePerUser, 'request').mockResolvedValue({
      isAllowed: false,
      isFirstRefusal: true,
      retryAfterMs: 5000,
    });

    await replyToVisitor({ conversation: fakeConversation({ language: 'fr' }), socket }, HELLO);

    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith({
      buttons: [],
      language: 'fr',
      responses: [expect.objectContaining({ content: 'Tu envoies des messages trop vite.' })],
    });
    expect(createMessage).not.toHaveBeenCalled();
  });

  it('should ignore them when they were already asked to', async () => {
    const socket = fakeSocket();
    vi.spyOn(rateLimiters.messagePerUser, 'request').mockResolvedValue({
      isAllowed: false,
      isFirstRefusal: false,
      retryAfterMs: 5000,
    });

    await replyToVisitor({ conversation: fakeConversation(), socket }, HELLO);

    expect(socket.sendResponses).not.toHaveBeenCalled();
    expect(createMessage).not.toHaveBeenCalled();
  });
});

describe('replyToVisitor, for a banned visitor', () => {
  it('should look for bans of their current IP, of their first one and of their country', async () => {
    const conversation = fakeConversation({ ip: { address: '10.0.0.2', country: 'FR' } });
    const socket = { ...fakeSocket(), address: '10.0.0.3' };

    await replyToVisitor({ conversation, socket }, HELLO);

    expect(vi.mocked(isIpBanned).mock.calls).toStrictEqual([['10.0.0.3'], ['10.0.0.2']]);
    expect(isCountryBanned).toHaveBeenCalledExactlyOnceWith('FR');
  });

  it('should ignore the message when an IP is banned', async () => {
    vi.mocked(isIpBanned).mockResolvedValue(true);

    await replyToVisitor({ conversation: fakeConversation(), socket: fakeSocket() }, HELLO);

    expect(createMessage).not.toHaveBeenCalled();
  });

  it('should ignore the message when the country is banned', async () => {
    vi.mocked(isCountryBanned).mockResolvedValue(true);

    await replyToVisitor({ conversation: fakeConversation(), socket: fakeSocket() }, HELLO);

    expect(createMessage).not.toHaveBeenCalled();
  });
});

describe('replyToVisitor, one answer at a time', () => {
  it('should ignore a message when the one before is still being answered', async () => {
    const { promise: firstAnswer, resolve: finishFirstAnswer } = Promise.withResolvers<undefined>();
    vi.mocked(runChain).mockReturnValueOnce(firstAnswer);
    const visitor = { conversation: fakeConversation(), socket: fakeSocket() };

    const firstReply = replyToVisitor(visitor, HELLO);
    await replyToVisitor(visitor, HELLO);
    finishFirstAnswer(undefined);
    await firstReply;

    expect(createMessage).toHaveBeenCalledOnce();
  });

  it('should answer the next message at once when it ignored one in the meantime', async () => {
    const { promise: firstAnswer, resolve: finishFirstAnswer } = Promise.withResolvers<undefined>();
    vi.mocked(runChain).mockReturnValueOnce(firstAnswer);
    const visitor = { conversation: fakeConversation(), socket: fakeSocket() };

    const firstReply = replyToVisitor(visitor, HELLO);
    await replyToVisitor(visitor, HELLO);
    finishFirstAnswer(undefined);
    await firstReply;
    await replyToVisitor(visitor, HELLO);

    expect(createMessage).toHaveBeenCalledTimes(2);
  });

  it('should answer two messages in a row', async () => {
    const visitor = { conversation: fakeConversation(), socket: fakeSocket() };

    await replyToVisitor(visitor, HELLO);
    await replyToVisitor(visitor, HELLO);

    expect(createMessage).toHaveBeenCalledTimes(2);
  });

  it('should answer the next message when the answer to this one failed', async () => {
    vi.mocked(runChain).mockRejectedValueOnce(new Error('Dialogflow down'));
    const visitor = { conversation: fakeConversation(), socket: fakeSocket() };

    await replyToVisitor(visitor, HELLO);
    await replyToVisitor(visitor, HELLO);

    expect(createMessage).toHaveBeenCalledTimes(2);
  });
});
