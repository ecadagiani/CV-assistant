import { describe, expect, it } from 'vitest';

import { addReasoningPieces } from './reasoning.ts';

type Details = Parameters<typeof addReasoningPieces>[0];

describe('addReasoningPieces', () => {
  it.each<[string, Details, Details]>([
    [
      'two signed blocks',
      [
        { format: null, index: 0, text: 'Fi', type: 'reasoning.text' },
        { index: 0, text: 'rst.', type: 'reasoning.text' },
        { format: 'anthropic-claude-v1', index: 0, signature: 'one', type: 'reasoning.text' },
        { index: 0, text: 'Second.', type: 'reasoning.text' },
        { index: 0, signature: 'two', type: 'reasoning.text' },
      ],
      [
        { format: 'anthropic-claude-v1', index: 0, signature: 'one', text: 'First.', type: 'reasoning.text' },
        { index: 0, signature: 'two', text: 'Second.', type: 'reasoning.text' },
      ],
    ],
    [
      'blocks told apart by their id',
      [
        { text: 'Fi', type: 'reasoning.text' },
        { id: 'one', text: 'rst.', type: 'reasoning.text' },
        { id: 'two', text: 'Second.', type: 'reasoning.text' },
        { id: 'three', summary: 'In ', type: 'reasoning.summary' },
        { id: 'three', summary: 'short.', type: 'reasoning.summary' },
        { id: 'four', summary: 'Shorter.', type: 'reasoning.summary' },
      ],
      [
        { id: 'one', text: 'First.', type: 'reasoning.text' },
        { id: 'two', text: 'Second.', type: 'reasoning.text' },
        { id: 'three', summary: 'In short.', type: 'reasoning.summary' },
        { id: 'four', summary: 'Shorter.', type: 'reasoning.summary' },
      ],
    ],
    [
      'a summary, then encrypted blocks',
      [
        { summary: 'In ', type: 'reasoning.summary' },
        { summary: 'short.', type: 'reasoning.summary' },
        { data: 'secret 1', type: 'reasoning.encrypted' },
        { data: 'secret 2', type: 'reasoning.encrypted' },
      ],
      [
        { summary: 'In short.', type: 'reasoning.summary' },
        { data: 'secret 1', type: 'reasoning.encrypted' },
        { data: 'secret 2', type: 'reasoning.encrypted' },
      ],
    ],
  ])('makes one entry of the pieces of a block: %s', (_case, pieces, expected) => {
    const details: Details = [];

    // one chunk per piece, as they are streamed
    for (const piece of pieces) addReasoningPieces(details, [piece]);

    expect(details).toStrictEqual(expected);
  });
});
