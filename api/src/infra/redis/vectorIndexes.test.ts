import { describe, expect, it, vi } from 'vitest';

import { dropLegacyIndexes, ensureVectorIndexes, vectorStoreKeys } from './vectorIndexes.ts';

const { ft } = vi.hoisted(() => ({
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the name of FT._LIST in the redis package
  ft: { _list: vi.fn(), create: vi.fn(), dropIndex: vi.fn() },
}));

vi.mock('./client.ts', () => ({ getRedisClient: () => Promise.resolve({ ft }) }));

describe('vectorStoreKeys', () => {
  it('should put the model with its size in every name', () => {
    expect(vectorStoreKeys('openai:small', 1536)).toStrictEqual({
      knowledges: { indexKey: 'idx:openai:small:1536:knowledges', keyPrefix: 'emb:openai:small:1536:knowledges' },
      semanticCache: {
        indexKey: 'idx:openai:small:1536:semanticCache',
        keyPrefix: 'emb:openai:small:1536:semanticCache',
      },
    });
  });
});

describe('ensureVectorIndexes', () => {
  it.each([
    {
      indexKey: 'idx:openai:small:1536:knowledges',
      keyPrefix: 'emb:openai:small:1536:knowledges:',
      vectorPath: '$.knowledgeVector',
    },
    {
      indexKey: 'idx:openai:small:1536:semanticCache',
      keyPrefix: 'emb:openai:small:1536:semanticCache:',
      vectorPath: '$.semanticCacheVector',
    },
  ])('should create $indexKey when Redis lacks it', async ({ indexKey, keyPrefix, vectorPath }) => {
    ft._list.mockResolvedValue([]);

    await ensureVectorIndexes({ embeddingModel: 'openai:small', embeddingSize: 1536 });

    expect(ft.create).toHaveBeenCalledWith(
      indexKey,
      expect.objectContaining({
        [vectorPath]: expect.objectContaining({ DIM: 1536, DISTANCE_METRIC: 'L2' }) as unknown,
      }),
      { ON: 'JSON', PREFIX: keyPrefix },
    );
  });

  it('should name the fields as knowledgeSearch.ts and semanticCache.ts ask for them', async () => {
    ft._list.mockResolvedValue([]);

    await ensureVectorIndexes({ embeddingModel: 'openai:small', embeddingSize: 1536 });

    expect(ft.create.mock.calls[0]?.[1]).toMatchObject({
      '$.knowledgeId': { AS: 'knowledgeId' },
      '$.knowledgeText': { AS: 'knowledgeText' },
      '$.knowledgeVector': { AS: 'knowledgeVector' },
    });
    expect(ft.create.mock.calls[1]?.[1]).toMatchObject({
      '$.semanticCacheId': { AS: 'semanticCacheId' },
      '$.semanticCacheVector': { AS: 'semanticCacheVector' },
    });
  });

  it('should create one index when Redis has the other', async () => {
    ft._list.mockResolvedValue(['idx:openai:small:1536:knowledges']);

    await ensureVectorIndexes({ embeddingModel: 'openai:small', embeddingSize: 1536 });

    expect(ft.create).toHaveBeenCalledExactlyOnceWith(
      'idx:openai:small:1536:semanticCache',
      expect.anything(),
      expect.anything(),
    );
  });

  it.each([
    { case: 'both indexes exist', created: false, size: 1536 },
    { case: 'the indexes are those of another size', created: true, size: 3072 },
  ])('should return created: $created when $case', async ({ created, size }) => {
    ft._list.mockResolvedValue(['idx:openai:small:1536:knowledges', 'idx:openai:small:1536:semanticCache']);

    const result = await ensureVectorIndexes({ embeddingModel: 'openai:small', embeddingSize: size });

    expect(result).toStrictEqual({ created });
  });
});

describe('dropLegacyIndexes', () => {
  it('should drop the legacy index with its documents when it still exists', async () => {
    ft._list.mockResolvedValue(['idx:knowledges', 'idx:openai:small:1536:knowledges']);

    await dropLegacyIndexes();

    expect(ft.dropIndex).toHaveBeenCalledExactlyOnceWith('idx:knowledges', { DD: true });
  });
});
