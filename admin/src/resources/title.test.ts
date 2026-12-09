import { describe, expect, it } from 'vitest';

import { getDescriptor } from './index.ts';
import { documentTitle } from './title.ts';

const ID = '64b7f0c2a1b2c3d4e5f60718';

describe('documentTitle', () => {
  it.each([
    ['settings', { _id: ID, key: 'SAMPLE_LIMIT' }, 'SAMPLE_LIMIT'],
    ['knowledges', { _id: ID, key: 'sample-topic', text: 'A text' }, 'sample-topic'],
    ['bans', { _id: ID, type: 'IP_REGEX', value: '^10\\.' }, 'IP regex ^10\\.'],
    [
      'semantic-caches',
      { _id: ID, question: 'What  is the sample\nquestion of this cache, asked by a visitor of the chat?' },
      'What is the sample question of this cache, asked by a…',
    ],
    ['users', { _id: ID }, 'User …e5f60718'],
    ['llm-limiters', { _id: ID }, 'LLM limiter …e5f60718'],
  ] as const)('names a document of %s', (resource, doc, title) => {
    expect(documentTitle(getDescriptor(resource), ID, doc)).toBe(title);
  });

  it('names a document by its singular and the end of its id while it loads, or without a name', () => {
    expect(documentTitle(getDescriptor('settings'), ID)).toBe('Setting …e5f60718');
    expect(documentTitle(getDescriptor('settings'), ID, { _id: ID, key: ' ' })).toBe('Setting …e5f60718');
    expect(documentTitle(getDescriptor('bans'), ID, { _id: ID, type: 'IP' })).toBe('Ban …e5f60718');
  });
});
