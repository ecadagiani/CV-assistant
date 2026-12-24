/** The tools of the OpenRouter adapter, with the client of its SDK mocked. */
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';

import type { ChatRequest } from '../types.ts';

import { getOpenRouterClient, openRouterProvider } from './index.ts';

const REQUEST: ChatRequest = {
  messages: [{ content: 'Question?', role: 'user' }],
  model: 'qwen/qwen3-32b',
  system: 'System.',
  userId: 'user-id',
};

const TOOLS = [
  { description: 'Looks a word up.', inputSchema: { type: 'object' }, name: 'lookup' },
  { description: 'Marks the answer.', inputSchema: { type: 'object' }, name: 'mark' },
];

describe('openRouterProvider.streamChat, for the tools', () => {
  it('should put together the pieces of the calls, even when the chunks mix them', async () => {
    vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(
      Readable.from([
        {
          choices: [{ delta: { toolCalls: [{ function: { arguments: '', name: 'lookup' }, id: 'a', index: 0 }] } }],
        },
        {
          choices: [
            {
              delta: {
                toolCalls: [
                  { function: { arguments: '{"word":' }, index: 0 },
                  { function: { arguments: '{"word":"ze', name: 'mark' }, id: 'b', index: 1 },
                ],
              },
            },
          ],
        },
        { choices: [{ delta: { toolCalls: [{ function: { arguments: '"zebu"}' }, index: 0 }] } }] },
      ]) as never,
    );

    const first = await openRouterProvider.streamChat({ ...REQUEST, tools: TOOLS }).next();

    expect(first.value).toMatchObject({
      calls: [
        { id: 'a', input: { word: 'zebu' }, name: 'lookup' },
        { id: 'b', input: undefined, name: 'mark' },
      ],
      type: 'toolCalls',
    });
  });

  it('should give the whole turn with its calls, reasoning included', async () => {
    vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(
      Readable.from([
        { choices: [{ delta: { reasoningDetails: [{ text: 'h', type: 'reasoning.text' }] } }] },
        { choices: [{ delta: { reasoningDetails: [{ signature: 'signed', type: 'reasoning.text' }] } }] },
        { choices: [{ delta: { content: 'Wait.' } }] },
        {
          choices: [{ delta: { toolCalls: [{ function: { arguments: '{}', name: 'mark' }, id: 'a', index: 0 }] } }],
        },
      ]) as never,
    );

    const events = await Readable.from(openRouterProvider.streamChat({ ...REQUEST, tools: TOOLS })).toArray();

    expect(events[1]).toMatchObject({
      turn: {
        content: 'Wait.',
        reasoningDetails: [{ signature: 'signed', text: 'h', type: 'reasoning.text' }],
        role: 'assistant',
        toolCalls: [{ function: { arguments: '{}', name: 'mark' }, id: 'a', type: 'function' }],
      },
      type: 'toolCalls',
    });
  });

  it('should send an earlier turn back as it was, then one message for each result', async () => {
    const send = vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(Readable.from([]) as never);
    const results = [
      { callId: 'a', text: 'found zebu' },
      { callId: 'b', text: 'Done.' },
    ];
    const turn = { content: 'Wait.', role: 'assistant', toolCalls: [] };

    await openRouterProvider.streamChat({ ...REQUEST, rounds: [{ results, turn }] }).next();

    expect(send.mock.lastCall?.[0].chatRequest.messages).toStrictEqual([
      { content: 'System.', role: 'system' },
      { content: 'Question?', role: 'user' },
      { content: 'Wait.', role: 'assistant', toolCalls: [] },
      { content: 'found zebu', role: 'tool', toolCallId: 'a' },
      { content: 'Done.', role: 'tool', toolCallId: 'b' },
    ]);
  });

  it.each([[[]], [['lookup']], [['lookup', 'mark']]])(
    'should declare every tool when it withholds %j',
    async (withheldTools) => {
      const send = vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(Readable.from([]) as never);

      await openRouterProvider.streamChat({ ...REQUEST, tools: TOOLS, withheldTools }).next();

      expect(send.mock.lastCall?.[0].chatRequest.tools).toStrictEqual([
        {
          function: { description: 'Looks a word up.', name: 'lookup', parameters: { type: 'object' } },
          type: 'function',
        },
        {
          function: { description: 'Marks the answer.', name: 'mark', parameters: { type: 'object' } },
          type: 'function',
        },
      ]);
    },
  );

  // OpenRouter cannot withhold only some of the tools
  it.each([
    [[], undefined],
    [['lookup'], 'none'],
    [['lookup', 'mark'], 'none'],
  ])('should send, when it withholds %j, the tool choice %j', async (withheldTools, toolChoice) => {
    const send = vi.spyOn(getOpenRouterClient().chat, 'send').mockResolvedValue(Readable.from([]) as never);

    await openRouterProvider.streamChat({ ...REQUEST, tools: TOOLS, withheldTools }).next();

    expect(send.mock.lastCall?.[0].chatRequest.toolChoice).toBe(toolChoice);
  });
});
