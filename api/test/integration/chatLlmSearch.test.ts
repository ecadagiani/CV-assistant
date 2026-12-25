/** A search that the LLM makes in the knowledge base before it answers, with its tool `search_knowledge`. */
import { describe, expect, it } from 'vitest';

import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { ANY_ANSWER, lastLlmRequest, scriptLlm } from './helpers/fakeChatProvider.ts';
import { EXACT_TEXT_ONLY, HOBBIES } from './helpers/knowledgeBase.ts';
import { changeSetting } from './helpers/settings.ts';
import { ask, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

describe('a search of the LLM', () => {
  it('should give it the entry, be stored with the answer, and serve the next one', async () => {
    const visitor = await connectVisitor();
    await changeSetting('LLM_KNOWLEDGE_MAX_DISTANCE', EXACT_TEXT_ONLY);
    const search = { input: { query: HOBBIES }, name: 'search_knowledge' };
    scriptLlm({ calls: [search], tokens: 10 }, { texts: ['Robin ', 'hikes.'], tokens: 10 });

    const { saved, stream } = await ask(visitor, 'zzz zzzz');

    expect(stream.at(-1)?.content).toBe('Robin hikes.');
    const request = lastLlmRequest();
    expect(request.system).not.toContain(HOBBIES);
    expect(request.rounds).toStrictEqual([
      { results: [{ callId: 'call-0', text: HOBBIES }], turn: 'a turn with calls' },
    ]);
    expect(request.withheldTools).toContain('search_knowledge');

    const hobbies = await KnowledgeModel.findOne({ key: 'hobbies' });
    expect(saved.responses[0]?.content).toStrictEqual({ isVerified: false, text: 'Robin hikes.' });
    expect(saved.toolCalls).toStrictEqual([search]);
    expect(saved.knowledges.map(String)).toStrictEqual([String(hobbies?._id)]);
    // the fake embeddings cost a token a word: 2 for the question, 8 for the search
    expect(saved.tokens).toStrictEqual({ completion: 10 + 10, embedding: 2 + 8 });
    // the quota counts one answer, whatever the number of requests
    expect(await LlmLimiterModel.findOne({ user: visitor.userId }).lean()).toMatchObject({ largeModelCount: 1 });

    scriptLlm(ANY_ANSWER);
    await ask(visitor, 'zzzz zzz');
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
