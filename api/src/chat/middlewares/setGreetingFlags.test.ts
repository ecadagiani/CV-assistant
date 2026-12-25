import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeContext, fakeConversation, fakeMessage } from '../../../test/helpers/chatFakes.ts';
import { getSetting } from '../../controllers/settingController/index.ts';
import { ConversationModel } from '../../models/conversation.ts';
import { setGreetingFlags } from './setGreetingFlags.ts';

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-01-02T20:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('setGreetingFlags', () => {
  it('should recognize the first visit of a user', async () => {
    const message = fakeMessage();
    const conversation = fakeConversation({ messages: [message] });
    conversation.user.conversations = [new ConversationModel()];

    await setGreetingFlags(fakeContext({ conversation, message }), vi.fn());

    expect(message).toMatchObject({ isNewConversation: true, isNewUser: true });
  });

  it('should recognize a user who starts another conversation', async () => {
    const message = fakeMessage();
    const conversation = fakeConversation({ messages: [message] });
    conversation.user.conversations = [new ConversationModel(), new ConversationModel()];

    await setGreetingFlags(fakeContext({ conversation, message }), vi.fn());

    expect(message).toMatchObject({ isNewConversation: true, isNewUser: false });
  });

  it.each([
    { hours: 4, isLongTimeNoSee: true, lastSeen: '2026-01-02T16:00:00Z' },
    { hours: 2, isLongTimeNoSee: false, lastSeen: '2026-01-02T18:00:00Z' },
  ])(
    'should set isLongTimeNoSee to $isLongTimeNoSee when the user comes back after $hours hours and NO_SEE_DURATION is 3',
    async ({ isLongTimeNoSee, lastSeen }) => {
      vi.mocked(getSetting).mockResolvedValue(3 * 60 * 60 * 1000);
      const message = fakeMessage();
      const conversation = fakeConversation({ messages: [fakeMessage({ createdAt: new Date(lastSeen) }), message] });
      conversation.user.conversations = [new ConversationModel()];

      await setGreetingFlags(fakeContext({ conversation, message }), vi.fn());

      expect(message).toMatchObject({ isLongTimeNoSee, isNewConversation: false, isNewUser: false });
    },
  );

  it('should tell the next steps that the visitor asked nothing', async () => {
    const message = fakeMessage();

    await setGreetingFlags(fakeContext({ message }), vi.fn());

    expect(message.isInitiate).toBe(true);
  });
});
