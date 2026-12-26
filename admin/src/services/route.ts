/**
 * The page lives in the hash of the URL: `#/bans?<list query>`, `#/bans/new`, `#/bans/<id>`, `#/bans/<id>/edit`. The
 * server needs no fallback for it, a link to a list keeps its page, sort and filters, and the back button works.
 */
import type { AdminCollectionName } from '@cv-assistant/contract/admin.ts';

import { collectionNameSchema } from './schemas';

/**
 * `query` holds the parameters of a list, as the API reads them. `listQuery` holds those of the list that a document
 * was opened from, for the way back.
 */
export type Route =
  | { collection: AdminCollectionName; id: string; listQuery?: undefined | URLSearchParams; page: 'edit' | 'show' }
  | { collection: AdminCollectionName; page: 'list'; query: URLSearchParams }
  | { collection: AdminCollectionName; page: 'new' }
  | { page: 'dashboard' };

/** The list of a collection: the whole of it without a query. */
export function listRoute(collection: AdminCollectionName, query = new URLSearchParams()): Route {
  return { collection, page: 'list', query };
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
  const collection = collectionNameSchema.safeParse(name).data;
  if (!collection || rest.length > 0) return { page: 'dashboard' };
  if (encodedId === undefined) return listRoute(collection, new URLSearchParams(search));

  const id = decodeId(encodedId);
  if (id === undefined) return { page: 'dashboard' };
  if (id === 'new') return { collection, page: 'new' };
  const page = action ?? 'show';
  if (page !== 'edit' && page !== 'show') return { page: 'dashboard' };
  return { collection, id, ...(search && { listQuery: new URLSearchParams(search) }), page };
}

function searchOf(query = new URLSearchParams()): string {
  const search = query.toString();
  return search && `?${search}`;
}

export function routeHref(route: Route): string {
  switch (route.page) {
    case 'dashboard':
      return '#/';
    case 'edit':
      return `#/${route.collection}/${encodeURIComponent(route.id)}/edit${searchOf(route.listQuery)}`;
    case 'list':
      return `#/${route.collection}${searchOf(route.query)}`;
    case 'new':
      return `#/${route.collection}/new`;
    case 'show':
      return `#/${route.collection}/${encodeURIComponent(route.id)}${searchOf(route.listQuery)}`;
  }
}

export function navigate(route: Route): void {
  window.location.hash = routeHref(route);
}
