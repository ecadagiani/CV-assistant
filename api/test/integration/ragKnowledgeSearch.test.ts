/** The search of the knowledge base for the entries closest to a question, which the LLM then reads. */
import { afterEach, describe, expect, it } from 'vitest';

import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge.ts';
import { searchKnowledges } from '../../src/controllers/llmController/knowledgeSearch.ts';
import { findNearestDocuments } from '../../src/infra/redis/vectorDocuments.ts';
import { useTestDatabase } from './helpers/database.ts';
import { deleteTestEntries, EXACT_TEXT_ONLY, OFF_TOPIC } from './helpers/knowledgeBase.ts';
import { changeSetting } from './helpers/settings.ts';

useTestDatabase();

const CAT = 'Robin owns a fictional cat.';

describe('the search of the knowledge base', () => {
  afterEach(deleteTestEntries);

  it('should give the closest entries first, up to LLM_KNOWLEDGE_COUNT', async () => {
    await populateKnowledgeBase([{ key: 'test_cat', text: CAT }]);

    const { knowledges, totalTokens } = await searchKnowledges({ question: CAT });

    expect(totalTokens).toBe(5);
    // the cat and the five of the fixtures: they are fewer than 30, and all within LLM_KNOWLEDGE_MAX_DISTANCE
    expect(knowledges).toHaveLength(6);
    expect(knowledges[0]).toMatchObject({ distance: 0, knowledgeText: CAT });
    expect(findNearestDocuments).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ resultCount: 30 }),
    );
  });

  it('should give no more entries than its caller asks for', async () => {
    const { knowledges } = await searchKnowledges({ question: 'Anything', resultCount: 2 });

    expect(knowledges).toHaveLength(2);
  });

  it('should give only the entries within LLM_KNOWLEDGE_MAX_DISTANCE, even if there is none', async () => {
    await populateKnowledgeBase([{ key: 'test_cat', text: CAT }]);
    await changeSetting('LLM_KNOWLEDGE_MAX_DISTANCE', EXACT_TEXT_ONLY);

    const { knowledges: aboutTheCat } = await searchKnowledges({ question: CAT });
    const { knowledges: offTopic } = await searchKnowledges({ question: OFF_TOPIC });

    expect(aboutTheCat).toStrictEqual([
      { distance: 0, knowledgeId: expect.any(String) as unknown, knowledgeText: CAT },
    ]);
    expect(offTopic).toStrictEqual([]);
  });

  it('should stop at the second entry when LLM_KNOWLEDGE_MAX_DISTANCE falls between it and the third', async () => {
    const question = 'Where does Robin live?';
    const { knowledges: all } = await searchKnowledges({ maxDistance: 0, question }); // 0 is no limit
    const [first = 0, second = 0, third = 0] = all.map(({ distance }) => distance);
    const between = (second + third) / 2;
    await changeSetting('LLM_KNOWLEDGE_MAX_DISTANCE', between);

    const { knowledges } = await searchKnowledges({ question });

    expect(second).toBeLessThan(third); // or no limit could tell them apart
    expect(first).toBeLessThan(between);
    expect(knowledges).toStrictEqual(all.slice(0, 2));
  });

  it('should fail when it gets neither a question nor its embedding', async () => {
    await expect(searchKnowledges({})).rejects.toThrow('Question or questionEmbedding must be provided');
  });
});
