import { describe, expect, it } from 'vitest';

import { fakeMessage, payloadMessage, stringParameter, textMessage } from '../../../test/helpers/chatFakes.ts';
import { chooseResponseId } from './setResponseId.ts';

describe('chooseResponseId, when the page opens', () => {
  it.each([
    ['a first visit', { isLongTimeNoSee: false, isNewConversation: true }, 'R_FIRST_WELCOME'],
    ['a return after a long time', { isLongTimeNoSee: true, isNewConversation: false }, 'R_LONG_TIME_WELCOME'],
    ['a page opened again', { isLongTimeNoSee: false, isNewConversation: false }, 'R_EMPTY'],
  ])('should greet %s', (_case, flags, expected) => {
    const message = fakeMessage({ userMessage: { type: 'INITIATE' }, ...flags });

    expect(chooseResponseId(message)).toBe(expected);
  });
});

describe('chooseResponseId, for the contact form', () => {
  it('should say that the message was sent', () => {
    const message = fakeMessage({ userMessage: { type: 'CONTACT_SIMPLE_SEND' } });

    expect(chooseResponseId(message)).toBe('R_SEND_CONTACT_SIMPLE');
  });

  it.each([
    ['InvalidEmailAddressError', 'R_CONTACT_SIMPLE_EMAIL_ADDRESS_INVALID'],
    ['InvalidEmailFormatError', 'R_CONTACT_SIMPLE_EMAIL_FORMAT_INVALID'],
    ['TooManyContactsError', 'R_TOO_MANY_CONTACT_SIMPLE_BY_USER'],
    ['TooManyEmailsError', 'R_TOO_MANY_EMAIL_SENDED_AT_TIME'],
    ['Error', 'R_ERROR'],
  ])('should tell why the message was not sent after the error %s', (name, expected) => {
    const message = fakeMessage({ error: { name }, userMessage: { type: 'CONTACT_SIMPLE_SEND' } });

    expect(chooseResponseId(message)).toBe(expected);
  });

  it('should say that the message was cancelled', () => {
    const message = fakeMessage({ userMessage: { type: 'CONTACT_SIMPLE_CANCEL' } });

    expect(chooseResponseId(message)).toBe('R_CANCEL_CONTACT_SIMPLE');
  });
});

describe('chooseResponseId, for a question', () => {
  it.each([
    ['summary', 'R_SUMMARY'],
    ['change_language', 'R_CHANGE_LANGUAGE'],
    ['company_experience-acme_robotics', 'R_COMPANY_EXPERIENCE-acme_robotics'],
    ['a_removed_button', 'R_FALLBACK'],
  ])('should answer a click on the button %s with %s', (payload, expected) => {
    expect(chooseResponseId(payloadMessage(payload))).toBe(expected);
  });

  it.each([
    ['question.hobbies', 'R_HOBBIES'],
    ['question.projects', 'R_ACHIEVEMENTS'],
    ['question.change_language', 'R_CHANGE_LANGUAGE'],
    ['a.removed.intent', 'R_FALLBACK'],
    ['Default Fallback Intent', 'R_FALLBACK'],
  ])('should answer a text of the intent %s with %s', (displayName, expected) => {
    expect(chooseResponseId(textMessage('text', { intent: { displayName } }))).toBe(expected);
  });

  it('should present the company when the question is about one', () => {
    const message = textMessage('your job at Globex?', {
      intent: { displayName: 'question.company_experience' },
      parameters: stringParameter('company', 'globex'),
    });

    expect(chooseResponseId(message)).toBe('R_COMPANY_EXPERIENCE-globex');
  });

  it('should say which languages the site speaks when the visitor asks for another one', () => {
    const message = textMessage('speak German', {
      intent: { displayName: 'question.change_language' },
      parameters: stringParameter('language', 'German'),
    });

    expect(chooseResponseId(message)).toBe('R_NOT_SUPPORTED_LANGUAGE');
  });

  it('should say which languages the site speaks when the visitor writes in another one', () => {
    const message = textMessage('Was machst du gern?', {
      intent: { displayName: 'question.hobbies' },
      isSupportedLanguage: false,
    });

    expect(chooseResponseId(message)).toBe('R_NOT_SUPPORTED_LANGUAGE');
  });
});
