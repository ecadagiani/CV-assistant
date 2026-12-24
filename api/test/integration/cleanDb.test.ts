/**
 * The daily clean of the database (src/controllers/dbController/cleanDb/index.ts), called by the
 * scheduled_cleandb workflow through POST /api/clean_db.
 */
import { beforeEach, describe, expect, it } from 'vitest';

import { cleanEmptyConversations, cleanOlderThanDate } from '../../src/controllers/dbController/cleanDb/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { DAY } from '../helpers/time.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY);
}

/** Inserts without Mongoose, so that the dates are kept as given. */
async function insertVisitor({ messageAges, updatedDaysAgo }: { messageAges: number[]; updatedDaysAgo: number }) {
  const user = new UserModel();
  const conversation = new ConversationModel({ user: user._id });
  const messages = messageAges.map(
    (age) => new MessageModel({ conversation: conversation._id, updatedAt: daysAgo(age) }),
  );
  const updatedAt = daysAgo(updatedDaysAgo);
  await UserModel.collection.insertOne({ _id: user._id, conversations: [conversation._id], updatedAt });
  await ConversationModel.collection.insertOne({
    _id: conversation._id,
    messages: messages.map((m) => m._id),
    updatedAt,
    user: user._id,
  });
  if (messages.length > 0) await MessageModel.collection.insertMany(messages.map((m) => m.toObject()));
  return { conversationId: conversation._id, userId: user._id };
}

beforeEach(async () => {
  await Promise.all([
    UserModel.deleteMany({}),
    ConversationModel.deleteMany({}),
    MessageModel.deleteMany({}),
    LlmLimiterModel.deleteMany({}),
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
    expect(await UserModel.exists({ _id: empty.userId })).toBeNull();
    expect(await UserModel.exists({ _id: oneMessage.userId })).toBeNull();
    expect(await UserModel.exists({ _id: recent.userId })).not.toBeNull();
    expect(await UserModel.exists({ _id: talkative.userId })).not.toBeNull();
  });
});

describe('cleanOlderThanDate', () => {
  it('deletes the messages and LLM limiters last updated before the date', async () => {
    const visitor = await insertVisitor({ messageAges: [400, 10], updatedDaysAgo: 10 });
    await LlmLimiterModel.collection.insertMany([{ updatedAt: daysAgo(400) }, { updatedAt: daysAgo(10) }]);

    const result = await cleanOlderThanDate(daysAgo(365));

    expect(result).toMatchObject({ deletedLlmLimiter: 1, deletedMessages: 1 });
    expect(await MessageModel.countDocuments({ conversation: visitor.conversationId })).toBe(1);
    expect(await LlmLimiterModel.countDocuments()).toBe(1);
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
    expect(await ConversationModel.exists({ _id: visitor.conversationId })).toBeNull();
    expect(await UserModel.exists({ _id: visitor.userId })).toBeNull();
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
    expect(await ConversationModel.exists({ _id: visitor.conversationId })).not.toBeNull();
    expect(await UserModel.exists({ _id: visitor.userId })).not.toBeNull();
  });

  it('keeps an old user whose empty conversation is recent', async () => {
    const visitor = await insertVisitor({ messageAges: [], updatedDaysAgo: 400 });
    await ConversationModel.collection.updateOne({ _id: visitor.conversationId }, { $set: { updatedAt: daysAgo(10) } });

    const result = await cleanOlderThanDate(daysAgo(365));

    expect(result).toMatchObject({ deletedConversations: 0, deletedUsers: 0 });
    expect(await UserModel.exists({ _id: visitor.userId })).not.toBeNull();
  });

  it('deletes an old empty conversation, and keeps its recent user', async () => {
    const visitor = await insertVisitor({ messageAges: [], updatedDaysAgo: 400 });
    await UserModel.collection.updateOne({ _id: visitor.userId }, { $set: { updatedAt: daysAgo(10) } });

    const result = await cleanOlderThanDate(daysAgo(365));

    expect(result).toMatchObject({ deletedConversations: 1, deletedUsers: 0 });
    expect(await ConversationModel.exists({ _id: visitor.conversationId })).toBeNull();
    expect(await UserModel.exists({ _id: visitor.userId })).not.toBeNull();
  });

  it('deletes an old user without conversation, and keeps a recent one', async () => {
    const oldUser = new UserModel();
    const recentUser = new UserModel();
    await UserModel.collection.insertMany([
      { _id: oldUser._id, conversations: [], updatedAt: daysAgo(400) },
      { _id: recentUser._id, conversations: [], updatedAt: daysAgo(10) },
    ]);

    const result = await cleanOlderThanDate(daysAgo(365));

    expect(result).toMatchObject({ deletedConversations: 0, deletedUsers: 1 });
    expect(await UserModel.exists({ _id: oldUser._id })).toBeNull();
    expect(await UserModel.exists({ _id: recentUser._id })).not.toBeNull();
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
      await MessageModel.collection.updateMany({ conversation: visitor.conversationId }, { $set: { updatedAt } });
      await ConversationModel.collection.updateOne({ _id: visitor.conversationId }, { $set: { updatedAt } });
      await UserModel.collection.updateOne({ _id: visitor.userId }, { $set: { updatedAt } });
    }
    await LlmLimiterModel.collection.insertMany([{ updatedAt: date }, { updatedAt: afterDate }]);

    const result = await cleanOlderThanDate(date);

    expect(result).toStrictEqual({
      deletedConversations: 1,
      deletedLlmLimiter: 1,
      deletedMessages: 1,
      deletedUsers: 1,
    });
    expect(await UserModel.exists({ _id: onDate.userId })).toBeNull();
    expect(await UserModel.exists({ _id: justAfter.userId })).not.toBeNull();
    expect(await ConversationModel.exists({ _id: justAfter.conversationId })).not.toBeNull();
    expect(await MessageModel.countDocuments({ conversation: justAfter.conversationId })).toBe(1);
  });
});
