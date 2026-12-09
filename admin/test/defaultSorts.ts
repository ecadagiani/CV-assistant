/**
 * The default sort of each resource, as GET /api/admin/meta answers it, for the fake metas of the tests. Written
 * by hand: keep it in step with the `defaultSort` of each api/src/controllers/adminController/resources/*.ts
 * (messages/index.ts for the messages).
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
