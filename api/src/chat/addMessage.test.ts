/**
 * The real Mongoose models, without a database: what matters is how Mongoose treats the array of
 * loaded messages when a message is added to it.
 */
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import type { PopulatedConversation } from '../models/conversation.ts';

import { ConversationModel } from '../models/conversation.ts';
import { MessageModel } from '../models/message/index.ts';
import { addMessage } from './addMessage.ts';

describe('addMessage', () => {
  it('keeps the loaded messages as documents, so the chain still reads their fields', () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const previousMessage = MessageModel.hydrate({ _id: new Types.ObjectId(), createdAt });
    const conversation = ConversationModel.hydrate({ _id: new Types.ObjectId(), messages: [] });
    conversation.set('messages', [previousMessage]);
    const message = new MessageModel({ conversation: conversation._id });

    addMessage(conversation as unknown as PopulatedConversation, message);

    const { messages } = conversation as unknown as PopulatedConversation;
    expect(messages.every((loaded) => loaded instanceof MessageModel)).toBe(true);
    expect(messages.map((loaded) => String(loaded._id))).toStrictEqual([
      String(previousMessage._id),
      String(message._id),
    ]);
    expect(messages[0]?.createdAt).toStrictEqual(createdAt);
  });
});
