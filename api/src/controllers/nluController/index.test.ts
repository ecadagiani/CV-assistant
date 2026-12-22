/** Dialogflow and the language detection, with the Google clients mocked. */
import { describe, expect, it, vi } from 'vitest';

import { logError } from '../../utils/logger/index.ts';
import { TimeoutError } from '../../utils/promise/index.ts';
import { detectLanguageGT, detectLanguageLocal, DFdetectIntent, getEntityValue } from './index.ts';

const { detect, detectIntent, initialize } = vi.hoisted(() => ({
  detect: vi.fn(),
  detectIntent: vi.fn(),
  initialize: vi.fn(),
}));

vi.mock('@google-cloud/dialogflow', () => ({
  default: {
    SessionsClient: class {
      detectIntent = detectIntent;
      initialize = initialize;
      projectAgentEnvironmentUserSessionPath = (...parts: string[]) => parts.join('/');
    },
  },
}));
vi.mock('@google-cloud/translate', () => ({
  default: {
    v2: {
      Translate: class {
        detect = detect;
      },
    },
  },
}));

const conversation = { _id: 'conversation-id', user: { _id: 'user-id' } };

describe('getEntityValue', () => {
  it.each([
    [{ language: { stringValue: 'French' } }, 'language', 'French'],
    [
      { language: { listValue: { values: [{ stringValue: 'French' }, { stringValue: 'English' }] } } },
      'language',
      'French',
    ],
    [{ language2: { stringValue: 'French' } }, ['language', 'language2'], 'French'],
    [{ language: { stringValue: '' } }, 'language', undefined],
    [null, 'language', undefined],
  ])('reads %o for %o', (parameters, name, expected) => {
    expect(getEntityValue(parameters, name)).toBe(expected);
  });
});

describe('DFdetectIntent', () => {
  it('asks the session of the conversation and returns the intent and the parameter fields', async () => {
    const intent = { displayName: 'question.hobbies', isFallback: false };
    detectIntent.mockResolvedValueOnce([{ queryResult: { intent, parameters: { fields: { a: 1 } } } }]);

    expect(await DFdetectIntent(conversation, 'fr', 'Tes loisirs ?')).toStrictEqual({ intent, parameters: { a: 1 } });
    expect(detectIntent).toHaveBeenCalledWith({
      queryInput: { text: { languageCode: 'fr', text: 'Tes loisirs ?' } },
      session: 'test-project/test-environment/user-id/conversation-id',
    });
  });

  it('returns null parameters when Dialogflow gives none', async () => {
    detectIntent.mockResolvedValueOnce([{ queryResult: { intent: { displayName: 'welcome' } } }]);

    expect((await DFdetectIntent(conversation, 'en', 'hi')).parameters).toBeNull();
  });

  it('rejects and logs without calling detectIntent when the client cannot initialize', async () => {
    const error = new Error('Unable to read the credential file');
    initialize.mockRejectedValueOnce(error);

    await expect(DFdetectIntent(conversation, 'en', 'hi')).rejects.toBe(error);
    expect(detectIntent).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledWith(
      { conversationId: 'conversation-id', userId: 'user-id' },
      'DFdetectIntent error',
      error,
      { languageCode: 'en', text: 'hi' },
    );
  });

  it('rejects after DIALOGFLOW_TIMEOUT', async () => {
    vi.useFakeTimers();
    try {
      detectIntent.mockReturnValueOnce(new Promise(() => undefined));

      const result = DFdetectIntent(conversation, 'en', 'hi').catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(5000);

      expect(await result).toBeInstanceOf(TimeoutError);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('language detection', () => {
  it('detects a language locally above 30% confidence', () => {
    expect(detectLanguageLocal('Bonjour, je voudrais connaître les compétences de ce développeur')).toBe('fr');
    expect(detectLanguageLocal('zzz')).toBeNull();
  });

  it('sends Google Translate the start of the text, cut on a word after DETECT_LANGUAGE_MAX_CHAR', async () => {
    detect.mockResolvedValueOnce([{ language: 'de' }]);

    expect(await detectLanguageGT(`${'Wort '.repeat(20)}Ende`)).toBe('de');
    expect(detect).toHaveBeenCalledWith(`${'Wort '.repeat(8)}Wort`); // 44 characters: 40, then up to the next space
  });

  it('returns null when Google Translate finds no language', async () => {
    detect.mockResolvedValueOnce([undefined]);

    expect(await detectLanguageGT('text')).toBeNull();
  });
});
