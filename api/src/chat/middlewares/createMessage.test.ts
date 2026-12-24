/** createMessage stores the message the visitor sent, in the language of the conversation. */
import { describe, expect, it, vi } from 'vitest';

import { fakeConversation, runMiddleware } from '../../../test/helpers/chatFakes.ts';
import { USER_MESSAGE_TYPE } from '../../constants.ts';
import { MessageModel } from '../../models/message/index.ts';
import createMessageMiddleware from './createMessage.ts';

function mockMessageCreate() {
  return vi
    .spyOn(MessageModel, 'create')
    .mockImplementation((fields) => Promise.resolve({ _id: 'new-message', ...(fields as object) } as never));
}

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
