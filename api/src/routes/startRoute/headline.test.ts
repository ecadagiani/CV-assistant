import { beforeAll, describe, expect, it } from 'vitest';

import { withHeadline } from '../../../test/helpers/headline.ts';
import initI18n from '../../infra/i18n/index.ts';
import { getHeadline } from './headline.ts';

beforeAll(async () => {
  await initI18n();
});

describe('getHeadline', () => {
  it('gives the text of the resources in both languages, with its lines', () => {
    expect(getHeadline()).toStrictEqual({
      en: 'Fictional developer\nAvailable for fictional missions',
      fr: 'Développeur fictif\nDisponible pour des missions fictives',
    });
  });

  it.each([
    ['no key', {}],
    ['empty texts', { en: '', fr: '' }],
    ['no English text', { fr: 'Développeur fictif' }],
    ['an empty French text', { en: 'Fictional developer', fr: '' }],
  ])('gives nothing when the resources have %s', async (_case, headline) => {
    expect(await withHeadline(headline, getHeadline)).toBeUndefined();
  });

  it('shows the English text to a French visitor when the French one is missing, as every other text', async () => {
    expect(await withHeadline({ en: 'Fictional developer' }, getHeadline)).toStrictEqual({
      en: 'Fictional developer',
      fr: 'Fictional developer',
    });
  });
});
