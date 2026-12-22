import { describe, expect, it } from 'vitest';

import { RESPONSE_TYPE } from '../../../../constants.ts';
import { joke } from './index.ts';

describe('joke', () => {
  it('shows the image named by its id, with its URL', () => {
    expect(joke.build({ joke: 'placeholder_joke' }, 'en')).toMatchObject([
      {
        content: { id: 'placeholder_joke', src: 'http://localhost:3000/images/placeholder.png' },
        noScroll: true,
        type: RESPONSE_TYPE.IMAGE,
      },
    ]);
  });
});
