import type { Collection, mongo, Types } from 'mongoose';

import mongoose from 'mongoose';

import { ConversationModel } from '../../../models/conversation.ts';
import { MessageModel, unsetSemanticCacheMessages } from '../../../models/message/index.ts';
import { UserModel } from '../../../models/user.ts';

export type RemovedDanglingIds = {
  removedDanglingCacheMessageIds: number;
  removedDanglingConversationIds: number;
  removedDanglingMessageIds: number;
};

/**
 * Pulls from the array `field` of every document of `collection` the ids that no longer exist in the
 * collection `from`. Only the documents holding such an id are written, through the driver so that
 * `updatedAt` is kept: the clean reads it to find the old documents, and removing a dead reference is no
 * activity. Returns the number of ids pulled.
 */
async function pullDanglingIds(collection: Collection, field: string, from: string): Promise<number> {
  const documents = await collection
    .aggregate<{ _id: Types.ObjectId; dangling: Types.ObjectId[] }>([
      { $match: { [`${field}.0`]: { $exists: true } } },
      {
        $lookup: {
          from,
          localField: field,
          foreignField: '_id',
          pipeline: [{ $project: { _id: 1 } }],
          as: 'found',
        },
      },
      {
        $project: {
          dangling: {
            $filter: { input: `$${field}`, as: 'id', cond: { $not: [{ $in: ['$$id', '$found._id'] }] } },
          },
        },
      },
      { $match: { 'dangling.0': { $exists: true } } },
    ])
    .toArray();
  if (documents.length === 0) return 0;

  // $pull keeps the order of the remaining ids, and an id pushed by the chat meanwhile
  const updates = documents.map(({ _id, dangling }): mongo.AnyBulkWriteOperation => {
    const pull: mongo.Document = { [field]: { $in: dangling } };
    return { updateOne: { filter: { _id }, update: { $pull: pull } } };
  });
  await collection.bulkWrite(updates);
  return documents.reduce((count, { dangling }) => count + dangling.length, 0);
}

/**
 * Unsets the `message` of the semantic cache queries whose message no longer exists, keeping the queries and
 * the `updatedAt` of the caches. Through the collection, like `unsetSemanticCacheMessages`: the SemanticCache
 * model would load Redis. Returns the number of queries unset.
 */
async function unsetDanglingCacheMessages(): Promise<number> {
  const caches = await mongoose.connection
    .collection('semanticcaches')
    .aggregate<{ dangling: Types.ObjectId[] }>([
      { $match: { 'queries.message': { $exists: true } } },
      {
        $lookup: {
          from: MessageModel.collection.name,
          localField: 'queries.message',
          foreignField: '_id',
          pipeline: [{ $project: { _id: 1 } }],
          as: 'found',
        },
      },
      {
        $project: {
          dangling: {
            $filter: {
              input: '$queries.message',
              as: 'id',
              // a null message is no reference: unsetting it would count a query that keeps nothing
              cond: { $and: [{ $ne: ['$$id', null] }, { $not: [{ $in: ['$$id', '$found._id'] }] }] },
            },
          },
        },
      },
      { $match: { 'dangling.0': { $exists: true } } },
    ])
    .toArray();
  const dangling = caches.flatMap((cache) => cache.dangling);
  await unsetSemanticCacheMessages(dangling);
  return dangling.length;
}

/**
 * Removes the ids of deleted messages from the conversations and the semantic cache queries, and of deleted
 * conversations from the users: the deletes of the clean skip the hooks of the models, which remove them on a
 * single delete.
 */
export async function removeDanglingIds(): Promise<RemovedDanglingIds> {
  const removedDanglingMessageIds = await pullDanglingIds(
    ConversationModel.collection,
    'messages',
    MessageModel.collection.name,
  );
  const removedDanglingConversationIds = await pullDanglingIds(
    UserModel.collection,
    'conversations',
    ConversationModel.collection.name,
  );
  const removedDanglingCacheMessageIds = await unsetDanglingCacheMessages();
  return { removedDanglingCacheMessageIds, removedDanglingConversationIds, removedDanglingMessageIds };
}
