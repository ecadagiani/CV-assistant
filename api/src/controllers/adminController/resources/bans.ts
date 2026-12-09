import type { AdminBanInput } from '@cv-assistant/contract/admin.ts';

import { z } from 'zod';

import type { AdminResource } from './types.ts';

import BanModel from '../../../models/ban/index.ts';
import { clearBanCache } from '../../ipController/index.ts';
import { matches } from '../requestSchemas/index.ts';

const BAN_TYPES = ['COUNTRY', 'IP', 'IP_REGEX'] as const;

const banBody = matches<AdminBanInput>()(
  z.strictObject({ active: z.boolean().optional(), reason: z.string(), type: z.enum(BAN_TYPES), value: z.string() }),
);

/** Read by the API through a 30-second cache, which every write here empties. */
export const bans: AdminResource = {
  afterWrite: clearBanCache,
  createBody: banBody,
  defaultSort: { by: 'createdAt', direction: 'desc' },
  filters: { active: 'boolean', createdAt: 'date', type: { enum: BAN_TYPES }, value: 'text' },
  listFields: ['type', 'value', 'active', 'createdAt'],
  model: BanModel,
  name: 'bans',
  remove: true,
  updateBody: banBody,
};
