import type { AdminCollectionName } from '@cv-assistant/contract/admin.ts';

import type { AdminCollection } from './types.ts';

import { bans } from './bans.ts';
import { conversations } from './conversations.ts';
import { knowledges } from './knowledges.ts';
import { llmLimiters } from './llmLimiters.ts';
import { messages } from './messages/index.ts';
import { semanticCaches } from './semanticCaches.ts';
import { settings } from './settings.ts';
import { users } from './users.ts';

/** The collections of the admin, by their name in the URL. */
export const ADMIN_COLLECTIONS: Record<AdminCollectionName, AdminCollection> = {
  bans,
  conversations,
  knowledges,
  'llm-limiters': llmLimiters,
  messages,
  'semantic-caches': semanticCaches,
  settings,
  users,
};

/** Finds the collection that a URL names. `__proto__` is not one of them. */
export function findCollection(name: string): AdminCollection | undefined {
  return Object.hasOwn(ADMIN_COLLECTIONS, name) ? ADMIN_COLLECTIONS[name as AdminCollectionName] : undefined;
}
