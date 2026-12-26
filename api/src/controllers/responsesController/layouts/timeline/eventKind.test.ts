import { describe, expect, it } from 'vitest';

import { getEventKind } from './eventKind.ts';

describe('getEventKind', () => {
  it.each([
    ['study', ['school']],
    ['study', ['school', 'reward']],
    ['work', ['school', 'company']],
    ['work', ['project', 'school']],
    ['work', ['company']],
    ['work', ['reward', 'freelance']],
    ['work', []],
  ])('should give %s for the categories %j', (kind, categories) => {
    expect(getEventKind(categories)).toBe(kind);
  });
});
