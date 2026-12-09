import type { AdminShowDocument } from 'src/services/schemas';

import { shortId } from 'src/utils/format';

import type { AnyResourceDescriptor } from './types.ts';

/**
 * The title of a document's page and form: what names it for a human, else its singular and the end of its id, as
 * while it loads: "SAMPLE_LIMIT", "IP address 10.0.0.1", "User …e5f60718".
 */
export function documentTitle(descriptor: AnyResourceDescriptor, id: string, doc?: AdminShowDocument): string {
  const name = doc === undefined ? '' : (descriptor.title?.(doc)?.trim() ?? '');
  // an empty name, as a setting saved without a key, falls back too
  return name === '' ? `${descriptor.singular} ${shortId(id)}` : name;
}
