import type { AdminBanInput } from '@cv-assistant/contract/admin.ts';

import { matches } from '@cv-assistant/contract/schema.ts';
import { z } from 'zod';

import type { AdminCollection } from './types.ts';

import { BAN_TYPES, BanModel } from '../../../models/ban.ts';
import { clearBanCache } from '../../banController.ts';

const banBodySchema = matches<AdminBanInput>()(
  z.strictObject({ active: z.boolean().optional(), reason: z.string(), type: z.enum(BAN_TYPES), value: z.string() }),
);

export const bans: AdminCollection = {
  afterWrite: clearBanCache,
  createBodySchema: banBodySchema,
  defaultSort: { by: 'createdAt', direction: 'desc' },
  filters: { active: 'boolean', createdAt: 'date', type: { enum: BAN_TYPES }, value: 'text' },
  listFields: ['type', 'value', 'active', 'createdAt'],
  model: BanModel,
  name: 'bans',
  updateBodySchema: banBodySchema,
};
