/** The ids of deleted documents that others still list: removing them is the last step of the nightly clean. */
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it } from 'vitest';

import { removeDanglingIds } from '../../src/controllers/dbController/cleanDb/danglingIds.ts';
import { cleanDb } from '../../src/controllers/dbController/cleanDb/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { UserModel } from '../../src/models/user.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

/** Older than a year, which is what the clean deletes. */
const OLD = daysAgo(400);
const RECENT = daysAgo(10);

const deletedId = () => new Types.ObjectId();

/** Stores messages that were last updated on these dates, and gives their ids. */
async function storeMessages(conversation: Types.ObjectId, dates: Date[]): Promise<Types.ObjectId[]> {
  const messages = dates.map((updatedAt) => ({ _id: new Types.ObjectId(), conversation, updatedAt }));
  await MessageModel.collection.insertMany(messages); // not through Mongoose, which would date them from now
  return messages.map(({ _id }) => _id);
}

beforeEach(async () => {
  await ConversationModel.deleteMany({});
  await MessageModel.deleteMany({});
  await SemanticCacheModel.deleteMany({});
  await UserModel.deleteMany({});
});

describe('removeDanglingIds', () => {
  it('should remove the ids of deleted documents, and leave the order of the others and the last update', async () => {
    const conversation = new Types.ObjectId();
    const otherConversation = new Types.ObjectId();
    const user = new Types.ObjectId();
    const [first, second, third] = await storeMessages(conversation, [RECENT, RECENT, RECENT]);
    await ConversationModel.collection.insertMany([
      { _id: conversation, messages: [deletedId(), first, second, deletedId(), third], updatedAt: RECENT },
      { _id: otherConversation, messages: [], updatedAt: RECENT },
    ]);
    await UserModel.collection.insertOne({
      _id: user,
      conversations: [deletedId(), conversation, otherConversation],
      updatedAt: RECENT,
    });

    const removed = await removeDanglingIds();

    expect(removed).toStrictEqual({
      removedDanglingCacheMessageIds: 0,
      removedDanglingConversationIds: 1,
      removedDanglingMessageIds: 2,
    });
    expect(await ConversationModel.findById(conversation).lean()).toMatchObject({
      messages: [first, second, third],
      updatedAt: RECENT,
    });
    expect(await UserModel.findById(user).lean()).toMatchObject({
      conversations: [conversation, otherConversation],
      updatedAt: RECENT,
    });
  });

  it('should change nothing when every id exists, or when an old document has no list', async () => {
    const conversation = new Types.ObjectId();
    const messages = await storeMessages(conversation, [RECENT, RECENT]);
    await ConversationModel.collection.insertMany([
      { _id: conversation, messages, updatedAt: RECENT },
      { updatedAt: RECENT },
    ]);
    await UserModel.collection.insertOne({ conversations: [conversation], updatedAt: RECENT });
    const conversationsBefore = await ConversationModel.collection.find().toArray();
    const usersBefore = await UserModel.collection.find().toArray();

    const removed = await removeDanglingIds();

    expect(removed).toStrictEqual({
      removedDanglingCacheMessageIds: 0,
      removedDanglingConversationIds: 0,
      removedDanglingMessageIds: 0,
    });
    expect(await ConversationModel.collection.find().toArray()).toStrictEqual(conversationsBefore);
    expect(await UserModel.collection.find().toArray()).toStrictEqual(usersBefore);
  });

  it('should leave a question in the semantic cache, without its message, when the message is deleted', async () => {
    const cache = new Types.ObjectId();
    const [message] = await storeMessages(new Types.ObjectId(), [RECENT]);
    await SemanticCacheModel.collection.insertOne({
      _id: cache,
      queries: [
        { message, question: 'Hello?' },
        { message: deletedId(), question: 'Who are you?' },
        { question: 'Without message?' },
        { message: null, question: 'Null message?' },
      ],
      updatedAt: RECENT,
    });

    const removed = await removeDanglingIds();

    expect(removed).toMatchObject({ removedDanglingCacheMessageIds: 1 });
    const saved = await SemanticCacheModel.collection.findOne({ _id: cache });
    expect(saved?.['queries']).toStrictEqual([
      { message, question: 'Hello?' },
      { question: 'Who are you?' },
      { question: 'Without message?' },
      { message: null, question: 'Null message?' },
    ]);
    expect(saved?.['updatedAt']).toStrictEqual(RECENT);
  });
});

describe('cleanDb', () => {
  it('should delete the old messages, and their ids in the conversation that stays', async () => {
    const conversation = new Types.ObjectId();
    const [oldest, old, recent] = await storeMessages(conversation, [OLD, OLD, RECENT]);
    await ConversationModel.collection.insertOne({
      _id: conversation,
      messages: [oldest, old, recent],
      updatedAt: RECENT,
    });
    await UserModel.collection.insertOne({ conversations: [conversation], updatedAt: RECENT });

    const result = await cleanDb();

    expect(result).toMatchObject({
      deletedMessages: 2,
      removedDanglingCacheMessageIds: 0,
      removedDanglingConversationIds: 0,
      removedDanglingMessageIds: 2,
    });
    expect(await ConversationModel.findById(conversation).lean()).toMatchObject({
      messages: [recent],
      updatedAt: RECENT,
    });
  });

  it('should delete the old messages, and their ids in the semantic cache, in the same night', async () => {
    const cache = new Types.ObjectId();
    const conversation = new Types.ObjectId();
    const [old, recent] = await storeMessages(conversation, [OLD, RECENT]);
    await ConversationModel.collection.insertOne({ _id: conversation, messages: [old, recent], updatedAt: RECENT });
    await SemanticCacheModel.collection.insertOne({
      _id: cache,
      queries: [
        { message: old, question: 'Who are you?' },
        { message: recent, question: 'Hello?' },
      ],
      updatedAt: RECENT,
    });

    const result = await cleanDb();

    expect(result).toMatchObject({ deletedMessages: 1, removedDanglingCacheMessageIds: 1 });
    const saved = await SemanticCacheModel.collection.findOne({ _id: cache });
    expect(saved?.['queries']).toStrictEqual([{ question: 'Who are you?' }, { message: recent, question: 'Hello?' }]);
  });
});
