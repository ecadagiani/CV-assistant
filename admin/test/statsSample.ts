/**
 * GET /api/admin/stats answers for the tests: 3 days of invented activity, and a new database.
 * STATS_SAMPLE holds the nulls the API answers for a day without durations.
 */
import type { AdminStats } from '@cv-assistant/contract/admin.ts';

const DAYS = ['2026-11-01', '2026-11-02', '2026-11-03'] as const;

export const STATS_SAMPLE: AdminStats = {
  averageConversationLength: 4.26,
  averageConversationLengthPerDayEvolution: [
    { average: 3.5, date: DAYS[0] },
    { date: DAYS[1] },
    { average: 5, date: DAYS[2] },
  ],
  ipCountryRepartition: [
    { count: 40, country: 'FR' },
    { count: 12, country: 'US' },
    { count: 3, country: 'Unspecified' },
  ],
  messageProcessDurationPerDayEvolution: [
    {
      date: DAYS[0],
      processDurationAvg: 640,
      processDurationMax: 4200,
      processDurationMin: 35,
      processDurationPercentile: [180, 320, 900],
    },
    // a day whose messages have no repliedAt: MongoDB averages nothing to null
    {
      date: DAYS[1],
      processDurationAvg: null,
      processDurationMax: null,
      processDurationMin: null,
      processDurationPercentile: [null, null, null],
    },
    {
      date: DAYS[2],
      processDurationAvg: 510,
      processDurationMax: 3100,
      processDurationMin: 28,
      processDurationPercentile: [150, 290, 700],
    },
  ],
  nbConversations: 1234,
  nbFallbackNErrorPerDayEvolution: [
    { date: DAYS[0], isError: 0, isFallback: 2, isLlmTimeout: 1 },
    { date: DAYS[1], isError: 1, isFallback: 0, isLlmTimeout: 0 },
    { date: DAYS[2], isError: 0, isFallback: 3, isLlmTimeout: 0 },
  ],
  nbLiveConversationPerDayEvolutionLastMonth: [
    { count: 6, date: DAYS[0] },
    { count: 0, date: DAYS[1] },
    { count: 9, date: DAYS[2] },
  ],
  nbLiveConversationPerDayEvolutionLastYear: [
    { count: 6, date: DAYS[0] },
    { date: DAYS[1] },
    { count: 9, date: DAYS[2] },
  ],
  nbLlmLargeGenerationRemaining: 1480.4,
  nbLlmResponsePerDayEvolution: [
    { date: DAYS[0], isCached: 2, isLargeGenerated: 4, isSlimGenerated: 1 },
    { date: DAYS[1], isCached: 0, isLargeGenerated: 0, isSlimGenerated: 0 },
    { date: DAYS[2], isCached: 3, isLargeGenerated: 2, isSlimGenerated: 5 },
  ],
  nbLlmSlimGenerationRemaining: 9200,
  nbMessages: 5260,
  nbNewUserPerDayEvolution: [{ count: 4, date: DAYS[0] }, { date: DAYS[1] }, { count: 7, date: DAYS[2] }],
  nbQuestionIdPerDayEvolution: [
    { date: DAYS[0], ids: { Q_CONTACT: 1, Q_GREETING: 5 } },
    { date: DAYS[1] },
    { date: DAYS[2], ids: { Q_GREETING: 6, Q_SKILLS: 2 } },
  ],
  nbResponseIdPerDayEvolution: [
    { date: DAYS[0], ids: { R_GREETING: 5, R_LLM: 7 } },
    { date: DAYS[1] },
    { date: DAYS[2], ids: { R_GREETING: 6, R_LLM: 10 } },
  ],
  nbUserAskContactPerDayEvolution: [
    { count: 1, date: DAYS[0] },
    { count: 0, date: DAYS[1] },
    { count: 2, date: DAYS[2] },
  ],
  nbUsers: 987,
  originPerDayEvolution: [
    { date: DAYS[0], origins: { linkedin: 3, Unspecified: 2 } },
    { date: DAYS[1] },
    { date: DAYS[2], origins: { github: 1, linkedin: 4 } },
  ],
  originRepartition: [
    { count: 30, origin: 'linkedin' },
    { count: 20, origin: 'Unspecified' },
    { count: 5, origin: 'github' },
  ],
  pricePerDayEvolution: [
    {
      date: DAYS[0],
      embeddingTokens: 1200,
      largeCompletionTokens: 800,
      nbIntentRequest: 14,
      price: 0.0125,
      slimCompletionTokens: 150,
    },
    { date: DAYS[1], price: null },
    {
      date: DAYS[2],
      embeddingTokens: 900,
      largeCompletionTokens: 400,
      nbIntentRequest: 10,
      price: 0.0075,
      slimCompletionTokens: 600,
    },
  ],
};

/** A new database: every count is 0, every series empty, and the optional series are missing. */
export const STATS_EMPTY: AdminStats = {
  averageConversationLength: 0,
  averageConversationLengthPerDayEvolution: [],
  ipCountryRepartition: [],
  nbConversations: 0,
  nbFallbackNErrorPerDayEvolution: [],
  nbLiveConversationPerDayEvolutionLastMonth: [],
  nbLiveConversationPerDayEvolutionLastYear: [],
  nbLlmLargeGenerationRemaining: 0,
  nbLlmSlimGenerationRemaining: 0,
  nbMessages: 0,
  nbNewUserPerDayEvolution: [],
  nbQuestionIdPerDayEvolution: [],
  nbResponseIdPerDayEvolution: [],
  nbUserAskContactPerDayEvolution: [],
  nbUsers: 0,
  originPerDayEvolution: [],
  originRepartition: [],
};
