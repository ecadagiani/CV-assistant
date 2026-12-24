/**
 * The page lives in the hash of the URL: `#/bans?<list query>`, `#/bans/new`, `#/bans/<id>`, `#/bans/<id>/edit`. The
 * server needs no fallback for it, a link to a list keeps its page, sort and filters, and the back button works.
 */
import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';

import { resourceNameSchema } from './schemas';

/**
 * `query` holds the parameters of a list, as the API reads them. `listQuery` holds those of the list that a document
 * was opened from, for the way back.
 */
export type Route =
  | { id: string; listQuery?: undefined | URLSearchParams; page: 'edit' | 'show'; resource: AdminResourceName }
  | { page: 'dashboard' }
  | { page: 'list'; query: URLSearchParams; resource: AdminResourceName }
  | { page: 'new'; resource: AdminResourceName };

/** The list of a collection: the whole of it without a query. */
export function listRoute(resource: AdminResourceName, query = new URLSearchParams()): Route {
  return { page: 'list', query, resource };
}

/** Undefined when the text does not decode, such as a lone `%`. */
function decodeId(encodedId: string): string | undefined {
  try {
    return decodeURIComponent(encodedId);
  } catch {
    return undefined;
  }
}

/** Reads a hash. An unknown one leads to the dashboard. */
export function parseHash(hash: string): Route {
  const [path = '', search = ''] = hash.replace(/^#/, '').split('?', 2);
  const [name, encodedId, action, ...rest] = path.split('/').filter(Boolean);
  const resource = resourceNameSchema.safeParse(name).data;
  if (!resource || rest.length > 0) return { page: 'dashboard' };
  if (encodedId === undefined) return listRoute(resource, new URLSearchParams(search));

  const id = decodeId(encodedId);
  if (id === undefined) return { page: 'dashboard' };
  if (id === 'new') return { page: 'new', resource };
  const page = action ?? 'show';
  if (page !== 'edit' && page !== 'show') return { page: 'dashboard' };
  return { id, ...(search && { listQuery: new URLSearchParams(search) }), page, resource };
}

function searchOf(query = new URLSearchParams()): string {
  const search = query.toString();
  return search && `?${search}`;
}

/** The hash of a route, for a link. */
export function routeHref(route: Route): string {
  switch (route.page) {
    case 'dashboard':
      return '#/';
    case 'edit':
      return `#/${route.resource}/${encodeURIComponent(route.id)}/edit${searchOf(route.listQuery)}`;
    case 'list':
      return `#/${route.resource}${searchOf(route.query)}`;
    case 'new':
      return `#/${route.resource}/new`;
    case 'show':
      return `#/${route.resource}/${encodeURIComponent(route.id)}${searchOf(route.listQuery)}`;
  }
}

export function navigate(route: Route): void {
  window.location.hash = routeHref(route);
}
