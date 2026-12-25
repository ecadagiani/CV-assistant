import { describe, expect, it, vi } from 'vitest';

import { fakeConversation, fakeMessage } from '../../test/helpers/chatFakes.ts';
import { ConversationModel } from '../models/conversation.ts';
import { refreshConversation } from './storedConversation.ts';

describe('refreshConversation', () => {
  it.each([
    ['got an answer in another tab', [], [fakeMessage({ responseId: 'R_LLM' })]],
    ['lost the connection during an answer', [fakeMessage()], [fakeMessage({ responseId: 'R_LLM' })]],
  ])('should give the stored conversation when the visitor %s', async (_case, messages, storedMessages) => {
    const conversation = fakeConversation({ messages });
    const storedConversation = fakeConversation({ messages: storedMessages });
    vi.spyOn(ConversationModel, 'findByIdWithPopulate').mockResolvedValue(storedConversation);

    expect(await refreshConversation(conversation)).toBe(storedConversation);
  });

  it.each([
    ['every answer came from here', [fakeMessage({ responseId: 'R_LLM' })], [fakeMessage({ responseId: 'R_LLM' })]],
    ['an answer is being written here', [fakeMessage({ responseId: 'R_LLM' })], [fakeMessage()]],
    ['a message is still waiting for its answer', [fakeMessage()], [fakeMessage()]],
  ])('should keep the conversation when %s', async (_case, messages, storedMessages) => {
    const conversation = fakeConversation({ messages });
    vi.spyOn(ConversationModel, 'findByIdWithPopulate').mockResolvedValue(
      fakeConversation({ messages: storedMessages }),
    );

    expect(await refreshConversation(conversation)).toBe(conversation);
  });
});
