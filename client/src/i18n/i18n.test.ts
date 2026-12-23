import { describe, expect, it } from 'vitest';

import en from './en/index.ts';
import fr from './fr/index.ts';

describe('the texts of the page', () => {
  it('lose none when the files of a language are merged: no key is in two of them', () => {
    const files = import.meta.glob<Record<string, string>>(['./en/*.ts', '!./en/{index,userMessage}.ts'], {
      eager: true,
      import: 'default',
    });
    const keys = Object.values(files).flatMap((texts) => Object.keys(texts));

    expect(new Set(keys).size).toBe(keys.length);
    expect(Object.keys(en.common).toSorted()).toStrictEqual(keys.toSorted());
  });

  it('keep the French marks with their word', () => {
    expect(fr.common['Read only: nothing is sent']).toBe('Lecture seule\u00A0: rien n’est envoyé.');
  });
});
