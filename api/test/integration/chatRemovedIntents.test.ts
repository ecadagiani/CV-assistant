/**
 * Questions that had a prepared answer before the LLM took them over. Dialogflow can still recognize their intent, and an
 * old conversation can still show their button.
 */
import { describe, expect, it } from 'vitest';

import { QUESTION_ID } from '#resources/constants/questionId.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { RESPONSE_TYPE } from '../../src/constants.ts';
import { useChatServer } from './helpers/chatServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { lastLlmRequest, scriptLlm, streamChat } from './helpers/fakeChatProvider.ts';
import { detectDialogflowIntent, scriptIntent } from './helpers/fakeDialogflow.ts';
import { ask, click, connectVisitor } from './helpers/visitor.ts';

useTestDatabase();
useChatServer();

/** An answer that the LLM wrote, sent and stored like the one to any unknown question. */
const LLM_RESPONSES = [{ content: { isVerified: false, text: 'An answer.' }, type: RESPONSE_TYPE.LLM_RESPONSE }];
const STORED_LLM_ANSWER = {
  questionId: QUESTION_ID.Q_UNKNOWN,
  responseId: RESPONSE_ID.R_LLM,
  responses: LLM_RESPONSES,
};

describe('a question whose prepared answer was removed', () => {
  it.each([
    ['question.can_work_technology', 'Can Robin work with Rust?', { technology: { stringValue: 'rust' } }],
    ['question.joke', 'Tell me a joke', null],
    ['smalltalk.greetings.hello', 'Hello there, how are you doing?', null],
  ])('should be answered by the LLM when Dialogflow recognizes %s', async (intent, question, parameters) => {
    const visitor = await connectVisitor();
    scriptIntent(intent, parameters);
    scriptLlm({ texts: ['An answer.'] });

    const { answer, saved } = await ask(visitor, question);

    expect(streamChat).toHaveBeenCalledOnce();
    expect(lastLlmRequest().messages.at(-1)).toStrictEqual({ content: question, role: 'user' });
    expect(answer.responses).toMatchObject(LLM_RESPONSES);
    expect(saved).toMatchObject(STORED_LLM_ANSWER);
  });

  it.each([
    ['who_is_eden', 'Who is Robin?'],
    ['joke', 'A joke'],
  ])('should be answered by the LLM when the visitor clicks on an old button: %s', async (payload, text) => {
    const visitor = await connectVisitor();
    scriptLlm({ texts: ['An answer.'] });

    const { answer, saved } = await click(visitor, { payload, text });

    expect(detectDialogflowIntent).not.toHaveBeenCalled();
    expect(lastLlmRequest().messages.at(-1)).toStrictEqual({ content: text, role: 'user' });
    expect(answer.responses).toMatchObject(LLM_RESPONSES);
    expect(answer.buttons).toHaveLength(3);
    expect(saved).toMatchObject(STORED_LLM_ANSWER);
  });

  it.each([
    ['show_joke', { joke: 'placeholder_joke' }, 'placeholder_joke'],
    ['show_photo', {}, 'profile_picture'],
  ])('should keep its image, which the LLM shows with %s', async (name, input, id) => {
    const visitor = await connectVisitor();
    scriptLlm({ calls: [{ input, name }], texts: ['Here it is.'] });

    const { answer } = await ask(visitor, 'Can you show me the image?');

    expect(answer.responses).toMatchObject([
      { content: { text: 'Here it is.' }, type: RESPONSE_TYPE.LLM_RESPONSE },
      { content: { id }, type: RESPONSE_TYPE.IMAGE },
    ]);
  });
});
