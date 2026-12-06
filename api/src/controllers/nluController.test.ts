/** Dialogflow and the language detection, with the Google clients mocked. */
import { describe, expect, it, vi } from 'vitest';

import { detectLanguageGT, detectLanguageLocal, DFdetectIntent, getEntityValue } from './nluController.js';

const { detect, detectIntent } = vi.hoisted(() => ({ detect: vi.fn(), detectIntent: vi.fn() }));

vi.mock('@google-cloud/dialogflow', () => ({
  default: {
    SessionsClient: class {
      detectIntent = detectIntent;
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
vi.mock(import('./settingController.js'), () => import('../../test/helpers/fakeSettings.ts'));
vi.mock(import('../utils/logger.js'));

const conversation = { _id: 'conversation-id', user: { _id: 'user-id' } };

describe('getEntityValue', () => {
  it.each([
    [{ technology: { stringValue: 'rust' } }, 'technology', 'rust'],
    [{ technology: { listValue: { values: [{ stringValue: 'php' }, { stringValue: 'go' }] } } }, 'technology', 'php'],
    [{ technology2: { stringValue: 'rust' } }, ['technology', 'technology2'], 'rust'],
    [{ technology: { stringValue: '' } }, 'technology', undefined],
    [null, 'technology', undefined],
  ])('reads %o for %o', (parameters, name, expected) => {
    expect(getEntityValue(parameters as object, name)).toBe(expected);
  });
});

describe('DFdetectIntent', () => {
  it('asks the session of the conversation and returns the intent and the parameter fields', async () => {
    const intent = { displayName: 'question.hobbies', isFallback: false };
    detectIntent.mockResolvedValueOnce([{ queryResult: { intent, parameters: { fields: { a: 1 } } } }]);

    expect(await DFdetectIntent(conversation, 'fr', 'Tes loisirs ?')).toStrictEqual({ intent, parameters: { a: 1 } });
    expect(detectIntent).toHaveBeenCalledWith({
      queryInput: { text: { languageCode: 'fr', text: 'Tes loisirs ?' } },
      session: '//user-id/conversation-id', // project and environment come from unset environment variables
    });
  });

  it('returns null parameters when Dialogflow gives none', async () => {
    detectIntent.mockResolvedValueOnce([{ queryResult: { intent: { displayName: 'welcome' } } }]);

    expect((await DFdetectIntent(conversation, 'en', 'hi')).parameters).toBeNull();
  });

  it('rejects after DIALOGFLOW_TIMEOUT', async () => {
    vi.useFakeTimers();
    try {
      detectIntent.mockReturnValueOnce(new Promise(() => undefined));

      const result = DFdetectIntent(conversation, 'en', 'hi').catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(5000);

      expect(await result).toStrictEqual(expect.objectContaining({ message: 'operation timed out' }));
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
