/**
 * The registry of the resource descriptors: the menu, the list, the page and the form of each resource read it.
 */
import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';

import type { AnyResourceDescriptor, ResourceDescriptor, ResourceGroup } from './types';

import bans from './bans';
import conversations from './conversations';
import knowledges from './knowledges';
import llmLimiters from './llmLimiters';
import messages from './messages';
import semanticCaches from './semanticCaches';
import settings from './settings';
import users from './users';

export { documentTitle } from './title';
export type { AnyResourceDescriptor, FormField, ResourceGroup } from './types';

/** The groups of the menu, in their order. */
export const RESOURCE_GROUPS: readonly { group: ResourceGroup; label: string }[] = [
  { group: 'data', label: 'Data' },
  { group: 'llm', label: 'LLM' },
  { group: 'configuration', label: 'Configuration' },
];

// The order of the keys is the order of the menu inside each group, as in the former admin
/* eslint-disable perfectionist/sort-objects */
const DESCRIPTORS: { [Name in AdminResourceName]: ResourceDescriptor<Name> } = {
  users, // data, first
  conversations, // data, second
  messages, // data, third
  'semantic-caches': semanticCaches, // llm, first
  'llm-limiters': llmLimiters, // llm, second
  knowledges, // llm, third
  bans, // configuration, first
  settings, // configuration, second
};
/* eslint-enable perfectionist/sort-objects */

/** The descriptor of a resource. */
export function getDescriptor(name: AdminResourceName): AnyResourceDescriptor {
  // The screens call each render with a document of the API route of this resource: the one cast of a descriptor
  return DESCRIPTORS[name] as AnyResourceDescriptor;
}

/** Every descriptor, in the order of the menu inside its group. */
export function listDescriptors(): AnyResourceDescriptor[] {
  return Object.values(DESCRIPTORS) as AnyResourceDescriptor[];
}
