import { beforeAll, describe, expect, it } from 'vitest';

import { initI18n } from '../../../infra/i18n.ts';
import { photo } from './photo.ts';

beforeAll(async () => {
  await initI18n();
});

describe('photo', () => {
  it.each([
    ['en', 'Placeholder picture'],
    ['fr', 'Image de remplacement'],
  ])('should show the image, described in the language %s', (language, alt) => {
    const responses = photo.build({}, language);

    expect(responses).toStrictEqual([
      {
        content: {
          alt,
          height: 1,
          id: 'profile_picture',
          src: 'http://localhost:3000/images/placeholder.png',
          width: 1,
        },
        type: 'IMAGE',
      },
    ]);
  });
});
