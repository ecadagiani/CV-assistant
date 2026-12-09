/**
 * GET /api/admin/stats: the figures and daily series of the dashboard, checked against the contract. Objects are
 * not strict: an extra key of an aggregation is dropped instead of failing the whole dashboard. Every value that
 * MongoDB can answer as null is nullable: one day without durations must not fail it either.
 */
import { z } from 'zod';

import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import { matches } from 'src/utils/schema';

const dayCountSchema = z.object({ count: z.number().optional(), date: z.string() });
const dayIdsSchema = z.object({ date: z.string(), ids: z.record(z.string(), z.number()).optional() });

export const statsSchema = matches<AdminStats>()(
  z.object({
    averageConversationLength: z.number(),
    averageConversationLengthPerDayEvolution: z.array(
      z.object({ average: z.number().nullable().optional(), date: z.string() }),
    ),
    ipCountryRepartition: z.array(z.object({ count: z.number(), country: z.string() })),
    messageProcessDurationPerDayEvolution: z
      .array(
        z.object({
          date: z.string(),
          processDurationAvg: z.number().nullable().optional(),
          processDurationMax: z.number().nullable().optional(),
          processDurationMin: z.number().nullable().optional(),
          processDurationPercentile: z.array(z.number().nullable()).optional(),
        }),
      )
      .optional(),
    nbConversations: z.number(),
    nbFallbackNErrorPerDayEvolution: z.array(
      z.object({ date: z.string(), isError: z.number(), isFallback: z.number(), isLlmTimeout: z.number() }),
    ),
    nbLiveConversationPerDayEvolutionLastMonth: z.array(dayCountSchema),
    nbLiveConversationPerDayEvolutionLastYear: z.array(dayCountSchema),
    nbLlmLargeGenerationRemaining: z.number().nullable(),
    nbLlmResponsePerDayEvolution: z
      .array(
        z.object({
          date: z.string(),
          isCached: z.number(),
          isLargeGenerated: z.number(),
          isSlimGenerated: z.number(),
        }),
      )
      .optional(),
    nbLlmSlimGenerationRemaining: z.number().nullable(),
    nbMessages: z.number(),
    nbNewUserPerDayEvolution: z.array(dayCountSchema),
    nbQuestionIdPerDayEvolution: z.array(dayIdsSchema),
    nbResponseIdPerDayEvolution: z.array(dayIdsSchema),
    nbUserAskContactPerDayEvolution: z.array(dayCountSchema),
    nbUsers: z.number(),
    originPerDayEvolution: z.array(
      z.object({ date: z.string(), origins: z.record(z.string(), z.number()).optional() }),
    ),
    originRepartition: z.array(z.object({ count: z.number(), origin: z.string() })),
    pricePerDayEvolution: z
      .array(
        z.object({
          date: z.string(),
          embeddingTokens: z.number().optional(),
          largeCompletionTokens: z.number().optional(),
          nbIntentRequest: z.number().optional(),
          price: z.number().nullable().optional(),
          slimCompletionTokens: z.number().optional(),
        }),
      )
      .optional(),
  }),
);
