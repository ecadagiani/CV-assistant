import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import { ConversationModel } from '../../../models/conversation.ts';
import { MessageModel } from '../../../models/message/index.ts';
import { UserModel } from '../../../models/user.ts';
import {
  countConversationsByCountry,
  countConversationsByOrigin,
  countConversationsByOriginPerDay,
  countLiveConversationsPerDay,
  getAverageConversationLength,
  getAverageConversationLengthPerDay,
} from './conversations.ts';
import { countLlmAnswersPerDay, getGenerationsLeft, getPricePerDay } from './llm.ts';
import { countFailuresPerDay, countIdsPerDay, getAnswerDurationsPerDay } from './messages.ts';
import { monthsAgo } from './perDay.ts';
import { countContactingUsersPerDay, countNewUsersPerDay } from './users.ts';

/** The figures and the daily series of the admin dashboard. */
export async function getStats(): Promise<AdminStats> {
  const lastMonth = monthsAgo(1);
  const lastThreeMonths = monthsAgo(3);
  const lastYear = monthsAgo(12);
  const generationsLeft = await getGenerationsLeft();

  return resolveValues<AdminStats>({
    nbUsers: UserModel.countDocuments(),
    nbConversations: ConversationModel.countDocuments(),
    nbMessages: MessageModel.countDocuments(),
    averageConversationLength: getAverageConversationLength(),
    nbLlmLargeGenerationRemaining: generationsLeft.large,
    nbLlmSlimGenerationRemaining: generationsLeft.slim,

    nbNewUserPerDayEvolution: countNewUsersPerDay(lastYear),
    nbUserAskContactPerDayEvolution: countContactingUsersPerDay(lastThreeMonths),

    nbLiveConversationPerDayEvolutionLastMonth: countLiveConversationsPerDay(lastMonth),
    nbLiveConversationPerDayEvolutionLastYear: countLiveConversationsPerDay(lastYear),
    averageConversationLengthPerDayEvolution: getAverageConversationLengthPerDay(lastYear),
    ipCountryRepartition: countConversationsByCountry(),
    originRepartition: countConversationsByOrigin(),
    originPerDayEvolution: countConversationsByOriginPerDay(lastThreeMonths),

    nbQuestionIdPerDayEvolution: countIdsPerDay('questionId', lastThreeMonths),
    nbResponseIdPerDayEvolution: countIdsPerDay('responseId', lastThreeMonths),
    nbFallbackNErrorPerDayEvolution: countFailuresPerDay(lastMonth),
    messageProcessDurationPerDayEvolution: getAnswerDurationsPerDay(lastMonth),

    nbLlmResponsePerDayEvolution: countLlmAnswersPerDay(lastThreeMonths),
    pricePerDayEvolution: getPricePerDay(lastMonth),
  });
}

/** `Promise.all` for the values of an object. */
async function resolveValues<Values extends object>(promises: {
  [Key in keyof Values]: PromiseLike<Values[Key]> | Values[Key];
}): Promise<Values> {
  const entries = Object.entries<unknown>(promises).map(async ([key, value]) => [key, await value] as const);
  // the keys and the values of `promises`, once resolved
  return Object.fromEntries(await Promise.all(entries)) as Values;
}
