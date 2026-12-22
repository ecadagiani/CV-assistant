/** The Anthropic adapter, with the Anthropic client mocked. */
/* eslint-disable @typescript-eslint/naming-convention -- the Anthropic API fields are snake_case */
import { describe, expect, it, vi } from 'vitest';

import type { ChatRequest } from '../types.ts';

import { collectEvents, TWO_RESULTS, TWO_TOOLS } from '../../../../../test/helpers/providerTools.ts';
import { anthropicProvider, getAnthropicClient } from './index.ts';

const REQUEST: ChatRequest = {
  messages: [
    { content: 'Q1', role: 'user' },
    { content: '', role: 'assistant' },
    { content: 'Question?', role: 'user' },
  ],
  model: 'claude-haiku-5-5',
  system: 'System.',
  userId: 'user-id',
};

type Block = { id: string; input: object; name: string; type: 'tool_use' } | { type: string };

/**
 * A MessageStream: its events, then the final message with its usage. `content` is the final message, and `json` gives
 * the pieces of the input of its tool calls, by index of their block.
 */
function messageStream(texts: string[], content: Block[] = [], json: Record<number, string[]> = {}) {
  return {
    finalMessage: () =>
      Promise.resolve({
        content,
        usage: { cache_creation_input_tokens: null, cache_read_input_tokens: 4, input_tokens: 10, output_tokens: 6 },
      }),
    async *[Symbol.asyncIterator]() {
      yield { message: {}, type: 'message_start' };
      for (const text of texts) {
        await Promise.resolve();
        yield { delta: { text, type: 'text_delta' }, index: 0, type: 'content_block_delta' };
      }
      yield { delta: { thinking: 'hmm', type: 'thinking_delta' }, index: 0, type: 'content_block_delta' };
      for (const [index, pieces] of Object.entries(json)) {
        for (const piece of pieces) {
          const delta = { partial_json: piece, type: 'input_json_delta' };
          yield { delta, index: Number(index), type: 'content_block_delta' };
        }
      }
    },
  };
}

describe('anthropicProvider.streamChat', () => {
  it('streams the text deltas, then the tokens of the final message', async () => {
    const stream = vi
      .spyOn(getAnthropicClient().beta.messages, 'stream')
      .mockReturnValue(messageStream(['Robin ', 'works.']));

    expect(await collectEvents(anthropicProvider.streamChat(REQUEST))).toStrictEqual([
      { text: 'Robin ', type: 'text' },
      { text: 'works.', type: 'text' },
      // the cached tokens of the prompt count as input
      { type: 'usage', usage: { inputTokens: 14, outputTokens: 6, totalTokens: 20 } },
    ]);
    expect(stream).toHaveBeenCalledWith({
      max_tokens: 16_000,
      // the empty assistant message is left out: the API rejects empty text
      messages: [
        { content: 'Q1', role: 'user' },
        { content: 'Question?', role: 'user' },
      ],
      metadata: { user_id: 'user-id' },
      model: 'claude-haiku-5-5',
      system: 'System.',
    });
  });

  it.each([
    ['high', 'high'],
    ['minimal', 'low'],
    ['none', 'low'],
  ] as const)('sends the effort %s as %s', async (effort, expected) => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream([]));

    await collectEvents(anthropicProvider.streamChat({ ...REQUEST, reasoningEffort: effort }));

    expect(stream).toHaveBeenCalledWith(expect.objectContaining({ output_config: { effort: expected } }));
  });

  it('sends the calls of the turn once complete, with the whole turn, thinking included', async () => {
    const content = [
      { signature: 'signed', thinking: '', type: 'thinking' },
      // the SDK repairs a truncated input: only the pieces of the stream tell
      { id: 'a', input: { word: 'zebu' }, name: 'lookup', type: 'tool_use' },
      { id: 'b', input: {}, name: 'mark', type: 'tool_use' },
      { id: 'c', input: {}, name: 'mark', type: 'tool_use' },
    ];
    const json = { 1: ['{"wo', 'rd":"zebu"}'], 2: ['{"word":"ze'] };
    vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream([], content, json));

    const [toolCalls, usage] = await collectEvents(anthropicProvider.streamChat({ ...REQUEST, tools: TWO_TOOLS }));

    expect(toolCalls).toStrictEqual({
      calls: [
        { id: 'a', input: { word: 'zebu' }, name: 'lookup' },
        { id: 'b', input: undefined, name: 'mark' },
        { id: 'c', input: {}, name: 'mark' },
      ],
      turn: content,
      type: 'toolCalls',
    });
    expect(usage?.type).toBe('usage');
  });

  it('sends an earlier turn back unchanged, then its results in one message', async () => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream([]));
    const turn = [{ signature: 'signed', thinking: '', type: 'thinking' }];

    await collectEvents(anthropicProvider.streamChat({ ...REQUEST, rounds: [{ results: TWO_RESULTS, turn }] }));

    expect(stream.mock.lastCall?.[0].messages.slice(2)).toStrictEqual([
      { content: turn, role: 'assistant' },
      {
        content: [
          { content: 'found zebu', tool_use_id: 'a', type: 'tool_result' },
          { content: 'Done.', tool_use_id: 'b', type: 'tool_result' },
        ],
        role: 'user',
      },
    ]);
  });

  it('leaves the blank text out of an earlier turn, and keeps its other blocks in order', async () => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream([]));
    const thinking = { signature: 'signed', thinking: '', type: 'thinking' };
    const redacted = { data: 'opaque', type: 'redacted_thinking' };
    const written = { citations: null, text: 'Let me see.\n', type: 'text' };
    const call = { id: 'a', input: { word: 'zebu' }, name: 'lookup', type: 'tool_use' };
    const blank = { citations: null, text: '\n\n', type: 'text' };
    const turn = [thinking, blank, redacted, written, blank, call];

    await collectEvents(anthropicProvider.streamChat({ ...REQUEST, rounds: [{ results: TWO_RESULTS, turn }] }));

    expect(stream.mock.lastCall?.[0].messages[2]?.content).toStrictEqual([thinking, redacted, written, call]);
  });

  it('keeps every tool in the request, and withholds all of them or only some', async () => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream([]));
    const paramsFor = async (withheldTools: string[]) => {
      await collectEvents(anthropicProvider.streamChat({ ...REQUEST, tools: TWO_TOOLS, withheldTools }));
      return stream.mock.lastCall?.[0];
    };

    const free = await paramsFor([]);
    const none = await paramsFor(['lookup', 'mark']);
    const some = await paramsFor(['lookup']);

    expect(free?.tools).toStrictEqual(
      TWO_TOOLS.map(({ description, inputSchema, name }) => ({ description, input_schema: inputSchema, name })),
    );
    expect(free).not.toHaveProperty('tool_choice');
    expect(none).toStrictEqual({ ...free, tool_choice: { type: 'none' } });
    expect(some).toStrictEqual({
      ...free,
      betas: ['inline-tools-2026-09-15'],
      messages: [
        ...(free?.messages ?? []),
        {
          content: [{ tool: { name: 'lookup', type: 'tool_reference' }, type: 'tool_removal' }],
          role: 'system',
        },
      ],
    });
  });

  it('keeps a withdrawal before the turn that followed it, once every tool is withheld', async () => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream([]));
    const turn = [{ signature: 'signed', thinking: '', type: 'thinking' }];
    const rounds = [
      { results: TWO_RESULTS, turn },
      { results: TWO_RESULTS, turn, withheldTools: ['lookup'] },
    ];

    await collectEvents(
      anthropicProvider.streamChat({ ...REQUEST, rounds, tools: TWO_TOOLS, withheldTools: ['lookup', 'mark'] }),
    );

    const params = stream.mock.lastCall?.[0];
    expect(params?.messages.slice(-5).map(({ role }) => role)).toStrictEqual([
      'assistant',
      'user',
      'system',
      'assistant',
      'user',
    ]);
    expect(params).toMatchObject({ betas: ['inline-tools-2026-09-15'], tool_choice: { type: 'none' } });
  });
});
