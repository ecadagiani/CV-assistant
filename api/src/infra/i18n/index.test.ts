/** i18next loads the locales of RESOURCES_DIR (the fixtures here) for English and French. */
import i18next from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';

import initI18n from './index.ts';

beforeAll(async () => {
  await initI18n();
});

describe('initI18n', () => {
  it('preloads English and French, English by default', () => {
    expect(i18next.t('message:hello')).toBe('Hello!');
    expect(i18next.t('message:hello', { lng: 'fr' })).toBe('Bonjour !');
  });

  it('falls back to English for another language', () => {
    expect(i18next.t('message:hobbies', { lng: 'de' })).toBe('Robin enjoys fictional hiking.');
  });

  it('keeps an empty translation empty, where i18next would show its key', () => {
    i18next.addResource('en', 'message', 'emptyOnPurpose', '');

    expect(i18next.t('message:emptyOnPurpose')).toBe('');
  });

  it('loads every namespace the responses read', () => {
    expect(i18next.options.ns).toStrictEqual([
      'common',
      'message',
      'variables',
      'button',
      'timeline',
      'skills',
      'smalltalk',
    ]);
    for (const namespace of ['button', 'skills', 'smalltalk', 'timeline']) {
      expect(i18next.hasLoadedNamespace(namespace, { lng: 'fr' })).toBe(true);
    }
  });
});
