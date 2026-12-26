import type { AnyCollectionDescriptor } from 'src/collections/descriptor';
import type { AdminShowDocument } from 'src/services/schemas';

import { shortId } from 'src/utils/format';

/** What names a document: its title, or the end of its id while it loads or when its title is empty. */
export function documentTitle(
  { singular, title }: AnyCollectionDescriptor,
  id: string,
  doc?: AdminShowDocument,
): string {
  const text = doc && title?.(doc)?.trim();
  if (text) return text;
  return `${singular} ${shortId(id)}`;
}
