/** The collections of the admin, each described as data. */
import type { AdminCollectionName } from '@cv-assistant/contract/admin.ts';

import type { AnyCollectionDescriptor, CollectionDescriptor } from './descriptor';

import { bans } from './bans';
import { conversations } from './conversations';
import { knowledges } from './knowledges';
import { llmLimiters } from './llmLimiters';
import { messages } from './messages';
import { semanticCaches } from './semanticCaches';
import { settings } from './settings';
import { users } from './users';

const DESCRIPTORS: { [Name in AdminCollectionName]: CollectionDescriptor<Name> } = {
  bans,
  conversations,
  knowledges,
  'llm-limiters': llmLimiters,
  messages,
  'semantic-caches': semanticCaches,
  settings,
  users,
};

export function getDescriptor(name: AdminCollectionName): AnyCollectionDescriptor {
  // a screen gives a descriptor the documents of its own collection, which the type system cannot know
  return DESCRIPTORS[name] as AnyCollectionDescriptor;
}
