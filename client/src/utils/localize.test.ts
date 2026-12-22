import { describe, expect, it } from 'vitest';

import { localize } from './localize.ts';

describe('localize', () => {
  it.each([
    ['fr', 'Compétences'],
    ['en', 'Skills'],
    ['de', 'Skills'],
  ])('reads a text in both languages in the one of the page, %s, and English without it', (language, expected) => {
    expect(localize({ en: 'Skills', fr: 'Compétences' }, language)).toBe(expected);
  });

  it('gives a text in one language as it is', () => {
    expect(localize('Compétences', 'en')).toBe('Compétences');
  });
});
