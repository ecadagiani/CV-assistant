/** Statistics as the API gives them: 3 days of invented activity, one of them with the nulls of a quiet day. */
import type { AdminStats } from '@cv-assistant/contract/admin.ts';

const DAYS = ['2026-11-01', '2026-11-02', '2026-11-03'] as const;

export const STATS_SAMPLE: AdminStats = {
  answerDurationsPerDay: [
    { date: DAYS[0], max: 4200, min: 35, quartiles: [180, 320, 900] },
    // no answer that day: MongoDB gives null for the maximum of nothing
    { date: DAYS[1], max: null, min: null, quartiles: [null, null, null] },
    { date: DAYS[2], max: 3100, min: 28, quartiles: [150, 290, 700] },
  ],
  averageConversationLength: 4.26,
  averageConversationLengthPerDay: [{ average: 3.5, date: DAYS[0] }, { date: DAYS[1] }, { average: 5, date: DAYS[2] }],
  contactingUsersPerDay: [
    { count: 1, date: DAYS[0] },
    { count: 0, date: DAYS[1] },
    { count: 2, date: DAYS[2] },
  ],
  conversationCount: 1234,
  conversationsByCountry: [
    { count: 40, country: 'FR' },
    { count: 12, country: 'US' },
    { count: 3, country: 'Unspecified' },
  ],
  conversationsByOrigin: [
    { count: 30, origin: 'linkedin' },
    { count: 20, origin: 'Unspecified' },
    { count: 5, origin: 'github' },
  ],
  failuresPerDay: [
    { date: DAYS[0], errors: 0, llmTimeouts: 1, quotaSpent: 2 },
    { date: DAYS[1], errors: 1, llmTimeouts: 0, quotaSpent: 0 },
    { date: DAYS[2], errors: 0, llmTimeouts: 0, quotaSpent: 3 },
  ],
  liveConversationsPerDayLastMonth: [
    { count: 6, date: DAYS[0] },
    { count: 0, date: DAYS[1] },
    { count: 9, date: DAYS[2] },
  ],
  liveConversationsPerDayLastYear: [{ count: 6, date: DAYS[0] }, { date: DAYS[1] }, { count: 9, date: DAYS[2] }],
  llmAnswersLeft: { large: 1480.4, slim: 9200 },
  llmAnswersPerDay: [
    { date: DAYS[0], fromCache: 2, large: 4, slim: 1 },
    { date: DAYS[1], fromCache: 0, large: 0, slim: 0 },
    { date: DAYS[2], fromCache: 3, large: 2, slim: 5 },
  ],
  messageCount: 5260,
  newUsersPerDay: [{ count: 4, date: DAYS[0] }, { date: DAYS[1] }, { count: 7, date: DAYS[2] }],
  originsPerDay: [
    { date: DAYS[0], origins: { linkedin: 3, Unspecified: 2 } },
    { date: DAYS[1] },
    { date: DAYS[2], origins: { github: 1, linkedin: 4 } },
  ],
  pricePerDay: [
    {
      date: DAYS[0],
      embeddingTokens: 1200,
      intentRequests: 14,
      largeCompletionTokens: 800,
      price: 0.0125,
      slimCompletionTokens: 150,
    },
    { date: DAYS[1], price: null },
    {
      date: DAYS[2],
      embeddingTokens: 900,
      intentRequests: 10,
      largeCompletionTokens: 400,
      price: 0.0075,
      slimCompletionTokens: 600,
    },
  ],
  questionIdsPerDay: [
    { date: DAYS[0], ids: { Q_CONTACT: 1, Q_GREETING: 5 } },
    { date: DAYS[1] },
    { date: DAYS[2], ids: { Q_GREETING: 6, Q_SKILLS: 2 } },
  ],
  responseIdsPerDay: [
    { date: DAYS[0], ids: { R_GREETING: 5, R_LLM: 7 } },
    { date: DAYS[1] },
    { date: DAYS[2], ids: { R_GREETING: 6, R_LLM: 10 } },
  ],
  userCount: 987,
};

/** Those of a new database, whose series are empty. */
export const STATS_EMPTY: AdminStats = {
  answerDurationsPerDay: [],
  averageConversationLength: 0,
  averageConversationLengthPerDay: [],
  contactingUsersPerDay: [],
  conversationCount: 0,
  conversationsByCountry: [],
  conversationsByOrigin: [],
  failuresPerDay: [],
  liveConversationsPerDayLastMonth: [],
  liveConversationsPerDayLastYear: [],
  llmAnswersLeft: { large: 0, slim: 0 },
  llmAnswersPerDay: [],
  messageCount: 0,
  newUsersPerDay: [],
  originsPerDay: [],
  pricePerDay: [],
  questionIdsPerDay: [],
  responseIdsPerDay: [],
  userCount: 0,
};
