import { describe, expect, it } from 'vitest';

import { INTENTS } from '#resources/constants/intents.js';
import { PAYLOADS } from '#resources/constants/payloads.js';

import {
  fakeConversation,
  type FakeMessage,
  payloadMessage,
  runMiddleware,
  textMessage,
} from '../../test/helpers/chatFakes.ts';
import changeLanguageMiddleware from './changeLanguage.js';

const languageParameter = (name: string, value: string) => ({ [name]: { stringValue: value } });

async function languageAfter(message: FakeMessage, conversationLanguage = 'en') {
  const conversation = fakeConversation({ language: conversationLanguage });
  const { passed } = await runMiddleware(changeLanguageMiddleware, message, { conversation });
  expect(passed).toBe(message);
  return {
    conversation: conversation.language,
    message: message.language,
    saved: conversation.save.mock.calls.length > 0,
  };
}

describe('changeLanguage middleware', () => {
  it.each([
    ['en', null, 'fr'], // no language: toggles
    ['fr', null, 'en'],
    ['en', languageParameter('language', 'French'), 'fr'],
    ['fr', languageParameter('language', 'English'), 'en'],
    ['en', languageParameter('language2', 'francais'), 'fr'],
  ])('switches a %s conversation on the change language intent %o to %s', async (from, parameters, to) => {
    const message = textMessage('change language', {
      intent: { displayName: INTENTS.Q_CHANGE_LANGUAGE },
      language: from,
      parameters,
    });

    expect(await languageAfter(message, from)).toStrictEqual({ conversation: to, message: to, saved: true });
  });

  it('keeps the language when the requested one is not supported', async () => {
    const message = textMessage('in German', {
      intent: { displayName: INTENTS.Q_CHANGE_LANGUAGE },
      parameters: languageParameter('language', 'German'),
    });

    expect(await languageAfter(message)).toStrictEqual({ conversation: 'en', message: 'en', saved: false });
  });

  it('toggles the language on the change language button', async () => {
    expect(await languageAfter(payloadMessage(PAYLOADS.CHANGE_LANGUAGE))).toMatchObject({
      conversation: 'fr',
      saved: true,
    });
  });

  it('switches to the detected language when it is supported and different', async () => {
    const message = textMessage('text', {
      detectedLanguage: 'fr',
      isDifferentLanguage: true,
      isSupportedLanguage: true,
    });

    expect(await languageAfter(message)).toStrictEqual({ conversation: 'fr', message: 'fr', saved: true });
  });

  it('switches a French conversation to English when the detected language is not supported', async () => {
    const message = textMessage('text', {
      detectedLanguage: 'de',
      isDifferentLanguage: true,
      isSupportedLanguage: false,
      language: 'fr',
    });

    expect(await languageAfter(message, 'fr')).toStrictEqual({ conversation: 'en', message: 'en', saved: true });
  });

  it('keeps an English conversation in English when the detected language is not supported', async () => {
    const message = textMessage('text', {
      detectedLanguage: 'de',
      isDifferentLanguage: true,
      isSupportedLanguage: false,
    });

    expect(await languageAfter(message)).toStrictEqual({ conversation: 'en', message: 'en', saved: false });
  });

  it('changes nothing for an ordinary message', async () => {
    expect(await languageAfter(textMessage('hello'))).toStrictEqual({
      conversation: 'en',
      message: 'en',
      saved: false,
    });
  });
});
