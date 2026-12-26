/** With the real models, since the traps come from the way Mongoose handles an array of loaded messages. */
import { describe, expect, it } from 'vitest';

import type { PopulatedConversation } from '../models/conversation.ts';

import { ConversationModel } from '../models/conversation.ts';
import { MessageModel } from '../models/message/index.ts';
import { addMessage } from './addMessage.ts';

describe('addMessage', () => {
  it('should add a message in the language of the conversation', () => {
    const conversation = new ConversationModel({ language: 'fr' }) as unknown as PopulatedConversation;

    addMessage(conversation, { questionId: 'Q_SKILLS' });

    expect(conversation.messages).toMatchObject([
      { conversation: conversation._id, language: 'fr', questionId: 'Q_SKILLS' },
    ]);
  });

  it('should keep the fields of the earlier messages when they were loaded from the database', () => {
    const conversation = ConversationModel.hydrate({ messages: [] }) as unknown as PopulatedConversation;
    conversation.set('messages', [MessageModel.hydrate({ questionId: 'Q_SUMMARY' })]);

    addMessage(conversation, { questionId: 'Q_SKILLS' });

    expect(conversation.messages.map(({ questionId }) => questionId)).toStrictEqual(['Q_SUMMARY', 'Q_SKILLS']);
  });

  it('should return the very message that the conversation holds, which the next answers read', () => {
    const conversation = ConversationModel.hydrate({ messages: [] }) as unknown as PopulatedConversation;
    conversation.set('messages', [MessageModel.hydrate({ questionId: 'Q_SUMMARY' })]);

    const message = addMessage(conversation, {});

    expect(message).toBe(conversation.messages[1]);
  });
});
