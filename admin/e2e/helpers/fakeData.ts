/** The invented documents and filters that each test starts from, in the shapes of the contract. */
import type { AdminDocuments, AdminFilterType, AdminMeta, AdminResourceName } from '@cv-assistant/contract/admin.ts';

import { DEFAULT_SORTS } from '../../test/defaultSorts.ts';

export type FakeDb = { [Name in AdminResourceName]: AdminDocuments[Name][] };

const DAY_MS = 24 * 60 * 60 * 1000;
const FIRST_DAY = Date.parse('2026-11-01T09:00:00.000Z');

export const MESSAGE_COUNT = 45;
/** The oldest messages are fallbacks, the others are answers of the LLM. */
export const FALLBACK_COUNT = 25;

/** A MongoDB-like id: 16 characters for the collection, then 8 for the number of the document. */
export function fakeId(resource: AdminResourceName, index: number): string {
  const collection = Object.keys(DEFAULT_SORTS).indexOf(resource);
  return String(collection).repeat(16) + String(index).padStart(8, '0');
}

/** One document a day: a higher index is a newer document. */
function dayOf(index: number): string {
  return new Date(FIRST_DAY + index * DAY_MS).toISOString();
}

/** Every collection that the tests read or write, new for each test. */
export function seedDb(): FakeDb {
  const messages = seedMessages();
  return {
    bans: seedBans(),
    conversations: [0, 1, 2].map((index) => ({
      _id: fakeId('conversations', index),
      createdAt: dayOf(index),
      language: 'en',
      messages: messages
        .filter(({ conversation }) => conversation === fakeId('conversations', index))
        .map(({ _id }) => _id),
      origin: 'sample-origin',
      updatedAt: dayOf(index),
      user: fakeId('users', 0),
    })),
    knowledges: [],
    'llm-limiters': [],
    messages,
    'semantic-caches': [
      {
        _id: fakeId('semantic-caches', 0),
        question: 'A sample cached question',
        responses: [
          {
            language: 'en',
            response: 'A sample cached answer',
            searchedKnowledges: [fakeId('knowledges', 0)],
            toolCalls: [{ input: { categories: ['sample'] }, name: 'show_timeline' }],
          },
        ],
      },
    ],
    settings: [
      { _id: fakeId('settings', 0), description: 'A sample limit', key: 'SAMPLE_LIMIT', value: 5 },
      { _id: fakeId('settings', 1), description: 'Another sample limit', key: 'OTHER_LIMIT', value: 10 },
    ],
    users: [],
  };
}

function seedBans(): FakeDb['bans'] {
  const bans = [
    { type: 'IP', value: '10.0.0.1' },
    { type: 'IP', value: '10.0.0.2' },
    { type: 'COUNTRY', value: 'ZZ' },
  ] as const;
  return bans.map((ban, index) => ({
    _id: fakeId('bans', index),
    active: true,
    createdAt: dayOf(index),
    reason: 'Sample reason',
    ...ban,
  }));
}

/** The messages go to the three conversations in turn. */
function seedMessages(): FakeDb['messages'] {
  return Array.from({ length: MESSAGE_COUNT }, (_, index) => {
    const isFallback = index < FALLBACK_COUNT;
    return {
      _id: fakeId('messages', index),
      conversation: fakeId('conversations', index % 3),
      createdAt: dayOf(index),
      knowledges: isFallback ? [] : [fakeId('knowledges', 0), fakeId('knowledges', 1)],
      questionId: 'Q_UNKNOWN',
      responseId: isFallback ? 'R_FALLBACK' : 'R_LLM',
      toolCalls: isFallback ? [] : [{ input: { query: 'A sample search' }, name: 'search_knowledge' }],
      updatedAt: dayOf(index),
      userMessage: { content: { text: `Sample question number ${String(index)}` }, type: 'DEFAULT' },
    };
  });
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
