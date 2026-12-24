import { describe, expect, it, vi } from 'vitest';

import {
  fakeContext,
  fakeMessage,
  payloadMessage,
  stringParameter,
  textMessage,
} from '../../../test/helpers/chatFakes.ts';
import { findQuestionId, setQuestionId } from './setQuestionId.ts';

describe('findQuestionId', () => {
  it.each([
    ['INITIATE', 'Q_INITIATE'],
    ['CONTACT_SIMPLE_SEND', 'Q_CONTACT_SIMPLE_SEND'],
    ['CONTACT_SIMPLE_CANCEL', 'Q_CONTACT_SIMPLE_CANCEL'],
  ] as const)('should name a message of type %s %s', (type, expected) => {
    expect(findQuestionId(fakeMessage({ userMessage: { type } }))).toBe(expected);
  });

  it.each([
    ['pdf_cv', 'Q_PAPER_CV'],
    ['all_possibilities', 'Q_ALL_POSSIBILITIES'],
    ['company_experience-initech_school', 'Q_COMPANY_EXPERIENCE-initech_school'],
    ['a_removed_button', 'Q_UNKNOWN'],
  ])('should name a click on the button %s %s', (payload, expected) => {
    expect(findQuestionId(payloadMessage(payload))).toBe(expected);
  });

  it.each([
    ['question.achievements', 'Q_ACHIEVEMENTS'],
    ['test', 'Q_TEST'],
    ['a.removed.intent', 'Q_UNKNOWN'],
    ['Default Fallback Intent', 'Q_UNKNOWN'],
  ])('should name a text of the intent %s %s', (displayName, expected) => {
    expect(findQuestionId(textMessage('text', { intent: { displayName } }))).toBe(expected);
  });

  it('should name the company when the question is about one', () => {
    const message = textMessage('your job at Globex?', {
      intent: { displayName: 'question.company_experience' },
      parameters: stringParameter('company', 'globex'),
    });

    expect(findQuestionId(message)).toBe('Q_COMPANY_EXPERIENCE-globex');
  });
});

describe('setQuestionId', () => {
  it('should name the question of the message before the next step', async () => {
    const message = payloadMessage('skills');
    const next = vi.fn();

    await setQuestionId(fakeContext({ message }), next);

    expect(message.questionId).toBe('Q_SKILLS');
    expect(next).toHaveBeenCalledOnce();
  });
});
