import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';

import { getKnowledges } from './knowledgeSearch.ts';
import { answerTestQuestion } from './testAnswer.ts';

vi.mock(import('./knowledgeSearch.ts'), () => ({
  findKnowledges: vi.fn(() => Promise.resolve([])),
  getKnowledges: vi.fn(() => Promise.resolve({ knowledges: [], totalTokens: 3 })),
}));
vi.mock(import('./answer.ts'), () => ({
  startAnswer: vi.fn(() =>
    Promise.resolve({
      draft: { embeddingTokens: 5, searchedKnowledges: [], toolCalls: [] },
      previousKnowledges: [],
      prompt: 'Robin hikes.',
      stream: Readable.from([{ isDone: true, text: 'Yes.', totalTokens: 40 }]) as never,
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

    expect(vi.mocked(getKnowledges).mock.calls).toStrictEqual([
      [{ maxDistance: 0.1, question: 'Alone?', resultCount: 2 }],
      [{ maxDistance: 0.1, question: 'Does Robin hike?', resultCount: 2 }],
    ]);
  });

  it('should count the tokens of every embedding and of the answer', async () => {
    const { tokens } = await answerTestQuestion('Alone?', OPTIONS);

    expect(tokens).toBe(51); // 3 for each question, 5 for the searches of the LLM, 40 for its answer
  });
});
