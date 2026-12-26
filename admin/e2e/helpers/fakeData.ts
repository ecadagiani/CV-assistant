/** The database and the filters of the fake API, in the shapes of the contract. */
import type { AdminCollectionName, AdminDocuments, AdminFilterType, AdminMeta } from '@cv-assistant/contract/admin.ts';

import { DEFAULT_SORTS } from '../../test/defaultSorts.ts';

export type FakeDb = { [Name in AdminCollectionName]: AdminDocuments[Name][] };

/** A MongoDB-like id: 16 characters for the collection, then 8 for the number of the document. */
export function fakeId(collection: AdminCollectionName, index: number): string {
  const collectionDigit = String(Object.keys(DEFAULT_SORTS).indexOf(collection));
  return collectionDigit.repeat(16) + String(index).padStart(8, '0');
}

/** Every collection, without a document: each test adds those that it needs. */
export function emptyDb(): FakeDb {
  return {
    bans: [],
    conversations: [],
    knowledges: [],
    'llm-limiters': [],
    messages: [],
    'semantic-caches': [],
    settings: [],
    users: [],
  };
}

const NO_FILTER: Record<string, AdminFilterType> = {};

/** Only the filters that the tests use. */
export const FAKE_META: AdminMeta = {
  defaultSorts: DEFAULT_SORTS,
  filters: {
    bans: { type: { enum: ['COUNTRY', 'IP', 'IP_REGEX'] }, value: 'text' },
    conversations: NO_FILTER,
    knowledges: NO_FILTER,
    'llm-limiters': NO_FILTER,
    messages: { responseId: { enum: ['R_FALLBACK', 'R_LLM'] } },
    'semantic-caches': NO_FILTER,
    settings: { key: 'text' },
    users: NO_FILTER,
  },
  frontUrl: 'http://localhost:3000',
};
