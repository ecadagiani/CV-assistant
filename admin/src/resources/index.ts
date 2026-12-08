/**
 * The registry of the resource descriptors: the menu, the list, the page and the form of each resource read it.
 */
import type { AdminResourceName } from 'contract/admin';

import type { AnyResourceDescriptor, ResourceDescriptor, ResourceGroup } from './types.ts';

import bans from './bans.tsx';

export type { AnyResourceDescriptor, FormField, ResourceGroup } from './types.ts';

/** The groups of the menu, in their order. */
export const RESOURCE_GROUPS: readonly { group: ResourceGroup; label: string }[] = [
  { group: 'data', label: 'Data' },
  { group: 'llm', label: 'LLM' },
  { group: 'configuration', label: 'Configuration' },
];

// The order of the keys is the order of the menu inside each group. A resource without a descriptor has no screen.
const DESCRIPTORS: { [Name in AdminResourceName]?: ResourceDescriptor<Name> } = {
  bans,
};

/** The descriptor of a resource, undefined when the resource has no screen. */
export function getDescriptor(name: AdminResourceName): AnyResourceDescriptor | undefined {
  // The screens call each render with a document of the API route of this resource: the one cast of a descriptor
  return DESCRIPTORS[name] as AnyResourceDescriptor | undefined;
}

/** Every descriptor, in the order of the menu inside its group. */
export function listDescriptors(): AnyResourceDescriptor[] {
  return Object.values(DESCRIPTORS) as AnyResourceDescriptor[];
}
