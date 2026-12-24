import { useSyncExternalStore } from 'react';

import type { Route } from 'src/services/route';

import { parseHash } from 'src/services/route';

function subscribeHash(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
  };
}

/** The current route, which follows the hash of the URL. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash);
  return parseHash(hash);
}
