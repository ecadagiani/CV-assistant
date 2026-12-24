import _ from 'lodash';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { MessageModel } from '../../../models/message/index.ts';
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
    emptyDay: { isError: 0, isFallback: 0, isLlmTimeout: 0 },
    group: {
      isError: countIf({ $eq: ['$responseId', RESPONSE_ID.R_ERROR] }),
      // the quota of the LLM was spent: this answer was R_FALLBACK before it had its own id
      isFallback: countIf({ $in: ['$responseId', [RESPONSE_ID.R_LLM_QUOTA, RESPONSE_ID.R_FALLBACK]] }),
      isLlmTimeout: countIf({ $eq: ['$responseId', RESPONSE_ID.R_LLM_TIMEOUT] }),
    },
    since,
  });
}

/** Null for a day whose messages were never answered. */
type Durations = {
  processDurationAvg?: null | number;
  processDurationMax?: null | number;
  processDurationMin?: null | number;
  /** The first quartile, the median and the third quartile. */
  processDurationPercentile?: (null | number)[];
};

/** How long the answers of each day took, in ms, without those that wait for the contact email to be sent. */
export function getAnswerDurationsPerDay(since: Date) {
  const duration = { $subtract: ['$repliedAt', '$receivedAt'] };
  return perDay<Durations>(MessageModel, {
    group: {
      processDurationAvg: { $avg: duration },
      processDurationMax: { $max: duration },
      processDurationMin: { $min: duration },
      processDurationPercentile: { $percentile: { input: duration, method: 'approximate', p: [0.25, 0.5, 0.75] } },
    },
    match: { responseId: { $ne: RESPONSE_ID.R_SEND_CONTACT_SIMPLE } },
    since,
  });
}
