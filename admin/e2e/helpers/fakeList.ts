/**
 * GET /api/admin/:resource for the fake API: paging, sort and the `text` and `enum` filters, with the strict
 * parameters of the real API (api/src/controllers/adminController/requestSchemas/listQuery.ts).
 */
import type { AdminFilterType, AdminListResponse, AdminSort, AdminWriteError } from '@cv-assistant/contract/admin.ts';

type Row = Record<string, unknown>;

const LIST_PARAMS = new Set(['direction', 'page', 'perPage', 'sortBy']);
const FILTER_PREFIX = 'filters.';

const readPath = (row: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((value, key) => (value as Row | undefined)?.[key], row);

const asText = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');

function matches(row: Row, path: string, type: AdminFilterType, value: string): boolean {
  const field = asText(readPath(row, path));
  return type === 'text' ? field.toLowerCase().includes(value.toLowerCase()) : field === value;
}

/** One page of rows, or a 400 for a parameter the resource does not declare, as the real API does. */
export function listPage(
  rows: readonly Row[],
  query: URLSearchParams,
  filters: Record<string, AdminFilterType>,
  defaultSort: AdminSort,
): { body: AdminListResponse<Row> | AdminWriteError; status: number } {
  let selected = [...rows];
  for (const [key, value] of query) {
    const path = key.slice(FILTER_PREFIX.length);
    const type = key.startsWith(FILTER_PREFIX) ? filters[path] : undefined;
    if (type) selected = selected.filter((row) => matches(row, path, type, value));
    else if (!LIST_PARAMS.has(key)) return { body: { error: `Unknown parameter ${key}` }, status: 400 };
  }
  const by = query.get('sortBy') ?? defaultSort.by;
  const order = (query.get('direction') ?? defaultSort.direction) === 'asc' ? 1 : -1;
  selected.sort((a, b) => order * asText(readPath(a, by)).localeCompare(asText(readPath(b, by))));
  const perPage = Number(query.get('perPage') ?? 20);
  const page = Number(query.get('page') ?? 1);
  return { body: { items: selected.slice((page - 1) * perPage, page * perPage), total: selected.length }, status: 200 };
}
