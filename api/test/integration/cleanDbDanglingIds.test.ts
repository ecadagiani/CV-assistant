/**
 * The ids of deleted documents that the conversations, the users and the semantic cache queries still list
 * (src/controllers/dbController/cleanDb/danglingIds.ts), removed at the end of the daily clean.
 */
import mongoose from 'mongoose';
import { beforeEach, describe, expect, it } from 'vitest';

import { removeDanglingIds } from '../../src/controllers/dbController/cleanDb/danglingIds.ts';
import { cleanDb } from '../../src/controllers/dbController/cleanDb/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { DAY } from '../helpers/time.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

const daysAgo = (days: number) => new Date(Date.now() - days * DAY);
const newId = () => new mongoose.Types.ObjectId();
// the collection, not the model: inserts keep the dates as given
const semanticCaches = () => mongoose.connection.collection('semanticcaches');

/** Inserts without Mongoose, so that the dates are kept as given. */
async function insertMessages(conversation: mongoose.Types.ObjectId, ages: number[]) {
  const messages = ages.map((age) => ({
    _id: newId(),
    conversation,
    createdAt: daysAgo(age),
    updatedAt: daysAgo(age),
  }));
  if (messages.length > 0) await MessageModel.collection.insertMany(messages);
  return messages.map((message) => message._id);
}

async function insertConversation(messages: mongoose.Types.ObjectId[], updatedAt = daysAgo(10)) {
  const id = newId();
  await ConversationModel.collection.insertOne({ _id: id, messages, updatedAt });
  return id;
}

beforeEach(async () => {
  await Promise.all([
    UserModel.deleteMany({}),
    ConversationModel.deleteMany({}),
    MessageModel.deleteMany({}),
    semanticCaches().deleteMany({}),
  ]);
});

describe('removeDanglingIds', () => {
  it('removes the ids that no longer exist, keeps the order of the others, and the updatedAt', async () => {
    const conversationId = newId();
    const [first, second, third] = await insertMessages(conversationId, [3, 2, 1]);
    const goneMessages = [newId(), newId()];
    const updatedAt = daysAgo(10);
    await ConversationModel.collection.insertOne({
      _id: conversationId,
      messages: [goneMessages[0], first, second, goneMessages[1], third],
      updatedAt,
    });
    const keptConversation = await insertConversation([]);
    const goneConversation = newId();
    const userId = newId();
    await UserModel.collection.insertOne({
      _id: userId,
      conversations: [goneConversation, conversationId, keptConversation],
      updatedAt,
    });

    const result = await removeDanglingIds();

    expect(result).toStrictEqual({
      removedDanglingCacheMessageIds: 0,
      removedDanglingConversationIds: 1,
      removedDanglingMessageIds: 2,
    });
    const conversation = await ConversationModel.collection.findOne({ _id: conversationId });
    expect(conversation?.['messages']).toStrictEqual([first, second, third]);
    expect(conversation?.['updatedAt']).toStrictEqual(updatedAt);
    const user = await UserModel.collection.findOne({ _id: userId });
    expect(user?.['conversations']).toStrictEqual([conversationId, keptConversation]);
    expect(user?.['updatedAt']).toStrictEqual(updatedAt);
  });

  it('leaves untouched the documents without a dangling id, and those without array', async () => {
    const conversationId = newId();
    const messages = await insertMessages(conversationId, [2, 1]);
    const updatedAt = daysAgo(10);
    await ConversationModel.collection.insertMany([
      { _id: conversationId, messages, updatedAt },
      { _id: newId(), updatedAt }, // an old conversation without messages array
    ]);
    await UserModel.collection.insertOne({ _id: newId(), conversations: [conversationId], updatedAt });
    const before = {
      conversations: await ConversationModel.collection.find().toArray(),
      users: await UserModel.collection.find().toArray(),
    };

    const result = await removeDanglingIds();

    expect(result).toStrictEqual({
      removedDanglingCacheMessageIds: 0,
      removedDanglingConversationIds: 0,
      removedDanglingMessageIds: 0,
    });
    expect(await ConversationModel.collection.find().toArray()).toStrictEqual(before.conversations);
    expect(await UserModel.collection.find().toArray()).toStrictEqual(before.users);
  });

  it('unsets the message of a cache query whose message no longer exists, keeping the query and updatedAt', async () => {
    const [kept] = await insertMessages(newId(), [1]);
    const gone = newId();
    const updatedAt = daysAgo(10);
    const cacheId = newId();
    await semanticCaches().insertOne({
      _id: cacheId,
      queries: [
        { message: kept, question: 'Hello?' },
        { message: gone, question: 'Who are you?' },
        { question: 'Without message?' },
        { message: null, question: 'Null message?' },
      ],
      updatedAt,
    });

    const result = await removeDanglingIds();

    expect(result).toMatchObject({ removedDanglingCacheMessageIds: 1 });
    const cache = await semanticCaches().findOne({ _id: cacheId });
    expect(cache?.['queries']).toStrictEqual([
      { message: kept, question: 'Hello?' },
      { question: 'Who are you?' },
      { question: 'Without message?' },
      { message: null, question: 'Null message?' },
    ]);
    expect(cache?.['updatedAt']).toStrictEqual(updatedAt);
  });
});

describe('cleanDb', () => {
  it('deletes the old messages, then removes them from the conversation that survives', async () => {
    const conversationId = newId();
    const [oldest, old, recent] = await insertMessages(conversationId, [400, 380, 10]);
    const updatedAt = daysAgo(10);
    await ConversationModel.collection.insertOne({ _id: conversationId, messages: [oldest, old, recent], updatedAt });
    await UserModel.collection.insertOne({ _id: newId(), conversations: [conversationId], updatedAt });

    const result = await cleanDb();

    expect(result).toMatchObject({
      deletedMessages: 2,
      removedDanglingCacheMessageIds: 0,
      removedDanglingConversationIds: 0,
      removedDanglingMessageIds: 2,
    });
    const conversation = await ConversationModel.collection.findOne({ _id: conversationId });
    expect(conversation?.['messages']).toStrictEqual([recent]);
    expect(conversation?.['updatedAt']).toStrictEqual(updatedAt);
  });

  it('unsets in the same run the cache query of a message it deletes', async () => {
    const conversationId = newId();
    const [old, recent] = await insertMessages(conversationId, [400, 10]);
    await ConversationModel.collection.insertOne({
      _id: conversationId,
      messages: [old, recent],
      updatedAt: daysAgo(10),
    });
    const cacheId = newId();
    await semanticCaches().insertOne({
      _id: cacheId,
      queries: [
        { message: old, question: 'Who are you?' },
        { message: recent, question: 'Hello?' },
      ],
      updatedAt: daysAgo(10),
    });

    const result = await cleanDb();

    expect(result).toMatchObject({ deletedMessages: 1, removedDanglingCacheMessageIds: 1 });
    const cache = await semanticCaches().findOne({ _id: cacheId });
    expect(cache?.['queries']).toStrictEqual([{ question: 'Who are you?' }, { message: recent, question: 'Hello?' }]);
  });
});
