/** Embeddings of the knowledge base and of the semantic cache, with the OpenAI client mocked. */
/* eslint-disable @typescript-eslint/naming-convention -- the OpenAI API fields are snake_case */
import { describe, expect, it, vi } from 'vitest';

import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import { openAiClient } from '../openai/index.js';
import { getEmbedding } from './index.js';

describe('getEmbedding', () => {
  it('embeds the text with the OPENAI_EMBEDDING_MODEL setting', async () => {
    const create = vi
      .spyOn(openAiClient.embeddings, 'create')
      .mockResolvedValue({ data: [{ embedding: [0.1, 0.2] }], usage: { total_tokens: 3 } } as never);

    expect(await getEmbedding('Some text')).toStrictEqual({ embedding: [0.1, 0.2], totalTokens: 3 });
    expect(create).toHaveBeenCalledWith({
      encoding_format: 'float',
      input: 'Some text',
      model: TEST_SETTINGS.OPENAI_EMBEDDING_MODEL,
    });
  });

  it('embeds with another model when given one', async () => {
    const create = vi
      .spyOn(openAiClient.embeddings, 'create')
      .mockResolvedValue({ data: [{ embedding: [1] }], usage: { total_tokens: 1 } } as never);

    await getEmbedding('Some text', 'text-embedding-3-small');

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ model: 'text-embedding-3-small' }));
  });

  it('returns an empty object when the API gives no embedding', async () => {
    vi.spyOn(openAiClient.embeddings, 'create').mockResolvedValue({ data: [] } as never);

    expect(await getEmbedding('Some text')).toStrictEqual({});
  });
});
