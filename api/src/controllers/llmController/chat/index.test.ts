/** streamLlmResponse, with the chat provider faked. */
import { describe, expect, it, vi } from 'vitest';

import type { ChatEvent, ChatRequest } from '../providers/types.ts';
import type { ToolContext } from '../tools/types.ts';
import type { LlmStreamItem } from './index.ts';

import { TEST_SETTINGS } from '../../../../test/helpers/fakeSettings.ts';
import { logInfo } from '../../../utils/logger/index.ts';
import { getChatProvider } from '../providers/index.ts';
import { streamLlmResponse } from './index.ts';

vi.mock(import('../providers/index.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  getChatProvider: vi.fn(),
}));

// only the field that the tools write
const context = { message: { toolCalls: [] }, previousKnowledgeIds: [], userId: 'user-id' } as unknown as ToolContext;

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
      await collect(streamLlmResponse('System.', 'Question?', 'user-id', [], { context, model: 'openai:gpt-test' })),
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
        context,
        model: 'openrouter:openai/gpt-oss-20b:free',
      }),
    );

    expect(requests).toMatchObject([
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
      await collect(
        streamLlmResponse('System.', 'Question?', 'user-id', [], { context, model: 'anthropic:claude-test' }),
      );
    } finally {
      TEST_SETTINGS.LLM_REASONING_EFFORT = previous;
    }

    expect(requests[0]?.reasoningEffort).toBe('low');
  });

  it('logs the provider and the model of the request, then the timing and the usage of the response', async () => {
    fakeProvider(['Robin ', 'works.'], 18);

    await collect(streamLlmResponse('System.', 'Question?', 'user-id', [], { context, model: 'openai:gpt-test' }));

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

  it('runs no tool and sends no other request once its signal is aborted', async () => {
    const controller = new AbortController();
    const streamChat = vi.fn(async function* abortThenCall(): AsyncGenerator<ChatEvent> {
      await Promise.resolve();
      controller.abort();
      yield { calls: [{ id: 'a', input: {}, name: 'invented' }], turn: [], type: 'toolCalls' };
    });
    vi.mocked(getChatProvider).mockReturnValue({ streamChat });
    const options = { context, model: 'openai:gpt-test', signal: controller.signal };

    await expect(collect(streamLlmResponse('System.', 'Question?', 'user-id', [], options))).rejects.toThrow('aborted');
    expect(streamChat).toHaveBeenCalledOnce();
  });

  it('rejects on the first next() when the model id is invalid', async () => {
    const stream = streamLlmResponse('System.', 'Question?', 'user-id', [], { context, model: 'gpt-test' });

    await expect(stream.next()).rejects.toThrow('Invalid model "gpt-test"');
  });

  it('adds up the usage of every request when a tool asks for another one', async () => {
    const turns: ChatEvent[][] = [
      [
        { calls: [{ id: 'a', input: {}, name: 'invented' }], turn: [], type: 'toolCalls' },
        { type: 'usage', usage: { inputTokens: 10, outputTokens: 2, totalTokens: 12 } },
      ],
      [
        { text: 'Done.', type: 'text' },
        {
          type: 'usage',
          usage: { costUsd: 0.5, inputTokens: 20, outputTokens: 5, reasoningTokens: 3, totalTokens: 25 },
        },
      ],
    ];
    vi.mocked(getChatProvider).mockReturnValue({
      async *streamChat() {
        await Promise.resolve();
        yield* turns.shift() ?? [];
      },
    });

    const items = await collect(
      streamLlmResponse('System.', 'Question?', 'user-id', [], { context, model: 'openai:gpt-test' }),
    );

    expect(items.at(-1)).toStrictEqual({ isDone: true, isStreamDone: true, response: 'Done.', totalTokens: 37 });
    expect(vi.mocked(logInfo).mock.lastCall?.[2]).toMatchObject({
      costUsd: 0.5,
      inputTokens: 30,
      outputTokens: 7,
      reasoningTokens: 3,
      totalTokens: 37,
    });
  });
});
