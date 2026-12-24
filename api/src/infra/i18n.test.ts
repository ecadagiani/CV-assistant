/** With the texts of resources.fixtures. */
import i18next from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';

import { initI18n } from './i18n.ts';

beforeAll(async () => {
  await initI18n();
});

describe('initI18n', () => {
  it('should translate to English when no language is asked for', () => {
    expect(i18next.t('message:hello')).toBe('Hello!');
  });

  it.each([
    ['button:hobbies', 'Loisirs'],
    ['message:hello', 'Bonjour !'],
    ['skills:python_tooltip', 'Utilisé pour des scripts'],
    ['timeline:acme_robotics_summary', 'Robots fictifs.'],
    ['variables:living_place', 'une ville fictive'],
  ])('should translate %s when French is asked for', (key, text) => {
    expect(i18next.t(key, { lng: 'fr' })).toBe(text);
  });

  it('should answer in English when the language is not one of the site', () => {
    expect(i18next.t('message:hello', { lng: 'de' })).toBe('Hello!');
  });

  it('should show nothing when the text is empty', () => {
    i18next.addResource('en', 'message', 'emptyOnPurpose', '');

    expect(i18next.t('message:emptyOnPurpose')).toBe('');
  });
});
