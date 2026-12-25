import type { AdminCollection } from './types.ts';

import { ConversationModel } from '../../../models/conversation.ts';
import { DATE_FILTERS } from './shared.ts';

/** Written by the chat only. */
export const conversations: AdminCollection = {
  defaultSort: { by: 'updatedAt', direction: 'desc' },
  filters: { _id: 'id', 'ip.country': 'text', language: 'text', origin: 'text', user: 'id', ...DATE_FILTERS },
  listFields: ['user', 'language', 'origin', 'ip.country', 'messages', 'createdAt', 'updatedAt'],
  model: ConversationModel,
  name: 'conversations',
  showPopulate: [{ options: { sort: { createdAt: 1 } }, path: 'messages', select: '_id questionId responseId' }],
};
