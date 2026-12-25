/** What the LLM reads of the conversation, before the question that it answers. */
import { describe, expect, it } from 'vitest';

import { makePayloadCompanyExperience, PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { ANY_ANSWER, lastLlmRequest, scriptBrokenLlm, scriptLlm } from './helpers/fakeChatProvider.ts';
import { scriptIntent } from './helpers/fakeDialogflow.ts';
import { changeSetting } from './helpers/settings.ts';
import { ask, click, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

describe('the history that the LLM reads', () => {
  it('should hold the questions and the answers, oldest first', async () => {
    const visitor = await connectVisitor();
    scriptIntent('question.hobbies');
    await ask(visitor, 'What are your hobbies?');

    scriptLlm(ANY_ANSWER);
    await ask(visitor, 'And on weekends?');

    expect(lastLlmRequest().messages).toStrictEqual([
      { content: 'What are your hobbies?', role: 'user' },
      { content: 'Robin enjoys fictional hiking.', role: 'assistant' },
      { content: 'And on weekends?', role: 'user' },
    ]);
  });

  it('should hold a long prepared answer in full when the visitor has just read it', async () => {
    const visitor = await connectVisitor();
    await changeSetting('LLM_PREVIOUS_MESSAGE_SUMMARIZED_MAX_LENGTH', 10); // every answer is a long one
    await click(visitor, { payload: PAYLOADS.SUMMARY, text: 'Summary' });

    scriptLlm(ANY_ANSWER);
    await ask(visitor, 'Which software exactly?');

    expect(lastLlmRequest().messages).toStrictEqual([
      { content: 'Summary', role: 'user' },
      { content: 'Robin Example builds fictional software.', role: 'assistant' },
      { content: 'Which software exactly?', role: 'user' },
    ]);
  });

  it('should hold the text of a company card when the visitor has just read it', async () => {
    const visitor = await connectVisitor();
    await click(visitor, { payload: makePayloadCompanyExperience('acme_robotics'), text: 'Acme Robotics' });

    scriptLlm(ANY_ANSWER);
    await ask(visitor, 'What did the dashboards show?');

    expect(lastLlmRequest().messages[1]?.content).toContain('Robin built fictional robot dashboards.');
  });

  it('should leave out an answer that broke off', async () => {
    const visitor = await connectVisitor();
    scriptBrokenLlm('Robin was ');
    const { saved: brokenAnswer } = await ask(visitor, 'What was Robin?');

    scriptLlm(ANY_ANSWER);
    await ask(visitor, 'Who is Robin today?');

    expect(brokenAnswer.responseId).toBe(RESPONSE_ID.R_ERROR);
    expect(lastLlmRequest().messages).toStrictEqual([{ content: 'Who is Robin today?', role: 'user' }]);
  });
});
