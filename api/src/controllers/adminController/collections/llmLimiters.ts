import type { AdminLlmLimiterInput } from '@cv-assistant/contract/admin.ts';

import { matches } from '@cv-assistant/contract/schema.ts';
import { z } from 'zod';

import type { AdminCollection } from './types.ts';

import { LlmLimiterModel } from '../../../models/llmLimiter.ts';
import { DATE_FILTERS } from './shared.ts';

const count = z.number().int().nonnegative();

/** Created by the chat: the admin edits the counts and the limits. */
export const llmLimiters: AdminCollection = {
  defaultSort: { by: 'createdAt', direction: 'desc' },
  filters: {
    _id: 'id',
    ipAddress: 'text',
    largeModelCount: 'number',
    largeModelLimit: 'number',
    slimModelCount: 'number',
    slimModelLimit: 'number',
    user: 'id',
    ...DATE_FILTERS,
  },
  listFields: [
    'user',
    'ipAddress',
    'largeModelCount',
    'slimModelCount',
    'largeModelLimit',
    'slimModelLimit',
    'createdAt',
    'updatedAt',
  ],
  model: LlmLimiterModel,
  name: 'llm-limiters',
  updateBodySchema: matches<AdminLlmLimiterInput>()(
    z.strictObject({ largeModelCount: count, largeModelLimit: count, slimModelCount: count, slimModelLimit: count }),
  ),
};
