import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeConversation } from '../../test/helpers/chatFakes.ts';
import { MessageModel } from '../models/message/index.ts';
import { createMessage } from './createMessage.ts';

beforeEach(() => {
  vi.spyOn(MessageModel.prototype, 'save').mockResolvedValue({});
});

describe('createMessage', () => {
  it('should store what the visitor sent in a new message of the conversation', async () => {
    const conversation = fakeConversation({ messages: [] });

    const message = await createMessage(conversation, { content: { text: 'hello' }, language: 'en', type: 'DEFAULT' });

    expect(message.userMessage).toMatchObject({ content: { text: 'hello' }, language: 'en', type: 'DEFAULT' });
    expect(message.save).toHaveBeenCalledOnce();
    expect(conversation.messages).toStrictEqual([message]);
    expect(conversation.save).toHaveBeenCalledOnce();
  });

  it.each([
    ['fr', 'fr'],
    ['de', 'en'],
    ['', 'en'],
    [undefined, 'en'],
  ])('should answer a page in "%s" in "%s" when the conversation was in English', async (pageLanguage, expected) => {
    const conversation = fakeConversation({ language: 'en' });

    const message = await createMessage(conversation, { language: pageLanguage, type: 'INITIATE' });

    expect(message.language).toBe(expected);
    expect(conversation.language).toBe(expected);
  });
});
