/**
 * GET /llm/response (src/routes/llmRoute/index.ts), on the real controllers: it has to give the LLM the
 * request that the chat gives it after the same exchanges.
 */
import { describe, expect, it } from 'vitest';

import { MessageModel } from '../../src/models/message/index.ts';
import { llmRouter } from '../../src/routes/llmRoute/index.ts';
import { ADMIN_AUTHORIZATION, useRouter } from '../helpers/httpServer.ts';
import { askLlm } from './helpers/askLlm.ts';
import { connectVisitor, useChatServer } from './helpers/chatClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { lastLlmRequest, scriptLlmTurns } from './helpers/fakeChatProvider.ts';
import { withSetting } from './helpers/liveSettings.ts';

useTestDatabase();
useChatServer();
const request = useRouter(llmRouter, '/llm');

const SKILLS = 'Robin Example masters JavaScript and knows Python.';
const HOBBIES = 'Robin Example enjoys fictional hiking and board games.';
const FOLLOW_UP = 'zzz zzz';

/** The prompt holds the time to the second. */
const withoutTime = (prompt: string) => prompt.replaceAll(/\d\d:\d\d:\d\d/g, '');

async function askRoute(parameters: Record<string, string>): Promise<Record<string, unknown>> {
  const response = await request(`/response?${new URLSearchParams(parameters).toString()}`, {
    headers: { authorization: ADMIN_AUTHORIZATION },
  });
  return (await response.json()) as Record<string, unknown>;
}

describe('GET /llm/response', () => {
  it('sends the LLM what the chat sends it after the same exchanges', async () => {
    await withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0.001, async () => {
      const visitor = await connectVisitor();
      await askLlm(visitor, SKILLS, ['Yes, both.']);
      await askLlm(visitor, FOLLOW_UP, ['Because.']);
      const fromChat = lastLlmRequest();
      const savedCount = await MessageModel.countDocuments();

      scriptLlmTurns([{ texts: ['Because.'] }], 10);
      const history = JSON.stringify([{ assistant: 'Yes, both.', user: SKILLS }]);
      const answer = await askRoute({ history, question: FOLLOW_UP });

      const fromRoute = lastLlmRequest();
      expect(fromRoute.messages).toStrictEqual(fromChat.messages);
      expect(fromRoute.tools).toStrictEqual(fromChat.tools);
      expect(withoutTime(fromRoute.system)).toBe(withoutTime(fromChat.system));
      expect(fromRoute.system).toContain(SKILLS);
      expect(answer).toMatchObject({
        knowledges: [],
        previousKnowledges: [{ knowledgeText: SKILLS }],
        response: 'Because.',
        searchedKnowledges: [],
        toolCalls: [],
      });
      expect(await MessageModel.countDocuments()).toBe(savedCount);
    });
  });

  it('takes the prompt and the maximum distance of the query, and gives all that the answer rests on', async () => {
    // the settings alone would retrieve every knowledge for the question
    await withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0, () =>
      withSetting('LLM_KNOWLEDGE_SEARCH_COUNT', 1, async () => {
        const toolCalls = [{ input: { query: HOBBIES }, name: 'search_knowledge' }];
        scriptLlmTurns([{ calls: toolCalls }, { texts: ['Robin hikes.'] }], 10);

        const answer = await askRoute({
          knowledgeMaxDistance: '0.001',
          prompt: 'Marker: {{knowledges}}',
          question: SKILLS,
        });

        expect(lastLlmRequest().system).toBe(`Marker: ${SKILLS}`);
        expect(answer).toMatchObject({
          knowledges: [{ knowledgeText: SKILLS }],
          previousKnowledges: [],
          response: 'Robin hikes.',
          searchedKnowledges: [{ knowledgeText: HOBBIES }],
          // the fake embedding counts the words, of the question then of the search; two requests of 10 tokens
          tokens: 7 + 8 + 2 * 10,
          toolCalls,
        });
      }),
    );
  });

  it('gives the layouts that the LLM displays and the replies it proposes, as its tool calls', async () => {
    const show = { input: { events: ['globex_mission'] }, name: 'show_timeline' };
    const suggest = { input: { replies: [{ button: 'PDF_CV' }, { text: 'Since when?' }] }, name: 'suggest_replies' };
    // the second display is refused, as in the chat
    scriptLlmTurns([{ calls: [show, show, suggest], texts: ['Here.'] }], 10);

    const answer = await askRoute({ question: 'What does Robin do for Globex?' });

    expect(answer).toMatchObject({ response: 'Here.', toolCalls: [show, suggest] });
    expect(answer['toolCalls']).toHaveLength(2);
  });

  it('retrieves knowledgeCount knowledges when the distance filter is off', async () => {
    scriptLlmTurns([{ texts: ['Yes.'] }], 10);

    const answer = await askRoute({ knowledgeCount: '1', knowledgeMaxDistance: '0', question: SKILLS });

    expect(answer['knowledges']).toStrictEqual([expect.objectContaining({ knowledgeText: SKILLS })]);
  });
});
