import { describe, expect, it } from 'vitest';

import { storedLlmText, storedQuestion } from '../../../test/helpers/textMessages';
import { readMessagesChange } from './messagesChange';

describe('readMessagesChange', () => {
  it('should scroll smoothly when an answer comes', () => {
    const question = { id: 'question', isOwn: true };

    const change = readMessagesChange([question], [question, { id: 'answer', isOwn: false }]);

    expect(change).toStrictEqual({ behavior: 'auto', evenIfReading: false, hasNewAnswer: true });
  });

  it('should scroll at once when the answer grows', () => {
    const question = { id: 'question', isOwn: true };

    const change = readMessagesChange(
      [question, storedLlmText('answer', 'Alex')],
      [question, storedLlmText('answer', 'Alex hikes.')],
    );

    expect(change).toStrictEqual({ behavior: 'instant', evenIfReading: false, hasNewAnswer: true });
  });

  it('should show the question wherever the visitor is when they ask it', () => {
    const greeting = { id: 'greeting', isOwn: false };

    const change = readMessagesChange([greeting], [greeting, { id: 'question', isOwn: true }]);

    expect(change).toStrictEqual({ behavior: 'auto', evenIfReading: true, hasNewAnswer: false });
  });

  it('should find nothing new when the question takes the language of its answer', () => {
    const question = storedQuestion('question', 'Que fait Alex ?');
    const frenchQuestion = { ...question, content: { ...question.content, language: 'fr' } };

    const change = readMessagesChange([question], [frenchQuestion]);

    expect(change).toStrictEqual({ behavior: 'instant', evenIfReading: false, hasNewAnswer: false });
  });

  it('should find nothing new when only the question above the answer changes', () => {
    const question = storedQuestion('question', 'Que fait Alex ?');
    const frenchQuestion = { ...question, content: { ...question.content, language: 'fr' } };
    const answer = { id: 'answer', isOwn: false };

    const change = readMessagesChange([question, answer], [frenchQuestion, answer]);

    expect(change).toStrictEqual({ behavior: 'instant', evenIfReading: false, hasNewAnswer: false });
  });

  it('should go back to the top when the visitor restarts the conversation', () => {
    const change = readMessagesChange([{ id: 'question', isOwn: true }], []);

    expect(change).toStrictEqual({ behavior: 'auto', evenIfReading: true, hasNewAnswer: false });
  });

  it('should show the last exchange at once when the visitor takes a conversation back', () => {
    const change = readMessagesChange(
      [{ id: 'greeting', isOwn: false }],
      [{ id: 'past question', isOwn: true, isPast: true }],
    );

    expect(change).toStrictEqual({ behavior: 'instant', evenIfReading: true, hasNewAnswer: false });
  });
});
