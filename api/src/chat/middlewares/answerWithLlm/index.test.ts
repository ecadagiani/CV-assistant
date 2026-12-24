/** What the visitor does not see of an answer. The rest is played in test/integration/chatLlm*.test.ts. */
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import type { LlmStreamItem } from '../../../controllers/llmController/completion.ts';

import { fakeContext, fakeConversation, textMessage } from '../../../../test/helpers/chatFakes.ts';
import { startAnswer } from '../../../controllers/llmController/answer.ts';
import { getLlmLimiterForConversation, incrementModelCount } from '../../../controllers/llmController/limiter.ts';
import { getSetting } from '../../../controllers/settingController/index.ts';
import { answerWithLlm } from './index.ts';

vi.mock(import('../../../controllers/llmController/answer.ts'), () => ({ startAnswer: vi.fn() }));
vi.mock(import('../../../controllers/llmController/limiter.ts'), () => ({
  getLlmLimiterForConversation: vi.fn(),
  getModelFromLimiter: vi.fn(() => Promise.resolve({ model: 'openai:large', modelSize: 'LARGE' as const })),
  incrementModelCount: vi.fn(),
}));
vi.mock(import('../../../controllers/responsesController/responses.ts'), () => ({ getResponse: vi.fn(() => []) }));
vi.mock(import('./question.ts'), () => ({
  lookUpQuestion: vi.fn(() =>
    Promise.resolve({ cache: null, embedding: [], knowledges: [], language: 'en', text: 'Does Robin hike?' }),
  ),
}));

const STARTED = {
  draft: { embeddingTokens: 0, searchedKnowledges: [], toolCalls: [] },
  previousKnowledges: [],
  prompt: 'The prompt.',
};

describe('answerWithLlm', () => {
  it('should leave the quota alone when a prepared answer covers the question', async () => {
    const message = textMessage('Its skills?', { responseId: 'R_SKILLS' });

    await answerWithLlm(fakeContext({ message }), vi.fn());

    expect(getLlmLimiterForConversation).not.toHaveBeenCalled();
  });

  it('should have the LLM read the conversation in the language of the page', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      await Promise.resolve();
      yield { isDone: true, text: 'Robin randonne.', totalTokens: 12 };
    }
    vi.mocked(startAnswer).mockResolvedValue({ ...STARTED, stream: stream() });
    const previous = textMessage('Bonjour', { _id: new Types.ObjectId('0000000000000000000000e0') });
    const message = textMessage('Why?', { detectedLanguage: 'en', language: 'fr', responseId: 'R_FALLBACK' });
    const conversation = fakeConversation({ messages: [previous, message] });

    await answerWithLlm(fakeContext({ conversation, message }), vi.fn());

    expect(vi.mocked(startAnswer).mock.lastCall?.[0]).toMatchObject({ language: 'fr', previousMessages: [previous] });
  });

  it('should return when the text starts, before the next steps', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      yield { isDone: false, text: 'Robin ' };
      await new Promise(() => undefined);
    }
    vi.mocked(startAnswer).mockResolvedValue({ ...STARTED, stream: stream() });
    const message = textMessage('Does Robin hike?', { responseId: 'R_FALLBACK' });
    const next = vi.fn();

    await answerWithLlm(fakeContext({ message }), next);

    expect(next).not.toHaveBeenCalled();
  });

  it('should stop the LLM when its text does not start in time', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      await new Promise(() => undefined);
      yield { isDone: true, text: 'Too late.', totalTokens: 12 };
    }
    vi.mocked(startAnswer).mockResolvedValue({ ...STARTED, stream: stream() });
    vi.mocked(getSetting).mockResolvedValue(5);
    const message = textMessage('Does Robin hike?', { responseId: 'R_FALLBACK' });

    await answerWithLlm(fakeContext({ message }), vi.fn());

    expect(vi.mocked(startAnswer).mock.lastCall?.[0].signal?.aborted).toBe(true);
  });

  it('should keep the tools that the LLM called when its text does not start in time', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      await new Promise(() => undefined);
      yield { isDone: true, text: 'Too late.', totalTokens: 12 };
    }
    const draft = { ...STARTED.draft, toolCalls: [{ input: { query: 'hiking' }, name: 'search_knowledge' }] };
    vi.mocked(startAnswer).mockResolvedValue({ ...STARTED, draft, stream: stream() });
    vi.mocked(getSetting).mockResolvedValue(5);
    const message = textMessage('Does Robin hike?', { responseId: 'R_FALLBACK' });

    await answerWithLlm(fakeContext({ message }), vi.fn());

    expect(message.toolCalls).toStrictEqual([{ input: { query: 'hiking' }, name: 'search_knowledge' }]);
  });

  it('should fail when the LLM fails before its text starts', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      await Promise.reject(new Error('Provider down'));
      yield { isDone: true, text: 'Never.', totalTokens: 12 };
    }
    vi.mocked(startAnswer).mockResolvedValue({ ...STARTED, stream: stream() });
    const message = textMessage('Does Robin hike?', { responseId: 'R_FALLBACK' });

    await expect(answerWithLlm(fakeContext({ message }), vi.fn())).rejects.toThrow('Provider down');

    expect(incrementModelCount).not.toHaveBeenCalled();
  });

  it('should stop the LLM when its answer cannot be counted', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      yield { isDone: false, text: 'Robin ' };
      await Promise.resolve();
      yield { isDone: true, text: 'Robin hikes.', totalTokens: 12 };
    }
    vi.mocked(startAnswer).mockResolvedValue({ ...STARTED, stream: stream() });
    vi.mocked(incrementModelCount).mockRejectedValue(new Error('MongoDB down'));
    const message = textMessage('Does Robin hike?', { responseId: 'R_FALLBACK' });

    await expect(answerWithLlm(fakeContext({ message }), vi.fn())).rejects.toThrow('MongoDB down');

    expect(vi.mocked(startAnswer).mock.lastCall?.[0].signal?.aborted).toBe(true);
  });
});
