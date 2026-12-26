/** A search that the LLM makes in the knowledge base before it answers, with its tool `search_knowledge`. */
import { beforeEach, describe, expect, it } from 'vitest';

import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { ANY_ANSWER, lastLlmRequest, scriptLlm } from './helpers/fakeChatProvider.ts';
import { EXACT_TEXT_ONLY, HOBBIES, OFF_TOPIC } from './helpers/knowledgeBase.ts';
import { changeSetting } from './helpers/settings.ts';
import { ask, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

const SEARCH = { input: { query: HOBBIES }, name: 'search_knowledge' };

beforeEach(async () => {
  // the visitor asks OFF_TOPIC, close to no entry: only the search can find HOBBIES
  await changeSetting('LLM_KNOWLEDGE_MAX_DISTANCE', EXACT_TEXT_ONLY);
});

describe('a search of the LLM', () => {
  it('should give it the entry, and no other search once LLM_TOOL_ROUNDS_MAX is reached', async () => {
    await changeSetting('LLM_TOOL_ROUNDS_MAX', 1);
    scriptLlm({ calls: [SEARCH] }, { texts: ['Robin ', 'hikes.'] });

    const { stream } = await ask(await connectVisitor(), OFF_TOPIC);

    const { rounds, system, withheldTools } = lastLlmRequest();
    expect(system).not.toContain(HOBBIES);
    expect(rounds).toStrictEqual([{ results: [{ callId: 'call-0', text: HOBBIES }], turn: 'a turn with calls' }]);
    expect(withheldTools).toContain('search_knowledge');
    expect(stream.at(-1)?.content).toBe('Robin hikes.');
  });

  it('should be stored with the answer, for what it found and what it cost', async () => {
    const visitor = await connectVisitor();
    scriptLlm({ calls: [SEARCH], tokens: 10 }, { texts: ['Robin ', 'hikes.'], tokens: 10 });

    const { saved } = await ask(visitor, OFF_TOPIC);

    const hobbies = await KnowledgeModel.findOne({ key: 'hobbies' });
    expect(saved.responses[0]?.content).toStrictEqual({ isVerified: false, text: 'Robin hikes.' });
    expect(saved.toolCalls).toStrictEqual([SEARCH]);
    expect(saved.knowledges.map(String)).toStrictEqual([String(hobbies?._id)]);
    // the fake embeddings cost a token a word: 2 for the question, 8 for the search
    expect(saved.tokens).toStrictEqual({ completion: 10 + 10, embedding: 2 + 8 });
    // the quota counts one answer, whatever the number of requests
    expect(await LlmLimiterModel.findOne({ user: visitor.userId }).lean()).toMatchObject({ largeModelCount: 1 });
  });

  it('should put the entry in the prompt of the next answer', async () => {
    const visitor = await connectVisitor();
    scriptLlm({ calls: [SEARCH] }, { texts: ['Robin ', 'hikes.'] });
    await ask(visitor, OFF_TOPIC);
    scriptLlm(ANY_ANSWER);

    await ask(visitor, OFF_TOPIC);

    expect(lastLlmRequest().system).toContain(HOBBIES);
  });

  it('should not stop the answer, nor be stored, when its input is not a valid one', async () => {
    const visitor = await connectVisitor();
    scriptLlm({ calls: [{ input: { $where: '1' }, name: 'search_knowledge' }] }, { texts: ['No.'] });

    const { saved } = await ask(visitor, 'Does Robin accept invented inputs?');

    expect(saved.responses[0]?.content).toStrictEqual({ isVerified: false, text: 'No.' });
    expect(saved.toolCalls).toStrictEqual([]);
  });
});
