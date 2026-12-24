import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';

import type { ChatEvent, ChatRequest } from '../providers/types.ts';

import { fakeToolContext } from '../../../../test/helpers/fakeToolContext.ts';
import { getKnowledges } from '../knowledgeSearch.ts';
import { streamWithTools } from './index.ts';

// one tool of each kind: a lookup and an action
vi.mock(import('./registry.ts'), async () => {
  const { searchKnowledge } = await import('./searchKnowledge.ts');
  const { suggestReplies } = await import('./suggestReplies.ts');
  return { TOOLS: [searchKnowledge, suggestReplies] };
});
vi.mock(import('../knowledgeSearch.ts'), () => ({
  getKnowledges: vi.fn(() =>
    Promise.resolve({
      knowledges: [{ distance: 0.1, knowledgeId: '1', knowledgeText: 'Robin hikes in the Alps.' }],
      totalTokens: 3,
    }),
  ),
}));

const REQUEST: ChatRequest = {
  messages: [{ content: 'Does Robin hike?', role: 'user' }],
  model: 'large',
  system: 'You are the assistant of Robin.',
  userId: 'visitor',
};

// what the model can stream
const TEXT: ChatEvent = { text: 'Robin hikes.', type: 'text' };
const LINE_BREAK: ChatEvent = { text: '\n', type: 'text' };
const USAGE: ChatEvent = { type: 'usage', usage: { inputTokens: 10, outputTokens: 2, totalTokens: 12 } };
const SEARCH: ChatEvent = {
  calls: [{ id: 'search', input: { query: 'hiking' }, name: 'search_knowledge' }],
  turn: 'turn 1',
  type: 'toolCalls',
};
const SUGGESTION: ChatEvent = {
  calls: [{ id: 'suggestion', input: { replies: [] }, name: 'suggest_replies' }],
  turn: 'turn 2',
  type: 'toolCalls',
};
const REFUSED_SUGGESTION: ChatEvent = {
  calls: [{ id: 'suggestion', input: 'not an object', name: 'suggest_replies' }],
  turn: 'turn 2',
  type: 'toolCalls',
};
const UNKNOWN_TOOL: ChatEvent = {
  calls: [{ id: 'unknown', input: {}, name: 'invented' }],
  turn: 'turn 3',
  type: 'toolCalls',
};

describe('streamWithTools, for an answer without tool', () => {
  it('should pass the text and the usage on', async () => {
    const streamChat = vi.fn().mockReturnValueOnce(Readable.from([TEXT, USAGE]));

    const answer = streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 1 });

    expect(await Readable.from(answer).toArray()).toStrictEqual([TEXT, USAGE]);
  });

  it('should offer each tool with the JSON Schema of its input', async () => {
    const streamChat = vi.fn().mockReturnValueOnce(Readable.from([TEXT]));

    await streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 1 }).next();

    expect(streamChat.mock.lastCall?.[0]).toMatchObject({
      tools: [
        {
          inputSchema: {
            additionalProperties: false,
            properties: { query: { maxLength: 300, minLength: 1, type: 'string' } },
            required: ['query'],
            type: 'object',
          },
          name: 'search_knowledge',
        },
        { inputSchema: { required: ['replies'], type: 'object' }, name: 'suggest_replies' },
      ],
    });
  });

  // an emptied setting is stored as 0, and nothing checks the type of the others
  it.each([0, -1, Number.NaN])('should offer only the actions when maxRounds is %d', async (maxRounds) => {
    const streamChat = vi.fn().mockReturnValueOnce(Readable.from([TEXT]));

    await streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds }).next();

    expect(streamChat.mock.lastCall?.[0]).toMatchObject({ tools: [{ name: 'suggest_replies' }] });
  });
});

describe('streamWithTools, for the other requests of an answer', () => {
  it('should give the model what its search found', async () => {
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from([SEARCH]))
      .mockReturnValueOnce(Readable.from([TEXT]));

    const answer = streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 1 });

    expect(await Readable.from(answer).toArray()).toStrictEqual([TEXT]);
    expect(streamChat.mock.lastCall?.[0]).toMatchObject({
      messages: [{ content: 'Does Robin hike?', role: 'user' }],
      rounds: [{ results: [{ callId: 'search', text: 'Robin hikes in the Alps.' }], turn: 'turn 1' }],
    });
  });

  it('should give one result per call, in order, when a turn holds several', async () => {
    const turn: ChatEvent = {
      calls: [
        { id: 'suggestion', input: { replies: [] }, name: 'suggest_replies' },
        { id: 'search', input: { query: 'hiking' }, name: 'search_knowledge' },
      ],
      turn: 'turn 1',
      type: 'toolCalls',
    };
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from([turn]))
      .mockReturnValueOnce(Readable.from([TEXT]));

    await Readable.from(streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 1 })).toArray();

    expect(streamChat.mock.lastCall?.[0]).toMatchObject({
      rounds: [
        {
          results: [
            { callId: 'suggestion', text: 'Done.' },
            { callId: 'search', text: 'Robin hikes in the Alps.' },
          ],
        },
      ],
    });
  });

  it.each([
    ['searches after a text', [TEXT, SEARCH]],
    ['suggests replies without any text', [SUGGESTION]],
    ['suggests replies after a mere line break', [LINE_BREAK, SUGGESTION]],
    ['gets a refusal without any text', [REFUSED_SUGGESTION]],
    ['calls an unknown tool without any text', [UNKNOWN_TOOL]],
    ['writes nothing at all', [USAGE]],
  ])('should ask the model again when it %s', async (_case, turn) => {
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from(turn))
      .mockReturnValueOnce(Readable.from([TEXT]));

    await Readable.from(streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 1 })).toArray();

    expect(streamChat).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['suggests replies', SUGGESTION],
    ['gets a refusal', REFUSED_SUGGESTION],
    ['calls an unknown tool', UNKNOWN_TOOL],
  ])('should not ask the model again when it %s after a text', async (_case, calls) => {
    const streamChat = vi.fn().mockReturnValueOnce(Readable.from([TEXT, calls]));

    await Readable.from(streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 1 })).toArray();

    expect(streamChat).toHaveBeenCalledOnce();
  });

  it('should end the answer when an action follows the text of an earlier request', async () => {
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from([TEXT, SEARCH]))
      .mockReturnValueOnce(Readable.from([SUGGESTION]));

    await Readable.from(streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 2 })).toArray();

    expect(streamChat).toHaveBeenCalledTimes(2);
  });

  it('should start a paragraph when a second request goes on with the text', async () => {
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from([{ text: 'Let me see.', type: 'text' }, SEARCH]))
      .mockReturnValueOnce(
        Readable.from([
          { text: 'Robin ', type: 'text' },
          { text: 'hikes.', type: 'text' },
        ]),
      );

    const answer = streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 1 });

    expect(await Readable.from(answer).toArray()).toStrictEqual([
      { text: 'Let me see.', type: 'text' },
      { text: '\n\n', type: 'text' },
      { text: 'Robin ', type: 'text' },
      { text: 'hikes.', type: 'text' },
    ]);
  });
});

describe('streamWithTools, for an aborted answer', () => {
  it('should run no tool when the signal is aborted before the calls', async () => {
    const abortController = new AbortController();
    async function* streamChat(): AsyncGenerator<ChatEvent> {
      await Promise.resolve();
      abortController.abort();
      yield SEARCH;
    }
    const answer = streamWithTools({ streamChat }, REQUEST, fakeToolContext(), {
      maxRounds: 1,
      signal: abortController.signal,
    });

    await expect(Readable.from(answer).toArray()).rejects.toThrow('aborted');

    expect(getKnowledges).not.toHaveBeenCalled();
  });

  it('should send no other request when the signal is aborted while a tool runs', async () => {
    const abortController = new AbortController();
    vi.mocked(getKnowledges).mockImplementation(() => {
      abortController.abort();
      return Promise.resolve({ knowledges: [], totalTokens: 3 });
    });
    const streamChat = vi.fn().mockReturnValueOnce(Readable.from([SEARCH]));
    const answer = streamWithTools({ streamChat }, REQUEST, fakeToolContext(), {
      maxRounds: 1,
      signal: abortController.signal,
    });

    await expect(Readable.from(answer).toArray()).rejects.toThrow('aborted');

    expect(streamChat).toHaveBeenCalledOnce();
  });
});
