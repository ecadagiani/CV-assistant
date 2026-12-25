/**
 * What the dashboard receives. One odd day must not take it all down: an extra key is left out, and every value that
 * MongoDB can answer as null accepts it.
 */
import { z } from 'zod';

import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import { matches } from '@cv-assistant/contract/schema.ts';

const dayCountSchema = z.object({ count: z.number().optional(), date: z.string() });
const dayIdsSchema = z.object({ date: z.string(), ids: z.record(z.string(), z.number()).optional() });

export const statsSchema = matches<AdminStats>()(
  z.object({
    answerDurationsPerDay: z.array(
      z.object({
        date: z.string(),
        max: z.number().nullable().optional(),
        min: z.number().nullable().optional(),
        quartiles: z.array(z.number().nullable()).optional(),
      }),
    ),
    averageConversationLength: z.number(),
    averageConversationLengthPerDay: z.array(z.object({ average: z.number().nullable().optional(), date: z.string() })),
    contactingUsersPerDay: z.array(dayCountSchema),
    conversationCount: z.number(),
    conversationsByCountry: z.array(z.object({ count: z.number(), country: z.string() })),
    conversationsByOrigin: z.array(z.object({ count: z.number(), origin: z.string() })),
    failuresPerDay: z.array(
      z.object({ date: z.string(), errors: z.number(), llmTimeouts: z.number(), quotaSpent: z.number() }),
    ),
    liveConversationsPerDayLastMonth: z.array(dayCountSchema),
    liveConversationsPerDayLastYear: z.array(dayCountSchema),
    llmAnswersLeft: z.object({ large: z.number().nullable(), slim: z.number().nullable() }),
    llmAnswersPerDay: z.array(
      z.object({ date: z.string(), fromCache: z.number(), large: z.number(), slim: z.number() }),
    ),
    messageCount: z.number(),
    newUsersPerDay: z.array(dayCountSchema),
    originsPerDay: z.array(z.object({ date: z.string(), origins: z.record(z.string(), z.number()).optional() })),
    pricePerDay: z.array(
      z.object({
        date: z.string(),
        embeddingTokens: z.number().optional(),
        intentRequests: z.number().optional(),
        largeCompletionTokens: z.number().optional(),
        price: z.number().nullable().optional(),
        slimCompletionTokens: z.number().optional(),
      }),
    ),
    questionIdsPerDay: z.array(dayIdsSchema),
    responseIdsPerDay: z.array(dayIdsSchema),
    userCount: z.number(),
  }),
);
