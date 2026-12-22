import { beforeAll, describe, expect, it } from 'vitest';

import { RESPONSE_TYPE } from '../../../../constants.ts';
import initI18n from '../../../../infra/i18n/index.ts';
import { photo } from './index.ts';

beforeAll(async () => {
  await initI18n();
});

describe('photo', () => {
  it.each([
    ['en', 'Placeholder picture'],
    ['fr', 'Image de remplacement'],
  ])('shows the image with its URL and its alt text in %s', (language, alt) => {
    expect(photo.build({}, language)).toStrictEqual([
      {
        content: {
          alt,
          height: 1,
          id: 'profile_picture',
          src: 'http://localhost:3000/images/placeholder.png',
          width: 1,
        },
        type: RESPONSE_TYPE.IMAGE,
      },
    ]);
  });
});
