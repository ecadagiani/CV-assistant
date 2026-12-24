import { describe, expect, it, vi } from 'vitest';

import { SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { ensureVectorIndexes } from '../../infra/redis/vectorIndexes.ts';
import { getSettings } from '../settingController/index.ts';
import { getEmbedding } from './embedding.ts';
import { reEmbedAllKnowledge } from './knowledge.ts';
import { deleteOrphanVectors } from './orphanVectors.ts';
import { reindexEmbeddings } from './reindex.ts';
import { reEmbedAllSemanticCache } from './semanticCache.ts';

vi.mock('../../infra/redis/vectorIndexes.ts', () => ({ ensureVectorIndexes: vi.fn() }));
vi.mock(import('./embedding.ts'), () => ({
  getEmbedding: vi.fn(() => Promise.resolve({ embedding: [0.1, 0.2], totalTokens: 2 })),
}));
vi.mock('./knowledge.ts', () => ({ reEmbedAllKnowledge: vi.fn(() => Promise.resolve(40)) }));
vi.mock('./orphanVectors.ts', () => ({ deleteOrphanVectors: vi.fn() }));
vi.mock('./semanticCache.ts', () => ({ reEmbedAllSemanticCache: vi.fn(() => Promise.resolve(7)) }));

describe('reindexEmbeddings', () => {
  it('should count the tokens of the knowledge base and of the semantic cache', async () => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_EMBEDDING_SIZE: 2 });

    expect(await reindexEmbeddings()).toStrictEqual({ knowledgeTokens: 40, semanticCacheTokens: 7 });
  });

  it('should check the size with the model of the settings', async () => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      LLM_EMBEDDING_MODEL: 'openrouter:qwen/qwen3-embedding-8b',
      LLM_EMBEDDING_SIZE: 2,
    });

    await reindexEmbeddings();

    expect(getEmbedding).toHaveBeenCalledExactlyOnceWith('size check', 'openrouter:qwen/qwen3-embedding-8b');
  });

  it('should create the indexes of the model before it fills them', async () => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      LLM_EMBEDDING_MODEL: 'openai:text-embedding-3-large',
      LLM_EMBEDDING_SIZE: 2,
    });

    await reindexEmbeddings();

    expect(ensureVectorIndexes).toHaveBeenCalledExactlyOnceWith({
      embeddingModel: 'openai:text-embedding-3-large',
      embeddingSize: 2,
    });
    expect(ensureVectorIndexes).toHaveBeenCalledBefore(vi.mocked(reEmbedAllKnowledge));
    expect(ensureVectorIndexes).toHaveBeenCalledBefore(vi.mocked(reEmbedAllSemanticCache));
  });

  it('should delete the orphan vectors last, since an embedding under way can bring one back', async () => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_EMBEDDING_SIZE: 2 });

    await reindexEmbeddings();

    expect(vi.mocked(deleteOrphanVectors).mock.calls).toStrictEqual([['knowledges'], ['semanticCache']]);
    expect(deleteOrphanVectors).toHaveBeenCalledAfter(vi.mocked(reEmbedAllSemanticCache));
  });

  it('should touch nothing when the vectors of the model do not have LLM_EMBEDDING_SIZE dimensions', async () => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      LLM_EMBEDDING_MODEL: 'openai:text-embedding-3-large',
      LLM_EMBEDDING_SIZE: 3072,
    });

    await expect(reindexEmbeddings()).rejects.toThrow(
      'openai:text-embedding-3-large gives vectors of 2 dimensions, LLM_EMBEDDING_SIZE is 3072: nothing reindexed',
    );

    expect(ensureVectorIndexes).not.toHaveBeenCalled();
    expect(reEmbedAllKnowledge).not.toHaveBeenCalled();
    expect(deleteOrphanVectors).not.toHaveBeenCalled();
  });
});
