import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { MODEL_SIZE } from '../../../constants.ts';
import { MessageModel } from '../../../models/message/index.ts';
import { countAnswersOfMonth } from '../../llmController/limiter.ts';
import { getSettings } from '../../settingController/index.ts';
import { countIf, dayOf, fillDays, perDay } from './perDay.ts';

const isLarge = { $eq: ['$modelSize', MODEL_SIZE.LARGE] };
const isSlim = { $eq: ['$modelSize', MODEL_SIZE.SLIM] };

/** The answers that the global limits still allow this month: NaN for a limit that is not a number. */
export async function getGenerationsLeft() {
  const limits = await getSettings('LLM_LARGE_MODEL_GLOBAL_LIMIT', 'LLM_SLIM_MODEL_GLOBAL_LIMIT');
  const used = await countAnswersOfMonth();
  return {
    large: limits.LLM_LARGE_MODEL_GLOBAL_LIMIT - used.large,
    slim: limits.LLM_SLIM_MODEL_GLOBAL_LIMIT - used.slim,
  };
}

/** The LLM answers of each day, by model size, and those that came from the semantic cache. */
export function countLlmAnswersPerDay(since: Date) {
  return perDay(MessageModel, {
    emptyDay: { isCached: 0, isLargeGenerated: 0, isSlimGenerated: 0 },
    group: {
      isCached: countIf({ $eq: ['$generated', false] }),
      isLargeGenerated: countIf(isLarge),
      isSlimGenerated: countIf(isSlim),
    },
    match: { responseId: RESPONSE_ID.R_LLM },
    since,
  });
}

type PriceOfDay = NonNullable<AdminStats['pricePerDayEvolution']>[number];

/** The price of each day in $, with the tokens and the intent requests it comes from. */
export async function getPricePerDay(since: Date) {
  const prices = await getSettings(
    'PRICE_INTENT_REQUEST',
    'PRICE_LLM_EMBEDDING_M_TOKEN',
    'PRICE_LLM_LARGE_MODEL_M_TOKEN',
    'PRICE_LLM_SLIM_MODEL_M_TOKEN',
  );
  return MessageModel.aggregate<PriceOfDay>([
    { $match: { createdAt: { $gte: since }, 'intent.displayName': { $exists: true } } },
    {
      $group: {
        _id: dayOf('$createdAt'),
        embeddingTokens: { $sum: '$tokens.embedding' },
        largeCompletionTokens: { $sum: { $cond: [isLarge, '$tokens.completion', 0] } },
        nbIntentRequest: countIf({ $ne: ['$intent.displayName', null] }),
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
            { $multiply: ['$nbIntentRequest', prices.PRICE_INTENT_REQUEST] },
          ],
        },
      },
    },
    ...fillDays(since, {
      embeddingTokens: 0,
      largeCompletionTokens: 0,
      nbIntentRequest: 0,
      price: null,
      slimCompletionTokens: 0,
    }),
  ]);
}
