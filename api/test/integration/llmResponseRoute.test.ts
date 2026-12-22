/**
 * GET /llm/response with a history (src/routes/llmRoute/index.ts), on the real controllers: it has to give the LLM the
 * request that the chat gives it after the same exchanges.
 */
import { describe, expect, it } from 'vitest';

import Message from '../../src/models/message/index.ts';
import routerLLM from '../../src/routes/llmRoute/index.ts';
import { askLlm } from '../helpers/askLlm.ts';
import { connectVisitor, useChatServer } from '../helpers/chatClient.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { lastLlmRequest, scriptLlmTurns } from '../helpers/fakeChatProvider.ts';
import { ADMIN_AUTHORIZATION, useRouter } from '../helpers/httpServer.ts';
import { withSetting } from '../helpers/liveSettings.ts';

useTestDatabase();
useChatServer();
const request = useRouter(routerLLM, '/llm');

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

describe('GET /llm/response with a history', () => {
  it('sends the LLM what the chat sends it after the same exchanges', async () => {
    await withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0.001, async () => {
      const visitor = await connectVisitor();
      await askLlm(visitor, SKILLS, ['Yes, both.']);
      await askLlm(visitor, FOLLOW_UP, ['Because.']);
      const fromChat = lastLlmRequest();
      const savedCount = await Message.countDocuments();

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
      expect(await Message.countDocuments()).toBe(savedCount);
    });
  });

  it('gives the tools called and the knowledges they found', async () => {
    await withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0.001, async () => {
      const toolCalls = [{ input: { query: HOBBIES }, name: 'search_knowledge' }];
      scriptLlmTurns([{ calls: toolCalls }, { texts: ['Robin hikes.'] }], 10);

      const answer = await askRoute({ question: FOLLOW_UP });

      expect(answer).toMatchObject({
        knowledges: [],
        previousKnowledges: [],
        response: 'Robin hikes.',
        searchedKnowledges: [{ knowledgeText: HOBBIES }],
        toolCalls,
      });
    });
  });
});
