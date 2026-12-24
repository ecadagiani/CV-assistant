/**
 * The reindex of every embedding (src/controllers/llmController/reindex.ts), in MongoDB and in the fake vector
 * store of test/integration/helpers/fakeVectorStore.ts.
 */
import { describe, expect, it } from 'vitest';

import { reindexEmbeddings } from '../../src/controllers/llmController/reindex.ts';
import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import { ensureVectorIndexes, vectorStoreKeys } from '../../src/infra/redis/vectorIndexes.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { useTestDatabase } from './helpers/database.ts';
import { fakeRedisClient } from './helpers/fakeVectorStore.ts';
import { newCache } from './helpers/semanticCache.ts';

useTestDatabase();

describe('reindexEmbeddings', () => {
  it('embeds every knowledge and every semantic cache question into the store of the model and size', async () => {
    const cache = await newCache('Is Robin fictional?');
    const knowledge = await KnowledgeModel.findOne({ key: 'identity' });
    // the fake embeddings have 26 dimensions; getAllSettings() is the live cache that getSetting reads
    const settings = (await getAllSettings()) as { LLM_EMBEDDING_SIZE?: unknown };
    const previousSize = settings.LLM_EMBEDDING_SIZE;
    settings.LLM_EMBEDDING_SIZE = 26;
    const store = vectorStoreKeys('openai:text-embedding-3-large', 26);
    try {
      const tokens = await reindexEmbeddings();

      expect(ensureVectorIndexes).toHaveBeenCalledWith({
        embeddingModel: 'openai:text-embedding-3-large',
        embeddingSize: 26,
      });
      expect(await fakeRedisClient.json.get(`${store.semanticCache.keyPrefix}:${String(cache._id)}`)).toMatchObject({
        semanticCacheQuestion: 'Is Robin fictional?',
      });
      expect(await fakeRedisClient.json.get(`${store.knowledges.keyPrefix}:${String(knowledge?._id)}`)).toMatchObject({
        knowledgeKey: 'identity',
      });
      expect(tokens.knowledgeTokens).toBeGreaterThan(0);
      expect(tokens.semanticCacheTokens).toBeGreaterThan(0);
    } finally {
      settings.LLM_EMBEDDING_SIZE = previousSize;
    }
  });

  it('reindexes nothing when LLM_EMBEDDING_SIZE is not the size of the vectors of the model', async () => {
    await expect(reindexEmbeddings()).rejects.toThrow('LLM_EMBEDDING_SIZE is 3072: nothing reindexed');
    expect(ensureVectorIndexes).not.toHaveBeenCalled();
  });
});
