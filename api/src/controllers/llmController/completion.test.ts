import { Readable } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ChatEvent, ChatProvider } from './providers/types.ts';

import { SETTINGS } from '../../../test/helpers/fakeSettings.ts';
import { logInfo } from '../../utils/logger.ts';
import { getSettings } from '../settingController/index.ts';
import { streamCompletion } from './completion.ts';
import { getChatProvider } from './providers/index.ts';

vi.mock('./providers/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getChatProvider: vi.fn(),
}));

const REQUEST = {
  history: [],
  model: 'openai:large',
  prompt: 'You are the assistant of Robin.',
  question: 'Does Robin hike?',
  toolContext: {
    knowledgeIdsInPrompt: [],
    logContext: { userId: 'visitor' },
    toolTrace: { embeddingTokens: 0, searchedKnowledges: [], toolCalls: [] },
  },
  userId: 'visitor',
};

afterEach(() => {
  vi.useRealTimers();
});

describe('streamCompletion, for what it asks', () => {
  it('should send the previous exchanges before the question', async () => {
    const streamChat = vi.fn<ChatProvider['streamChat']>(async function* answer() {
      await Promise.resolve();
      yield { text: 'Yes.', type: 'text' };
    });
    vi.mocked(getChatProvider).mockReturnValue({ streamChat });

    await streamCompletion({ ...REQUEST, history: [{ assistant: 'Robin climbs.', user: 'Hobbies?' }] }).next();

    expect(streamChat.mock.lastCall?.[0]).toMatchObject({
      messages: [
        { content: 'Hobbies?', role: 'user' },
        { content: 'Robin climbs.', role: 'assistant' },
        { content: 'Does Robin hike?', role: 'user' },
      ],
      system: 'You are the assistant of Robin.',
      userId: 'visitor',
    });
  });

  it('should ask the provider that the model id names', async () => {
    const streamChat = vi.fn<ChatProvider['streamChat']>(async function* answer() {
      await Promise.resolve();
      yield { text: 'Yes.', type: 'text' };
    });
    vi.mocked(getChatProvider).mockReturnValue({ streamChat });

    await streamCompletion({ ...REQUEST, model: 'openrouter:openai/gpt-oss-20b:free' }).next();

    expect(getChatProvider).toHaveBeenCalledExactlyOnceWith('openrouter');
    expect(streamChat.mock.lastCall?.[0].model).toBe('openai/gpt-oss-20b:free');
  });

  it('should refuse a model id without provider', async () => {
    await expect(streamCompletion({ ...REQUEST, model: 'gpt-test' }).next()).rejects.toThrow(
      'Invalid model "gpt-test"',
    );
  });

  it.each([
    ['low', 'low'],
    ['', undefined],
  ] as const)('should ask for the effort %j of LLM_REASONING_EFFORT', async (setting, reasoningEffort) => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_REASONING_EFFORT: setting });
    const streamChat = vi.fn<ChatProvider['streamChat']>(async function* answer() {
      await Promise.resolve();
      yield { text: 'Yes.', type: 'text' };
    });
    vi.mocked(getChatProvider).mockReturnValue({ streamChat });

    await streamCompletion(REQUEST).next();

    expect(streamChat.mock.lastCall?.[0].reasoningEffort).toBe(reasoningEffort);
  });

  it('should hand the provider the signal that stops the answer', async () => {
    const streamChat = vi.fn<ChatProvider['streamChat']>(async function* answer() {
      await Promise.resolve();
      yield { text: 'Yes.', type: 'text' };
    });
    vi.mocked(getChatProvider).mockReturnValue({ streamChat });
    const { signal } = new AbortController();

    await streamCompletion({ ...REQUEST, signal }).next();

    expect(streamChat.mock.lastCall?.[1]).toBe(signal);
  });
});

describe('streamCompletion, for what it gives', () => {
  it('should give the whole text so far after each piece, then the tokens', async () => {
    async function* streamChat(): AsyncGenerator<ChatEvent> {
      yield { text: 'Robin ', type: 'text' };
      await Promise.resolve();
      yield { text: 'hikes.', type: 'text' };
      yield { type: 'usage', usage: { inputTokens: 10, outputTokens: 2, totalTokens: 12 } };
    }
    vi.mocked(getChatProvider).mockReturnValue({ streamChat });

    const items = await Readable.from(streamCompletion(REQUEST)).toArray();

    expect(items).toStrictEqual([
      { isDone: false, text: 'Robin ' },
      { isDone: false, text: 'Robin hikes.' },
      { isDone: true, text: 'Robin hikes.', totalTokens: 12 },
    ]);
  });

  it('should add up the tokens when the answer takes two requests', async () => {
    const streamChat = vi
      .fn<ChatProvider['streamChat']>()
      .mockImplementationOnce(async function* nothing() {
        await Promise.resolve();
        yield { type: 'usage', usage: { inputTokens: 10, outputTokens: 2, totalTokens: 12 } };
      })
      .mockImplementationOnce(async function* answer() {
        yield { text: 'Yes.', type: 'text' };
        await Promise.resolve();
        yield { type: 'usage', usage: { inputTokens: 20, outputTokens: 5, totalTokens: 25 } };
      });
    vi.mocked(getChatProvider).mockReturnValue({ streamChat });

    const items = await Readable.from(streamCompletion(REQUEST)).toArray();

    expect(items).toStrictEqual([
      { isDone: false, text: 'Yes.' },
      { isDone: true, text: 'Yes.', totalTokens: 37 },
    ]);
  });
});

describe('streamCompletion, for the logs', () => {
  it('should log the model before it asks, without the text of the visitor', async () => {
    vi.mocked(getSettings).mockResolvedValue({ ...SETTINGS, LLM_REASONING_EFFORT: '' });
    async function* streamChat(): AsyncGenerator<ChatEvent> {
      await Promise.resolve();
      yield { text: 'Yes.', type: 'text' };
    }
    vi.mocked(getChatProvider).mockReturnValue({ streamChat });

    await streamCompletion(REQUEST).next();

    expect(logInfo).toHaveBeenCalledExactlyOnceWith({ userId: 'visitor' }, 'LLM request', {
      model: 'large',
      provider: 'openai',
      reasoningEffort: 'default',
    });
  });

  it('should log the time and the cost once the answer is complete', async () => {
    vi.useFakeTimers({ now: 0, toFake: ['Date'] });
    async function* streamChat(): AsyncGenerator<ChatEvent> {
      vi.setSystemTime(400);
      yield { text: 'Yes.', type: 'text' };
      await Promise.resolve();
      vi.setSystemTime(900);
      yield {
        type: 'usage',
        usage: { costUsd: 0.5, inputTokens: 20, outputTokens: 5, reasoningTokens: 3, totalTokens: 25 },
      };
    }
    vi.mocked(getChatProvider).mockReturnValue({ streamChat });

    await Readable.from(streamCompletion(REQUEST)).toArray();

    expect(logInfo).toHaveBeenLastCalledWith({ userId: 'visitor' }, 'LLM response', {
      costUsd: 0.5,
      durationMs: 900,
      firstTokenMs: 400,
      inputTokens: 20,
      model: 'large',
      outputTokens: 5,
      provider: 'openai',
      reasoningTokens: 3,
      totalTokens: 25,
    });
  });
});
