/**
 * The state of a list, as the parameters that the API reads: `page`, `perPage`, `sortBy`, `direction`, and
 * `filters.<path>`, or `filters.<path>.from` and `.to` for a date. The hash of the URL holds the same ones.
 */
import type { AdminSort } from '@cv-assistant/contract/admin.ts';

const DEFAULT_PER_PAGE = 20;
const FILTER_PREFIX = 'filters.';
const OBJECT_ID = /^[a-f\d]{24}$/i;

/** Whether a text is an id of MongoDB. */
export const isObjectId = (text: string): boolean => OBJECT_ID.test(text);

function readCount(query: URLSearchParams, name: string, defaultCount: number): number {
  const count = Number(query.get(name));
  return Number.isInteger(count) && count >= 1 ? count : defaultCount;
}

const readPerPage = (query: URLSearchParams): number => readCount(query, 'perPage', DEFAULT_PER_PAGE);

export const readPage = (query: URLSearchParams): number => readCount(query, 'page', 1);

/** The number of pages of a list, at least one. */
export function countPages(total: number, query: URLSearchParams): number {
  return Math.max(1, Math.ceil(total / readPerPage(query)));
}

/** The sort that a query asks for, else the one that the API applies. */
export function readSort(query: URLSearchParams, defaultSort: AdminSort): AdminSort {
  const by = query.get('sortBy');
  if (!by) return defaultSort;
  return { by, direction: query.get('direction') === 'asc' ? 'asc' : 'desc' };
}

/** The filters of a query, by what follows the prefix: `type`, `createdAt.from`. */
export function readFilters(query: URLSearchParams): Record<string, string> {
  return Object.fromEntries(
    [...query]
      .filter(([name, value]) => name.startsWith(FILTER_PREFIX) && value !== '')
      .map(([name, value]) => [name.slice(FILTER_PREFIX.length), value]),
  );
}

export const countFilters = (query: URLSearchParams): number => Object.keys(readFilters(query)).length;

export function withPage(query: URLSearchParams, page: number): URLSearchParams {
  const next = new URLSearchParams(query);
  if (page > 1) next.set('page', String(page));
  else next.delete('page');
  return next;
}

/** Sorts by another path, the last first, or reverses the current sort. Goes back to the first page. */
export function withSort(query: URLSearchParams, by: string, defaultSort: AdminSort): URLSearchParams {
  const current = readSort(query, defaultSort);
  const next = withPage(query, 1);
  next.set('sortBy', by);
  next.set('direction', current.by === by && current.direction === 'desc' ? 'asc' : 'desc');
  return next;
}

/** Replaces the filters, the empty ones left out. Goes back to the first page. */
export function withFilters(query: URLSearchParams, filters: Record<string, string>): URLSearchParams {
  const kept = [...withPage(query, 1)].filter(([name]) => !name.startsWith(FILTER_PREFIX));
  const added = Object.entries(filters)
    .map(([path, value]) => [`${FILTER_PREFIX}${path}`, value.trim()])
    .filter(([, value]) => value !== '');
  return new URLSearchParams([...kept, ...added]);
}

/** The path of a list in the API. A page or a size that is not a count is replaced: the API refuses it. */
export function listPath(collection: string, query: URLSearchParams): string {
  const parameters = withPage(query, readPage(query));
  parameters.set('perPage', String(readPerPage(query)));
  return `/${collection}?${parameters.toString()}`;
}
