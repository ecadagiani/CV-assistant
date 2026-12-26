import { describe, expect, it } from 'vitest';

import { joke } from './joke.ts';

describe('joke', () => {
  it('should show the image of the joke', () => {
    const responses = joke.build({ joke: 'placeholder_joke' }, 'en');

    expect(responses).toStrictEqual([
      {
        content: {
          alt: 'A placeholder image standing in for a programming joke',
          height: 1,
          id: 'placeholder_joke',
          src: 'http://localhost:3000/images/placeholder.png',
          width: 1,
        },
        type: 'IMAGE',
      },
    ]);
  });
});
