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
import { countLlmAnswersPerDay, getLlmAnswersLeft, getPricePerDay } from './llm.ts';
import { countFailuresPerDay, countIdsPerDay, getAnswerDurationsPerDay } from './messages.ts';
import { monthsAgo } from './perDay.ts';
import { countContactingUsersPerDay, countNewUsersPerDay } from './users.ts';

/** The figures and the daily series of the admin dashboard. */
export async function getStats(): Promise<AdminStats> {
  const lastMonth = monthsAgo(1);
  const lastThreeMonths = monthsAgo(3);
  const lastYear = monthsAgo(12);

  return resolveValues<AdminStats>({
    userCount: UserModel.countDocuments(),
    conversationCount: ConversationModel.countDocuments(),
    messageCount: MessageModel.countDocuments(),
    averageConversationLength: getAverageConversationLength(),
    llmAnswersLeft: getLlmAnswersLeft(),

    newUsersPerDay: countNewUsersPerDay(lastYear),
    contactingUsersPerDay: countContactingUsersPerDay(lastThreeMonths),

    liveConversationsPerDayLastMonth: countLiveConversationsPerDay(lastMonth),
    liveConversationsPerDayLastYear: countLiveConversationsPerDay(lastYear),
    averageConversationLengthPerDay: getAverageConversationLengthPerDay(lastYear),
    conversationsByCountry: countConversationsByCountry(),
    conversationsByOrigin: countConversationsByOrigin(),
    originsPerDay: countConversationsByOriginPerDay(lastThreeMonths),

    questionIdsPerDay: countIdsPerDay('questionId', lastThreeMonths),
    responseIdsPerDay: countIdsPerDay('responseId', lastThreeMonths),
    failuresPerDay: countFailuresPerDay(lastMonth),
    answerDurationsPerDay: getAnswerDurationsPerDay(lastMonth),

    llmAnswersPerDay: countLlmAnswersPerDay(lastThreeMonths),
    pricePerDay: getPricePerDay(lastMonth),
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
