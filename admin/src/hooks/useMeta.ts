import { createContext, useContext } from 'react';

import type { AdminMeta } from '@cv-assistant/contract/admin.ts';

export const MetaContext = createContext<AdminMeta | null>(null);

/** What the API says of the collections (their filters, their default sorts), and the URL of the chat. */
export function useMeta(): AdminMeta {
  const meta = useContext(MetaContext);
  if (!meta) throw new Error('useMeta must be used within MetaContext');
  return meta;
}
