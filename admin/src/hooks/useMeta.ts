import { createContext, useContext } from 'react';

import type { AdminMeta } from '@cv-assistant/contract/admin.ts';

/** GET /api/admin/meta, loaded once after the login and provided to the screens by the app shell. */
export const MetaContext = createContext<AdminMeta | null>(null);

/** The filters of each resource and the URL of the chat. */
function useMeta(): AdminMeta {
  // useContext rather than use: React Compiler recognizes a hook by its use<Name> name
  const meta = useContext(MetaContext);
  if (meta === null) throw new Error('useMeta must be used within a MetaContext provider');
  return meta;
}

export default useMeta;
