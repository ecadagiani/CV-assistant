import { describe, expect, it } from 'vitest';

import en from './en/index.ts';
import fr from './fr/index.ts';

describe('the texts of the page', () => {
  it('lose none when the files of a language are merged: no key is in two of them', () => {
    const files = import.meta.glob<Record<string, string>>(['./en/*.ts', '!./en/index.ts'], {
      eager: true,
      import: 'default',
    });
    const keys = Object.values(files).flatMap((texts) => Object.keys(texts));

    expect(new Set(keys).size).toBe(keys.length);
    expect(Object.keys(en).toSorted()).toStrictEqual(keys.toSorted());
  });

  it('are all read by the code', () => {
    const files = import.meta.glob<string>(['../**/*.{ts,tsx}', '!./**', '!../**/*.test.{ts,tsx}'], {
      eager: true,
      import: 'default',
      query: '?raw',
    });
    const code = Object.values(files).join('\n');
    const unread = Object.keys(en).filter((key) => !code.includes(`'${key.replace(/_(one|other)$/, '')}'`));

    expect(unread).toStrictEqual([]);
  });

  it('keep the French marks with their word', () => {
    expect(fr['Read only: nothing is sent']).toBe('Lecture seule\u00A0: rien n’est envoyé.');
  });
});
