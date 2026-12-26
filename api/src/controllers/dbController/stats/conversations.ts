import _ from 'lodash';

import { ConversationModel } from '../../../models/conversation.ts';
import { MessageModel } from '../../../models/message/index.ts';
import { dayOf, fillDays, perDay } from './perDay.ts';

/** The number of messages of a conversation: an old one can have no `messages`. */
const length = { $size: { $ifNull: ['$messages', []] } };

/** The text of a field, or one name for all those that are missing, null or empty. */
function orUnspecified(field: string) {
  const isEmpty = { $eq: [{ $ifNull: [field, ''] }, ''] };
  return { $cond: [isEmpty, 'Unspecified', field] };
}

export async function getAverageConversationLength(): Promise<number> {
  const [total] = await ConversationModel.aggregate<{ average: number }>([
    { $group: { _id: null, average: { $avg: length } } },
  ]);
  return total?.average ?? 0;
}

/** The average length of the conversations whose last change was that day. */
export function getAverageConversationLengthPerDay(since: Date) {
  return perDay<{ average?: number }>(ConversationModel, {
    dateField: 'updatedAt',
    group: { average: { $avg: length } },
    since,
  });
}

/** The conversations of each country, the most frequent first. */
export function countConversationsByCountry() {
  return ConversationModel.aggregate<{ count: number; country: string }>([
    { $sortByCount: orUnspecified('$ip.country') },
    { $project: { _id: 0, count: 1, country: '$_id' } },
  ]);
}

/** The conversations of each origin, the most frequent first. */
export function countConversationsByOrigin() {
  return ConversationModel.aggregate<{ count: number; origin: string }>([
    { $sortByCount: orUnspecified('$origin') },
    { $project: { _id: 0, count: 1, origin: '$_id' } },
  ]);
}

/** The new conversations of each day, by origin. */
export async function countConversationsByOriginPerDay(since: Date) {
  const days = await perDay<{ origins?: string[] }>(ConversationModel, {
    group: { origins: { $push: orUnspecified('$origin') } },
    since,
  });
  // counted here: MongoDB refuses a null byte in the name of a field, and a visitor can send one as an origin
  return days.map(({ date, origins }) => ({ date, ...(origins && { origins: _.countBy(origins) }) }));
}

/** The conversations with at least one message that day. */
export function countLiveConversationsPerDay(since: Date) {
  return MessageModel.aggregate<{ count: number; date: string }>([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: { conversation: '$conversation', day: dayOf('$createdAt') } } },
    { $group: { _id: '$_id.day', count: { $sum: 1 } } },
    ...fillDays(since, { count: 0 }),
  ]);
}
