import type { AdminCollection } from './types.ts';

import { UserModel } from '../../../models/user.ts';
import { DATE_FILTERS } from './shared.ts';

/** Written by the chat only. */
export const users: AdminCollection = {
  defaultSort: { by: 'updatedAt', direction: 'desc' },
  filters: { _id: 'id', ...DATE_FILTERS },
  listFields: ['conversations', 'createdAt', 'updatedAt'],
  model: UserModel,
  name: 'users',
  // it opens the chat of the user, to write in it too
  sessionOnlyFields: ['secret'],
  showPopulate: [
    { options: { sort: { createdAt: 1 } }, path: 'conversations', select: '_id messages createdAt updatedAt' },
  ],
};
