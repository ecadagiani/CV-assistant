/** Embeddings with the LLM_EMBEDDING_MODEL setting, with the provider faked. */
import { describe, expect, it, vi } from 'vitest';

import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import { logInfo } from '../../../utils/logger/index.ts';
import { getEmbeddingProvider } from '../providers/index.ts';
import { getEmbedding, getVectorStore } from './index.ts';

vi.mock(import('../providers/index.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  getEmbeddingProvider: vi.fn(),
}));

function fakeEmbed() {
  const embed = vi.fn(() => Promise.resolve({ embedding: [0.1, 0.2], totalTokens: 3 }));
  vi.mocked(getEmbeddingProvider).mockReturnValue({ embed });
  return embed;
}

describe('getEmbedding', () => {
  it('embeds the text with the provider and the model of the LLM_EMBEDDING_MODEL setting', async () => {
    const embed = fakeEmbed();

    expect(await getEmbedding('Some text')).toStrictEqual({ embedding: [0.1, 0.2], totalTokens: 3 });
    expect(TEST_SETTINGS.LLM_EMBEDDING_MODEL).toBe('openai:text-embedding-3-large');
    expect(getEmbeddingProvider).toHaveBeenCalledWith('openai');
    expect(embed).toHaveBeenCalledWith('text-embedding-3-large', 'Some text');
    expect(logInfo).toHaveBeenCalledExactlyOnceWith({}, 'LLM embedding', {
      model: 'text-embedding-3-large',
      provider: 'openai',
      totalTokens: 3,
    });
  });

  it('embeds with another model when given one', async () => {
    const embed = fakeEmbed();

    await getEmbedding('Some text', 'openrouter:qwen/qwen3-embedding-8b');

    expect(getEmbeddingProvider).toHaveBeenCalledWith('openrouter');
    expect(embed).toHaveBeenCalledWith('qwen/qwen3-embedding-8b', 'Some text');
  });
});

describe('getVectorStore', () => {
  it('names the Redis keys and indexes of the LLM_EMBEDDING_MODEL and LLM_EMBEDDING_SIZE settings', async () => {
    expect(await getVectorStore()).toStrictEqual({
      knowledges: {
        indexKey: 'idx:openai:text-embedding-3-large:3072:knowledges',
        keyPrefix: 'emb:openai:text-embedding-3-large:3072:knowledges',
      },
      model: 'openai:text-embedding-3-large',
      semanticCache: {
        indexKey: 'idx:openai:text-embedding-3-large:3072:semanticCache',
        keyPrefix: 'emb:openai:text-embedding-3-large:3072:semanticCache',
      },
    });
  });
});
