import { describe, expect, it } from 'vitest';

import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';
import { QUESTION_ID } from '#resources/constants/questionId.ts';

import type { FakeMessage } from '../../../../test/helpers/chatFakes.ts';

import {
  fakeMessage,
  payloadMessage,
  runMiddleware,
  stringParameter,
  textMessage,
} from '../../../../test/helpers/chatFakes.ts';
import { USER_MESSAGE_TYPE } from '../../../constants.ts';
import setQuestionIdMiddleware from './index.ts';

async function questionIdOf(message: FakeMessage): Promise<unknown> {
  await runMiddleware(setQuestionIdMiddleware, message);
  return message.questionId;
}

describe('setQuestionId middleware', () => {
  it.each([
    [USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL, QUESTION_ID.Q_CONTACT_SIMPLE_CANCEL],
    [USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND, QUESTION_ID.Q_CONTACT_SIMPLE_SEND],
    [USER_MESSAGE_TYPE.INITIATE, QUESTION_ID.Q_INITIATE],
  ])('names a %s message %s', async (type, expected) => {
    expect(await questionIdOf(fakeMessage({ userMessage: { content: {}, type } }))).toBe(expected);
  });

  it.each([
    [INTENTS.Q_COMPANY_EXPERIENCE, stringParameter('company', 'globex'), 'Q_COMPANY_EXPERIENCE-globex'],
    [INTENTS.Q_COMPANY_EXPERIENCE, null, 'Q_COMPANY_EXPERIENCE-undefined'], // characterization: no entity, no fallback id
    [INTENTS.Q_ACHIEVEMENTS, null, QUESTION_ID.Q_ACHIEVEMENTS],
    [INTENTS.TEST, null, QUESTION_ID.Q_TEST],
    ['question.joke', null, QUESTION_ID.Q_UNKNOWN], // an intent deleted from the code, not from the agent yet
    ['an.unknown.intent', null, QUESTION_ID.Q_UNKNOWN],
    ['Default Fallback Intent', null, QUESTION_ID.Q_UNKNOWN],
  ])('names the intent %s %o %s', async (displayName, parameters, expected) => {
    expect(await questionIdOf(textMessage('text', { intent: { displayName }, parameters }))).toBe(expected);
  });

  it.each([
    [PAYLOADS.PDF_CV, QUESTION_ID.Q_PAPER_CV],
    [PAYLOADS.ALL_POSSIBILITIES, QUESTION_ID.Q_ALL_POSSIBILITIES],
    [`${PAYLOADS.COMPANY_EXPERIENCE}initech_school`, 'Q_COMPANY_EXPERIENCE-initech_school'],
    ['who_is_eden', QUESTION_ID.Q_UNKNOWN], // the payload of a removed button, still in a stored conversation
    ['not_a_payload', QUESTION_ID.Q_UNKNOWN],
  ])('names the button %s %s', async (payload, expected) => {
    expect(await questionIdOf(payloadMessage(payload))).toBe(expected);
  });

  it('names a text without intent Q_UNKNOWN', async () => {
    expect(await questionIdOf(textMessage('hello'))).toBe(QUESTION_ID.Q_UNKNOWN);
  });
});
