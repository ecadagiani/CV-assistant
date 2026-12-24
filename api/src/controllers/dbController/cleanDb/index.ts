import type { Types } from 'mongoose';

import { addWeeks, startOfDay, subDays, subWeeks, subYears } from 'date-fns';
import _ from 'lodash';

import { MAX_DB_SIZE_GB } from '../../../config.ts';
import { ConversationModel } from '../../../models/conversation.ts';
import { LlmLimiterModel } from '../../../models/llmLimiter.ts';
import { MessageModel } from '../../../models/message/index.ts';
import { UserModel } from '../../../models/user.ts';
import { removeDanglingIds } from './danglingIds.ts';
import { getDataSizeGB } from './dataSize.ts';

/**
 * The nightly clean: deletes the visitors who never wrote and what is more than a year old, then one more week at a time
 * while the database is larger than `MAX_DB_SIZE_GB`, but never what is less than a week old.
 */
export async function cleanDb() {
  const lastWeek = subWeeks(new Date(), 1);
  let date = startOfDay(subYears(new Date(), 1));

  const deletions = [await cleanEmptyConversations(), await cleanOlderThanDate(date)];
  let dataSizeGB = await getDataSizeGB();
  while (dataSizeGB > MAX_DB_SIZE_GB && addWeeks(date, 1) <= lastWeek) {
    date = addWeeks(date, 1);
    deletions.push(await cleanOlderThanDate(date));
    dataSizeGB = await getDataSizeGB();
  }

  return {
    dataSizeGB,
    deletedConversations: _.sumBy(deletions, 'deletedConversations'),
    deletedLlmLimiter: _.sumBy(deletions, 'deletedLlmLimiter'),
    deletedMessages: _.sumBy(deletions, 'deletedMessages'),
    deletedUsers: _.sumBy(deletions, 'deletedUsers'),
    ...(await removeDanglingIds()),
  };
}

/** Deletes the visitors gone for two days whose conversations hold at most one message, the welcome of the chat. */
export async function cleanEmptyConversations() {
  const visitors = await UserModel.aggregate<{ _id: Types.ObjectId; conversations: Types.ObjectId[] }>([
    { $match: { updatedAt: { $lte: subDays(new Date(), 2) } } },
    {
      $lookup: {
        from: ConversationModel.collection.name,
        localField: 'conversations',
        foreignField: '_id',
        as: 'conversations',
      },
    },
    { $match: { 'conversations.messages.1': { $exists: false } } },
    { $project: { conversations: '$conversations._id' } },
  ]);
  const users = visitors.map(({ _id }) => _id);
  const conversations = visitors.flatMap((visitor) => visitor.conversations);

  const { deletedCount: deletedMessages } = await MessageModel.deleteMany({ conversation: { $in: conversations } });
  const { deletedCount: deletedConversations } = await ConversationModel.deleteMany({ user: { $in: users } });
  const { deletedCount: deletedUsers } = await UserModel.deleteMany({ _id: { $in: users } });
  return { deletedConversations, deletedMessages, deletedUsers };
}

/** Deletes what was last updated on `date` or before, except a conversation with messages, or a user with conversations. */
export async function cleanOlderThanDate(date: Date) {
  const isOld = { updatedAt: { $lte: date } };
  const { deletedCount: deletedLlmLimiter } = await LlmLimiterModel.deleteMany(isOld);
  const { deletedCount: deletedMessages } = await MessageModel.deleteMany(isOld);
  const { deletedCount: deletedConversations } = await ConversationModel.deleteMany({
    ...isOld,
    _id: { $nin: await MessageModel.distinct('conversation') },
  });
  const { deletedCount: deletedUsers } = await UserModel.deleteMany({
    ...isOld,
    _id: { $nin: await ConversationModel.distinct('user') },
  });
  return { deletedConversations, deletedLlmLimiter, deletedMessages, deletedUsers };
}
