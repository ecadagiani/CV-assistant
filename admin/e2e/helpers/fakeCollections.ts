/** The routes /api/admin/:collection, with the checks of the real API that the admin relies on. */
import type {
  AdminBulkDeleteResponse,
  AdminCollectionName,
  AdminConversation,
  AdminConversationShow,
  AdminFilterType,
  AdminListResponse,
} from '@cv-assistant/contract/admin.ts';

import type { FakeAnswer } from './fakeAnswer.ts';
import type { FakeDb } from './fakeData.ts';

import { accept, refuse } from './fakeAnswer.ts';
import { FAKE_META, fakeId } from './fakeData.ts';

type Row = Record<string, unknown>;
type CollectionRequest = { body: Row; id: string | undefined; method: string; query: URLSearchParams };

const LIST_PARAMETERS = ['direction', 'page', 'perPage', 'sortBy'];

export function answerCollectionRequest(
  db: FakeDb,
  collection: AdminCollectionName,
  { body, id, method, query }: CollectionRequest,
): FakeAnswer {
  const rows: Row[] = db[collection];
  if (id === undefined) return method === 'POST' ? create(rows, collection, body) : list(rows, collection, query);
  if (id === 'bulk-delete') {
    return accept({ deleted: remove(rows, body['ids'] as string[]) } satisfies AdminBulkDeleteResponse);
  }

  const row = rows.find(({ _id }) => _id === id);
  if (!row) return refuse(404, 'Not found');
  if (method === 'PATCH') return update(rows, row, body);
  if (method === 'DELETE') {
    remove(rows, [id]);
    return { status: 204 };
  }
  return accept(collection === 'conversations' ? withMessages(row as AdminConversation, db) : row);
}

/** One page of rows. A parameter that the collection does not declare is refused. */
function list(rows: Row[], collection: AdminCollectionName, query: URLSearchParams): FakeAnswer {
  const filters = Object.entries(FAKE_META.filters[collection]);
  const defaultSort = FAKE_META.defaultSorts[collection];

  const parameters = [...LIST_PARAMETERS, ...filters.map(([field]) => `filters.${field}`)];
  const unknownParameter = [...query.keys()].find((name) => !parameters.includes(name));
  if (unknownParameter) return refuse(400, `Unknown parameter ${unknownParameter}`);

  const by = query.get('sortBy') ?? defaultSort.by;
  const order = (query.get('direction') ?? defaultSort.direction) === 'asc' ? 1 : -1;
  const selected = rows
    .filter((row) => filters.every(([field, type]) => matches(row[field], type, query.get(`filters.${field}`))))
    .sort((a, b) => order * String(a[by]).localeCompare(String(b[by])));

  const perPage = Number(query.get('perPage') ?? 20);
  const start = (Number(query.get('page') ?? 1) - 1) * perPage;
  const items = selected.slice(start, start + perPage);
  return accept({ items, total: selected.length } satisfies AdminListResponse<Row>);
}

function matches(value: unknown, type: AdminFilterType, searched: null | string): boolean {
  if (searched === null) return true;
  return type === 'text' ? String(value).toLowerCase().includes(searched.toLowerCase()) : value === searched;
}

function create(rows: Row[], collection: AdminCollectionName, body: Row): FakeAnswer {
  if (hasKeyOfAnother(rows, body)) return refuseDuplicateKey();
  const created = { _id: fakeId(collection, rows.length), createdAt: new Date().toISOString(), ...body };
  rows.push(created);
  return accept(created, 201);
}

function update(rows: Row[], row: Row, body: Row): FakeAnswer {
  if (hasKeyOfAnother(rows, body, row)) return refuseDuplicateKey();
  return accept(Object.assign(row, body));
}

/** The keys of the settings and of the knowledge entries are unique. */
function hasKeyOfAnother(rows: Row[], { key }: Row, self?: Row): boolean {
  return key !== undefined && rows.some((row) => row !== self && row['key'] === key);
}

function refuseDuplicateKey(): FakeAnswer {
  return refuse(400, 'Duplicate key', { key: 'Already used' });
}

/** Removes the rows from the array itself, and counts them. */
function remove(rows: Row[], ids: string[]): number {
  const kept = rows.filter(({ _id }) => !ids.includes(String(_id)));
  const removedCount = rows.length - kept.length;
  rows.splice(0, rows.length, ...kept);
  return removedCount;
}

/** A conversation is shown with a summary of its messages in place of their ids. */
function withMessages(conversation: AdminConversation, db: FakeDb): AdminConversationShow {
  const messages = db.messages.filter(({ _id }) => conversation.messages?.includes(_id));
  return {
    ...conversation,
    messages: messages.map(({ _id, questionId, responseId }) => ({ _id, questionId, responseId })),
  };
}
