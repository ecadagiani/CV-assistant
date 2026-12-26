/** How many answers of the LLM a visitor gets: the first ones from the large model, then from the slim one. */
import { describe, expect, it } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { MODEL_SIZE } from '../../src/constants.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { contentOf } from './helpers/chatEvents.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { scriptLlm, streamChat } from './helpers/fakeChatProvider.ts';
import { changeSetting } from './helpers/settings.ts';
import { ask, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

describe('the LLM quota of a visitor', () => {
  it('should give answers of the slim model when those of the large one are spent', async () => {
    const visitor = await connectVisitor();
    await changeSetting('LLM_SLIM_MODEL', 'openai:slim-test');
    const question = 'Which slim model answers me?';
    await LlmLimiterModel.create({
      ipAddress: '10.20.0.99',
      largeModelCount: 5,
      largeModelLimit: 5,
      slimModelLimit: 15,
      user: visitor.userId,
    });
    scriptLlm({ texts: ['The slim one.'] });

    await ask(visitor, question);

    expect(await SemanticCacheModel.findOne({ question }).lean()).toMatchObject({
      model: 'openai:slim-test',
      modelSize: MODEL_SIZE.SLIM,
    });
    const limiter = await LlmLimiterModel.findOne({ user: visitor.userId }).lean();
    expect(limiter).toMatchObject({ largeModelCount: 5, slimModelCount: 1 });
  });

  it('should give a text that says so, with the contact and menu buttons, when both are spent', async () => {
    const visitor = await connectVisitor();
    await LlmLimiterModel.create({
      ipAddress: '10.20.0.98',
      largeModelCount: 5,
      largeModelLimit: 5,
      slimModelCount: 15,
      slimModelLimit: 15,
      user: visitor.userId,
    });

    const { answer, saved } = await ask(visitor, 'Can you still answer me?');

    expect(streamChat).not.toHaveBeenCalled();
    expect(answer.responses.map(contentOf)).toStrictEqual(['The limit of open questions is reached.']);
    expect(answer.buttons?.slice(0, 2).map(({ payload }) => payload)).toStrictEqual([
      PAYLOADS.CONTACT_SIMPLE,
      PAYLOADS.ALL_POSSIBILITIES,
    ]);
    expect(saved.responseId).toBe(RESPONSE_ID.R_LLM_QUOTA);
  });
});
