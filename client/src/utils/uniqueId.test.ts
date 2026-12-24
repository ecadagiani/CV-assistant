import { expect, it } from 'vitest';

import { uniqueId } from './uniqueId.ts';

it('gives ids that differ, even between two prefixes', () => {
  const ids = [uniqueId('button-'), uniqueId('button-'), uniqueId('question-')];
  expect(ids).toStrictEqual([
    expect.stringMatching(/^button-\d+$/),
    expect.stringMatching(/^button-\d+$/),
    expect.stringMatching(/^question-\d+$/),
  ]);
  expect(new Set(ids).size).toBe(3);
});
