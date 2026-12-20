/** getKnowledges, with the KNN query of Redis and the embedding API mocked. */
import { describe, expect, it, vi } from 'vitest';

import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import { querySimilarVectorByKNN } from '../../../infra/redis/index.ts';
import { getEmbedding } from '../embedding/index.ts';
import { getKnowledges } from './index.ts';

// the nearest first, with the distance as Redis returns it: a string, in the score field
const NEAREST = [
  { knowledgeId: '1', knowledgeText: 'Close.', score: '0.1' },
  { knowledgeId: '2', knowledgeText: 'At the limit.', score: '0.3' },
  { knowledgeId: '3', knowledgeText: 'Far.', score: '0.9' },
];

vi.mock(import('../../../infra/redis/index.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  querySimilarVectorByKNN: vi.fn(() => Promise.resolve(NEAREST)),
}));
vi.mock(import('../embedding/index.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  getEmbedding: vi.fn(() => Promise.resolve({ embedding: [0.5, 0.5], totalTokens: 3 })),
}));

/** Runs the callback with another LLM_KNOWLEDGE_MAX_DISTANCE setting, then restores it. */
async function withMaxDistanceSetting<Result>(value: unknown, callback: () => Promise<Result>): Promise<Result> {
  const previous = TEST_SETTINGS.LLM_KNOWLEDGE_MAX_DISTANCE;
  (TEST_SETTINGS as Record<string, unknown>)['LLM_KNOWLEDGE_MAX_DISTANCE'] = value;
  try {
    return await callback();
  } finally {
    TEST_SETTINGS.LLM_KNOWLEDGE_MAX_DISTANCE = previous;
  }
}

describe('getKnowledges', () => {
  it('returns the LLM_KNOWLEDGE_COUNT nearest entries with their distance, all within the default maximum', async () => {
    expect(await getKnowledges({ question: 'Who?' })).toStrictEqual({
      knowledges: [
        { distance: 0.1, knowledgeId: '1', knowledgeText: 'Close.' },
        { distance: 0.3, knowledgeId: '2', knowledgeText: 'At the limit.' },
        { distance: 0.9, knowledgeId: '3', knowledgeText: 'Far.' },
      ],
      totalTokens: 3,
    });
    expect(getEmbedding).toHaveBeenCalledWith('Who?', TEST_SETTINGS.LLM_EMBEDDING_MODEL);
    expect(querySimilarVectorByKNN).toHaveBeenCalledWith(
      [0.5, 0.5],
      expect.objectContaining({ resultCount: TEST_SETTINGS.LLM_KNOWLEDGE_COUNT }),
    );
  });

  it('keeps the entries within LLM_KNOWLEDGE_MAX_DISTANCE, the limit included', async () => {
    const { knowledges } = await withMaxDistanceSetting(0.3, () => getKnowledges({ question: 'Who?' }));

    expect(knowledges.map(({ knowledgeId }) => knowledgeId)).toStrictEqual(['1', '2']);
  });

  it('takes the maximum distance and the count given, and never asks Redis more than the count', async () => {
    const { knowledges } = await getKnowledges({ maxDistance: 0.2, questionEmbedding: [1, 0], resultCount: 2 });

    expect(knowledges.map(({ knowledgeId }) => knowledgeId)).toStrictEqual(['1']);
    expect(getEmbedding).not.toHaveBeenCalled();
    expect(querySimilarVectorByKNN).toHaveBeenCalledWith([1, 0], expect.objectContaining({ resultCount: 2 }));
  });

  it('returns no entry when none is close enough', async () => {
    expect(await getKnowledges({ maxDistance: 0.05, questionEmbedding: [1, 0] })).toStrictEqual({
      knowledges: [],
      totalTokens: 0,
    });
  });

  it('reads a setting saved as a string', async () => {
    const { knowledges } = await withMaxDistanceSetting('0.3', () => getKnowledges({ questionEmbedding: [1, 0] }));

    expect(knowledges.map(({ knowledgeId }) => knowledgeId)).toStrictEqual(['1', '2']);
  });

  it('prefers the maximum distance given to the setting, and an explicit 0 disables the filter', async () => {
    const [given, zero] = await withMaxDistanceSetting(0.3, () =>
      Promise.all([
        getKnowledges({ maxDistance: 0.2, questionEmbedding: [1, 0] }),
        getKnowledges({ maxDistance: 0, questionEmbedding: [1, 0] }),
      ]),
    );

    expect(given.knowledges.map(({ knowledgeId }) => knowledgeId)).toStrictEqual(['1']);
    expect(zero.knowledges).toHaveLength(3);
  });

  it.each([0, '', null, 'not a number', -1])('keeps every entry when the setting is %j', async (value) => {
    const { knowledges } = await withMaxDistanceSetting(value, () => getKnowledges({ questionEmbedding: [1, 0] }));

    expect(knowledges).toHaveLength(3);
  });
});
