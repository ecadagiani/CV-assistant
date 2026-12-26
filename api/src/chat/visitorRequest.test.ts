import { describe, expect, it } from 'vitest';

import { payloadMessage, stringParameter, textMessage } from '../../test/helpers/chatFakes.ts';
import { findRequestedLanguage, findTriggeredId } from './visitorRequest.ts';

describe('findRequestedLanguage', () => {
  it.each([
    ['French', 'fr'],
    ['francais', 'fr'],
    ['English', 'en'],
    ['anglais', 'en'],
    ['German', 'german'],
  ])('should read %s as "%s"', (name, expected) => {
    const message = textMessage('change language', {
      intent: { displayName: 'question.change_language' },
      parameters: stringParameter('language', name),
    });

    expect(findRequestedLanguage(message)).toBe(expected);
  });

  it.each([
    ['en', 'fr'],
    ['fr', 'en'],
  ])('should turn "%s" into "%s" when the visitor names no language', (language, expected) => {
    const message = textMessage('change language', {
      intent: { displayName: 'question.change_language' },
      language,
    });

    expect(findRequestedLanguage(message)).toBe(expected);
  });

  it('should give the other language when the visitor names only the one to leave', () => {
    const message = textMessage('stop speaking English', {
      intent: { displayName: 'question.change_language' },
      language: 'en',
      parameters: stringParameter('language2', 'English'),
    });

    expect(findRequestedLanguage(message)).toBe('fr');
  });

  it('should give the other language when the visitor clicks the button', () => {
    const message = payloadMessage('change_language', { language: 'en' });

    expect(findRequestedLanguage(message)).toBe('fr');
  });

  it('should give nothing when the visitor asks for something else', () => {
    const message = textMessage('What do you like?', { intent: { displayName: 'question.hobbies' } });

    expect(findRequestedLanguage(message)).toBeUndefined();
  });
});

describe('findTriggeredId', () => {
  const triggersById = {
    HOBBIES: { intents: ['question.hobbies'], payloads: ['hobbies'] },
    SKILLS: { intents: ['question.skills', 'question.tools'], payloads: ['skills'] },
    WAITING: {},
  };

  it('should find the id by the payload when a button was clicked', () => {
    expect(findTriggeredId(triggersById, payloadMessage('skills'))).toBe('SKILLS');
  });

  it('should find the id by the intent when a text was typed', () => {
    const message = textMessage('your tools?', { intent: { displayName: 'question.tools' } });

    expect(findTriggeredId(triggersById, message)).toBe('SKILLS');
  });

  it.each([
    ['a payload that nothing triggers', payloadMessage('removed_button')],
    ['an intent that nothing triggers', textMessage('tell a joke', { intent: { displayName: 'question.joke' } })],
    ['a text without intent', textMessage('hello')],
  ])('should find nothing for %s', (_case, message) => {
    expect(findTriggeredId(triggersById, message)).toBeUndefined();
  });
});
