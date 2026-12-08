import type { AdminResource } from './types.ts';

import UserModel from '../../../models/user/index.ts';
import { DATE_FILTERS } from './shared.ts';

/** Read and removed only; a removal also removes the conversations of the user and their messages. */
export const users: AdminResource = {
  defaultSort: { by: 'updatedAt', direction: 'desc' },
  filters: { _id: 'id', ...DATE_FILTERS },
  listFields: ['conversations', 'createdAt', 'updatedAt'],
  model: UserModel,
  name: 'users',
  remove: true,
  // the fields of AdminUserShow['conversations']
  showPopulate: [
    { options: { sort: { createdAt: 1 } }, path: 'conversations', select: '_id messages createdAt updatedAt' },
  ],
};
