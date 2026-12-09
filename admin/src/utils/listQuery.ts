/**
 * The state of a list as the parameters of GET /api/admin/:resource: `page`, `perPage`, `sortBy`, `direction`,
 * `filters.<path>`, and `filters.<path>.from` and `.to` for a date. The hash holds them as they are, defaults left
 * out. Every function returns new parameters and leaves the given ones untouched.
 */
export const DEFAULT_PER_PAGE = 20;
export const FILTER_PREFIX = 'filters.';

export type SortDirection = 'asc' | 'desc';
export type ListSort = { by: string; direction: SortDirection };

const OBJECT_ID = /^[a-f\d]{24}$/i;

/** Whether an `id` filter holds a MongoDB id: the API refuses anything else. */
export const isObjectId = (value: string) => OBJECT_ID.test(value);

export function readPage(query: URLSearchParams): number {
  const page = Number(query.get('page'));
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

export function readPerPage(query: URLSearchParams): number {
  const perPage = Number(query.get('perPage'));
  return Number.isInteger(perPage) && perPage >= 1 ? perPage : DEFAULT_PER_PAGE;
}

/** The sort of the list: the one the hash asks, else the default sort of its resource, which the API applies. */
export function readSort(query: URLSearchParams, defaultSort: ListSort): ListSort {
  const by = query.get('sortBy');
  if (!by) return defaultSort;
  return { by, direction: query.get('direction') === 'asc' ? 'asc' : 'desc' };
}

/** Each `filters.` parameter, keyed by what follows the prefix: `type`, `createdAt.from`. */
export function readFilterValues(query: URLSearchParams): Record<string, string> {
  const values: Record<string, string> = {};
  query.forEach((value, key) => {
    if (key.startsWith(FILTER_PREFIX) && value !== '') values[key.slice(FILTER_PREFIX.length)] = value;
  });
  return values;
}

export function withPage(query: URLSearchParams, page: number): URLSearchParams {
  const next = new URLSearchParams(query);
  if (page > 1) next.set('page', String(page));
  else next.delete('page');
  return next;
}

/**
 * Sorts by a path, descending first, then flips the direction at each new click on the sorted path, the default
 * sort included: its header shows its direction, so the first click flips it.
 */
export function withSort(query: URLSearchParams, by: string, defaultSort: ListSort): URLSearchParams {
  const current = readSort(query, defaultSort);
  const next = withPage(query, 1);
  next.set('sortBy', by);
  next.set('direction', current.by === by && current.direction === 'desc' ? 'asc' : 'desc');
  return next;
}

/** Replaces every filter with the non-empty values, back to the first page; the sort stays. */
export function withFilters(query: URLSearchParams, values: Record<string, string>): URLSearchParams {
  const next = withPage(query, 1);
  [...next.keys()]
    .filter((key) => key.startsWith(FILTER_PREFIX))
    .forEach((key) => {
      next.delete(key);
    });
  Object.entries(values)
    .filter(([, value]) => value.trim() !== '')
    .forEach(([key, value]) => {
      next.set(`${FILTER_PREFIX}${key}`, value.trim());
    });
  return next;
}

/**
 * The path of the API call for a list: the hash parameters, with a valid page and page size, the default size
 * added when the hash leaves it out. Any other parameter goes as it is: the API refuses an unknown one.
 */
export function listApiPath(resource: string, query: URLSearchParams): string {
  const params = withPage(query, readPage(query));
  params.set('perPage', String(readPerPage(query)));
  return `/${resource}?${params.toString()}`;
}
