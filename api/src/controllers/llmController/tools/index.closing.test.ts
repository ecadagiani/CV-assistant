/** The tools withheld from one request to the next, down to the closing request, where the model can only write. */
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';

import type { ChatEvent, ChatRequest } from '../providers/types.ts';

import { fakeToolContext } from '../../../../test/helpers/fakeToolContext.ts';
import { searchKnowledgeBase } from '../knowledgeSearch.ts';
import { streamWithTools } from './index.ts';

// one tool of each kind: a lookup and an action
vi.mock('./registry.ts', async () => {
  const { searchKnowledge } = await import('./searchKnowledge.ts');
  const { suggestReplies } = await import('./suggestReplies.ts');
  return { TOOLS: [searchKnowledge, suggestReplies] };
});
vi.mock('../knowledgeSearch.ts', () => ({
  searchKnowledgeBase: vi.fn(() =>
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

describe('streamWithTools, for the tools it withholds', () => {
  it('should withhold the search in the last round, then every tool when the text is still missing', async () => {
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from([SEARCH]))
      .mockReturnValueOnce(Readable.from([SEARCH]))
      .mockReturnValueOnce(Readable.from([SUGGESTION]))
      .mockReturnValueOnce(Readable.from([TEXT]));

    await Readable.from(streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 2 })).toArray();

    expect(streamChat.mock.calls).toMatchObject([
      [{ withheldTools: [] }, undefined],
      [{ withheldTools: [] }, undefined],
      [{ withheldTools: ['search_knowledge'] }, undefined],
      [{ withheldTools: ['search_knowledge', 'suggest_replies'] }, undefined],
    ]);
  });

  it('should keep declaring the tools that it withholds', async () => {
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from([SUGGESTION]))
      .mockReturnValueOnce(Readable.from([SUGGESTION]))
      .mockReturnValueOnce(Readable.from([TEXT]));

    await Readable.from(streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 1 })).toArray();

    expect(streamChat.mock.lastCall?.[0]).toMatchObject({
      tools: [{ name: 'search_knowledge' }, { name: 'suggest_replies' }],
    });
  });

  it('should tell with each round which tools its request withheld', async () => {
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from([SEARCH]))
      .mockReturnValueOnce(Readable.from([SUGGESTION]))
      .mockReturnValueOnce(Readable.from([TEXT]));

    await Readable.from(streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 1 })).toArray();

    expect(streamChat.mock.lastCall?.[0]).toMatchObject({
      rounds: [{ turn: 'turn 1' }, { turn: 'turn 2', withheldTools: ['search_knowledge'] }],
    });
  });

  it('should not run a search that it withheld', async () => {
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from([SEARCH]))
      .mockReturnValueOnce(Readable.from([SEARCH]))
      .mockReturnValueOnce(Readable.from([TEXT]));

    await Readable.from(streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 1 })).toArray();

    expect(searchKnowledgeBase).toHaveBeenCalledOnce();
  });
});

describe('streamWithTools, for the closing request', () => {
  it.each([
    ['only suggests replies', SUGGESTION],
    ['only writes a line break', { text: '\n', type: 'text' }],
  ])('should send one when no round is left and the model %s', async (_case, event) => {
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from([event]))
      .mockReturnValueOnce(Readable.from([TEXT]));

    await Readable.from(streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 0 })).toArray();

    expect(streamChat.mock.calls).toMatchObject([
      [{ withheldTools: [] }, undefined],
      [{ withheldTools: ['suggest_replies'] }, undefined],
    ]);
  });

  it('should send only one, whose calls do not run, when the model still writes nothing', async () => {
    const context = fakeToolContext();
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from([SUGGESTION]))
      .mockReturnValueOnce(Readable.from([SUGGESTION]));

    const answer = streamWithTools({ streamChat }, REQUEST, context, { maxRounds: 0 });

    expect(await Readable.from(answer).toArray()).toStrictEqual([]);
    expect(streamChat).toHaveBeenCalledTimes(2);
    expect(context.toolTrace.toolCalls).toHaveLength(1);
  });
});

describe('streamWithTools, for the reminder that the text is missing', () => {
  it('should add it to the last result when an answer has no text yet', async () => {
    const turn: ChatEvent = {
      calls: [
        { id: 'first', input: { replies: [] }, name: 'suggest_replies' },
        { id: 'second', input: { replies: [] }, name: 'suggest_replies' },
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
            { callId: 'first', text: 'Done.' },
            {
              callId: 'second',
              text: 'Done.\nThe visitor has received no text yet: write your answer to their question now.',
            },
          ],
        },
      ],
    });
  });

  it.each([
    ['a search asks for an answer anyway', [SEARCH]],
    ['the visitor already has a text', [TEXT, SEARCH]],
  ])('should leave it out when %s', async (_case, turn) => {
    const streamChat = vi
      .fn()
      .mockReturnValueOnce(Readable.from(turn))
      .mockReturnValueOnce(Readable.from([TEXT]));

    await Readable.from(streamWithTools({ streamChat }, REQUEST, fakeToolContext(), { maxRounds: 1 })).toArray();

    expect(streamChat.mock.lastCall?.[0]).toMatchObject({
      rounds: [{ results: [{ text: 'Robin hikes in the Alps.' }] }],
    });
  });
});
