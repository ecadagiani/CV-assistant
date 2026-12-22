import { describe, expect, it } from 'vitest';

import { RESPONSE_TYPE } from '../../../../constants.ts';
import { joke } from './index.ts';

describe('joke', () => {
  it('shows the image alone, without the text that goes before it', () => {
    expect(joke.build({ joke: 'placeholder_joke' }, 'en')).toMatchObject([
      { content: { id: 'placeholder_joke' }, noScroll: true, type: RESPONSE_TYPE.IMAGE },
    ]);
  });
});
