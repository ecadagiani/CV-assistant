import { describe, expect, it } from 'vitest';

import { payloadMessage, stringParameter, textMessage } from '../../../test/helpers/chatFakes.ts';
import { findCompanyName, isAboutCompany } from './companyRequest.ts';

describe('isAboutCompany', () => {
  it.each([
    ['the button of a company', payloadMessage('company_experience-globex'), true],
    ['another button', payloadMessage('skills'), false],
    [
      'a question about a job',
      textMessage('your job?', { intent: { displayName: 'question.company_experience' } }),
      true,
    ],
    ['another question', textMessage('What do you like?', { intent: { displayName: 'question.hobbies' } }), false],
  ])('should tell whether %s is about a company', (_case, message, expected) => {
    expect(isAboutCompany(message)).toBe(expected);
  });
});

describe('findCompanyName', () => {
  it('should find the company of the button', () => {
    expect(findCompanyName(payloadMessage('company_experience-globex'))).toBe('globex');
  });

  it('should find the company that Dialogflow read in the text', () => {
    const message = textMessage('your job at Globex?', { parameters: stringParameter('company', 'globex') });

    expect(findCompanyName(message)).toBe('globex');
  });

  it('should find nothing when the text names no company', () => {
    expect(findCompanyName(textMessage('your job there?', { parameters: {} }))).toBeUndefined();
  });
});
