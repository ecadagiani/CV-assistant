import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';

import type { AdminResource } from './types.ts';

import { bans } from './bans.ts';
import { conversations } from './conversations.ts';
import { knowledges } from './knowledges.ts';
import { llmLimiters } from './llmLimiters.ts';
import { messages } from './messages/index.ts';
import { semanticCaches } from './semanticCaches.ts';
import { settings } from './settings.ts';
import { users } from './users.ts';

export type { AdminDocument, AdminResource } from './types.ts';

/** The collections of the admin, by their segment of URL. */
export const ADMIN_RESOURCES: Record<AdminResourceName, AdminResource> = {
  bans,
  conversations,
  knowledges,
  'llm-limiters': llmLimiters,
  messages,
  'semantic-caches': semanticCaches,
  settings,
  users,
};

/** The resource a segment of URL names, undefined for any other string, `__proto__` included. */
export function findResource(name: string): AdminResource | undefined {
  return Object.hasOwn(ADMIN_RESOURCES, name) ? ADMIN_RESOURCES[name as AdminResourceName] : undefined;
}
