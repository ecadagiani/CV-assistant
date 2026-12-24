import { describe, expect, it } from 'vitest';

import { getEventKind } from './eventKind.ts';

describe('getEventKind', () => {
  it.each([
    [['school'], 'study'],
    [['school', 'reward'], 'study'],
    [['school', 'company'], 'work'],
    [['project', 'school'], 'work'],
    [['company'], 'work'],
    [['reward', 'freelance'], 'work'],
    [[], 'work'],
  ])('reads %j as %s', (categories, kind) => {
    expect(getEventKind(categories)).toBe(kind);
  });
});
