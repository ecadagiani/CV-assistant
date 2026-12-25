import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { fakeMessage, MESSAGE_ID } from '../../../../test/helpers/chatFakes.ts';
import { createSemanticCache } from '../../../controllers/llmController/semanticCache.ts';
import { SemanticCacheModel } from '../../../models/semanticCache.ts';
import { answerFromCache, cacheAnswer } from './cachedAnswer.ts';

vi.mock('../../../controllers/llmController/semanticCache.ts', () => ({ createSemanticCache: vi.fn() }));

const CACHED_RESPONSE = {
  language: 'en',
  response: 'One award.',
  searchedKnowledges: [new Types.ObjectId('0000000000000000000000f1'), new Types.ObjectId('0000000000000000000000f2')],
  toolCalls: [{ input: { categories: ['reward'] }, name: 'show_timeline' }],
};

describe('answerFromCache', () => {
  it('should answer with the text and the layouts of the cache', () => {
    const message = fakeMessage();

    answerFromCache(message, new SemanticCacheModel({ isVerified: true }), CACHED_RESPONSE);

    expect(message.responses).toMatchObject([
      { content: { isVerified: true, text: 'One award.' }, type: 'LLM_RESPONSE' },
      { content: { events: [{ id: 'hackathon_award' }] }, type: 'TIMELINE' },
    ]);
  });

  it('should say that the answer comes from the cache, without a token of the LLM', () => {
    const message = fakeMessage({ tokens: { embedding: 4 } });
    const cache = new SemanticCacheModel({ model: 'openai:slim', modelSize: 'SLIM' });

    answerFromCache(message, cache, CACHED_RESPONSE);

    expect(message).toMatchObject({
      generated: false,
      model: 'openai:slim',
      modelSize: 'SLIM',
      responseId: 'R_LLM',
      semanticCache: cache._id,
      semanticCacheCreated: false,
      tokens: { completion: 0, embedding: 4 },
    });
  });

  it('should put the entries that the LLM had searched for first, each one once', () => {
    const message = fakeMessage({
      knowledges: [new Types.ObjectId('0000000000000000000000f2'), new Types.ObjectId('0000000000000000000000f3')],
    });

    answerFromCache(message, new SemanticCacheModel(), CACHED_RESPONSE);

    expect(message.knowledges).toStrictEqual([
      new Types.ObjectId('0000000000000000000000f1'),
      new Types.ObjectId('0000000000000000000000f2'),
      new Types.ObjectId('0000000000000000000000f3'),
    ]);
  });
});

describe('cacheAnswer', () => {
  it('should save a new answer with what a later question needs to get it again', async () => {
    vi.mocked(createSemanticCache).mockResolvedValue(new SemanticCacheModel());
    const message = fakeMessage({ responses: [{ content: { text: 'Robin a un prix.' }, type: 'LLM_RESPONSE' }] });

    await cacheAnswer(message, {
      model: 'openai:large',
      modelSize: 'LARGE',
      prompt: 'The prompt.',
      question: { cache: undefined, embedding: [0.1, 0.2], knowledges: [], language: 'fr', text: 'Des prix ?' },
      toolTrace: {
        embeddingTokens: 3,
        searchedKnowledges: ['0000000000000000000000f1'],
        toolCalls: [{ input: { query: 'prix' }, name: 'search_knowledge' }],
      },
    });

    expect(createSemanticCache).toHaveBeenCalledExactlyOnceWith({
      language: 'fr',
      messageId: MESSAGE_ID,
      model: 'openai:large',
      modelSize: 'LARGE',
      prompt: 'The prompt.',
      question: 'Des prix ?',
      questionEmbedding: [0.1, 0.2],
      response: 'Robin a un prix.',
      searchedKnowledges: ['0000000000000000000000f1'],
      toolCalls: [{ input: { query: 'prix' }, name: 'search_knowledge' }],
    });
  });

  it('should link the message to its new cache', async () => {
    const newCache = new SemanticCacheModel();
    vi.mocked(createSemanticCache).mockResolvedValue(newCache);
    const message = fakeMessage({ responses: [{ content: { text: 'Robin hikes.' }, type: 'LLM_RESPONSE' }] });

    await cacheAnswer(message, {
      model: 'openai:large',
      modelSize: 'LARGE',
      prompt: 'The prompt.',
      question: { cache: undefined, embedding: [0.1, 0.2], knowledges: [], language: 'en', text: 'Hobbies?' },
      toolTrace: { embeddingTokens: 0, searchedKnowledges: [], toolCalls: [] },
    });

    expect(message).toMatchObject({ semanticCache: newCache._id, semanticCacheCreated: true });
  });

  it('should only link the message to the cache of its question when there was one', async () => {
    const cache = new SemanticCacheModel();
    const message = fakeMessage({ responses: [{ content: { text: 'Robin hikes.' }, type: 'LLM_RESPONSE' }] });

    await cacheAnswer(message, {
      model: 'openai:large',
      modelSize: 'LARGE',
      prompt: 'The prompt.',
      question: { cache, embedding: [0.1, 0.2], knowledges: [], language: 'en', text: 'Hobbies?' },
      toolTrace: { embeddingTokens: 0, searchedKnowledges: [], toolCalls: [] },
    });

    expect(createSemanticCache).not.toHaveBeenCalled();
    expect(message).toMatchObject({ semanticCache: cache._id, semanticCacheCreated: false });
  });
});
