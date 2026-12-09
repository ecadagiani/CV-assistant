/**
 * The navigation of the admin is the URL hash: `#/<resource>?<list query>`, `#/<resource>/new`, `#/<resource>/<id>`
 * and `#/<resource>/<id>/edit`. The hash avoids a SPA fallback on the server, and keeps the state of a list (page,
 * sort, filters) in the URL, so a link can be shared and the back button works.
 */
import { useSyncExternalStore } from 'react';

import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';

export type Route =
  | { id: string; page: 'edit' | 'show'; resource: AdminResourceName }
  | { page: 'dashboard' }
  /** `query` holds the list parameters of the API: page, perPage, sortBy, direction, filters.<path>. */
  | { page: 'list'; query: URLSearchParams; resource: AdminResourceName }
  | { page: 'new'; resource: AdminResourceName };

// a Record, so that a new resource name of the contract fails to compile until it is listed here
const RESOURCE_NAMES: Record<AdminResourceName, true> = {
  bans: true,
  conversations: true,
  knowledges: true,
  'llm-limiters': true,
  messages: true,
  'semantic-caches': true,
  settings: true,
  users: true,
};

function isResourceName(value: string | undefined): value is AdminResourceName {
  return value !== undefined && Object.hasOwn(RESOURCE_NAMES, value);
}

/** The route of a hash; an unknown hash leads to the dashboard. */
export function parseHash(hash: string): Route {
  const [path = '', search = ''] = hash.replace(/^#/, '').split('?', 2);
  const [resource, id, action, ...rest] = path.split('/').filter(Boolean);
  if (!isResourceName(resource) || rest.length > 0) return { page: 'dashboard' };
  if (id === undefined) return { page: 'list', query: new URLSearchParams(search), resource };
  const decodedId = decodeURIComponent(id);
  if (action === undefined)
    return decodedId === 'new' ? { page: 'new', resource } : { id: decodedId, page: 'show', resource };
  return action === 'edit' ? { id: decodedId, page: 'edit', resource } : { page: 'dashboard' };
}

/** The hash of a route, to put in an `href`: '#/messages?page=2&filters.responseId=R_LLM', '#/messages/<id>'. */
export function routeHref(route: Route): string {
  switch (route.page) {
    case 'dashboard':
      return '#/';
    case 'edit':
      return `#/${route.resource}/${encodeURIComponent(route.id)}/edit`;
    case 'list': {
      const search = route.query.toString();
      return `#/${route.resource}${search ? `?${search}` : ''}`;
    }
    case 'new':
      return `#/${route.resource}/new`;
    case 'show':
      return `#/${route.resource}/${encodeURIComponent(route.id)}`;
  }
}

/** Goes to a route as a new history entry, like a click on its link. */
export function navigate(route: Route): void {
  window.location.hash = routeHref(route);
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
  };
}

const readHash = () => window.location.hash;

/** The current route, rendered again at each change of the hash. */
function useRoute(): Route {
  return parseHash(useSyncExternalStore(subscribe, readHash));
}

export default useRoute;
