import type { AdminResource } from './types.ts';

import { UserModel } from '../../../models/user.ts';
import { DATE_FILTERS } from './shared.ts';

/** Written by the chat only. */
export const users: AdminResource = {
  defaultSort: { by: 'updatedAt', direction: 'desc' },
  filters: { _id: 'id', ...DATE_FILTERS },
  listFields: ['conversations', 'createdAt', 'updatedAt'],
  model: UserModel,
  name: 'users',
  showPopulate: [
    { options: { sort: { createdAt: 1 } }, path: 'conversations', select: '_id messages createdAt updatedAt' },
  ],
};
