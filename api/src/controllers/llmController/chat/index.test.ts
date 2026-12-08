/** streamLlmResponse and getLlmResponse, with the chat provider faked. */
import { describe, expect, it, vi } from 'vitest';

import type { ChatEvent, ChatRequest } from '../providers/types.ts';
import type { LlmStreamItem } from './index.ts';

import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import { logInfo } from '../../../utils/logger/index.ts';
import { getChatProvider } from '../providers/index.ts';
import { getLlmResponse, streamLlmResponse } from './index.ts';

vi.mock(import('../providers/index.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  getChatProvider: vi.fn(),
}));

/** Fakes the provider: it records the request and streams the texts, then the usage. */
function fakeProvider(texts: string[], totalTokens = 30): ChatRequest[] {
  const requests: ChatRequest[] = [];
  vi.mocked(getChatProvider).mockReturnValue({
    async *streamChat(request: ChatRequest): AsyncGenerator<ChatEvent> {
      requests.push(request);
      for (const text of texts) {
        await Promise.resolve();
        yield { text, type: 'text' };
      }
      yield { type: 'usage', usage: { inputTokens: 10, outputTokens: totalTokens - 10, totalTokens } };
    },
  });
  return requests;
}

async function collect(stream: AsyncGenerator<LlmStreamItem>): Promise<LlmStreamItem[]> {
  const items: LlmStreamItem[] = [];
  for await (const item of stream) items.push(item);
  return items;
}

describe('streamLlmResponse', () => {
  it('yields the whole text so far after each piece, then the tokens of the provider', async () => {
    fakeProvider(['Robin ', 'works.'], 18);

    expect(
      await collect(streamLlmResponse('System.', 'Question?', 'user-id', [], { model: 'openai:gpt-test' })),
    ).toStrictEqual([
      { content: 'Robin ', isDone: false, isStreamDone: false, response: 'Robin ' },
      { content: 'works.', isDone: false, isStreamDone: false, response: 'Robin works.' },
      { isDone: true, isStreamDone: true, response: 'Robin works.', totalTokens: 18 },
    ]);
    expect(getChatProvider).toHaveBeenCalledWith('openai');
  });

  it('sends the system prompt, the history as user and assistant turns, then the question', async () => {
    const requests = fakeProvider([]);
    const userId = { toString: () => 'object-id' };

    await collect(
      streamLlmResponse('System.', 'Question?', userId, [{ assistant: 'A1', user: 'Q1' }], {
        model: 'openrouter:openai/gpt-oss-20b:free',
      }),
    );

    expect(requests).toStrictEqual([
      {
        messages: [
          { content: 'Q1', role: 'user' },
          { content: 'A1', role: 'assistant' },
          { content: 'Question?', role: 'user' },
        ],
        model: 'openai/gpt-oss-20b:free',
        system: 'System.',
        userId: 'object-id',
      },
    ]);
  });

  it('sends the LLM_REASONING_EFFORT setting when it is set', async () => {
    const requests = fakeProvider([]);
    const previous = TEST_SETTINGS.LLM_REASONING_EFFORT;
    TEST_SETTINGS.LLM_REASONING_EFFORT = 'low';
    try {
      await collect(streamLlmResponse('System.', 'Question?', 'user-id', [], { model: 'anthropic:claude-test' }));
    } finally {
      TEST_SETTINGS.LLM_REASONING_EFFORT = previous;
    }

    expect(requests[0]?.reasoningEffort).toBe('low');
  });

  it('logs the provider and the model of the request, then the timing and the usage of the response', async () => {
    fakeProvider(['Robin ', 'works.'], 18);

    await collect(streamLlmResponse('System.', 'Question?', 'user-id', [], { model: 'openai:gpt-test' }));

    expect(vi.mocked(logInfo).mock.calls).toStrictEqual([
      [{ userId: 'user-id' }, 'LLM request', { model: 'gpt-test', provider: 'openai', reasoningEffort: 'default' }],
      [
        { userId: 'user-id' },
        'LLM response',
        {
          durationMs: expect.any(Number) as number,
          firstTokenMs: expect.any(Number) as number,
          inputTokens: 10,
          model: 'gpt-test',
          outputTokens: 8,
          provider: 'openai',
          totalTokens: 18,
        },
      ],
    ]);
  });

  it('rejects on the first next() when the model id is invalid', async () => {
    const stream = streamLlmResponse('System.', 'Question?', 'user-id', [], { model: 'gpt-test' });

    await expect(stream.next()).rejects.toThrow('Invalid model "gpt-test"');
  });
});

describe('getLlmResponse', () => {
  it('returns the whole answer and its tokens', async () => {
    fakeProvider(['An ', 'answer.'], 12);

    expect(await getLlmResponse('System.', 'Question?', 'test', [], { model: 'openai:gpt-test' })).toStrictEqual({
      response: 'An answer.',
      totalTokens: 12,
    });
  });
});
