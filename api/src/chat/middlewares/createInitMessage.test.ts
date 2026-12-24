/** createInitMessage creates the INITIATE message of the init chain. */
import { describe, expect, it, vi } from 'vitest';

import { fakeConversation, runMiddleware } from '../../../test/helpers/chatFakes.ts';
import { USER_MESSAGE_TYPE } from '../../constants.ts';
import { MessageModel } from '../../models/message/index.ts';
import createInitMessageMiddleware from './createInitMessage.ts';

function mockMessageCreate() {
  return vi
    .spyOn(MessageModel, 'create')
    .mockImplementation((fields) => Promise.resolve({ _id: 'new-message', ...(fields as object) } as never));
}

describe('createInitMessage middleware', () => {
  it('creates the INITIATE message in the language of the conversation and adds it to the conversation', async () => {
    const create = mockMessageCreate();
    const conversation = fakeConversation({ language: 'fr', messages: [] });

    const { passed } = await runMiddleware(
      createInitMessageMiddleware,
      { conversationId: 'conversation-id' },
      { conversation },
    );

    expect(create).toHaveBeenCalledWith({
      conversation: 'conversation-id',
      language: 'fr',
      userMessage: { type: USER_MESSAGE_TYPE.INITIATE },
    });
    expect(passed).toMatchObject({ _id: 'new-message' });
    // the document, not its id: see addMessage
    expect(conversation.messages).toStrictEqual([passed]);
    expect(conversation.save).toHaveBeenCalled();
  });

  it.each([
    ['fr', 'fr'],
    ['de', 'en'], // not supported: the conversation keeps its language
    [{ $ne: 'en' }, 'en'],
    [undefined, 'en'],
  ])('takes the language of the page when it is supported: %j', async (language, expected) => {
    const create = mockMessageCreate();
    const conversation = fakeConversation({ language: 'en' });

    await runMiddleware(createInitMessageMiddleware, { language }, { conversation });

    expect(conversation.language).toBe(expected);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ language: expected }));
  });

  it('creates nothing and stops the chain in incognito mode', async () => {
    const create = mockMessageCreate();

    const { next } = await runMiddleware(createInitMessageMiddleware, { incognitoMode: true });

    expect(create).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});
