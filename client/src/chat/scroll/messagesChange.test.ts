import { describe, expect, it } from 'vitest';

import { readMessagesChange } from './messagesChange';

describe('readMessagesChange', () => {
  it('should scroll smoothly when an answer comes', () => {
    const question = { id: 'question', isOwn: true };

    const change = readMessagesChange([question], [question, { id: 'answer', isOwn: false }]);

    expect(change).toStrictEqual({ behavior: 'auto', hasNewAnswer: true, isAsked: false });
  });

  it('should scroll at once when the answer grows', () => {
    const question = { id: 'question', isOwn: true };

    const change = readMessagesChange(
      [question, { id: 'answer', isOwn: false }],
      [question, { id: 'answer', isOwn: false }],
    );

    expect(change).toStrictEqual({ behavior: 'instant', hasNewAnswer: true, isAsked: false });
  });

  it('should show the question wherever the visitor is when they ask it', () => {
    const greeting = { id: 'greeting', isOwn: false };

    const change = readMessagesChange([greeting], [greeting, { id: 'question', isOwn: true }]);

    expect(change).toStrictEqual({ behavior: 'auto', hasNewAnswer: false, isAsked: true });
  });

  it('should find nothing new when the question takes the language of its answer', () => {
    const change = readMessagesChange([{ id: 'question', isOwn: true }], [{ id: 'question', isOwn: true }]);

    expect(change).toStrictEqual({ behavior: 'instant', hasNewAnswer: false, isAsked: false });
  });

  it('should find nothing new when only a message above the answer changes', () => {
    const answer = { id: 'answer', isOwn: false };

    const change = readMessagesChange(
      [{ id: 'question', isOwn: true }, answer],
      [{ id: 'question', isOwn: true }, answer],
    );

    expect(change).toStrictEqual({ behavior: 'instant', hasNewAnswer: false, isAsked: false });
  });

  it('should go back to the top when the visitor restarts the conversation', () => {
    const change = readMessagesChange([{ id: 'question', isOwn: true }], []);

    expect(change).toStrictEqual({ behavior: 'auto', hasNewAnswer: false, isAsked: true });
  });

  it('should show the last exchange at once when the visitor takes a conversation back', () => {
    const change = readMessagesChange(
      [{ id: 'greeting', isOwn: false }],
      [{ id: 'past question', isOwn: true, isPast: true }],
    );

    expect(change).toStrictEqual({ behavior: 'instant', hasNewAnswer: false, isAsked: true });
  });
});
