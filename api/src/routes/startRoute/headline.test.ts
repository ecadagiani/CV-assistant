import i18next from 'i18next';
import { beforeEach, describe, expect, it } from 'vitest';

import { initI18n } from '../../infra/i18n.ts';
import { getHeadline } from './headline.ts';

beforeEach(async () => {
  await initI18n();
});

describe('getHeadline', () => {
  it('should give the text of the resources in both languages', () => {
    expect(getHeadline()).toStrictEqual({
      en: 'Fictional developer\nAvailable for fictional missions',
      fr: 'Développeur fictif\nDisponible pour des missions fictives',
    });
  });

  it.each([
    ['both texts are missing', undefined, undefined],
    ['both texts are empty', '', ''],
    ['the English text is missing', undefined, 'Développeur fictif'],
    ['the French text is empty', 'Fictional developer', ''],
  ])('should give nothing when %s', (_case, en, fr) => {
    i18next.addResources('en', 'message', { headline: en });
    i18next.addResources('fr', 'message', { headline: fr });

    expect(getHeadline()).toBeUndefined();
  });

  it('should give the English text for both languages when the French one is missing', () => {
    i18next.addResources('en', 'message', { headline: 'Fictional developer' });
    i18next.addResources('fr', 'message', { headline: undefined });

    expect(getHeadline()).toStrictEqual({ en: 'Fictional developer', fr: 'Fictional developer' });
  });
});
