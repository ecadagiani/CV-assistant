import { describe, expect, it } from 'vitest';

import { localize } from './localize';

describe('localize', () => {
  it.each([
    ['fr', 'Compétences'],
    ['en', 'Skills'],
  ] as const)('should give the text in %s when it comes in both languages', (language, expected) => {
    expect(localize({ en: 'Skills', fr: 'Compétences' }, language)).toBe(expected);
  });

  it('should give the text as it is when it comes in one language', () => {
    expect(localize('Compétences', 'en')).toBe('Compétences');
  });
});
