/** reindexEmbeddings, with Redis and the re-embedding of each store mocked. */
import { describe, expect, it, vi } from 'vitest';

import { ensureVectorIndexes } from '../../infra/redis.ts';
import { getEmbedding } from './embedding.ts';
import { reEmbedAllKnowledge } from './knowledge.ts';
import { deleteOrphanVectors } from './orphanVectors.ts';
import { reindexEmbeddings } from './reindex.ts';
import { reEmbedAllSemanticCache } from './semanticCache.ts';

vi.mock('../../infra/redis.ts', () => ({ ensureVectorIndexes: vi.fn() }));
vi.mock(import('./embedding.ts'), () => ({
  getEmbedding: vi.fn(() => Promise.resolve({ embedding: Array.from({ length: 3072 }, () => 0), totalTokens: 2 })),
}));
vi.mock('./knowledge.ts', () => ({ reEmbedAllKnowledge: vi.fn(() => Promise.resolve(40)) }));
vi.mock('./orphanVectors.ts', () => ({ deleteOrphanVectors: vi.fn(() => Promise.resolve(0)) }));
vi.mock('./semanticCache.ts', () => ({ reEmbedAllSemanticCache: vi.fn(() => Promise.resolve(7)) }));

describe('reindexEmbeddings', () => {
  it('creates the indexes of the model, embeds the knowledges and the caches, then deletes the orphans', async () => {
    expect(await reindexEmbeddings()).toStrictEqual({ knowledgeTokens: 40, semanticCacheTokens: 7 });

    expect(ensureVectorIndexes).toHaveBeenCalledWith({
      embeddingModel: 'openai:text-embedding-3-large',
      embeddingSize: 3072,
    });
    expect(getEmbedding).toHaveBeenCalledWith('size check', 'openai:text-embedding-3-large');
    const order = [ensureVectorIndexes, reEmbedAllKnowledge, reEmbedAllSemanticCache, deleteOrphanVectors].map(
      (fn) => vi.mocked(fn).mock.invocationCallOrder[0] ?? 0,
    );
    expect(order).toStrictEqual([...order].sort((first, second) => first - second));
    expect(vi.mocked(deleteOrphanVectors).mock.calls).toStrictEqual([['knowledges'], ['semanticCache']]);
  });

  it('creates and embeds nothing when the vectors of the model do not have LLM_EMBEDDING_SIZE dimensions', async () => {
    vi.mocked(getEmbedding).mockResolvedValueOnce({ embedding: [0.1, 0.2], totalTokens: 2 });

    await expect(reindexEmbeddings()).rejects.toThrow(
      'openai:text-embedding-3-large gives vectors of 2 dimensions, LLM_EMBEDDING_SIZE is 3072: nothing reindexed',
    );
    expect(ensureVectorIndexes).not.toHaveBeenCalled();
    expect(reEmbedAllKnowledge).not.toHaveBeenCalled();
    expect(deleteOrphanVectors).not.toHaveBeenCalled();
  });
});
