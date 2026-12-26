import { describe, expect, it } from 'vitest';

import { addReasoningPieces } from './reasoning.ts';

type Details = Parameters<typeof addReasoningPieces>[0];

describe('addReasoningPieces', () => {
  it('should join the pieces of a block, which its signature ends', () => {
    const details: Details = [];

    addReasoningPieces(details, [
      { format: null, index: 0, text: 'Fi', type: 'reasoning.text' },
      { index: 0, text: 'rst.', type: 'reasoning.text' },
      { format: 'anthropic-claude-v1', index: 0, signature: 'one', type: 'reasoning.text' },
      { index: 0, text: 'Second.', type: 'reasoning.text' },
      { index: 0, signature: 'two', type: 'reasoning.text' },
    ]);

    expect(details).toStrictEqual([
      { format: 'anthropic-claude-v1', index: 0, signature: 'one', text: 'First.', type: 'reasoning.text' },
      { index: 0, signature: 'two', text: 'Second.', type: 'reasoning.text' },
    ]);
  });

  it('should start another block when the id changes', () => {
    const details: Details = [];

    addReasoningPieces(details, [
      { text: 'Fi', type: 'reasoning.text' },
      { id: 'one', text: 'rst.', type: 'reasoning.text' },
      { id: 'two', text: 'Second.', type: 'reasoning.text' },
    ]);

    expect(details).toStrictEqual([
      { id: 'one', text: 'First.', type: 'reasoning.text' },
      { id: 'two', text: 'Second.', type: 'reasoning.text' },
    ]);
  });

  it('should join the pieces of a summary, and start another one when the id changes', () => {
    const details: Details = [];

    addReasoningPieces(details, [
      { summary: 'In ', type: 'reasoning.summary' },
      { id: 'one', summary: 'short.', type: 'reasoning.summary' },
      { id: 'two', summary: 'Shorter.', type: 'reasoning.summary' },
    ]);

    expect(details).toStrictEqual([
      { id: 'one', summary: 'In short.', type: 'reasoning.summary' },
      { id: 'two', summary: 'Shorter.', type: 'reasoning.summary' },
    ]);
  });

  it('should keep each encrypted block as it is', () => {
    const details: Details = [];

    addReasoningPieces(details, [
      { data: 'secret 1', type: 'reasoning.encrypted' },
      { data: 'secret 2', type: 'reasoning.encrypted' },
    ]);

    expect(details).toStrictEqual([
      { data: 'secret 1', type: 'reasoning.encrypted' },
      { data: 'secret 2', type: 'reasoning.encrypted' },
    ]);
  });
});
