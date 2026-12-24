/** The tools of the Anthropic adapter, with the client of its SDK mocked. */
/* eslint-disable @typescript-eslint/naming-convention -- the Anthropic API fields are snake_case */
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';

import type { ChatRequest } from './types.ts';

import { anthropicProvider, getAnthropicClient } from './anthropic.ts';

const REQUEST: ChatRequest = {
  messages: [{ content: 'Question?', role: 'user' }],
  model: 'claude-haiku-5-5',
  system: 'System.',
  userId: 'user-id',
};

const TOOLS = [
  { description: 'Looks a word up.', inputSchema: { type: 'object' }, name: 'lookup' },
  { description: 'Marks the answer.', inputSchema: { type: 'object' }, name: 'mark' },
];

/** What the SDK gives: the events of the stream, then the whole message. */
function messageStream(events: object[] = [], content: object[] = []) {
  const usage = { cache_creation_input_tokens: null, cache_read_input_tokens: 4, input_tokens: 10, output_tokens: 6 };
  return Object.assign(Readable.from(events), { finalMessage: () => Promise.resolve({ content, usage }) }) as never;
}

describe('anthropicProvider.streamChat, for the tools', () => {
  it('should give the input of a call as the model wrote it, undefined when it is truncated', async () => {
    const events = [
      { delta: { partial_json: '{"wo', type: 'input_json_delta' }, index: 0, type: 'content_block_delta' },
      { delta: { partial_json: 'rd":"zebu"}', type: 'input_json_delta' }, index: 0, type: 'content_block_delta' },
      { delta: { partial_json: '{"word":"ze', type: 'input_json_delta' }, index: 1, type: 'content_block_delta' },
    ];
    const content = [
      { id: 'a', input: { word: 'zebu' }, name: 'lookup', type: 'tool_use' },
      // the SDK repairs a truncated input: only the pieces of the stream tell
      { id: 'b', input: { word: 'ze' }, name: 'lookup', type: 'tool_use' },
      { id: 'c', input: {}, name: 'mark', type: 'tool_use' },
    ];
    vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream(events, content));

    const first = await anthropicProvider.streamChat({ ...REQUEST, tools: TOOLS }).next();

    expect(first.value).toMatchObject({
      calls: [
        { id: 'a', input: { word: 'zebu' }, name: 'lookup' },
        { id: 'b', input: undefined, name: 'lookup' },
        { id: 'c', input: {}, name: 'mark' },
      ],
      type: 'toolCalls',
    });
  });

  it('should give the whole turn with its calls, thinking included', async () => {
    const content = [
      { signature: 'signed', thinking: '', type: 'thinking' },
      { id: 'a', input: {}, name: 'mark', type: 'tool_use' },
    ];
    vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream([], content));

    const first = await anthropicProvider.streamChat({ ...REQUEST, tools: TOOLS }).next();

    expect(first.value).toMatchObject({
      turn: [
        { signature: 'signed', thinking: '', type: 'thinking' },
        { id: 'a', input: {}, name: 'mark', type: 'tool_use' },
      ],
    });
  });

  it('should send an earlier turn back as it was, then its results in one message', async () => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream());
    const results = [
      { callId: 'a', text: 'found zebu' },
      { callId: 'b', text: 'Done.' },
    ];
    const turn = [{ signature: 'signed', thinking: '', type: 'thinking' }];

    await anthropicProvider.streamChat({ ...REQUEST, rounds: [{ results, turn }] }).next();

    expect(stream.mock.lastCall?.[0].messages).toStrictEqual([
      { content: 'Question?', role: 'user' },
      { content: [{ signature: 'signed', thinking: '', type: 'thinking' }], role: 'assistant' },
      {
        content: [
          { content: 'found zebu', tool_use_id: 'a', type: 'tool_result' },
          { content: 'Done.', tool_use_id: 'b', type: 'tool_result' },
        ],
        role: 'user',
      },
    ]);
  });

  it('should leave the blank text out of an earlier turn, which the API rejects', async () => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream());
    const turn = [
      { citations: null, text: '\n\n', type: 'text' },
      { data: 'opaque', type: 'redacted_thinking' },
      { citations: null, text: 'Let me see.\n', type: 'text' },
      { id: 'a', input: {}, name: 'mark', type: 'tool_use' },
    ];

    await anthropicProvider.streamChat({ ...REQUEST, rounds: [{ results: [], turn }] }).next();

    expect(stream.mock.lastCall?.[0].messages[1]?.content).toStrictEqual([
      { data: 'opaque', type: 'redacted_thinking' },
      { citations: null, text: 'Let me see.\n', type: 'text' },
      { id: 'a', input: {}, name: 'mark', type: 'tool_use' },
    ]);
  });

  // Claude ties its thinking to the tools that it had: they stay in every request
  it.each([[[]], [['lookup']], [['lookup', 'mark']]])(
    'should declare every tool when it withholds %j',
    async (withheldTools) => {
      const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream());

      await anthropicProvider.streamChat({ ...REQUEST, tools: TOOLS, withheldTools }).next();

      expect(stream.mock.lastCall?.[0].tools).toStrictEqual([
        { description: 'Looks a word up.', input_schema: { type: 'object' }, name: 'lookup' },
        { description: 'Marks the answer.', input_schema: { type: 'object' }, name: 'mark' },
      ]);
    },
  );

  it.each([
    [[], undefined],
    [['lookup'], undefined],
    [['lookup', 'mark'], { type: 'none' }],
  ])('should send, when it withholds %j, the tool choice %j', async (withheldTools, toolChoice) => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream());

    await anthropicProvider.streamChat({ ...REQUEST, tools: TOOLS, withheldTools }).next();

    expect(stream.mock.lastCall?.[0].tool_choice).toStrictEqual(toolChoice);
  });

  it('should take back a tool with a system message when it withholds only some of them', async () => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream());

    await anthropicProvider.streamChat({ ...REQUEST, tools: TOOLS, withheldTools: ['lookup'] }).next();

    expect(stream.mock.lastCall?.[0]).toMatchObject({
      betas: ['inline-tools-2026-09-15'],
      messages: [
        { content: 'Question?', role: 'user' },
        { content: [{ tool: { name: 'lookup', type: 'tool_reference' }, type: 'tool_removal' }], role: 'system' },
      ],
    });
  });

  it('should repeat the system message where it was sent, before the turn that followed it', async () => {
    const stream = vi.spyOn(getAnthropicClient().beta.messages, 'stream').mockReturnValue(messageStream());

    await anthropicProvider
      .streamChat({
        ...REQUEST,
        rounds: [
          { results: [{ callId: 'a', text: 'found zebu' }], turn: [] },
          { results: [{ callId: 'b', text: 'Done.' }], turn: [], withheldTools: ['lookup'] },
        ],
        tools: TOOLS,
        withheldTools: ['lookup', 'mark'],
      })
      .next();

    expect(stream.mock.lastCall?.[0]).toMatchObject({
      betas: ['inline-tools-2026-09-15'],
      messages: [
        { role: 'user' },
        { role: 'assistant' },
        { role: 'user' },
        { role: 'system' },
        { role: 'assistant' },
        { role: 'user' },
      ],
    });
  });
});
