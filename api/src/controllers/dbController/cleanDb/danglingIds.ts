import type { Model, Types } from 'mongoose';

import { ConversationModel } from '../../../models/conversation.ts';
import { MessageModel, unsetSemanticCacheMessages } from '../../../models/message/index.ts';
import { SemanticCacheModel } from '../../../models/semanticCache.ts';
import { UserModel } from '../../../models/user.ts';

/** Removing a dead id is no activity: `updatedAt`, by which the clean finds the old documents, stays. */
const QUIETLY = { timestamps: false };

/**
 * Removes the ids of deleted documents from those that still list them, and counts them: the clean deletes many documents
 * at once, without the hooks of the models that would do it.
 */
export async function removeDanglingIds() {
  const messages = await findDanglingIds(ConversationModel, 'messages', MessageModel);
  await ConversationModel.updateMany(
    { messages: { $in: messages } },
    { $pull: { messages: { $in: messages } } },
    QUIETLY,
  );

  const conversations = await findDanglingIds(UserModel, 'conversations', ConversationModel);
  await UserModel.updateMany(
    { conversations: { $in: conversations } },
    { $pull: { conversations: { $in: conversations } } },
    QUIETLY,
  );

  const cacheMessages = await findDanglingIds(SemanticCacheModel, 'queries.message', MessageModel);
  await unsetSemanticCacheMessages(cacheMessages);

  return {
    removedDanglingCacheMessageIds: cacheMessages.length,
    removedDanglingConversationIds: conversations.length,
    removedDanglingMessageIds: messages.length,
  };
}

/** The ids that the documents of a model list at this path, but that the target no longer holds. */
async function findDanglingIds(
  model: Pick<Model<unknown>, 'aggregate'>,
  path: string,
  target: { collection: { name: string } },
): Promise<Types.ObjectId[]> {
  const documents = await model.aggregate<{ ids: Types.ObjectId[] }>([
    {
      $lookup: {
        from: target.collection.name,
        localField: path,
        foreignField: '_id',
        pipeline: [{ $project: { _id: 1 } }],
        as: 'found',
      },
    },
    // a query of a semantic cache can have a null message, which is no id
    { $project: { ids: { $setDifference: [`$${path}`, { $concatArrays: ['$found._id', [null]] }] } } },
    { $match: { 'ids.0': { $exists: true } } },
  ]);
  return documents.flatMap(({ ids }) => ids);
}
