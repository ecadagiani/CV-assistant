import { describe, expect, it } from 'vitest';

import { getDescriptor } from 'src/collections';

import { documentTitle } from './documentTitle';

const ID = '64b7f0c2a1b2c3d4e5f60718';

describe('documentTitle', () => {
  it.each([
    ['settings', { _id: ID, key: 'SAMPLE_LIMIT' }, 'SAMPLE_LIMIT'],
    ['knowledges', { _id: ID, key: 'sample-topic' }, 'sample-topic'],
    ['bans', { _id: ID, type: 'IP_REGEX', value: '^10\\.' }, 'IP regex ^10\\.'],
    [
      'semantic-caches',
      { _id: ID, question: 'What  is the sample\nquestion of this cache, asked by a visitor of the chat?' },
      'What is the sample question of this cache, asked by a…',
    ],
    ['users', { _id: ID }, 'User …e5f60718'],
    ['llm-limiters', { _id: ID }, 'LLM limiter …e5f60718'],
    // an empty title, and a ban without a value
    ['settings', { _id: ID, key: ' ' }, 'Setting …e5f60718'],
    ['bans', { _id: ID, type: 'IP' }, 'Ban …e5f60718'],
  ] as const)('should name a document of the %s %j', (collection, doc, title) => {
    expect(documentTitle(getDescriptor(collection), ID, doc)).toBe(title);
  });

  it('should name a document by the end of its id while it loads', () => {
    expect(documentTitle(getDescriptor('settings'), ID)).toBe('Setting …e5f60718');
  });
});
