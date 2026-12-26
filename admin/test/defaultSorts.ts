/**
 * The sort that the API applies to each collection when the query has none: keep it in step with the `defaultSort` of
 * `api/src/controllers/adminController/collections/`.
 */
import type { AdminMeta } from '@cv-assistant/contract/admin.ts';

export const DEFAULT_SORTS: AdminMeta['defaultSorts'] = {
  bans: { by: 'createdAt', direction: 'desc' },
  conversations: { by: 'updatedAt', direction: 'desc' },
  knowledges: { by: 'key', direction: 'asc' },
  'llm-limiters': { by: 'createdAt', direction: 'desc' },
  messages: { by: 'createdAt', direction: 'desc' },
  'semantic-caches': { by: 'createdAt', direction: 'desc' },
  settings: { by: 'key', direction: 'asc' },
  users: { by: 'updatedAt', direction: 'desc' },
};
