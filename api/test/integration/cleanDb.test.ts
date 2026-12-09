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

  it('deletes an old visitor whose messages are all old: messages, then conversation, then user', async () => {
    const visitor = await insertVisitor({ messageAges: [400, 380], updatedDaysAgo: 400 });

    const result = await cleanOlderThanDate(daysAgo(365));

    expect(result).toStrictEqual({
      deletedConversations: 1,
      deletedLlmLimiter: 0,
      deletedMessages: 2,
      deletedUsers: 1,
    });
    expect(await Conversation.exists({ _id: visitor.conversationId })).toBeNull();
    expect(await User.exists({ _id: visitor.userId })).toBeNull();
  });

  it('keeps an old conversation that still has a message, and its old user', async () => {
    const visitor = await insertVisitor({ messageAges: [400, 10], updatedDaysAgo: 400 });

    const result = await cleanOlderThanDate(daysAgo(365));

    expect(result).toStrictEqual({
      deletedConversations: 0,
      deletedLlmLimiter: 0,
      deletedMessages: 1,
      deletedUsers: 0,
    });
    expect(await Conversation.exists({ _id: visitor.conversationId })).not.toBeNull();
    expect(await User.exists({ _id: visitor.userId })).not.toBeNull();
  });

  it('keeps an old user whose empty conversation is recent', async () => {
    const visitor = await insertVisitor({ messageAges: [], updatedDaysAgo: 400 });
    await Conversation.collection.updateOne({ _id: visitor.conversationId }, { $set: { updatedAt: daysAgo(10) } });

    const result = await cleanOlderThanDate(daysAgo(365));

    expect(result).toMatchObject({ deletedConversations: 0, deletedUsers: 0 });
    expect(await User.exists({ _id: visitor.userId })).not.toBeNull();
  });

  it('deletes an old empty conversation, and keeps its recent user', async () => {
    const visitor = await insertVisitor({ messageAges: [], updatedDaysAgo: 400 });
    await User.collection.updateOne({ _id: visitor.userId }, { $set: { updatedAt: daysAgo(10) } });

    const result = await cleanOlderThanDate(daysAgo(365));

    expect(result).toMatchObject({ deletedConversations: 1, deletedUsers: 0 });
    expect(await Conversation.exists({ _id: visitor.conversationId })).toBeNull();
    expect(await User.exists({ _id: visitor.userId })).not.toBeNull();
  });

  it('deletes an old user without conversation, and keeps a recent one', async () => {
    const oldUser = new User();
    const recentUser = new User();
    await User.collection.insertMany([
      { _id: oldUser._id, conversations: [], updatedAt: daysAgo(400) },
      { _id: recentUser._id, conversations: [], updatedAt: daysAgo(10) },
    ]);

    const result = await cleanOlderThanDate(daysAgo(365));

    expect(result).toMatchObject({ deletedConversations: 0, deletedUsers: 1 });
    expect(await User.exists({ _id: oldUser._id })).toBeNull();
    expect(await User.exists({ _id: recentUser._id })).not.toBeNull();
  });

  it('deletes the documents last updated exactly at the date, and keeps those one millisecond after', async () => {
    const date = daysAgo(365);
    const onDate = await insertVisitor({ messageAges: [0], updatedDaysAgo: 0 });
    const justAfter = await insertVisitor({ messageAges: [0], updatedDaysAgo: 0 });
    const afterDate = new Date(date.getTime() + 1);
    for (const [visitor, updatedAt] of [
      [onDate, date],
      [justAfter, afterDate],
    ] as const) {
      await Message.collection.updateMany({ conversation: visitor.conversationId }, { $set: { updatedAt } });
      await Conversation.collection.updateOne({ _id: visitor.conversationId }, { $set: { updatedAt } });
      await User.collection.updateOne({ _id: visitor.userId }, { $set: { updatedAt } });
    }
    await LlmLimiter.collection.insertMany([{ updatedAt: date }, { updatedAt: afterDate }]);

    const result = await cleanOlderThanDate(date);

    expect(result).toStrictEqual({
      deletedConversations: 1,
      deletedLlmLimiter: 1,
      deletedMessages: 1,
      deletedUsers: 1,
    });
    expect(await User.exists({ _id: onDate.userId })).toBeNull();
    expect(await User.exists({ _id: justAfter.userId })).not.toBeNull();
    expect(await Conversation.exists({ _id: justAfter.conversationId })).not.toBeNull();
    expect(await Message.countDocuments({ conversation: justAfter.conversationId })).toBe(1);
  });
});
