import type { AdminLlmLimiterInput } from '@cv-assistant/contract/admin.ts';

import { z } from 'zod';

import type { AdminResource } from './types.ts';

import LlmLimiterModel from '../../../models/llmLimiter/index.ts';
import { matches } from '../requestSchemas/index.ts';
import { DATE_FILTERS } from './shared.ts';

const count = z.number().int().nonnegative();

/** Created by the chat: the admin edits its counts and limits. */
export const llmLimiters: AdminResource = {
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
  remove: true,
  updateBody: matches<AdminLlmLimiterInput>()(
    z.strictObject({ largeModelCount: count, largeModelLimit: count, slimModelCount: count, slimModelLimit: count }),
  ),
};
