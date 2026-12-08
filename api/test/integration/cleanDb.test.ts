/**
 * The daily clean of the database (src/controllers/dbController/cleanDb/index.ts), called by the
 * scheduled_cleandb workflow through POST /api/clean_db.
 */
import { beforeEach, describe, expect, it } from 'vitest';

import { cleanEmptyConversations, cleanOlderThanDate } from '../../src/controllers/dbController/cleanDb/index.ts';
import Conversation from '../../src/models/conversation/index.ts';
import LlmLimiter from '../../src/models/llmLimiter/index.ts';
import Message from '../../src/models/message/index.ts';
import User from '../../src/models/user/index.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { DAY } from '../helpers/time.ts';

useTestDatabase();

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY);
}

/** Inserts without Mongoose, so that the dates are kept as given. */
async function insertVisitor({ messageAges, updatedDaysAgo }: { messageAges: number[]; updatedDaysAgo: number }) {
  const user = new User();
  const conversation = new Conversation({ user: user._id });
  const messages = messageAges.map((age) => new Message({ conversation: conversation._id, updatedAt: daysAgo(age) }));
  const updatedAt = daysAgo(updatedDaysAgo);
  await User.collection.insertOne({ _id: user._id, conversations: [conversation._id], updatedAt });
  await Conversation.collection.insertOne({
    _id: conversation._id,
    messages: messages.map((m) => m._id),
    updatedAt,
    user: user._id,
  });
  if (messages.length > 0) await Message.collection.insertMany(messages.map((m) => m.toObject()));
  return { conversationId: conversation._id, userId: user._id };
}

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Conversation.deleteMany({}),
    Message.deleteMany({}),
    LlmLimiter.deleteMany({}),
  ]);
});

describe('cleanEmptyConversations', () => {
  it('deletes the visitors older than two days whose conversations have at most one message', async () => {
    const empty = await insertVisitor({ messageAges: [], updatedDaysAgo: 3 });
    const oneMessage = await insertVisitor({ messageAges: [3], updatedDaysAgo: 3 });
    const recent = await insertVisitor({ messageAges: [], updatedDaysAgo: 1 });
    const talkative = await insertVisitor({ messageAges: [3, 3], updatedDaysAgo: 3 });

    const result = await cleanEmptyConversations();

    expect(result).toStrictEqual({ deletedConversations: 2, deletedMessages: 1, deletedUsers: 2 });
    expect(await User.exists({ _id: empty.userId })).toBeNull();
    expect(await User.exists({ _id: oneMessage.userId })).toBeNull();
    expect(await User.exists({ _id: recent.userId })).not.toBeNull();
    expect(await User.exists({ _id: talkative.userId })).not.toBeNull();
  });
});

describe('cleanOlderThanDate', () => {
  it('deletes the messages and LLM limiters last updated before the date', async () => {
    const visitor = await insertVisitor({ messageAges: [400, 10], updatedDaysAgo: 10 });
    await LlmLimiter.collection.insertMany([{ updatedAt: daysAgo(400) }, { updatedAt: daysAgo(10) }]);

    const result = await cleanOlderThanDate(daysAgo(365));

    expect(result).toMatchObject({ deletedLlmLimiter: 1, deletedMessages: 1 });
    expect(await Message.countDocuments({ conversation: visitor.conversationId })).toBe(1);
    expect(await LlmLimiter.countDocuments()).toBe(1);
  });

  it('keeps an old conversation once its messages are deleted, and deletes the old user who still has it', async () => {
    // Characterization of a bug: the comments say "delete old conversation without message" and
    // "delete old user without conversation", but both conditions are inverted. An old conversation
    // is deleted only while it still has a recent message, and an old user only while a
    // conversation still points to it, which leaves that conversation without its user.
    const visitor = await insertVisitor({ messageAges: [400], updatedDaysAgo: 400 });

    const result = await cleanOlderThanDate(daysAgo(365));

    expect(result).toMatchObject({ deletedConversations: 0, deletedMessages: 1, deletedUsers: 1 });
    expect(await Conversation.exists({ _id: visitor.conversationId })).not.toBeNull();
    expect(await User.exists({ _id: visitor.userId })).toBeNull();
  });
});
