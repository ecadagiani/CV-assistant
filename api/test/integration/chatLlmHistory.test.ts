/** What the LLM reads of the conversation, before the question that it answers. */
import { describe, expect, it } from 'vitest';

import { makePayloadCompanyExperience, PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { nextEvent } from './helpers/chatEvents.ts';
import { connectSocket, useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { ANY_ANSWER, lastLlmRequest, scriptBrokenLlm, scriptLlm, scriptPausedLlm } from './helpers/fakeChatProvider.ts';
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

  it('should hold the start of an answer that broke off, without the error', async () => {
    const visitor = await connectVisitor();
    scriptBrokenLlm('Robin was ');
    const { saved: brokenAnswer } = await ask(visitor, 'What was Robin?');

    scriptLlm(ANY_ANSWER);
    await ask(visitor, 'Who is Robin today?');

    expect(brokenAnswer.responseId).toBe(RESPONSE_ID.R_ERROR);
    expect(lastLlmRequest().messages).toStrictEqual([
      { content: 'What was Robin?', role: 'user' },
      { content: 'Robin was ', role: 'assistant' },
      { content: 'Who is Robin today?', role: 'user' },
    ]);
  });

  it('should leave out a question that got only an error', async () => {
    const visitor = await connectVisitor();
    scriptBrokenLlm();
    await ask(visitor, 'What will Robin be?');

    scriptLlm(ANY_ANSWER);
    await ask(visitor, 'Who is Robin now?');

    expect(lastLlmRequest().messages).toStrictEqual([{ content: 'Who is Robin now?', role: 'user' }]);
  });

  it('should hold the answers of the other tabs when the visitor has several', async () => {
    const visitor = await connectVisitor();
    const otherTab = { ...visitor, socket: await connectSocket(visitor) };
    scriptLlm({ texts: ['Robin skis.'] });
    await ask(visitor, 'Does Robin ski?');

    scriptLlm(ANY_ANSWER);
    await ask(otherTab, 'Since when?');

    expect(lastLlmRequest().messages).toStrictEqual([
      { content: 'Does Robin ski?', role: 'user' },
      { content: 'Robin skis.', role: 'assistant' },
      { content: 'Since when?', role: 'user' },
    ]);
  });

  it('should hold a whole answer when the visitor lost the connection while the LLM wrote it', async () => {
    const visitor = await connectVisitor();
    const resumeWriting = scriptPausedLlm(['Robin ', 'sails'], [' on Sundays.']);
    const firstAnswer = ask(visitor, 'Does Robin sail?');
    await nextEvent(visitor.socket, 'send_stream');
    const newConnection = { ...visitor, socket: await connectSocket(visitor) };
    resumeWriting();
    await firstAnswer;

    scriptLlm(ANY_ANSWER);
    await ask(newConnection, 'Where?');

    expect(lastLlmRequest().messages).toStrictEqual([
      { content: 'Does Robin sail?', role: 'user' },
      { content: 'Robin sails on Sundays.', role: 'assistant' },
      { content: 'Where?', role: 'user' },
    ]);
  });

  it('should hold the start of an answer when the visitor does not wait for its end', async () => {
    const visitor = await connectVisitor();
    const resumeWriting = scriptPausedLlm(['Robin ', 'swims'], [' on Mondays.']);
    const firstAnswer = ask(visitor, 'Does Robin swim?');
    await nextEvent(visitor.socket, 'send_stream');

    scriptLlm(ANY_ANSWER);
    await ask(visitor, 'How far?');
    resumeWriting();
    await firstAnswer;

    expect(lastLlmRequest().messages).toStrictEqual([
      { content: 'Does Robin swim?', role: 'user' },
      { content: 'Robin swims', role: 'assistant' },
      { content: 'How far?', role: 'user' },
    ]);
  });
});
