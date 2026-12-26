import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { ConversationModel } from '../../../models/conversation.ts';
import { MessageModel } from '../../../models/message/index.ts';
import { UserModel } from '../../../models/user.ts';
import { dayOf, fillDays, perDay } from './perDay.ts';

export function countNewUsersPerDay(since: Date) {
  return perDay<{ count?: number }>(UserModel, { group: { count: { $sum: 1 } }, since });
}

/** The distinct users who asked for the contact form each day. */
export function countContactingUsersPerDay(since: Date) {
  return MessageModel.aggregate<{ count: number; date: string }>([
    { $match: { createdAt: { $gte: since }, responseId: RESPONSE_ID.R_CONTACT_SIMPLE } },
    {
      $lookup: {
        as: 'conversation',
        foreignField: '_id',
        from: ConversationModel.collection.name,
        localField: 'conversation',
        pipeline: [{ $project: { user: 1 } }],
      },
    },
    // the messages whose conversation or user is gone count as one unknown user
    { $group: { _id: { day: dayOf('$createdAt'), user: { $ifNull: [{ $first: '$conversation.user' }, 'unknown'] } } } },
    { $group: { _id: '$_id.day', count: { $sum: 1 } } },
    ...fillDays(since, { count: 0 }),
  ]);
}
