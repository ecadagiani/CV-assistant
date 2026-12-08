/**
 * The real Mongoose models, without a database: what matters is how Mongoose treats the array of
 * loaded messages when a message is added to it.
 */
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import type { PopulatedConversation } from '../../models/conversation/index.ts';

import Conversation from '../../models/conversation/index.ts';
import Message from '../../models/message/index.ts';
import { addMessage } from './index.ts';

describe('addMessage', () => {
  it('keeps the loaded messages as documents, so the chain still reads their fields', () => {
    const createdAt = new Date('2026-01-01T00:00:00Z');
    const previousMessage = Message.hydrate({ _id: new Types.ObjectId(), createdAt });
    const conversation = Conversation.hydrate({ _id: new Types.ObjectId(), messages: [] });
    conversation.set('messages', [previousMessage]);
    const message = new Message({ conversation: conversation._id });

    addMessage(conversation as unknown as PopulatedConversation, message);

    const { messages } = conversation as unknown as PopulatedConversation;
    expect(messages.every((loaded) => loaded instanceof Message)).toBe(true);
    expect(messages.map((loaded) => String(loaded._id))).toStrictEqual([
      String(previousMessage._id),
      String(message._id),
    ]);
    expect(messages[0]?.createdAt).toStrictEqual(createdAt);
  });
});
