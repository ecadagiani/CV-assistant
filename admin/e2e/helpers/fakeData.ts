/**
 * The invented documents and filters the fake API starts each test from, in the shapes of the contract.
 */
import type { AdminDocuments, AdminFilterType, AdminMeta, AdminResourceName } from '@cv-assistant/contract/admin.ts';

import { DEFAULT_SORTS } from '../../test/defaultSorts.ts';

export type FakeDb = { [Name in AdminResourceName]: AdminDocuments[Name][] };

const DAY_MS = 24 * 60 * 60 * 1000;
const FIRST_DAY = Date.parse('2026-11-01T09:00:00.000Z');

/** A MongoDB-like id: 24 hexadecimal characters, the kind of document then its number. */
export const fakeId = (kind: number, index: number) =>
  `${'0'.repeat(14)}${kind.toString(16).padStart(2, '0')}${index.toString(16).padStart(8, '0')}`;

const dayOf = (index: number) => new Date(FIRST_DAY + index * DAY_MS).toISOString();

export const MESSAGE_COUNT = 45;
/** Messages 0 to 24 are fallbacks, the others LLM answers. */
export const FALLBACK_COUNT = 25;

function messages(): FakeDb['messages'] {
  return Array.from({ length: MESSAGE_COUNT }, (_, index) => ({
    _id: fakeId(3, index),
    conversation: fakeId(2, index % 3),
    createdAt: dayOf(index),
    knowledges: index < FALLBACK_COUNT ? [] : [fakeId(4, 0), fakeId(4, 1)],
    questionId: 'Q_UNKNOWN',
    responseId: index < FALLBACK_COUNT ? 'R_FALLBACK' : 'R_LLM',
    toolCalls: index < FALLBACK_COUNT ? [] : [{ input: { query: 'A sample search' }, name: 'search_knowledge' }],
    updatedAt: dayOf(index),
    userMessage: { content: { text: `Sample question number ${String(index)}` }, type: 'DEFAULT' },
  }));
}

/** A new database for each test: every collection the journeys read or write. */
export function seedDb(): FakeDb {
  const allMessages = messages();
  return {
    bans: ['10.0.0.1', '10.0.0.2', 'ZZ'].map((value, index) => ({
      _id: fakeId(7, index),
      active: true,
      createdAt: dayOf(index),
      reason: 'Sample reason',
      type: value === 'ZZ' ? 'COUNTRY' : 'IP',
      value,
    })),
    conversations: [0, 1, 2].map((index) => ({
      _id: fakeId(2, index),
      createdAt: dayOf(index),
      language: 'en',
      messages: allMessages.filter((message) => message.conversation === fakeId(2, index)).map(({ _id }) => _id),
      origin: 'sample-origin',
      updatedAt: dayOf(index),
      user: fakeId(1, 0),
    })),
    knowledges: [],
    'llm-limiters': [],
    messages: allMessages,
    'semantic-caches': [
      {
        _id: fakeId(5, 0),
        question: 'A sample cached question',
        responses: [
          {
            language: 'en',
            response: 'A sample cached answer',
            searchedKnowledges: [fakeId(4, 0)],
            toolCalls: [{ input: { categories: ['sample'] }, name: 'show_timeline' }],
          },
        ],
      },
    ],
    settings: [
      { _id: fakeId(8, 0), description: 'A sample limit', key: 'SAMPLE_LIMIT', value: 5 },
      { _id: fakeId(8, 1), description: 'Another sample limit', key: 'OTHER_LIMIT', value: 10 },
    ],
    users: [{ _id: fakeId(1, 0), conversations: [0, 1, 2].map((index) => fakeId(2, index)), createdAt: dayOf(0) }],
  };
}

const NO_FILTER: Record<string, AdminFilterType> = {};

/** GET /api/admin/meta: the filters the journeys use, none elsewhere. */
export const FAKE_META: AdminMeta = {
  defaultSorts: DEFAULT_SORTS,
  filters: {
    bans: { type: { enum: ['COUNTRY', 'IP', 'IP_REGEX'] }, value: 'text' },
    conversations: NO_FILTER,
    knowledges: NO_FILTER,
    'llm-limiters': NO_FILTER,
    messages: { responseId: { enum: ['R_FALLBACK', 'R_LLM'] }, 'userMessage.content.text': 'text' },
    'semantic-caches': NO_FILTER,
    settings: { key: 'text' },
    users: NO_FILTER,
  },
  frontUrl: 'http://localhost:3000',
};
