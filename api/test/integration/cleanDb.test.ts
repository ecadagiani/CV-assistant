/** What the nightly clean deletes, by the last update of each document. A database that is too large: cleanDbSize.test.ts. */
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it } from 'vitest';

import { cleanEmptyConversations, cleanOlderThanDate } from '../../src/controllers/dbController/cleanDb/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

const A_YEAR_AGO = daysAgo(365);
const OLD = daysAgo(400);
const RECENT = daysAgo(10);

/** Stores a visitor whose documents were last updated on these dates. */
async function storeVisitor(dates: { conversation: Date; messages: Date[]; user: Date }) {
  const user = new Types.ObjectId();
  const conversation = new Types.ObjectId();
  const messages = dates.messages.map((updatedAt) => ({ _id: new Types.ObjectId(), conversation, updatedAt }));
  // not through Mongoose, which would date them from now
  await UserModel.collection.insertOne({ _id: user, conversations: [conversation], updatedAt: dates.user });
  await ConversationModel.collection.insertOne({
    _id: conversation,
    messages: messages.map(({ _id }) => _id),
    updatedAt: dates.conversation,
    user,
  });
  if (messages.length > 0) await MessageModel.collection.insertMany(messages);
  return { conversation, user };
}

beforeEach(async () => {
  await ConversationModel.deleteMany({});
  await LlmLimiterModel.deleteMany({});
  await MessageModel.deleteMany({});
  await UserModel.deleteMany({});
});

describe('cleanEmptyConversations', () => {
  it('should delete the visitors gone for two days who never wrote', async () => {
    const [gone, here] = [daysAgo(3), daysAgo(1)];
    await storeVisitor({ conversation: gone, messages: [], user: gone });
    await storeVisitor({ conversation: gone, messages: [gone], user: gone }); // the welcome of the chat
    const recent = await storeVisitor({ conversation: here, messages: [], user: here });
    const talkative = await storeVisitor({ conversation: gone, messages: [gone, gone], user: gone });

    const deletions = await cleanEmptyConversations();

    expect(deletions).toStrictEqual({ deletedConversations: 2, deletedMessages: 1, deletedUsers: 2 });
    expect(await UserModel.distinct('_id')).toStrictEqual([recent.user, talkative.user]);
  });
});

describe('cleanOlderThanDate', () => {
  it('should delete the old messages and the old LLM limiters', async () => {
    const { conversation } = await storeVisitor({ conversation: RECENT, messages: [OLD, RECENT], user: RECENT });
    await LlmLimiterModel.collection.insertMany([{ updatedAt: OLD }, { updatedAt: RECENT }]);

    const deletions = await cleanOlderThanDate(A_YEAR_AGO);

    expect(deletions).toMatchObject({ deletedLlmLimiter: 1, deletedMessages: 1 });
    expect(await MessageModel.countDocuments({ conversation })).toBe(1);
    expect(await LlmLimiterModel.countDocuments()).toBe(1);
  });

  it('should delete an old user, with their conversation, when all their messages are old', async () => {
    const { conversation, user } = await storeVisitor({ conversation: OLD, messages: [OLD, OLD], user: OLD });

    const deletions = await cleanOlderThanDate(A_YEAR_AGO);

    expect(deletions).toStrictEqual({
      deletedConversations: 1,
      deletedLlmLimiter: 0,
      deletedMessages: 2,
      deletedUsers: 1,
    });
    expect(await ConversationModel.exists({ _id: conversation })).toBeNull();
    expect(await UserModel.exists({ _id: user })).toBeNull();
  });

  it('should keep an old conversation, and its user, when it still has a recent message', async () => {
    const { conversation, user } = await storeVisitor({ conversation: OLD, messages: [OLD, RECENT], user: OLD });

    const deletions = await cleanOlderThanDate(A_YEAR_AGO);

    expect(deletions).toStrictEqual({
      deletedConversations: 0,
      deletedLlmLimiter: 0,
      deletedMessages: 1,
      deletedUsers: 0,
    });
    expect(await ConversationModel.exists({ _id: conversation })).not.toBeNull();
    expect(await UserModel.exists({ _id: user })).not.toBeNull();
  });

  it('should keep an old user when their conversation is recent, even empty', async () => {
    const { user } = await storeVisitor({ conversation: RECENT, messages: [], user: OLD });

    const deletions = await cleanOlderThanDate(A_YEAR_AGO);

    expect(deletions).toMatchObject({ deletedConversations: 0, deletedUsers: 0 });
    expect(await UserModel.exists({ _id: user })).not.toBeNull();
  });

  it('should delete an old empty conversation, and keep its user when they are recent', async () => {
    const { conversation, user } = await storeVisitor({ conversation: OLD, messages: [], user: RECENT });

    const deletions = await cleanOlderThanDate(A_YEAR_AGO);

    expect(deletions).toMatchObject({ deletedConversations: 1, deletedUsers: 0 });
    expect(await ConversationModel.exists({ _id: conversation })).toBeNull();
    expect(await UserModel.exists({ _id: user })).not.toBeNull();
  });

  it('should delete a user without a conversation only when they are old', async () => {
    const recentUser = new Types.ObjectId();
    await UserModel.collection.insertMany([
      { conversations: [], updatedAt: OLD },
      { _id: recentUser, conversations: [], updatedAt: RECENT },
    ]);

    const deletions = await cleanOlderThanDate(A_YEAR_AGO);

    expect(deletions).toMatchObject({ deletedConversations: 0, deletedUsers: 1 });
    expect(await UserModel.distinct('_id')).toStrictEqual([recentUser]);
  });

  it('should delete what was last updated exactly on the date, but not a millisecond later', async () => {
    const justAfter = new Date(A_YEAR_AGO.getTime() + 1);
    await storeVisitor({ conversation: A_YEAR_AGO, messages: [A_YEAR_AGO], user: A_YEAR_AGO });
    const kept = await storeVisitor({ conversation: justAfter, messages: [justAfter], user: justAfter });
    await LlmLimiterModel.collection.insertMany([{ updatedAt: A_YEAR_AGO }, { updatedAt: justAfter }]);

    const deletions = await cleanOlderThanDate(A_YEAR_AGO);

    expect(deletions).toStrictEqual({
      deletedConversations: 1,
      deletedLlmLimiter: 1,
      deletedMessages: 1,
      deletedUsers: 1,
    });
    expect(await UserModel.distinct('_id')).toStrictEqual([kept.user]);
    expect(await ConversationModel.distinct('_id')).toStrictEqual([kept.conversation]);
    expect(await MessageModel.distinct('conversation')).toStrictEqual([kept.conversation]);
  });
});
