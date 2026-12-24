/** The tools of the OpenAI adapter, with the client of its SDK mocked. */
/* eslint-disable @typescript-eslint/naming-convention -- the OpenAI API fields are snake_case */
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';

import type { ChatRequest } from './types.ts';

import { getOpenAiClient, openAiProvider } from './openai.ts';

const REQUEST: ChatRequest = {
  messages: [{ content: 'Question?', role: 'user' }],
  model: 'gpt-test',
  system: 'System.',
  userId: 'user-id',
};

const TOOLS = [
  { description: 'Looks a word up.', inputSchema: { type: 'object' }, name: 'lookup' },
  { description: 'Marks the answer.', inputSchema: { type: 'object' }, name: 'mark' },
];

describe('openAiProvider.streamChat, for the tools', () => {
  it('should give the calls with the whole turn, reasoning included', async () => {
    vi.spyOn(getOpenAiClient().responses, 'create').mockResolvedValue(
      Readable.from([
        { item: { encrypted_content: 'secret', type: 'reasoning' }, type: 'response.output_item.done' },
        {
          item: { arguments: '{"word":"zebu"}', call_id: 'a', name: 'lookup', type: 'function_call' },
          type: 'response.output_item.done',
        },
        {
          item: { arguments: '{"word":"ze', call_id: 'b', name: 'mark', type: 'function_call' },
          type: 'response.output_item.done',
        },
      ]) as never,
    );

    const events = await Readable.from(openAiProvider.streamChat({ ...REQUEST, tools: TOOLS })).toArray();

    expect(events).toStrictEqual([
      {
        calls: [
          { id: 'a', input: { word: 'zebu' }, name: 'lookup' },
          { id: 'b', input: undefined, name: 'mark' },
        ],
        turn: [
          { encrypted_content: 'secret', type: 'reasoning' },
          { arguments: '{"word":"zebu"}', call_id: 'a', name: 'lookup', type: 'function_call' },
          { arguments: '{"word":"ze', call_id: 'b', name: 'mark', type: 'function_call' },
        ],
        type: 'toolCalls',
      },
    ]);
  });

  it('should send an earlier turn back as it was, then its results', async () => {
    const create = vi.spyOn(getOpenAiClient().responses, 'create').mockResolvedValue(Readable.from([]) as never);
    const results = [
      { callId: 'a', text: 'found zebu' },
      { callId: 'b', text: 'Done.' },
    ];
    const turn = [{ encrypted_content: 'secret', type: 'reasoning' }];

    await openAiProvider.streamChat({ ...REQUEST, rounds: [{ results, turn }] }).next();

    expect(create.mock.lastCall?.[0].input).toStrictEqual([
      { content: 'Question?', role: 'user' },
      { encrypted_content: 'secret', type: 'reasoning' },
      { call_id: 'a', output: 'found zebu', type: 'function_call_output' },
      { call_id: 'b', output: 'Done.', type: 'function_call_output' },
    ]);
  });

  it.each([[[]], [['lookup']], [['lookup', 'mark']]])(
    'should declare every tool when it withholds %j',
    async (withheldTools) => {
      const create = vi.spyOn(getOpenAiClient().responses, 'create').mockResolvedValue(Readable.from([]) as never);

      await openAiProvider.streamChat({ ...REQUEST, tools: TOOLS, withheldTools }).next();

      expect(create.mock.lastCall?.[0].tools).toStrictEqual([
        {
          description: 'Looks a word up.',
          name: 'lookup',
          parameters: { type: 'object' },
          strict: false,
          type: 'function',
        },
        {
          description: 'Marks the answer.',
          name: 'mark',
          parameters: { type: 'object' },
          strict: false,
          type: 'function',
        },
      ]);
    },
  );

  it.each([
    [[], undefined],
    [['lookup'], { mode: 'auto', tools: [{ name: 'mark', type: 'function' }], type: 'allowed_tools' }],
    [['lookup', 'mark'], 'none'],
  ])('should send, when it withholds %j, the tool choice %j', async (withheldTools, toolChoice) => {
    const create = vi.spyOn(getOpenAiClient().responses, 'create').mockResolvedValue(Readable.from([]) as never);

    await openAiProvider.streamChat({ ...REQUEST, tools: TOOLS, withheldTools }).next();

    expect(create.mock.lastCall?.[0].tool_choice).toStrictEqual(toolChoice);
  });
});
