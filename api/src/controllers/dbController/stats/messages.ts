import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import _ from 'lodash';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { MessageModel } from '../../../models/message/index.ts';
import { QUOTA_SPENT_RESPONSE_IDS } from '../../../models/message/quotaSpentResponseIds.ts';
import { countIf, perDay } from './perDay.ts';

/** The messages of each day, by the id of their question or of their answer. */
export async function countIdsPerDay(field: 'questionId' | 'responseId', since: Date) {
  const days = await perDay<{ ids?: string[] }>(MessageModel, {
    group: { ids: { $push: `$${field}` } },
    match: { [field]: { $ne: null } },
    since,
  });
  return days.map(({ date, ids }) => ({ date, ...(ids && { ids: _.countBy(ids) }) }));
}

/** The failed answers of each day, by kind. */
export function countFailuresPerDay(since: Date) {
  return perDay(MessageModel, {
    emptyDay: { errors: 0, llmTimeouts: 0, quotaSpent: 0 },
    group: {
      errors: countIf({ $eq: ['$responseId', RESPONSE_ID.R_ERROR] }),
      llmTimeouts: countIf({ $eq: ['$responseId', RESPONSE_ID.R_LLM_TIMEOUT] }),
      quotaSpent: countIf({ $in: ['$responseId', QUOTA_SPENT_RESPONSE_IDS] }),
    },
    since,
  });
}

type Durations = Omit<AdminStats['answerDurationsPerDay'][number], 'date'>;

/** How long the answers of each day took, in ms, without those that wait for the contact email to be sent. */
export function getAnswerDurationsPerDay(since: Date) {
  const duration = { $subtract: ['$repliedAt', '$receivedAt'] };
  return perDay<Durations>(MessageModel, {
    group: {
      max: { $max: duration },
      min: { $min: duration },
      quartiles: { $percentile: { input: duration, method: 'approximate', p: [0.25, 0.5, 0.75] } },
    },
    match: { responseId: { $ne: RESPONSE_ID.R_SEND_CONTACT_SIMPLE } },
    since,
  });
}
