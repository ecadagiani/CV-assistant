import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';

import { searchKnowledges } from './knowledgeSearch.ts';
import { answerTestQuestion } from './testAnswer.ts';

vi.mock('./knowledgeSearch.ts', () => ({
  getKnowledgesByIds: vi.fn(() => Promise.resolve([])),
  searchKnowledges: vi.fn(() => Promise.resolve({ knowledges: [], totalTokens: 3 })),
}));
vi.mock('./answer.ts', () => ({
  createAnswerStream: vi.fn(() =>
    Promise.resolve({
      previousKnowledges: [],
      prompt: 'Robin hikes.',
      stream: Readable.from([{ isDone: true, text: 'Yes.', totalTokens: 40 }]) as never,
      toolTrace: { embeddingTokens: 5, searchedKnowledges: [], toolCalls: [] },
    }),
  ),
}));

const OPTIONS = {
  history: [{ assistant: 'Yes.', user: 'Does Robin hike?' }],
  knowledgeLimits: { maxDistance: 0.1, resultCount: 2 },
  model: 'openai:large',
  promptTemplate: '{{knowledges}}',
};

describe('answerTestQuestion', () => {
  it('should search the knowledge base for the history within the limits of the question', async () => {
    await answerTestQuestion('Alone?', OPTIONS);

    expect(vi.mocked(searchKnowledges).mock.calls).toStrictEqual([
      [{ maxDistance: 0.1, question: 'Alone?', resultCount: 2 }],
      [{ maxDistance: 0.1, question: 'Does Robin hike?', resultCount: 2 }],
    ]);
  });

  it('should count the tokens of every embedding and of the answer', async () => {
    const { tokens } = await answerTestQuestion('Alone?', OPTIONS);

    expect(tokens).toBe(51); // 3 for each question, 5 for the searches of the LLM, 40 for its answer
  });
});
