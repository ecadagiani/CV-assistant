/** populateConversation loads the messages and the user of the conversation before the intent is read. */
import { describe, expect, it } from 'vitest';

import { fakeConversation, fakeMessage, runMiddleware } from '../../../test/helpers/chatFakes.ts';
import populateConversationMiddleware from './index.js';

describe('populateConversation middleware', () => {
  it('populates the conversation, then passes the message on', async () => {
    const conversation = fakeConversation();
    const message = fakeMessage();

    const { next, passed } = await runMiddleware(populateConversationMiddleware, message, { conversation });

    expect(conversation.populateAll).toHaveBeenCalledOnce();
    expect(passed).toBe(message);
    expect(conversation.populateAll.mock.invocationCallOrder[0]).toBeLessThan(next.mock.invocationCallOrder[0] ?? 0);
  });
});
