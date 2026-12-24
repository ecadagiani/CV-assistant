/** setInitBoolean flags a new visitor, a new conversation or a visitor back after a long time. */
import { describe, expect, it } from 'vitest';

import { fakeConversation, fakeMessage, runMiddleware } from '../../../test/helpers/chatFakes.ts';
import { HOUR } from '../../../test/helpers/time.ts';
import setInitBooleanMiddleware from './setInitBoolean.ts';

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
