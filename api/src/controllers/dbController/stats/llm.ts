import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { MODEL_SIZE } from '../../../constants.ts';
import { MessageModel } from '../../../models/message/index.ts';
import { countAnswersOfMonth } from '../../llmController/limiter.ts';
import { getSettings } from '../../settingController/index.ts';
import { countIf, dayOf, fillDays, perDay } from './perDay.ts';

const isLarge = { $eq: ['$modelSize', MODEL_SIZE.LARGE] };
const isSlim = { $eq: ['$modelSize', MODEL_SIZE.SLIM] };

/** The answers that the global limits still allow this month. */
export async function getLlmAnswersLeft() {
  const limits = await getSettings('LLM_LARGE_MODEL_GLOBAL_LIMIT', 'LLM_SLIM_MODEL_GLOBAL_LIMIT');
  const used = await countAnswersOfMonth();
  return {
    large: limits.LLM_LARGE_MODEL_GLOBAL_LIMIT - used.large,
    slim: limits.LLM_SLIM_MODEL_GLOBAL_LIMIT - used.slim,
  };
}

/** The LLM answers of each day, by the size of their model, and those that came from the semantic cache. */
export function countLlmAnswersPerDay(since: Date) {
  return perDay(MessageModel, {
    emptyDay: { fromCache: 0, large: 0, slim: 0 },
    group: { fromCache: countIf({ $eq: ['$generated', false] }), large: countIf(isLarge), slim: countIf(isSlim) },
    match: { responseId: RESPONSE_ID.R_LLM },
    since,
  });
}

type PriceOfDay = AdminStats['pricePerDay'][number];

/** The price of each day in $, with the tokens and the intent requests it comes from. */
export async function getPricePerDay(since: Date) {
  const prices = await getSettings(
    'PRICE_INTENT_REQUEST',
    'PRICE_LLM_EMBEDDING_M_TOKEN',
    'PRICE_LLM_LARGE_MODEL_M_TOKEN',
    'PRICE_LLM_SLIM_MODEL_M_TOKEN',
  );
  return MessageModel.aggregate<PriceOfDay>([
    {
      $match: {
        // an LLM answer has tokens but no intent when Dialogflow failed
        $or: [{ 'intent.displayName': { $exists: true } }, { tokens: { $exists: true } }],
        createdAt: { $gte: since },
      },
    },
    {
      $group: {
        _id: dayOf('$createdAt'),
        embeddingTokens: { $sum: '$tokens.embedding' },
        // not `$ne: null`, which a missing name passes
        intentRequests: countIf({ $ifNull: ['$intent.displayName', false] }),
        largeCompletionTokens: { $sum: { $cond: [isLarge, '$tokens.completion', 0] } },
        slimCompletionTokens: { $sum: { $cond: [isSlim, '$tokens.completion', 0] } },
      },
    },
    {
      $set: {
        price: {
          $add: [
            { $multiply: ['$embeddingTokens', prices.PRICE_LLM_EMBEDDING_M_TOKEN / 1_000_000] },
            { $multiply: ['$largeCompletionTokens', prices.PRICE_LLM_LARGE_MODEL_M_TOKEN / 1_000_000] },
            { $multiply: ['$slimCompletionTokens', prices.PRICE_LLM_SLIM_MODEL_M_TOKEN / 1_000_000] },
            { $multiply: ['$intentRequests', prices.PRICE_INTENT_REQUEST] },
          ],
        },
      },
    },
    ...fillDays(since, {
      embeddingTokens: 0,
      intentRequests: 0,
      largeCompletionTokens: 0,
      price: null,
      slimCompletionTokens: 0,
    }),
  ]);
}
