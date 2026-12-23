import { describe, expect, it } from 'vitest';

import type { ChatMiddleware } from '../../../../test/helpers/chatFakes.ts';

import { fakeConversation, fakeSocket, runMiddleware } from '../../../../test/helpers/chatFakes.ts';
import initI18n from '../../../infra/i18n/index.ts';
import { rateLimiteOneReplyAtTimeMiddleware, rateLimitSocketMiddleware } from './index.ts';

let userCounter = 0;

/** The limiters are shared in memory, keyed by user id: each test takes a new user. */
function newConversation() {
  userCounter += 1;
  return fakeConversation({ user: { _id: `rate-limit-user-${String(userCounter)}` } });
}

describe('rateLimitSocket middleware', () => {
  it('lets 3 messages pass in 4 seconds, warns once on the 4th, then drops the next ones silently', async () => {
    await initI18n();
    const conversation = newConversation();
    const socket = fakeSocket();

    const passed = [];
    for (let index = 0; index < 5; index += 1) {
      const { next } = await runMiddleware(rateLimitSocketMiddleware, 'message', { conversation, socket });
      passed.push(next.mock.calls.length > 0);
    }

    expect(passed).toStrictEqual([true, true, true, false, false]);
    // no input: the message did not leave, and what the visitor typed stays
    expect(socket.sendResponses).toHaveBeenCalledExactlyOnceWith({
      buttons: [],
      language: 'en',
      responses: [expect.objectContaining({ content: 'You are sending messages too fast.' })],
    });
  });
});

describe('rateLimiteOneReplyAtTime middleware', () => {
  it('drops a message sent while the previous one is processed, without answering', async () => {
    const conversation = newConversation();
    let finishFirst = (): void => undefined;
    const firstNext = () =>
      new Promise<void>((resolve) => {
        finishFirst = resolve;
      });
    const middleware = rateLimiteOneReplyAtTimeMiddleware as ChatMiddleware;

    const first = middleware(fakeSocket(), conversation)(firstNext)('first');
    const second = await runMiddleware(middleware, 'second', { conversation });
    finishFirst();
    await first;

    expect(second.next).not.toHaveBeenCalled();
  });

  it('accepts the next message once the previous answer is sent', async () => {
    const conversation = newConversation();

    const first = await runMiddleware(rateLimiteOneReplyAtTimeMiddleware, 'first', { conversation });
    const second = await runMiddleware(rateLimiteOneReplyAtTimeMiddleware, 'second', { conversation });

    expect([first.passed, second.passed]).toStrictEqual(['first', 'second']);
  });
});
