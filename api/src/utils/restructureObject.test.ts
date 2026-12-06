import { describe, expect, it } from 'vitest';

import restructureObject from './restructureObject.js';

describe('restructureObject', () => {
  it('turns dotted keys into nested objects, and numeric parts into arrays', () => {
    expect(
      restructureObject({
        'buttons.0.text.en': 'Hello',
        'buttons.0.text.fr': 'Bonjour',
        'buttons.1.payload': 'P',
        'input.type': 'default',
        language: 'en',
      }),
    ).toStrictEqual({
      buttons: [{ text: { en: 'Hello', fr: 'Bonjour' } }, { payload: 'P' }],
      input: { type: 'default' },
      language: 'en',
    });
  });
});
