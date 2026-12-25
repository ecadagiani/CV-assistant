/** The reindex, which embeds everything again after the admin has changed the embedding model or its size. */
import { describe, expect, it } from 'vitest';

import { reindexEmbeddings } from '../../src/controllers/llmController/reindex.ts';
import { ensureVectorIndexes, vectorStoreKeys } from '../../src/infra/redis/vectorIndexes.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { useTestDatabase } from './helpers/database.ts';
import { fakeRedisClient } from './helpers/fakeVectorStore.ts';
import { createCache } from './helpers/semanticCache.ts';
import { changeSetting } from './helpers/settings.ts';

useTestDatabase();

const MODEL = 'openai:embedding-test';

describe('a reindex', () => {
  it('should embed every entry and every cached question for the current model and size', async () => {
    const cache = await createCache('Is Robin fictional?');
    const entry = await KnowledgeModel.findOne({ key: 'identity' });
    await changeSetting('LLM_EMBEDDING_MODEL', MODEL);
    await changeSetting('LLM_EMBEDDING_SIZE', 26); // the size of the fake embeddings

    const tokens = await reindexEmbeddings();

    expect(ensureVectorIndexes).toHaveBeenCalledWith({ embeddingModel: MODEL, embeddingSize: 26 });
    const { knowledges, semanticCache } = vectorStoreKeys(MODEL, 26);
    expect(await fakeRedisClient.json.get(`${semanticCache.keyPrefix}:${String(cache._id)}`)).toMatchObject({
      semanticCacheQuestion: 'Is Robin fictional?',
    });
    expect(await fakeRedisClient.json.get(`${knowledges.keyPrefix}:${String(entry?._id)}`)).toMatchObject({
      knowledgeKey: 'identity',
    });
    expect(tokens.knowledgeTokens).toBeGreaterThan(0);
    expect(tokens.semanticCacheTokens).toBeGreaterThan(0);
  });

  it('should fail, and embed nothing, when LLM_EMBEDDING_SIZE is not the size of the vectors of the model', async () => {
    await changeSetting('LLM_EMBEDDING_SIZE', 100); // the fake embeddings have 26

    await expect(reindexEmbeddings()).rejects.toThrow('LLM_EMBEDDING_SIZE is 100: nothing reindexed');
    expect(ensureVectorIndexes).not.toHaveBeenCalled();
  });
});
