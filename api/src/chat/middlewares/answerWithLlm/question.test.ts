import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { fakeMessage, MESSAGE_ID, textMessage } from '../../../../test/helpers/chatFakes.ts';
import { searchKnowledgeBase } from '../../../controllers/llmController/knowledgeSearch.ts';
import { findCloseCache, recordQuery } from '../../../controllers/llmController/semanticCache.ts';
import { SemanticCacheModel } from '../../../models/semanticCache.ts';
import { lookUpQuestion } from './question.ts';

vi.mock('../../../controllers/llmController/knowledgeSearch.ts', () => ({
  searchKnowledgeBase: vi.fn(() =>
    Promise.resolve({
      knowledges: [{ distance: 0.1, knowledgeId: '0000000000000000000000f1', knowledgeText: 'Robin hikes.' }],
      totalTokens: 0,
    }),
  ),
}));
vi.mock('../../../controllers/llmController/semanticCache.ts', () => ({
  findCloseCache: vi.fn(() => Promise.resolve({ match: undefined, questionEmbedding: [0.1, 0.2], totalTokens: 4 })),
  recordQuery: vi.fn(),
}));

describe('lookUpQuestion', () => {
  it.each([
    { detectedLanguage: 'fr', language: 'fr' },
    { detectedLanguage: null, language: 'en' },
  ])(
    'should look for an answer in $language when the page is in en and the text in $detectedLanguage',
    async ({ detectedLanguage, language }) => {
      const question = await lookUpQuestion(textMessage('Robin ?', { detectedLanguage, language: 'en' }));

      expect(question.language).toBe(language);
    },
  );

  it('should record the question on the cache, in its own language, when a close one exists', async () => {
    const match = { cache: new SemanticCacheModel(), distance: 0.1 };
    vi.mocked(findCloseCache).mockResolvedValue({ match, questionEmbedding: [0.1, 0.2], totalTokens: 4 });

    await lookUpQuestion(textMessage('Robin ?', { detectedLanguage: 'fr', language: 'en' }));

    expect(recordQuery).toHaveBeenCalledExactlyOnceWith(match, {
      language: 'fr',
      messageId: MESSAGE_ID,
      question: 'Robin ?',
    });
  });

  it('should not embed the question again when it searches the knowledge base', async () => {
    await lookUpQuestion(textMessage('Does Robin hike?'));

    expect(searchKnowledgeBase).toHaveBeenCalledExactlyOnceWith({ questionEmbedding: [0.1, 0.2] });
  });

  it('should record the search on the message, for the next answers', async () => {
    const message = textMessage('Does Robin hike?');

    await lookUpQuestion(message);

    expect(message).toMatchObject({
      knowledges: [new Types.ObjectId('0000000000000000000000f1')],
      tokens: { embedding: 4 },
    });
  });

  it('should refuse a message without text before it pays for an embedding', async () => {
    await expect(lookUpQuestion(fakeMessage())).rejects.toThrow('The user message has no text');

    expect(findCloseCache).not.toHaveBeenCalled();
  });
});
