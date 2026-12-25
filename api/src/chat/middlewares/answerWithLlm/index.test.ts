/** What the visitor does not see of an answer. The rest is played in test/integration/chatLlm*.test.ts. */
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import type { LlmStreamItem } from '../../../controllers/llmController/completion.ts';
import type { ChatMessage } from '../../types.ts';

import {
  CONVERSATION_ID,
  fakeContext,
  fakeConversation,
  textMessage,
  USER_ID,
} from '../../../../test/helpers/chatFakes.ts';
import { createAnswerStream } from '../../../controllers/llmController/answer.ts';
import { findOrCreateLimiter, incrementModelCount } from '../../../controllers/llmController/limiter.ts';
import { getSetting } from '../../../controllers/settingController/index.ts';
import { MessageModel } from '../../../models/message/index.ts';
import { SemanticCacheModel } from '../../../models/semanticCache.ts';
import { logInfo } from '../../../utils/logger.ts';
import { answerWithLlm } from './index.ts';
import { lookUpQuestion } from './question.ts';

vi.mock('../../../controllers/llmController/answer.ts', () => ({ createAnswerStream: vi.fn() }));
vi.mock('../../../controllers/llmController/limiter.ts', () => ({
  findOrCreateLimiter: vi.fn(),
  getModelFromLimiter: vi.fn(() => Promise.resolve({ model: 'openai:large', modelSize: 'LARGE' })),
  incrementModelCount: vi.fn(),
}));
vi.mock('../../../controllers/responsesController/preparedAnswer.ts', () => ({ buildPreparedAnswer: vi.fn(() => []) }));
vi.mock('./question.ts', () => ({
  lookUpQuestion: vi.fn(() =>
    Promise.resolve({ cache: undefined, embedding: [], knowledges: [], language: 'en', text: 'Does Robin hike?' }),
  ),
}));

const ANSWER_STREAM = {
  previousKnowledges: [],
  prompt: 'The prompt.',
  toolTrace: { embeddingTokens: 0, searchedKnowledges: [], toolCalls: [] },
};

describe('answerWithLlm', () => {
  it('should leave the quota alone when a prepared answer covers the question', async () => {
    const message = textMessage('Its skills?', { responseId: 'R_SKILLS' });

    await answerWithLlm(fakeContext({ message }), vi.fn());

    expect(findOrCreateLimiter).not.toHaveBeenCalled();
  });

  it('should have the LLM read the conversation in the language of the page', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      await Promise.resolve();
      yield { isDone: true, text: 'Robin randonne.', totalTokens: 12 };
    }
    vi.mocked(createAnswerStream).mockResolvedValue({ ...ANSWER_STREAM, stream: stream() });
    const previous = textMessage('Bonjour', { _id: new Types.ObjectId('0000000000000000000000e0') });
    const message = textMessage('Why?', { detectedLanguage: 'en', language: 'fr', responseId: 'R_FALLBACK' });
    const conversation = fakeConversation({ messages: [previous, message] });

    await answerWithLlm(fakeContext({ conversation, message }), vi.fn());

    expect(vi.mocked(createAnswerStream).mock.lastCall?.[0]).toMatchObject({
      language: 'fr',
      previousMessages: [previous],
    });
  });

  it('should return when the text starts, before the next steps', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      yield { isDone: false, text: 'Robin ' };
      await new Promise(() => undefined);
    }
    vi.mocked(createAnswerStream).mockResolvedValue({ ...ANSWER_STREAM, stream: stream() });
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
    vi.mocked(createAnswerStream).mockResolvedValue({ ...ANSWER_STREAM, stream: stream() });
    vi.mocked(getSetting).mockResolvedValue(5); // LLM_TIMEOUT, in ms
    const message = textMessage('Does Robin hike?', { responseId: 'R_FALLBACK' });

    await answerWithLlm(fakeContext({ message }), vi.fn());

    expect(vi.mocked(createAnswerStream).mock.lastCall?.[0].signal?.aborted).toBe(true);
  });

  it('should keep the tools that the LLM called when its text does not start in time', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      await new Promise(() => undefined);
      yield { isDone: true, text: 'Too late.', totalTokens: 12 };
    }
    const toolTrace = {
      ...ANSWER_STREAM.toolTrace,
      toolCalls: [{ input: { query: 'hiking' }, name: 'search_knowledge' }],
    };
    vi.mocked(createAnswerStream).mockResolvedValue({ ...ANSWER_STREAM, stream: stream(), toolTrace });
    vi.mocked(getSetting).mockResolvedValue(5); // LLM_TIMEOUT, in ms
    const message = textMessage('Does Robin hike?', { responseId: 'R_FALLBACK' });

    await answerWithLlm(fakeContext({ message }), vi.fn());

    expect(message.toolCalls).toStrictEqual([{ input: { query: 'hiking' }, name: 'search_knowledge' }]);
  });

  it('should fail when the LLM fails before its text starts', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      await Promise.reject(new Error('Provider down'));
      yield { isDone: true, text: 'Never.', totalTokens: 12 };
    }
    vi.mocked(createAnswerStream).mockResolvedValue({ ...ANSWER_STREAM, stream: stream() });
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
    vi.mocked(createAnswerStream).mockResolvedValue({ ...ANSWER_STREAM, stream: stream() });
    vi.mocked(incrementModelCount).mockRejectedValue(new Error('MongoDB down'));
    const message = textMessage('Does Robin hike?', { responseId: 'R_FALLBACK' });

    await expect(answerWithLlm(fakeContext({ message }), vi.fn())).rejects.toThrow('MongoDB down');

    expect(vi.mocked(createAnswerStream).mock.lastCall?.[0].signal?.aborted).toBe(true);
  });
});

describe('answerWithLlm, when a step fails after the text of the LLM', () => {
  it('should keep the text above the error, without the layouts, which were not sent', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      await Promise.resolve();
      yield { isDone: true, text: 'One award.', totalTokens: 12 };
    }
    const toolTrace = {
      ...ANSWER_STREAM.toolTrace,
      toolCalls: [{ input: { categories: ['reward'] }, name: 'show_timeline' }],
    };
    vi.mocked(createAnswerStream).mockResolvedValue({ ...ANSWER_STREAM, stream: stream(), toolTrace });
    const cache = new SemanticCacheModel(); // not approved, so the LLM answers
    const question = { cache, embedding: [], knowledges: [], language: 'en', text: 'Awards?' };
    vi.mocked(lookUpQuestion).mockResolvedValue(question);
    const save = vi.spyOn(MessageModel.prototype, 'save').mockResolvedValue({});
    const message = new MessageModel({
      responseId: 'R_FALLBACK',
      userMessage: { content: { text: 'Awards?' }, type: 'DEFAULT' },
    }) as ChatMessage;

    await answerWithLlm(fakeContext({ message }), () => Promise.reject(new Error('No button')));
    await vi.waitFor(() => {
      expect(save).toHaveBeenCalled();
    });

    expect(message.toObject()).toMatchObject({
      error: { message: 'No button' },
      responseId: 'R_ERROR',
      responses: [{ content: { text: 'One award.' }, type: 'LLM_RESPONSE' }, { type: 'TEXT_RESPONSE' }],
    });
  });
});

describe('answerWithLlm, in the logs', () => {
  it('should name the model, and nothing of the question, when its text does not start in time', async () => {
    async function* stream(): AsyncGenerator<LlmStreamItem> {
      await new Promise(() => undefined);
      yield { isDone: true, text: 'Too late.', totalTokens: 12 };
    }
    vi.mocked(createAnswerStream).mockResolvedValue({ ...ANSWER_STREAM, stream: stream() });
    vi.mocked(getSetting).mockResolvedValue(5); // LLM_TIMEOUT, in ms
    const message = textMessage('Does Robin hike?', { responseId: 'R_FALLBACK' });

    await answerWithLlm(fakeContext({ message }), vi.fn());

    expect(logInfo).toHaveBeenCalledExactlyOnceWith(
      { conversationId: CONVERSATION_ID, userId: USER_ID },
      'The LLM did not start its answer in time',
      { model: 'openai:large' },
    );
  });

  it('should name the semantic cache, and nothing of the question, when it gives the answer', async () => {
    const cache = new SemanticCacheModel({
      _id: '0000000000000000000000d1',
      responses: [{ language: 'en', response: 'Robin hikes.' }],
      shouldUseCache: true,
    });
    const question = { cache, embedding: [], knowledges: [], language: 'en', text: 'Does Robin hike?' };
    vi.mocked(lookUpQuestion).mockResolvedValue(question);
    const message = textMessage('Does Robin hike?', { responseId: 'R_FALLBACK' });

    await answerWithLlm(fakeContext({ message }), vi.fn());

    expect(logInfo).toHaveBeenCalledExactlyOnceWith(
      { conversationId: CONVERSATION_ID, userId: USER_ID },
      'Answered from the semantic cache',
      { semanticCacheId: new Types.ObjectId('0000000000000000000000d1') },
    );
  });
});
