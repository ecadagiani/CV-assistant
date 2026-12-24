/** startAnswer, with what it assembles mocked. */
import { describe, expect, it, vi } from 'vitest';

import { MessageModel } from '../../models/message/index.ts';
import { startAnswer } from './answer.ts';
import { streamLlmResponse } from './chat.ts';
import { parsePreviousMessagesForLLM } from './parsePreviousMessage.ts';
import { getPreviousKnowledges } from './previousKnowledges.ts';

vi.mock(import('./chat.ts'), () => ({ streamLlmResponse: vi.fn() }));
vi.mock(import('./parsePreviousMessage.ts'), () => ({ parsePreviousMessagesForLLM: vi.fn() }));
vi.mock(import('./previousKnowledges.ts'), () => ({ getPreviousKnowledges: vi.fn() }));

const PREVIOUS = { knowledgeId: 'previous-id', knowledgeText: 'a previous knowledge' };
const HISTORY = [{ assistant: 'previous answer', user: 'previous question' }];

describe('startAnswer', () => {
  it('puts the knowledges of the question then those of the previous answers in the prompt, and sends the history', async () => {
    vi.mocked(getPreviousKnowledges).mockResolvedValue([PREVIOUS]);
    vi.mocked(parsePreviousMessagesForLLM).mockResolvedValue(HISTORY);
    const conversation = { findPreviousMessagesNotEmpty: () => Promise.resolve([]) };
    const message = new MessageModel();
    const { signal } = new AbortController();

    const { previousKnowledges, prompt } = await startAnswer(conversation, message, {
      knowledges: [{ knowledgeId: 'id', knowledgeText: 'a knowledge' }],
      model: 'openai:model',
      promptTemplate: '{{knowledges}} - {{userQuestion}}',
      question: 'Why?',
      signal,
      userId: 'user-id',
    });

    expect(prompt).toBe('a knowledge\na previous knowledge - Why?');
    expect(previousKnowledges).toStrictEqual([PREVIOUS]);
    expect(getPreviousKnowledges).toHaveBeenCalledWith(conversation, message);
    expect(parsePreviousMessagesForLLM).toHaveBeenCalledWith(conversation, message);
    expect(streamLlmResponse).toHaveBeenCalledWith(prompt, 'Why?', 'user-id', HISTORY, {
      context: { message, previousKnowledgeIds: ['previous-id'], userId: 'user-id' },
      model: 'openai:model',
      signal,
    });
  });
});
