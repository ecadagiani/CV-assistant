import type { QueryFilter, Types } from 'mongoose';

import type { ModelSize } from '../../../constants.ts';
import type { LlmLimiter, LlmLimiterDocument } from '../../../models/llmLimiter/index.ts';

import { MODEL_SIZE } from '../../../constants.ts';
import LlmLimiterModel from '../../../models/llmLimiter/index.ts';
import { getDaysUntilEndOfMonth } from '../../../utils/date/index.ts';
import { getSetting, getSettings } from '../../settingController/index.ts';

export async function getAverageLlmUserPerDay(date = new Date()): Promise<number> {
  // the correct way, is to match message with responseId=R_LLM, and group by user
  // but to avoid to query message, for better performance, we use the createdAt of the llmLimiter, it's not perfect, but it's a good approximation
  const nbDays = 14;
  const twoWeekPastDate = new Date(date.getFullYear(), date.getMonth(), date.getDate() - nbDays);
  const nbUsersUsingLlm = await LlmLimiterModel.aggregate<{ count: number }>([
    {
      $match: {
        createdAt: { $gte: twoWeekPastDate },
      },
    },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
      },
    },
  ]);

  const count = nbUsersUsingLlm[0]?.count ?? 0;
  return count / nbDays;
}

export async function getTokenConsumedForMonth(date = new Date()): Promise<{ totalLarge: number; totalSlim: number }> {
  const firstAtMonth = new Date(date.getFullYear(), date.getMonth(), 1);

  const [total] = await LlmLimiterModel.aggregate<{ totalLarge: number; totalSlim: number }>([
    {
      $match: {
        updatedAt: { $gte: firstAtMonth },
      },
    },
    {
      $group: {
        _id: null,
        totalLarge: { $sum: '$largeModelCount' },
        totalSlim: { $sum: '$slimModelCount' },
      },
    },
  ]);
  if (!total) {
    return {
      totalLarge: 0,
      totalSlim: 0,
    };
  }
  return {
    totalLarge: total.totalLarge,
    totalSlim: total.totalSlim,
  };
}

export async function getLlmUserLimit(date = new Date()): Promise<{ largeModelLimit: number; slimModelLimit: number }> {
  const {
    LLM_LARGE_MODEL_USER_LIMIT,
    LLM_SLIM_MODEL_USER_LIMIT,
    LLM_LARGE_MODEL_USER_MIN,
    LLM_SLIM_MODEL_USER_MIN,
    LLM_LARGE_MODEL_GLOBAL_LIMIT,
    LLM_SLIM_MODEL_GLOBAL_LIMIT,
  } = await getSettings(
    'LLM_LARGE_MODEL_USER_LIMIT',
    'LLM_SLIM_MODEL_USER_LIMIT',
    'LLM_LARGE_MODEL_USER_MIN',
    'LLM_SLIM_MODEL_USER_MIN',
    'LLM_LARGE_MODEL_GLOBAL_LIMIT',
    'LLM_SLIM_MODEL_GLOBAL_LIMIT',
  );

  let largeModelLimit: number = LLM_LARGE_MODEL_USER_LIMIT;
  let slimModelLimit: number = LLM_SLIM_MODEL_USER_LIMIT;

  const averageLlmUserPerDay = await getAverageLlmUserPerDay(date);
  if (!averageLlmUserPerDay) {
    return { largeModelLimit, slimModelLimit };
  }

  const daysUnitEndOfMonth = getDaysUntilEndOfMonth();
  const estimatedUsersMonthEnd = Math.ceil(averageLlmUserPerDay * daysUnitEndOfMonth);
  const estimatedLargeModelUsage = estimatedUsersMonthEnd * LLM_LARGE_MODEL_USER_LIMIT;
  const estimatedSlimModelUsage = estimatedUsersMonthEnd * LLM_SLIM_MODEL_USER_LIMIT;

  const { totalLarge, totalSlim } = await getTokenConsumedForMonth(date);

  if (estimatedLargeModelUsage + totalLarge > LLM_LARGE_MODEL_GLOBAL_LIMIT) {
    if (totalLarge >= LLM_LARGE_MODEL_GLOBAL_LIMIT) {
      largeModelLimit = 0;
    } else {
      // the number of use of large model redistributed to all the remaining users
      const largeModelLimitRedistributed = Math.round(
        (LLM_LARGE_MODEL_GLOBAL_LIMIT - totalLarge) / estimatedUsersMonthEnd,
      );
      // to avoid to go under the min_limit, we get the max between the redistributed_value and the min_limit
      largeModelLimit = Math.max(
        Math.min(largeModelLimitRedistributed, LLM_LARGE_MODEL_USER_LIMIT), // security - in case of bug, we don't want to go over LLM_LARGE_MODEL_USER_LIMIT
        LLM_LARGE_MODEL_USER_MIN,
      );
    }
  }

  if (estimatedSlimModelUsage + totalSlim > LLM_SLIM_MODEL_GLOBAL_LIMIT) {
    if (totalSlim >= LLM_SLIM_MODEL_GLOBAL_LIMIT) {
      slimModelLimit = 0;
    } else {
      // the number of use of slim model redistributed to all the remaining users
      const slimModelLimitRedistributed = Math.round(
        (LLM_SLIM_MODEL_GLOBAL_LIMIT - totalSlim) / estimatedUsersMonthEnd,
      );
      // to avoid to go under the min_limit, we get the max between the redistributed_value and the min_limit
      slimModelLimit = Math.max(
        Math.min(slimModelLimitRedistributed, LLM_SLIM_MODEL_USER_LIMIT), // security - in case of bug, we don't want to go over LLM_SLIM_MODEL_USER_LIMIT
        LLM_SLIM_MODEL_USER_MIN,
      );
    }
  }
  return { largeModelLimit, slimModelLimit };
}

export async function getLlmLimiterForConversation(conversation: {
  ip?: { address?: string | undefined } | undefined;
  user?: { _id: Types.ObjectId } | Types.ObjectId | undefined;
}): Promise<LlmLimiterDocument> {
  const { user } = conversation;
  if (!conversation.ip) throw new TypeError('The conversation has no IP');
  const ipAddress = conversation.ip.address;

  // find llmLimiter by user or ipAdress
  // Either can be undefined, which the types of Mongoose 9 refuse in a filter and in create(): the casts keep
  // the query as it was, and the required paths of the schema still refuse an undefined value at create()
  let llmLimiter = await LlmLimiterModel.findOne({
    $or: [{ user }, { ipAddress }],
  } as QueryFilter<LlmLimiter>);

  // if too old, reinit limit
  if (llmLimiter?.isTooOld()) {
    const { largeModelLimit, slimModelLimit } = await getLlmUserLimit();
    llmLimiter.largeModelLimit = largeModelLimit;
    llmLimiter.slimModelLimit = slimModelLimit;
    llmLimiter.largeModelCount = 0;
    llmLimiter.slimModelCount = 0;
    await llmLimiter.save();
  }

  if (!llmLimiter) {
    const { largeModelLimit, slimModelLimit } = await getLlmUserLimit();

    llmLimiter = await LlmLimiterModel.create({
      user,
      ipAddress,
      largeModelLimit,
      slimModelLimit,
    } as Partial<LlmLimiter>);
  }
  return llmLimiter;
}

export async function getModelFromLimiter(
  llmLimiter: LlmLimiterDocument,
): Promise<{ model: null; modelSize: null } | { model: string; modelSize: ModelSize }> {
  const LLM_SLIM_MODEL = await getSetting('LLM_SLIM_MODEL');
  const LLM_LARGE_MODEL = await getSetting('LLM_LARGE_MODEL');
  const modelSize = llmLimiter.whichModelToUse();
  switch (modelSize) {
    case MODEL_SIZE.LARGE:
      return { modelSize, model: LLM_LARGE_MODEL };
    case MODEL_SIZE.SLIM:
      return { modelSize, model: LLM_SLIM_MODEL };
    default:
      return { modelSize: null, model: null };
  }
}

export async function incrementModelCount(llmLimiter: LlmLimiterDocument, modelSize: ModelSize): Promise<void> {
  llmLimiter.incrementModelCount(modelSize);
  await llmLimiter.save();
}
