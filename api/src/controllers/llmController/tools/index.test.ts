/** streamWithTools, with a scripted provider and tools of the test in place of the registry. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import type { ChatEvent, ChatRequest } from '../providers/types.ts';
import type { LlmTool, ToolContext } from './types.ts';

import { streamWithTools } from './index.ts';
import { TOOLS } from './registry.ts';
import { defineTool } from './types.ts';

const { runLookup, runMark } = vi.hoisted(() => ({
  runLookup: vi.fn(({ word }: { word: string }) => Promise.resolve(`found ${word}`)),
  runMark: vi.fn(),
}));

vi.mock('./registry.ts', () => ({ TOOLS: [] }));

const lookup = defineTool({
  description: 'Looks a word up.',
  input: z.strictObject({ word: z.string().trim().min(1) }),
  kind: 'lookup',
  name: 'lookup',
  run: runLookup,
});
const mark = defineTool({
  description: 'Marks the answer.',
  input: z.strictObject({ color: z.enum(['blue', 'red']).optional() }),
  kind: 'action',
  name: 'mark',
  run: runMark,
});

const REQUEST: ChatRequest = {
  messages: [{ content: 'Question?', role: 'user' }],
  model: 'model',
  system: 'System.',
  userId: 'user-id',
};
const USAGE = { inputTokens: 1, outputTokens: 1, totalTokens: 2 };

const text = (value: string): ChatEvent => ({ text: value, type: 'text' });
const usage: ChatEvent = { type: 'usage', usage: USAGE };
/** The turn of a model that calls these tools, whose ids are call-0, call-1... */
function turnOf(...calls: [name: string, input: unknown][]): ChatEvent {
  return {
    calls: calls.map(([name, input], index) => ({ id: `call-${String(index)}`, input, name })),
    turn: 'the turn',
    type: 'toolCalls',
  };
}

function fakeContext(): ToolContext {
  // only the field that the layer writes
  return { message: { toolCalls: [] }, previousKnowledgeIds: [], userId: 'user-id' } as unknown as ToolContext;
}

/** Runs an answer whose requests give these events, one list per request. */
async function answer(
  turns: ChatEvent[][],
  {
    context = fakeContext(),
    maxRounds = 1,
    signal,
  }: { context?: ToolContext } & Partial<Parameters<typeof streamWithTools>[3]> = {},
) {
  const requests: ChatRequest[] = [];
  const provider = {
    async *streamChat(request: ChatRequest): AsyncGenerator<ChatEvent> {
      const events = turns[requests.length];
      requests.push(request);
      if (!events) throw new Error('One request too many');
      await Promise.resolve();
      yield* events;
    },
  };
  const events: ChatEvent[] = [];
  for await (const event of streamWithTools(provider, REQUEST, context, { maxRounds, signal })) events.push(event);
  return { events, requests, toolCalls: context.message.toolCalls };
}

function useTools(...tools: LlmTool[]) {
  (TOOLS as LlmTool[]).splice(0, Infinity, ...tools);
}

beforeEach(() => {
  useTools(lookup, mark);
});

describe('streamWithTools', () => {
  it('passes the text and the usage of an answer without tool call, in one request', async () => {
    const { events, requests, toolCalls } = await answer([[text('An '), text('answer.'), usage]]);

    expect(events).toStrictEqual([text('An '), text('answer.'), usage]);
    expect(requests).toHaveLength(1);
    expect(toolCalls).toStrictEqual([]);
  });

  it('offers each tool with the JSON Schema of its input', async () => {
    const { requests } = await answer([[usage]]);

    expect(requests[0]).toStrictEqual({
      ...REQUEST,
      rounds: [],
      tools: [
        {
          description: 'Looks a word up.',
          inputSchema: {
            additionalProperties: false,
            properties: { word: { minLength: 1, type: 'string' } },
            required: ['word'],
            type: 'object',
          },
          name: 'lookup',
        },
        {
          description: 'Marks the answer.',
          inputSchema: {
            additionalProperties: false,
            properties: { color: { enum: ['blue', 'red'], type: 'string' } },
            type: 'object',
          },
          name: 'mark',
        },
      ],
      withheldTools: [],
    });
  });

  it('gives what a lookup found to the model, which answers with every other request the same', async () => {
    const { events, requests, toolCalls } = await answer([
      [turnOf(['lookup', { word: ' zebu ' }]), usage],
      [text('A zebu.'), usage],
    ]);

    expect(runLookup).toHaveBeenCalledWith({ word: 'zebu' }, expect.anything());
    expect(toolCalls).toStrictEqual([{ input: { word: 'zebu' }, name: 'lookup' }]);
    expect(requests[1]).toStrictEqual({
      ...requests[0],
      rounds: [{ results: [{ callId: 'call-0', text: 'found zebu' }], turn: 'the turn' }],
      // the last request allowed: the model has to answer
      withheldTools: ['lookup'],
    });
    expect(events).toStrictEqual([usage, text('A zebu.'), usage]);
  });

  it('runs an action without asking the model again', async () => {
    const context = fakeContext();

    const { events, requests, toolCalls } = await answer(
      [[text('Blue.'), turnOf(['mark', { color: 'blue' }]), usage]],
      { context },
    );

    expect(runMark).toHaveBeenCalledWith({ color: 'blue' }, context);
    expect(requests).toHaveLength(1);
    expect(events).toStrictEqual([text('Blue.'), usage]);
    expect(toolCalls).toStrictEqual([{ input: { color: 'blue' }, name: 'mark' }]);
  });

  it('gives a result to every call of a turn, in order', async () => {
    const { requests } = await answer([
      [turnOf(['mark', {}], ['lookup', { word: 'a' }], ['lookup', { word: 'b' }])],
      [text('Both.')],
    ]);

    expect(requests[1]?.rounds?.[0]?.results).toStrictEqual([
      { callId: 'call-0', text: 'Done.' },
      { callId: 'call-1', text: 'found a' },
      { callId: 'call-2', text: 'found b' },
    ]);
  });

  it.each<[string, string, [name: string, input: unknown][], number]>([
    ['a lookup beside text', 'Blue.', [['lookup', { word: 'a' }]], 2],
    [
      'a lookup then an action',
      'Blue.',
      [
        ['lookup', { word: 'a' }],
        ['mark', {}],
      ],
      2,
    ],
    ['an action beside text', 'Blue.', [['mark', {}]], 1],
    ['a refused action beside text', 'Blue.', [['mark', { color: 'green' }]], 1],
    ['an unknown name beside text', 'Blue.', [['invented', {}]], 1],
    ['an action alone', '', [['mark', {}]], 2],
    ['an action after a line break', '\n', [['mark', {}]], 2],
    ['a refused action alone', '', [['mark', { color: 'green' }]], 2],
    ['an unknown name alone', '', [['invented', {}]], 2],
  ])('asks the model again only for a lookup or a missing text: %s', async (_case, written, calls, requestCount) => {
    const { requests } = await answer([[text(written), turnOf(...calls)], [text('The end.')]]);

    expect(requests).toHaveLength(requestCount);
  });

  it('stops after maxRounds, even for a model that calls a lookup it is not offered', async () => {
    const call = [turnOf(['lookup', { word: 'zebu' }])];

    const { requests } = await answer([call, call, call], { maxRounds: 2 });

    expect(requests.map(({ withheldTools }) => withheldTools)).toStrictEqual([[], [], ['lookup']]);
    expect(requests[2]?.rounds).toHaveLength(2);
    expect(runLookup).toHaveBeenCalledTimes(2);
  });

  // an emptied setting is stored as 0, and nothing checks the type of the others
  it.each([0, -1, Number.NaN])('declares only the actions when maxRounds is %d', async (maxRounds) => {
    const { requests } = await answer([[turnOf(['lookup', { word: 'zebu' }])]], { maxRounds });

    expect(requests).toHaveLength(1);
    expect(requests[0]?.tools?.map(({ name }) => name)).toStrictEqual(['mark']);
    expect(runLookup).not.toHaveBeenCalled();
  });

  it('starts a paragraph between the texts of two requests', async () => {
    const { events } = await answer([
      [text('Let me see.'), turnOf(['lookup', { word: 'zebu' }])],
      [text('A '), text('zebu.')],
    ]);

    expect(events).toStrictEqual([text('Let me see.'), text('\n\n'), text('A '), text('zebu.')]);
  });

  it('runs no tool once the answer is aborted', async () => {
    const controller = new AbortController();
    const turns = (function* abortBeforeCalls() {
      yield text('Late.');
      controller.abort();
      yield turnOf(['lookup', { word: 'zebu' }]);
    })();

    await expect(answer([turns as unknown as ChatEvent[]], { signal: controller.signal })).rejects.toThrow('aborted');
    expect(runLookup).not.toHaveBeenCalled();
  });

  it('sends no other request when the answer is aborted while a tool runs', async () => {
    const controller = new AbortController();
    runLookup.mockImplementationOnce(() => {
      controller.abort();
      return Promise.resolve('too late');
    });

    await expect(answer([[turnOf(['lookup', { word: 'zebu' }])]], { signal: controller.signal })).rejects.toThrow(
      'aborted',
    );
  });
});
