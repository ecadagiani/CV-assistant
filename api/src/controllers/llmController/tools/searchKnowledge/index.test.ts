/** The search_knowledge tool, with the knowledge base mocked. */
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import type { ToolContext } from '../types.ts';

import { TEST_SETTINGS } from '../../../../../test/helpers/fakeSettings.ts';
import Message from '../../../../models/message/index.ts';
import { getKnowledges } from '../../knowledge/index.ts';
import { searchKnowledge } from './index.ts';

vi.mock(import('../../knowledge/index.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  getKnowledges: vi.fn(),
}));

const [IN_QUESTION, IN_PREVIOUS, NEW_1, NEW_2] = Array.from({ length: 4 }, () => new Types.ObjectId().toString()) as [
  string,
  string,
  string,
  string,
];

function scriptFound(...ids: string[]) {
  const knowledges = ids.map((knowledgeId) => ({
    distance: 0.1,
    knowledgeId,
    knowledgeText: `text of ${knowledgeId}`,
  }));
  vi.mocked(getKnowledges).mockResolvedValue({ knowledges, totalTokens: 3 });
}

function contextOf(tokens?: { embedding: number }): ToolContext {
  return {
    message: new Message({ knowledges: [IN_QUESTION], tokens }),
    previousKnowledgeIds: [IN_PREVIOUS],
    userId: 'user-id',
  };
}

describe('search_knowledge', () => {
  it('returns the texts found for the query, without the entries already in the prompt', async () => {
    scriptFound(IN_QUESTION, NEW_1, IN_PREVIOUS, NEW_2);

    const result = await searchKnowledge.run({ query: 'Where does Robin hike?' }, contextOf());

    expect(result).toBe(`text of ${NEW_1}\ntext of ${NEW_2}`);
    expect(getKnowledges).toHaveBeenCalledWith({
      question: 'Where does Robin hike?',
      resultCount: TEST_SETTINGS.LLM_KNOWLEDGE_SEARCH_COUNT,
    });
  });

  it('records the entries found before those of the question, and adds the tokens of the query', async () => {
    scriptFound(NEW_1, IN_QUESTION);
    const context = contextOf({ embedding: 4 });

    await searchKnowledge.run({ query: 'Where does Robin hike?' }, context);

    expect(context.message.knowledges.map(String)).toStrictEqual([NEW_1, IN_QUESTION]);
    expect(context.message.tokens?.embedding).toBe(7);
  });

  it.each([
    ['nothing', []],
    ['only entries of the prompt', [IN_QUESTION, IN_PREVIOUS]],
  ])('says so when it finds %s', async (_case, ids) => {
    scriptFound(...ids);
    const context = contextOf();

    expect(await searchKnowledge.run({ query: 'zebu' }, context)).toBe(
      'Nothing found beyond the entries of the prompt.',
    );
    expect(context.message.knowledges.map(String)).toStrictEqual([IN_QUESTION]);
  });

  it.each([[{}], [{ query: ' ' }], [{ query: 'a'.repeat(301) }], [{ limit: 5, query: 'zebu' }]])(
    'refuses the input %j',
    (input) => {
      expect(searchKnowledge.input.safeParse(input).success).toBe(false);
    },
  );
});
