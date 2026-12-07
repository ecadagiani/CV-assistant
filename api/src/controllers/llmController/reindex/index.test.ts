/** reindexEmbeddings, with Redis and the re-embedding of each store mocked. */
import { describe, expect, it, vi } from 'vitest';

import { ensureVectorIndexes } from '../../../infra/redis/index.js';
import { reEmbedAllKnowledge } from '../knowledge/index.js';
import { reEmbedAllSemanticCache } from '../semanticCache/index.js';
import { reindexEmbeddings } from './index.ts';

vi.mock('../../../infra/redis/index.js', () => ({ ensureVectorIndexes: vi.fn() }));
vi.mock('../knowledge/index.js', () => ({ reEmbedAllKnowledge: vi.fn(() => Promise.resolve(40)) }));
vi.mock('../semanticCache/index.js', () => ({ reEmbedAllSemanticCache: vi.fn(() => Promise.resolve(7)) }));

describe('reindexEmbeddings', () => {
  it('creates the indexes of the embedding model, then embeds the knowledges and the semantic caches', async () => {
    expect(await reindexEmbeddings()).toStrictEqual({ knowledgeTokens: 40, semanticCacheTokens: 7 });

    expect(ensureVectorIndexes).toHaveBeenCalledWith({
      embeddingModel: 'openai:text-embedding-3-large',
      embeddingSize: 3072,
    });
    const order = [ensureVectorIndexes, reEmbedAllKnowledge, reEmbedAllSemanticCache].map(
      (fn) => vi.mocked(fn).mock.invocationCallOrder[0] ?? 0,
    );
    expect(order).toStrictEqual([...order].sort((first, second) => first - second));
  });
});
