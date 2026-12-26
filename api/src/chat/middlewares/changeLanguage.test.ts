import { describe, expect, it, vi } from 'vitest';

import {
  fakeContext,
  fakeConversation,
  payloadMessage,
  stringParameter,
  textMessage,
} from '../../../test/helpers/chatFakes.ts';
import { changeLanguage, findLanguageChange } from './changeLanguage.ts';

describe('findLanguageChange', () => {
  it('should follow the visitor who asks for the other language', () => {
    const message = payloadMessage('change_language', { language: 'en' });

    expect(findLanguageChange(message)).toStrictEqual({ language: 'fr', languageSource: 'request' });
  });

  it('should confirm the language when the visitor asks for the one of the page', () => {
    const message = textMessage('speak English', {
      intent: { displayName: 'question.change_language' },
      language: 'en',
      parameters: stringParameter('language', 'English'),
    });

    expect(findLanguageChange(message)).toStrictEqual({ language: 'en', languageSource: 'request' });
  });

  it.each([
    { detectedLanguage: 'fr', expected: 'fr', language: 'en' },
    { detectedLanguage: 'en', expected: 'en', language: 'fr' },
    { detectedLanguage: 'de', expected: 'en', language: 'fr' },
  ])(
    'should answer in "$expected" when a visitor of the "$language" page writes in "$detectedLanguage"',
    ({ detectedLanguage, expected, language }) => {
      const message = textMessage('text', { detectedLanguage, isDifferentLanguage: true, language });

      expect(findLanguageChange(message)).toStrictEqual({ language: expected, languageSource: 'detection' });
    },
  );

  it('should answer in the language of the request when the visitor asks for one that the site does not speak', () => {
    const message = textMessage('parle allemand', {
      detectedLanguage: 'fr',
      intent: { displayName: 'question.change_language' },
      isDifferentLanguage: true,
      language: 'en',
      parameters: stringParameter('language', 'allemand'),
    });

    expect(findLanguageChange(message)).toStrictEqual({ language: 'fr', languageSource: 'detection' });
  });

  it.each([
    ['an ordinary text', textMessage('hello', { language: 'en' })],
    [
      'a French text that was understood on the English page',
      textMessage('tes hobbies ?', { detectedLanguage: 'fr', language: 'en' }),
    ],
    [
      'a text in a language that the site does not speak, on the English page',
      textMessage('hallo', { detectedLanguage: 'de', isDifferentLanguage: true, language: 'en' }),
    ],
    [
      'a request for a language that the site does not speak',
      textMessage('speak German', {
        intent: { displayName: 'question.change_language' },
        language: 'en',
        parameters: stringParameter('language', 'German'),
      }),
    ],
  ])('should change nothing for %s', (_case, message) => {
    expect(findLanguageChange(message)).toBeUndefined();
  });
});

describe('changeLanguage', () => {
  it('should store the new language of the message and of the conversation', async () => {
    const conversation = fakeConversation({ language: 'en' });
    const message = payloadMessage('change_language', { language: 'en' });

    await changeLanguage(fakeContext({ conversation, message }), vi.fn());

    expect(message).toMatchObject({ language: 'fr', languageSource: 'request' });
    expect(conversation.language).toBe('fr');
    expect(message.save).toHaveBeenCalledOnce();
    expect(conversation.save).toHaveBeenCalledOnce();
  });

  it('should go on to the next step when the language stays the same', async () => {
    const next = vi.fn();

    await changeLanguage(fakeContext({ message: textMessage('hello') }), next);

    expect(next).toHaveBeenCalledOnce();
  });
});
