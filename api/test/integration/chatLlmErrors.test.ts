/** What the visitor gets when the LLM stays silent, writes nothing, or breaks off. */
import { describe, expect, it } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { RESPONSE_TYPE } from '../../src/constants.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { contentOf } from './helpers/chatEvents.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { scriptBrokenLlm, scriptLlm, scriptSilentLlm, streamChat } from './helpers/fakeChatProvider.ts';
import { HOBBIES } from './helpers/knowledgeBase.ts';
import { changeSetting } from './helpers/settings.ts';
import { ask, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

function limiterOf(userId: string) {
  return LlmLimiterModel.findOne({ user: userId }).lean();
}

describe('a question that the LLM fails to answer', () => {
  it('should get an apology, and not count in the quota, when the LLM stays silent', async () => {
    const visitor = await connectVisitor();
    await changeSetting('LLM_TIMEOUT', 100);
    scriptSilentLlm();

    const { answer, saved } = await ask(visitor, 'Where does Robin work from these days?');

    expect(answer.responses.map(({ type }) => type)).toStrictEqual([RESPONSE_TYPE.TEXT_RESPONSE]);
    expect(contentOf(answer.responses[0])).toBe('Sorry, I took too long to answer.');
    expect(saved.responseId).toBe(RESPONSE_ID.R_LLM_TIMEOUT);
    expect(await limiterOf(visitor.userId)).toMatchObject({ largeModelCount: 0, slimModelCount: 0 });
  });

  it('should get the same apology when the LLM searches the knowledge base, then stays silent', async () => {
    const visitor = await connectVisitor();
    await changeSetting('LLM_TIMEOUT', 200); // for the search and the first text together
    scriptLlm({ calls: [{ input: { query: HOBBIES }, name: 'search_knowledge' }] });
    scriptSilentLlm();

    const { saved } = await ask(visitor, 'Is Robin slow after a search?');

    expect(streamChat).toHaveBeenCalledTimes(2);
    expect(saved.responseId).toBe(RESPONSE_ID.R_LLM_TIMEOUT);
    expect(await limiterOf(visitor.userId)).toMatchObject({ largeModelCount: 0 });
  });

  it('should get an error, and count in the quota, when the LLM writes nothing', async () => {
    const visitor = await connectVisitor();
    const question = 'Can Robin stay silent?';
    scriptLlm({}, {}); // asked a second time to write, it still does not

    const { answer, saved } = await ask(visitor, question);

    expect(answer.responses.map(contentOf)).toStrictEqual(['An error occurred.']);
    expect(saved).toMatchObject({
      error: { message: 'The LLM answered without text' },
      responseId: RESPONSE_ID.R_ERROR,
    });
    expect(await SemanticCacheModel.findOne({ question })).toBeNull();
    expect(await limiterOf(visitor.userId)).toMatchObject({ largeModelCount: 1 });
  });

  it('should get an error below the text already shown when the LLM breaks off', async () => {
    const visitor = await connectVisitor();
    scriptBrokenLlm('Robin ', 'was ');

    const { answer, saved, start } = await ask(visitor, 'Tell me a long story about Robin');

    expect(start?.responses[0]?.type).toBe(RESPONSE_TYPE.LLM_RESPONSE);
    expect(contentOf(answer.responses[0])).toBe('An error occurred.');
    expect(answer.responses[0]?.id).not.toBe(start?.responses[0]?.id);
    expect(saved.responseId).toBe(RESPONSE_ID.R_ERROR);
  });
});
