/** populateConversation loads the messages and the user of the conversation before the intent is read. */
import { describe, expect, it, vi } from 'vitest';

import type { ChatMiddleware } from '../../../test/helpers/chatFakes.ts';

import { fakeConversation, fakeMessage, fakeSocket } from '../../../test/helpers/chatFakes.ts';
import populateConversation from './populateConversation.ts';

const populateConversationMiddleware = populateConversation as ChatMiddleware;

describe('populateConversation middleware', () => {
  it('populates the conversation, then passes the message on', async () => {
    const conversation = fakeConversation();
    const message = fakeMessage();
    const steps: string[] = [];
    conversation.populateAll.mockImplementation(() => {
      steps.push('populate');
      return Promise.resolve();
    });

    const next = vi.fn(() => {
      steps.push('next');
      return Promise.resolve();
    });
    await populateConversationMiddleware(fakeSocket(), conversation)(next)(message);

    expect(steps).toStrictEqual(['populate', 'next']);
    expect(next).toHaveBeenCalledWith(message);
  });
});
