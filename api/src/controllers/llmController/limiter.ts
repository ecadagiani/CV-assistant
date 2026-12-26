/** The quota of LLM answers: a few from the large model for each visitor, then from the slim one, within a monthly budget. */
import type { Types } from 'mongoose';

import { getDaysInMonth, startOfDay, startOfMonth, subDays } from 'date-fns';
import _ from 'lodash';

import type { ModelSize } from '../../constants.ts';
import type { Conversation } from '../../models/conversation.ts';
import type { LlmLimiterDocument } from '../../models/llmLimiter.ts';

import { MODEL_SIZE } from '../../constants.ts';
import { LlmLimiterModel } from '../../models/llmLimiter.ts';
import { getSettings } from '../settingController/index.ts';

const DAYS_OBSERVED = 14;

type Visitor = { ip?: Conversation['ip']; user?: { _id: Types.ObjectId } | undefined };

/**
 * Finds the limiter of a visitor by user or by IP: clearing the cookies does not give a new quota. Creates the one of a
 * new visitor, and resets one that is too old.
 */
export async function findOrCreateLimiter({ ip, user }: Visitor): Promise<LlmLimiterDocument> {
  if (!ip?.address || !user) throw new TypeError('The conversation has no IP or no user');
  const owner = { ipAddress: ip.address, user: user._id };

  const limiter = await LlmLimiterModel.findOne({ $or: [{ user: owner.user }, { ipAddress: owner.ipAddress }] });
  if (limiter && !limiter.isTooOld()) return limiter;

  const limits = await getLlmUserLimit();
  if (!limiter) return LlmLimiterModel.create({ ...owner, ...limits });
  return limiter.set({ ...limits, largeModelCount: 0, slimModelCount: 0 }).save();
}

export type AllowedModel = {
  /** A provider:model id. */
  model: string;
  modelSize: ModelSize;
};

/** The largest model that the quota still allows, if any. Emptied in the admin, its setting turns a model off. */
export async function getModelFromLimiter(limiter: LlmLimiterDocument): Promise<AllowedModel | undefined> {
  const { LLM_LARGE_MODEL, LLM_SLIM_MODEL } = await getSettings('LLM_LARGE_MODEL', 'LLM_SLIM_MODEL');
  if (LLM_LARGE_MODEL && limiter.largeModelCount < limiter.largeModelLimit) {
    return { model: LLM_LARGE_MODEL, modelSize: MODEL_SIZE.LARGE };
  }
  if (LLM_SLIM_MODEL && limiter.slimModelCount < limiter.slimModelLimit) {
    return { model: LLM_SLIM_MODEL, modelSize: MODEL_SIZE.SLIM };
  }
  return undefined;
}

export async function incrementModelCount(limiter: LlmLimiterDocument, modelSize: ModelSize): Promise<void> {
  limiter.incrementModelCount(modelSize);
  await limiter.save();
}

/** The limits of a new visitor: those of the settings, or less when the budget of the month would not last. */
export async function getLlmUserLimit(date = new Date()): Promise<{ largeModelLimit: number; slimModelLimit: number }> {
  const settings = await getSettings(
    'LLM_LARGE_MODEL_GLOBAL_LIMIT',
    'LLM_LARGE_MODEL_USER_LIMIT',
    'LLM_LARGE_MODEL_USER_MIN',
    'LLM_SLIM_MODEL_GLOBAL_LIMIT',
    'LLM_SLIM_MODEL_USER_LIMIT',
    'LLM_SLIM_MODEL_USER_MIN',
  );
  const daysLeft = getDaysInMonth(date) - date.getDate();
  const expectedUsers = Math.ceil((await getAverageLlmUserPerDay(date)) * daysLeft);
  const used = await countAnswersOfMonth(date);

  return {
    largeModelLimit: limitPerUser({
      budget: settings.LLM_LARGE_MODEL_GLOBAL_LIMIT,
      expectedUsers,
      used: used.large,
      userLimit: settings.LLM_LARGE_MODEL_USER_LIMIT,
      userMinimum: settings.LLM_LARGE_MODEL_USER_MIN,
    }),
    slimModelLimit: limitPerUser({
      budget: settings.LLM_SLIM_MODEL_GLOBAL_LIMIT,
      expectedUsers,
      used: used.slim,
      userLimit: settings.LLM_SLIM_MODEL_USER_LIMIT,
      userMinimum: settings.LLM_SLIM_MODEL_USER_MIN,
    }),
  };
}

type MonthlyBudget = {
  /** The answers that all the visitors of the month can get from the model. */
  budget: number;
  /** The new visitors still to come this month. */
  expectedUsers: number;
  used: number;
  userLimit: number;
  userMinimum: number;
};

/** Gives the usual limit while the budget covers it for every visitor to come, then an equal share of what is left. */
function limitPerUser({ budget, expectedUsers, used, userLimit, userMinimum }: MonthlyBudget): number {
  const answersLeft = budget - used;
  if (answersLeft <= 0) return 0;
  if (expectedUsers * userLimit <= answersLeft) return userLimit;
  return _.clamp(Math.round(answersLeft / expectedUsers), userMinimum, userLimit);
}

/** An estimate from the limiters created lately, cheaper than counting the visitors in the messages. */
export async function getAverageLlmUserPerDay(date = new Date()): Promise<number> {
  const newLimiters = await LlmLimiterModel.countDocuments({
    createdAt: { $gte: startOfDay(subDays(date, DAYS_OBSERVED)) },
  });
  return newLimiters / DAYS_OBSERVED;
}

/**
 * The answers that each model gave this month, or a few more: a visitor who comes back within 15 days keeps the count of
 * the month before (see isTooOld). The budget can only be spent sooner, and deleting messages does not give it back.
 */
export async function countAnswersOfMonth(date = new Date()): Promise<{ large: number; slim: number }> {
  const [answers] = await LlmLimiterModel.aggregate<{ large: number; slim: number }>([
    { $match: { updatedAt: { $gte: startOfMonth(date) } } },
    { $group: { _id: null, large: { $sum: '$largeModelCount' }, slim: { $sum: '$slimModelCount' } } },
    { $project: { _id: 0 } },
  ]);
  return answers ?? { large: 0, slim: 0 };
}
