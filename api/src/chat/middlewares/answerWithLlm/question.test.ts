import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { fakeMessage, MESSAGE_ID, textMessage } from '../../../../test/helpers/chatFakes.ts';
import { getKnowledges } from '../../../controllers/llmController/knowledgeSearch.ts';
import { checkSemanticCache } from '../../../controllers/llmController/semanticCache.ts';
import { lookUpQuestion } from './question.ts';

vi.mock(import('../../../controllers/llmController/knowledgeSearch.ts'), () => ({
  getKnowledges: vi.fn(() =>
    Promise.resolve({
      knowledges: [{ distance: 0.1, knowledgeId: '0000000000000000000000f1', knowledgeText: 'Robin hikes.' }],
      totalTokens: 0,
    }),
  ),
}));
vi.mock(import('../../../controllers/llmController/semanticCache.ts'), () => ({
  checkSemanticCache: vi.fn(() =>
    Promise.resolve({ questionEmbedding: [0.1, 0.2], semanticCache: null, totalTokens: 4 }),
  ),
}));

describe('lookUpQuestion', () => {
  it.each([
    { detectedLanguage: 'fr', language: 'fr' },
    { detectedLanguage: null, language: 'en' },
  ])(
    'should look for an answer in $language when the page is in en and the text in $detectedLanguage',
    async ({ detectedLanguage, language }) => {
      await lookUpQuestion(textMessage('Robin ?', { detectedLanguage, language: 'en' }));

      expect(checkSemanticCache).toHaveBeenCalledExactlyOnceWith('Robin ?', language, MESSAGE_ID);
    },
  );

  it('should not embed the question again when it searches the knowledge base', async () => {
    await lookUpQuestion(textMessage('Does Robin hike?'));

    expect(getKnowledges).toHaveBeenCalledExactlyOnceWith({ questionEmbedding: [0.1, 0.2] });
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

    expect(checkSemanticCache).not.toHaveBeenCalled();
  });
});
