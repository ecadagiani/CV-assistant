/**
 * GET /api/llm/response, which answers a question to test a prompt or a model. It has to send the LLM the same request as
 * the chat, but stores nothing.
 */
import { describe, expect, it } from 'vitest';

import { MessageModel } from '../../src/models/message/index.ts';
import { llmRouter } from '../../src/routes/llmRoute/index.ts';
import { ADMIN_AUTHORIZATION, useRouter } from '../helpers/httpServer.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { ANY_ANSWER, lastLlmRequest, scriptLlm } from './helpers/fakeChatProvider.ts';
import { EXACT_TEXT_ONLY, HOBBIES, OFF_TOPIC, SKILLS } from './helpers/knowledgeBase.ts';
import { changeSetting } from './helpers/settings.ts';
import { ask, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();
const request = useRouter(llmRouter, '/llm');

/** The prompt tells the time, to the second. */
const withoutTime = (prompt: string) => prompt.replaceAll(/\d\d:\d\d:\d\d/g, '');

async function askRoute(parameters: Record<string, string>): Promise<Record<string, unknown>> {
  const response = await request(`/response?${new URLSearchParams(parameters).toString()}`, {
    headers: { authorization: ADMIN_AUTHORIZATION },
  });
  return (await response.json()) as Record<string, unknown>;
}

describe('GET /api/llm/response', () => {
  it('should send the LLM the same request as the chat after the same exchanges', async () => {
    await changeSetting('LLM_KNOWLEDGE_MAX_DISTANCE', EXACT_TEXT_ONLY);
    const visitor = await connectVisitor();
    scriptLlm({ texts: ['Yes, both.'] }, { texts: ['Because.'] }, { texts: ['Because.'] });
    await ask(visitor, SKILLS);
    await ask(visitor, OFF_TOPIC);
    const fromChat = lastLlmRequest();
    const messageCount = await MessageModel.countDocuments();

    const history = JSON.stringify([{ assistant: 'Yes, both.', user: SKILLS }]);
    const answer = await askRoute({ history, question: OFF_TOPIC });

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
    expect(await MessageModel.countDocuments()).toBe(messageCount);
  });

  it('should follow the prompt and the maximum distance of the query, and give all that the answer rests on', async () => {
    await changeSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0); // no limit: the query has to bring its own
    await changeSetting('LLM_KNOWLEDGE_SEARCH_COUNT', 1);
    const search = { input: { query: HOBBIES }, name: 'search_knowledge' };
    scriptLlm({ calls: [search], tokens: 10 }, { texts: ['Robin hikes.'], tokens: 10 });

    const answer = await askRoute({
      knowledgeMaxDistance: String(EXACT_TEXT_ONLY),
      prompt: 'Marker: {{knowledges}}',
      question: SKILLS,
    });

    expect(lastLlmRequest().system).toBe(`Marker: ${SKILLS}`);
    expect(answer).toMatchObject({
      knowledges: [{ knowledgeText: SKILLS }],
      previousKnowledges: [],
      response: 'Robin hikes.',
      searchedKnowledges: [{ knowledgeText: HOBBIES }],
      // the fake embeddings cost a token a word: 7 for the question, 8 for the search
      tokens: 7 + 8 + 10 + 10,
      toolCalls: [search],
    });
  });

  it('should give the layouts and the replies of the LLM as its tool calls', async () => {
    const show = { input: { events: ['globex_mission'] }, name: 'show_timeline' };
    const suggest = { input: { replies: [{ button: 'PDF_CV' }, { text: 'Since when?' }] }, name: 'suggest_replies' };
    scriptLlm({ calls: [show, show, suggest], texts: ['Here.'] }); // the chat refuses a layout shown twice

    const answer = await askRoute({ question: 'What does Robin do for Globex?' });

    expect(answer).toMatchObject({ response: 'Here.', toolCalls: [show, suggest] });
    expect(answer['toolCalls']).toHaveLength(2);
  });

  it('should find knowledgeCount entries when the maximum distance is 0', async () => {
    scriptLlm(ANY_ANSWER);

    const answer = await askRoute({ knowledgeCount: '1', knowledgeMaxDistance: '0', question: SKILLS });

    expect(answer['knowledges']).toStrictEqual([expect.objectContaining({ knowledgeText: SKILLS })]);
  });
});
