import { describe, expect, it, vi } from 'vitest';

import { fakeToolContext } from '../../../../test/helpers/fakeToolContext.ts';
import { getSetting } from '../../settingController/index.ts';
import { searchKnowledgeBase } from '../knowledgeSearch.ts';
import { searchKnowledge } from './searchKnowledge.ts';

vi.mock('../knowledgeSearch.ts', () => ({
  searchKnowledgeBase: vi.fn(() =>
    Promise.resolve({
      knowledges: [
        { distance: 0.1, knowledgeId: '1', knowledgeText: 'Robin hikes in the Alps.' },
        { distance: 0.2, knowledgeId: '2', knowledgeText: 'Robin hikes in spring.' },
        { distance: 0.3, knowledgeId: '3', knowledgeText: 'Robin hikes alone.' },
      ],
      totalTokens: 3,
    }),
  ),
}));

describe('search_knowledge', () => {
  it('should give the texts it finds, without those that an earlier search gave', async () => {
    const context = fakeToolContext({ searchedKnowledges: ['2'] });

    const result = await searchKnowledge.run({ query: 'Where does Robin hike?' }, context);

    expect(result).toBe('Robin hikes in the Alps.\nRobin hikes alone.');
  });

  it('should leave out the entries that the prompt holds', async () => {
    const context = { ...fakeToolContext(), knowledgeIdsInPrompt: ['1', '3'] };

    const result = await searchKnowledge.run({ query: 'Where does Robin hike?' }, context);

    expect(result).toBe('Robin hikes in spring.');
  });

  it('should say so when it finds nothing new', async () => {
    const context = { ...fakeToolContext(), knowledgeIdsInPrompt: ['1', '2', '3'] };

    const result = await searchKnowledge.run({ query: 'Where does Robin hike?' }, context);

    expect(result).toBe('Nothing found beyond the entries of the prompt.');
  });

  it('should search for LLM_KNOWLEDGE_SEARCH_COUNT entries with the query of the model', async () => {
    vi.mocked(getSetting).mockResolvedValue(4);

    await searchKnowledge.run({ query: 'Where does Robin hike?' }, fakeToolContext());

    expect(getSetting).toHaveBeenCalledExactlyOnceWith('LLM_KNOWLEDGE_SEARCH_COUNT');
    expect(searchKnowledgeBase).toHaveBeenCalledExactlyOnceWith({ question: 'Where does Robin hike?', resultCount: 4 });
  });

  it('should record the entries it finds before those of the earlier searches', async () => {
    const context = fakeToolContext({ searchedKnowledges: ['9'] });

    await searchKnowledge.run({ query: 'Where does Robin hike?' }, context);

    expect(context.toolTrace.searchedKnowledges).toStrictEqual(['1', '2', '3', '9']);
  });

  it('should add its tokens to those of the earlier searches', async () => {
    const context = fakeToolContext({ embeddingTokens: 4 });

    await searchKnowledge.run({ query: 'Where does Robin hike?' }, context);

    expect(context.toolTrace.embeddingTokens).toBe(7);
  });

  it.each([[{}], [{ query: ' ' }], [{ query: 'a'.repeat(301) }], [{ limit: 5, query: 'zebu' }]])(
    'should refuse the input %j',
    (input) => {
      expect(searchKnowledge.inputSchema.safeParse(input).success).toBe(false);
    },
  );
});
