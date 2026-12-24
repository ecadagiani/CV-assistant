import type { Types } from 'mongoose';

import type { RemovedDanglingIds } from './danglingIds.ts';

import { MAX_DB_SIZE_GB } from '../../../config.ts';
import { ConversationModel } from '../../../models/conversation.ts';
import { LlmLimiterModel } from '../../../models/llmLimiter.ts';
import { MessageModel } from '../../../models/message/index.ts';
import { UserModel } from '../../../models/user.ts';
import { mapAsync } from '../../../utils/promise.ts';
import { getDataSizeGB } from '../dbSize.ts';
import { removeDanglingIds } from './danglingIds.ts';

type DeletedCounts = {
  deletedConversations: number;
  deletedMessages: number;
  deletedUsers: number;
};

/** Deletes the users, with their conversations and messages, who never went past one message per conversation. */
export async function cleanEmptyConversations(): Promise<DeletedCounts> {
  // delete conversation from two days ago for user with only conversations with no message or only one
  const twoDaysAgo = new Date();
  twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

  const users = await UserModel.aggregate<{ _id: Types.ObjectId; conversations: { _id: Types.ObjectId }[] }>([
    {
      $lookup: {
        from: 'conversations',
        localField: 'conversations',
        foreignField: '_id',
        as: 'conversations',
      },
    },
    {
      $match: {
        updatedAt: { $lte: twoDaysAgo },
        $or: [
          { 'conversations.messages': { $exists: false } },
          { 'conversations.messages': { $size: 0 } },
          { 'conversations.messages': { $size: 1 } },
        ],
      },
    },
    {
      $addFields: {
        // add a messagesLength inside conversations to store the number of messages
        conversations: {
          $map: {
            input: '$conversations',
            as: 'conversation',
            in: {
              _id: '$$conversation._id',
              messagesLength: { $size: { $ifNull: ['$$conversation.messages', []] } },
            },
          },
        },
      },
    },
    {
      // filter user that have only conversations with no message or only one
      $match: {
        'conversations.messagesLength': { $not: { $gt: 1 } },
      },
    },
  ]);

  let deletedMessages = 0;
  let deletedConversations = 0;
  let deletedUsers = 0;

  await mapAsync(users, async (user) => {
    await mapAsync(user.conversations, async (conversation) => {
      // delete messages
      const resMessages = await MessageModel.deleteMany({ conversation: conversation._id });
      deletedMessages += resMessages.deletedCount;
    });
    // delete conversations
    const resConversations = await ConversationModel.deleteMany({ user: user._id });
    deletedConversations += resConversations.deletedCount;
    // delete user
    const resUsers = await UserModel.deleteOne({ _id: user._id });
    deletedUsers += resUsers.deletedCount;
  });
  return {
    deletedMessages,
    deletedConversations,
    deletedUsers,
  };
}

/** Deletes the messages, conversations, users and LLM limiters last updated on `date` or before. */
export async function cleanOlderThanDate(date: Date): Promise<{ deletedLlmLimiter: number } & DeletedCounts> {
  // delete old message
  const resMessages = await MessageModel.deleteMany({ updatedAt: { $lte: date } });

  // delete old conversation without message
  let deletedConversations = 0;
  const conversations = await ConversationModel.find({ updatedAt: { $lte: date } });
  await mapAsync(conversations, async (conversation) => {
    if (!(await MessageModel.exists({ conversation: conversation._id }))) {
      const res = await ConversationModel.deleteOne({ _id: conversation._id });
      deletedConversations += res.deletedCount;
    }
  });

  // delete old user without conversation
  let deletedUsers = 0;
  const users = await UserModel.find({ updatedAt: { $lte: date } });
  await mapAsync(users, async (user) => {
    if (!(await ConversationModel.exists({ user: user._id }))) {
      const res = await UserModel.deleteOne({ _id: user._id });
      deletedUsers += res.deletedCount;
    }
  });

  let deletedLlmLimiter = 0;
  const llmLimiter = await LlmLimiterModel.find({ updatedAt: { $lte: date } });
  await mapAsync(llmLimiter, async (limiter) => {
    const res = await LlmLimiterModel.deleteOne({ _id: limiter._id });
    deletedLlmLimiter += res.deletedCount;
  });

  return {
    deletedMessages: resMessages.deletedCount,
    deletedConversations,
    deletedUsers,
    deletedLlmLimiter,
  };
}

/**
 * Deletes the empty conversations and the data older than a year, then older data week by week, up to last
 * week, while the database is larger than `MAX_DB_SIZE_GB`. Last, removes the ids of the deleted documents
 * from the conversations, the users and the semantic cache queries that still list them.
 */
export async function cleanDb(): Promise<
  { dataSizeGB: number; deletedLlmLimiter: number } & DeletedCounts & RemovedDanglingIds
> {
  // last year date at midnight
  const lastWeek = new Date();
  lastWeek.setDate(lastWeek.getDate() - 7);
  const lastYearDate = new Date();
  lastYearDate.setFullYear(lastYearDate.getFullYear() - 1);
  lastYearDate.setHours(0, 0, 0, 0);
  const emptyDelete = await cleanEmptyConversations();
  const lastYearDelete = await cleanOlderThanDate(lastYearDate);

  let accDeletedMessages = emptyDelete.deletedMessages + lastYearDelete.deletedMessages;
  let accDeletedConversations = emptyDelete.deletedConversations + lastYearDelete.deletedConversations;
  let accDeletedUsers = emptyDelete.deletedUsers + lastYearDelete.deletedUsers;
  let accDeletedLlmLimiter = lastYearDelete.deletedLlmLimiter;

  let dataSizeGB = await getDataSizeGB();
  const date = new Date(lastYearDate);
  while (dataSizeGB > Number(MAX_DB_SIZE_GB) && date < lastWeek) {
    // add 1 week to date, and clean
    date.setDate(date.getDate() + 7);
    const cleanedRes = await cleanOlderThanDate(date);
    accDeletedMessages += cleanedRes.deletedMessages;
    accDeletedConversations += cleanedRes.deletedConversations;
    accDeletedUsers += cleanedRes.deletedUsers;
    accDeletedLlmLimiter += cleanedRes.deletedLlmLimiter;
    dataSizeGB = await getDataSizeGB();
  }

  const removedDanglingIds = await removeDanglingIds();

  return {
    ...removedDanglingIds,
    deletedMessages: accDeletedMessages,
    deletedConversations: accDeletedConversations,
    deletedUsers: accDeletedUsers,
    deletedLlmLimiter: accDeletedLlmLimiter,
    dataSizeGB,
  };
}
