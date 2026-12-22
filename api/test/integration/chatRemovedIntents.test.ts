/**
 * Questions that a Dialogflow intent and a prepared answer covered before the LLM took them over. The agent can still
 * know the intent, and a stored conversation can still offer the button.
 */
import { describe, expect, it } from 'vitest';

import { QUESTION_ID } from '#resources/constants/questionId.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { Visitor } from '../helpers/chatClient.ts';

import { RESPONSE_TYPE } from '../../src/constants.ts';
import { DFdetectIntent } from '../../src/controllers/nluController/index.ts';
import Message from '../../src/models/message/index.ts';
import { askLlmTurns } from '../helpers/askLlm.ts';
import { ask, connectVisitor, eventsAfter, scriptIntent, useChatServer } from '../helpers/chatClient.ts';
import { stringParameter } from '../helpers/chatFakes.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { lastLlmRequest, scriptLlmStream } from '../helpers/fakeChatProvider.ts';

useTestDatabase();
useChatServer();

const LLM_ANSWER = { content: { isVerified: false, text: 'An answer.' }, type: RESPONSE_TYPE.LLM_RESPONSE };
const SAVED_BY_LLM = { questionId: QUESTION_ID.Q_UNKNOWN, responseId: RESPONSE_ID.R_LLM };

/** The complete answer of the LLM, the second event: the first one starts the stream. */
async function completeAnswer(visitor: Visitor, content: Record<string, string>) {
  const [[, answer]] = await Promise.all([eventsAfter(visitor, 2), ask(visitor, content)]);
  return answer;
}

describe('questions of the removed intents', () => {
  it.each([
    ['question.can_work_technology', 'Can Robin work with Rust?', stringParameter('technology', 'rust')],
    ['question.did_work_technology', 'Did Robin ever use Python?', stringParameter('technology', 'python')],
    ['question.joke', 'Tell me a joke', null],
    ['question.who-is-eden', 'Who is Robin?', null],
    ['question.looks_like', 'What does Robin look like?', null],
    ['question.availability', 'Is Robin available?', null],
  ])('answers with the LLM while the agent still finds %s', async (intent, question, parameters) => {
    const visitor = await connectVisitor();
    scriptIntent(intent, { parameters });
    scriptLlmStream(['An answer.'], 5);

    const answer = await completeAnswer(visitor, { text: question });

    expect(answer?.responses).toMatchObject([LLM_ANSWER]);
    expect(lastLlmRequest().messages.at(-1)).toStrictEqual({ content: question, role: 'user' });
    await expect
      .poll(() => Message.findOne({ conversation: visitor.conversationId }).lean())
      .toMatchObject(SAVED_BY_LLM);
  });

  it.each([
    ['who_is_eden', 'Who is Robin?'],
    ['joke', 'A joke'],
  ])('answers the text of an old button %s with the LLM', async (payload, text) => {
    const visitor = await connectVisitor();
    scriptLlmStream(['An answer.'], 5);

    const answer = await completeAnswer(visitor, { payload, text });

    expect(answer?.responses).toMatchObject([LLM_ANSWER]);
    expect(answer?.buttons).toHaveLength(3);
    expect(DFdetectIntent).not.toHaveBeenCalled();
    expect(lastLlmRequest().messages.at(-1)).toStrictEqual({ content: text, role: 'user' });
    await expect
      .poll(() => Message.findOne({ conversation: visitor.conversationId }).lean())
      .toMatchObject(SAVED_BY_LLM);
  });

  it.each([
    ['show_joke', { joke: 'placeholder_joke' }, 'placeholder_joke'],
    ['show_photo', {}, 'profile_picture'],
  ])('keeps the image of the prepared answer, which the LLM displays with %s', async (name, input, id) => {
    const visitor = await connectVisitor();

    const { answer } = await askLlmTurns(visitor, 'Can you show me the image?', [
      { calls: [{ input, name }], texts: ['Here it is.'] },
    ]);

    expect(answer.responses).toMatchObject([
      { content: { text: 'Here it is.' }, type: RESPONSE_TYPE.LLM_RESPONSE },
      { content: { id }, type: RESPONSE_TYPE.IMAGE },
    ]);
  });
});
