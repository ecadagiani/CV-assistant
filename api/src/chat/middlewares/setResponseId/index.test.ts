import { describe, expect, it } from 'vitest';

import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { FakeMessage } from '../../../../test/helpers/chatFakes.ts';

import {
  fakeMessage,
  payloadMessage,
  runMiddleware,
  stringParameter,
  textMessage,
} from '../../../../test/helpers/chatFakes.ts';
import { ERROR_CODES, USER_MESSAGE_TYPE } from '../../../constants.ts';
import setResponseIdMiddleware from './index.ts';

async function responseIdOf(message: FakeMessage): Promise<unknown> {
  await runMiddleware(setResponseIdMiddleware, message);
  return message.responseId;
}

function intent(displayName: string, parameters: unknown = null, fields: Record<string, unknown> = {}) {
  return textMessage('typed text', { intent: { displayName }, parameters, ...fields });
}

describe('setResponseId middleware', () => {
  it.each([
    [{ isNewUser: true }, RESPONSE_ID.R_FIRST_WELCOME],
    [{ isNewConversation: true }, RESPONSE_ID.R_FIRST_WELCOME],
    [{ isLongTimeNoSee: true, isNewConversation: true }, RESPONSE_ID.R_FIRST_WELCOME],
    [{ isLongTimeNoSee: true }, RESPONSE_ID.R_LONG_TIME_WELCOME],
    [{}, RESPONSE_ID.R_EMPTY],
  ])('answers the opening of the chat %o with %s', async (flags, expected) => {
    expect(await responseIdOf(fakeMessage({ isInitiate: true, ...flags }))).toBe(expected);
  });

  it('answers a text in an unsupported language before anything else', async () => {
    const message = intent(INTENTS.Q_HOBBIES, null, { isDifferentLanguage: true, isSupportedLanguage: false });

    expect(await responseIdOf(message)).toBe(RESPONSE_ID.R_NOT_SUPPORTED_LANGUAGE);
  });

  it.each([
    [ERROR_CODES.INVALID_EMAIL_ADDRESS_ERROR, RESPONSE_ID.R_CONTACT_SIMPLE_EMAIL_ADDRESS_INVALID],
    [ERROR_CODES.INVALID_EMAIL_FORMAT_ERROR, RESPONSE_ID.R_CONTACT_SIMPLE_EMAIL_FORMAT_INVALID],
    [ERROR_CODES.TOO_MANY_EMAILS_SENDED_AT_TIME, RESPONSE_ID.R_TOO_MANY_EMAIL_SENDED_AT_TIME],
    [ERROR_CODES.TOO_MANY_SIMPLE_CONTACT_BY_USER, RESPONSE_ID.R_TOO_MANY_CONTACT_SIMPLE_BY_USER],
    ['TypeError', RESPONSE_ID.R_ERROR],
  ])('answers the error %s with %s', async (name, expected) => {
    expect(await responseIdOf(intent(INTENTS.Q_HOBBIES, null, { error: { name } }))).toBe(expected);
  });

  it.each([
    [USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL, RESPONSE_ID.R_CANCEL_CONTACT_SIMPLE],
    [USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND, RESPONSE_ID.R_SEND_CONTACT_SIMPLE],
  ])('answers a %s message with %s', async (type, expected) => {
    expect(await responseIdOf(fakeMessage({ userMessage: { content: {}, type } }))).toBe(expected);
  });

  it.each([
    ['no language', null, RESPONSE_ID.R_CHANGE_LANGUAGE],
    ['French', stringParameter('language', 'French'), RESPONSE_ID.R_CHANGE_LANGUAGE],
    ['anglais', stringParameter('language', 'anglais'), RESPONSE_ID.R_CHANGE_LANGUAGE],
    ['German', stringParameter('language', 'German'), RESPONSE_ID.R_NOT_SUPPORTED_LANGUAGE],
    // Characterization: only the "language" entity is read here, changeLanguage reads "language2" too
    ['German in language2', stringParameter('language2', 'German'), RESPONSE_ID.R_CHANGE_LANGUAGE],
  ])('answers a change of language to %s', async (_label, parameters, expected) => {
    expect(await responseIdOf(intent(INTENTS.Q_CHANGE_LANGUAGE, parameters))).toBe(expected);
  });

  it('answers the change language button like the intent', async () => {
    expect(await responseIdOf(payloadMessage(PAYLOADS.CHANGE_LANGUAGE))).toBe(RESPONSE_ID.R_CHANGE_LANGUAGE);
  });

  it.each([
    [INTENTS.Q_CAN_WORK_TECHNOLOGY, stringParameter('technology', 'javascript'), 'R_CAN_WORK_TECHNOLOGY-MASTER'],
    [
      INTENTS.Q_CAN_WORK_TECHNOLOGY,
      stringParameter('technology2', 'rust'),
      'R_CAN_WORK_TECHNOLOGY-UNFAMILIAR_INTERESTED',
    ],
    // characterization: a technology missing from the skills gives an id without a level
    [INTENTS.Q_CAN_WORK_TECHNOLOGY, stringParameter('technology', 'brainfuck'), 'R_CAN_WORK_TECHNOLOGY-undefined'],
    [INTENTS.Q_DID_WORK_TECHNOLOGY, stringParameter('technology', 'python'), 'R_DID_WORK_TECHNOLOGY-python'],
    [INTENTS.Q_COMPANY_EXPERIENCE, stringParameter('company', 'globex'), 'R_COMPANY_EXPERIENCE-globex'],
    [INTENTS.Q_HOBBIES, null, RESPONSE_ID.R_HOBBIES],
    [INTENTS.Q_PROJECTS, null, RESPONSE_ID.R_ACHIEVEMENTS],
    ['an.unknown.intent', null, RESPONSE_ID.R_FALLBACK],
    ['Default Fallback Intent', null, RESPONSE_ID.R_FALLBACK],
  ])('answers the intent %s %o with %s', async (displayName, parameters, expected) => {
    expect(await responseIdOf(intent(displayName, parameters))).toBe(expected);
  });

  it('reads the entities of a list parameter', async () => {
    const parameters = { technology: { listValue: { values: [{ stringValue: 'php' }] } } };

    expect(await responseIdOf(intent(INTENTS.Q_CAN_WORK_TECHNOLOGY, parameters))).toBe(
      'R_CAN_WORK_TECHNOLOGY-FAMILIAR_LOW_INTEREST',
    );
  });

  it.each([
    [PAYLOADS.SUMMARY, RESPONSE_ID.R_SUMMARY],
    [`${PAYLOADS.COMPANY_EXPERIENCE}acme_robotics`, 'R_COMPANY_EXPERIENCE-acme_robotics'],
    ['not_a_payload', RESPONSE_ID.R_FALLBACK],
  ])('answers the button %s with %s', async (payload, expected) => {
    expect(await responseIdOf(payloadMessage(payload))).toBe(expected);
  });

  it('prefers an intent read with its entity to the payload when a message has both', async () => {
    const message = payloadMessage(PAYLOADS.SUMMARY, {
      intent: { displayName: INTENTS.Q_DID_WORK_TECHNOLOGY },
      parameters: stringParameter('technology', 'python'),
    });

    expect(await responseIdOf(message)).toBe('R_DID_WORK_TECHNOLOGY-python');
  });

  it('passes the message to the next middleware', async () => {
    const message = payloadMessage(PAYLOADS.SUMMARY);

    const { passed } = await runMiddleware(setResponseIdMiddleware, message);

    expect(passed).toBe(message);
  });
});
