import type { AdminResource } from './types.ts';

import ConversationModel from '../../../models/conversation/index.ts';
import { DATE_FILTERS } from './shared.ts';

/** Read and removed only; a removal also removes the messages of the conversation. */
export const conversations: AdminResource = {
  defaultSort: { by: 'updatedAt', direction: 'desc' },
  filters: { _id: 'id', 'ip.country': 'text', language: 'text', origin: 'text', user: 'id', ...DATE_FILTERS },
  listFields: ['user', 'language', 'origin', 'ip.country', 'messages', 'createdAt', 'updatedAt'],
  model: ConversationModel,
  name: 'conversations',
  remove: true,
  // the fields of AdminConversationShow['messages']
  showPopulate: [{ options: { sort: { createdAt: 1 } }, path: 'messages', select: '_id questionId responseId' }],
};
