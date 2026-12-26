import { describe, expect, it, vi } from 'vitest';

import { SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { logInfo } from '../../utils/logger.ts';
import { getSettings } from '../settingController/index.ts';
import { getEmbedding, getVectorStore } from './embedding.ts';
import { getEmbeddingProvider } from './providers/index.ts';

vi.mock('./providers/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getEmbeddingProvider: vi.fn(),
}));

describe('getEmbedding', () => {
  it('should ask the provider that the model id names', async () => {
    const embed = vi.fn(() => Promise.resolve({ embedding: [0.1, 0.2], totalTokens: 3 }));
    vi.mocked(getEmbeddingProvider).mockReturnValue({ embed });

    const result = await getEmbedding('Some text', 'openrouter:qwen/qwen3-embedding-8b');

    expect(result).toStrictEqual({ embedding: [0.1, 0.2], totalTokens: 3 });
    expect(getEmbeddingProvider).toHaveBeenCalledExactlyOnceWith('openrouter');
    expect(embed).toHaveBeenCalledExactlyOnceWith('qwen/qwen3-embedding-8b', 'Some text');
  });

  it('should log the tokens it costs, without the text', async () => {
    const embed = vi.fn(() => Promise.resolve({ embedding: [0.1, 0.2], totalTokens: 3 }));
    vi.mocked(getEmbeddingProvider).mockReturnValue({ embed });

    await getEmbedding('Some text', 'openai:text-embedding-3-large');

    expect(logInfo).toHaveBeenCalledExactlyOnceWith({}, 'LLM embedding', {
      model: 'text-embedding-3-large',
      provider: 'openai',
      totalTokens: 3,
    });
  });
});

describe('getVectorStore', () => {
  it('should name the Redis indexes and keys after the embedding model of the settings and its size', async () => {
    vi.mocked(getSettings).mockResolvedValue({
      ...SETTINGS,
      LLM_EMBEDDING_MODEL: 'openrouter:qwen/qwen3-embedding-8b',
      LLM_EMBEDDING_SIZE: 4096,
    });

    expect(await getVectorStore()).toStrictEqual({
      knowledges: {
        indexKey: 'idx:openrouter:qwen/qwen3-embedding-8b:4096:knowledges',
        keyPrefix: 'emb:openrouter:qwen/qwen3-embedding-8b:4096:knowledges',
      },
      model: 'openrouter:qwen/qwen3-embedding-8b',
      semanticCache: {
        indexKey: 'idx:openrouter:qwen/qwen3-embedding-8b:4096:semanticCache',
        keyPrefix: 'emb:openrouter:qwen/qwen3-embedding-8b:4096:semanticCache',
      },
    });
  });
});
