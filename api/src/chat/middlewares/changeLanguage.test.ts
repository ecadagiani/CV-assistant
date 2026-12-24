import { describe, expect, it } from 'vitest';

import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';

import type { FakeMessage } from '../../../test/helpers/chatFakes.ts';

import {
  fakeConversation,
  payloadMessage,
  runMiddleware,
  stringParameter,
  textMessage,
} from '../../../test/helpers/chatFakes.ts';
import changeLanguageMiddleware from './changeLanguage.ts';

async function languageAfter(message: FakeMessage, conversationLanguage = 'en') {
  const conversation = fakeConversation({ language: conversationLanguage });
  const { passed } = await runMiddleware(changeLanguageMiddleware, message, { conversation });
  expect(passed).toBe(message);
  return {
    conversation: conversation.language,
    message: message.language,
    saved: conversation.save.mock.calls.length > 0,
    source: message['languageSource'],
  };
}

describe('changeLanguage middleware', () => {
  it.each([
    ['en', null, 'fr'], // no language: toggles
    ['fr', null, 'en'],
    ['en', stringParameter('language', 'French'), 'fr'],
    ['fr', stringParameter('language', 'English'), 'en'],
    ['en', stringParameter('language2', 'francais'), 'fr'],
    // the page can have it for this visit only: a request is a choice
    ['en', stringParameter('language', 'English'), 'en'],
  ])('puts a %s conversation, on the change language intent %o, in %s', async (from, parameters, to) => {
    const message = textMessage('change language', {
      intent: { displayName: INTENTS.Q_CHANGE_LANGUAGE },
      language: from,
      parameters,
    });

    expect(await languageAfter(message, from)).toStrictEqual({
      conversation: to,
      message: to,
      saved: true,
      source: 'request',
    });
  });

  it('keeps the language when the requested one is not supported', async () => {
    const message = textMessage('in German', {
      intent: { displayName: INTENTS.Q_CHANGE_LANGUAGE },
      parameters: stringParameter('language', 'German'),
    });

    expect(await languageAfter(message)).toStrictEqual({
      conversation: 'en',
      message: 'en',
      saved: false,
      source: undefined,
    });
  });

  it('takes the language of the request when the requested one is not supported', async () => {
    const message = textMessage('en allemand', {
      detectedLanguage: 'fr',
      intent: { displayName: INTENTS.Q_CHANGE_LANGUAGE },
      isDifferentLanguage: true,
      isSupportedLanguage: true,
      parameters: stringParameter('language', 'allemand'),
    });

    expect(await languageAfter(message)).toMatchObject({ message: 'fr', source: 'detection' });
  });

  it('toggles the language on the change language button', async () => {
    expect(await languageAfter(payloadMessage(PAYLOADS.CHANGE_LANGUAGE))).toMatchObject({
      conversation: 'fr',
      saved: true,
      source: 'request',
    });
  });

  it('switches to the detected language when it is supported and different', async () => {
    const message = textMessage('text', {
      detectedLanguage: 'fr',
      isDifferentLanguage: true,
      isSupportedLanguage: true,
    });

    expect(await languageAfter(message)).toStrictEqual({
      conversation: 'fr',
      message: 'fr',
      saved: true,
      source: 'detection',
    });
  });

  it('switches a French conversation to English when the detected language is not supported', async () => {
    const message = textMessage('text', {
      detectedLanguage: 'de',
      isDifferentLanguage: true,
      isSupportedLanguage: false,
      language: 'fr',
    });

    expect(await languageAfter(message, 'fr')).toStrictEqual({
      conversation: 'en',
      message: 'en',
      saved: true,
      source: 'detection',
    });
  });

  it('keeps an English conversation in English when the detected language is not supported', async () => {
    const message = textMessage('text', {
      detectedLanguage: 'de',
      isDifferentLanguage: true,
      isSupportedLanguage: false,
    });

    expect(await languageAfter(message)).toStrictEqual({
      conversation: 'en',
      message: 'en',
      saved: false,
      source: undefined,
    });
  });

  it('changes nothing for an ordinary message', async () => {
    expect(await languageAfter(textMessage('hello'))).toStrictEqual({
      conversation: 'en',
      message: 'en',
      saved: false,
      source: undefined,
    });
  });
});
